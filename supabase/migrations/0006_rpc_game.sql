-- 0006: core gameplay RPCs (answer submission and timeout processing)

create or replace function public.submit_answer(p_room_id uuid, p_answer text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_room public.rooms%rowtype;
  v_player public.room_players%rowtype;
  v_now timestamptz := clock_timestamp();
  v_raw text := left(btrim(coalesce(p_answer, '')), 200);
  v_normalized text;
  v_answer_id uuid;
  v_result public.answer_result;
  v_reason public.elimination_reason;
  v_response_ms integer;
  v_already_used boolean;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  select * into v_room from public.rooms where id = p_room_id for update;
  if not found then
    raise exception 'ROOM_NOT_FOUND';
  end if;

  if v_room.status <> 'playing' then
    raise exception 'GAME_NOT_PLAYING';
  end if;

  select * into v_player
  from public.room_players
  where room_id = p_room_id
    and user_id = v_uid
    and status <> 'left'
  order by joined_at desc
  limit 1;
  if not found then
    raise exception 'NOT_IN_ROOM';
  end if;

  if v_player.id <> v_room.current_player_id then
    raise exception 'NOT_YOUR_TURN';
  end if;

  if v_player.status <> 'alive' then
    raise exception 'PLAYER_ELIMINATED';
  end if;

  v_response_ms := greatest(
    0,
    floor(extract(epoch from (v_now - v_room.turn_started_at)) * 1000)::integer
  );

  -- Anything arriving after the database deadline is a timeout, never a valid answer.
  if v_now > v_room.deadline_at then
    insert into public.game_answers (
      room_id, round_number, player_id, turn_number, submitted_answer,
      normalized_answer, canonical_answer_id, result, elimination_reason,
      submitted_at, response_time_ms
    ) values (
      p_room_id, v_room.round_number, v_player.id, v_room.turn_number, null,
      null, null, 'timeout', 'timeout',
      v_now, v_response_ms
    );

    update public.room_players
       set status = 'eliminated',
           eliminated_at = v_now,
           elimination_reason = 'timeout',
           eliminated_turn = v_room.turn_number
     where id = v_player.id;

    perform public.emit_room_event(
      p_room_id,
      'answer_submitted',
      jsonb_build_object(
        'turn_number', v_room.turn_number,
        'player_id', v_player.id,
        'result', 'timeout',
        'elimination_reason', 'timeout'
      )
    );

    perform public.internal_advance_turn(p_room_id, v_now);
    return public.internal_game_state(p_room_id, v_uid);
  end if;

  if v_raw = '' then
    raise exception 'EMPTY_ANSWER';
  end if;

  v_normalized := public.normalize_answer(v_raw);
  if v_normalized is null or v_normalized = '' then
    raise exception 'EMPTY_ANSWER';
  end if;

  v_answer_id := public.resolve_answer(v_room.topic_id, v_normalized);

  if v_answer_id is null then
    v_result := 'wrong';
    v_reason := 'wrong_answer';
  else
    select exists (
      select 1
      from public.game_answers ga
      where ga.room_id = p_room_id
        and ga.round_number = v_room.round_number
        and ga.canonical_answer_id = v_answer_id
        and ga.result = 'correct'
    ) into v_already_used;

    if v_already_used then
      v_result := 'duplicate';
      v_reason := 'duplicate_answer';
    else
      v_result := 'correct';
      v_reason := null;
    end if;
  end if;

  insert into public.game_answers (
    room_id, round_number, player_id, turn_number, submitted_answer,
    normalized_answer, canonical_answer_id, result, elimination_reason,
    submitted_at, response_time_ms
  ) values (
    p_room_id, v_room.round_number, v_player.id, v_room.turn_number, v_raw,
    v_normalized, v_answer_id, v_result, v_reason,
    v_now, v_response_ms
  );

  if v_result <> 'correct' then
    update public.room_players
       set status = 'eliminated',
           eliminated_at = v_now,
           elimination_reason = v_reason,
           eliminated_turn = v_room.turn_number
     where id = v_player.id;
  end if;

  perform public.emit_room_event(
    p_room_id,
    'answer_submitted',
    jsonb_build_object(
      'turn_number', v_room.turn_number,
      'player_id', v_player.id,
      'result', v_result,
      'elimination_reason', v_reason,
      'submitted_answer', v_raw
    )
  );

  perform public.internal_advance_turn(p_room_id, v_now);
  return public.internal_game_state(p_room_id, v_uid);
end;
$$;

create or replace function public.process_timeout_internal(p_room_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.rooms%rowtype;
  v_player public.room_players%rowtype;
  v_now timestamptz := clock_timestamp();
  v_response_ms integer;
begin
  select * into v_room from public.rooms where id = p_room_id for update;
  if not found then
    return false;
  end if;

  if v_room.status <> 'playing' then
    return false;
  end if;

  v_now := clock_timestamp();
  if v_room.deadline_at is null or v_now <= v_room.deadline_at then
    return false;
  end if;

  select * into v_player
  from public.room_players
  where id = v_room.current_player_id;
  if not found then
    return false;
  end if;

  -- Idempotency fence: one answer row per (room, round, turn).
  if exists (
    select 1 from public.game_answers ga
    where ga.room_id = p_room_id
      and ga.round_number = v_room.round_number
      and ga.turn_number = v_room.turn_number
  ) then
    perform public.internal_advance_turn(p_room_id, v_now);
    return false;
  end if;

  if v_player.status <> 'alive' then
    perform public.internal_advance_turn(p_room_id, v_now);
    return false;
  end if;

  v_response_ms := greatest(
    0,
    floor(extract(epoch from (v_now - v_room.turn_started_at)) * 1000)::integer
  );

  insert into public.game_answers (
    room_id, round_number, player_id, turn_number, submitted_answer,
    normalized_answer, canonical_answer_id, result, elimination_reason,
    submitted_at, response_time_ms
  ) values (
    p_room_id, v_room.round_number, v_player.id, v_room.turn_number, null,
    null, null, 'timeout', 'timeout',
    v_now, v_response_ms
  );

  update public.room_players
     set status = 'eliminated',
         eliminated_at = v_now,
         elimination_reason = 'timeout',
         eliminated_turn = v_room.turn_number
   where id = v_player.id;

  perform public.emit_room_event(
    p_room_id,
    'answer_submitted',
    jsonb_build_object(
      'turn_number', v_room.turn_number,
      'player_id', v_player.id,
      'result', 'timeout',
      'elimination_reason', 'timeout'
    )
  );

  perform public.internal_advance_turn(p_room_id, v_now);
  return true;
end;
$$;

create or replace function public.process_timeout(p_room_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  if not exists (
    select 1 from public.room_players rp
    where rp.room_id = p_room_id
      and rp.user_id = v_uid
      and rp.status <> 'left'
  ) then
    raise exception 'NOT_IN_ROOM';
  end if;

  perform public.process_timeout_internal(p_room_id);
  return public.internal_game_state(p_room_id, v_uid);
end;
$$;
