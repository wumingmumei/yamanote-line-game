-- 0005: shared helpers and room RPCs

create or replace function public.generate_room_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_chars constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code text := '';
  i integer;
begin
  for i in 1..6 loop
    v_code := v_code || substr(v_chars, 1 + floor(random() * length(v_chars))::integer, 1);
  end loop;
  return v_code;
end;
$$;

create or replace function public.check_rate_limit(p_key text, p_limit integer, p_window_seconds integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_window timestamptz;
  v_count integer;
begin
  v_window := to_timestamp(floor(extract(epoch from clock_timestamp()) / p_window_seconds) * p_window_seconds);
  insert into public.rate_limits (key, window_start, count)
  values (p_key, v_window, 1)
  on conflict (key, window_start)
  do update set count = public.rate_limits.count + 1
  returning count into v_count;

  if v_count > p_limit then
    raise exception 'RATE_LIMITED';
  end if;
end;
$$;

create or replace function public.emit_room_event(
  p_room_id uuid,
  p_event_type text,
  p_payload jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_seq bigint;
begin
  select coalesce(max(e.seq), 0) + 1
    into v_seq
  from public.game_events e
  where e.room_id = p_room_id;

  insert into public.game_events (room_id, seq, event_type, payload)
  values (p_room_id, v_seq, p_event_type, coalesce(p_payload, '{}'::jsonb));

  -- Broadcast is best-effort: a realtime hiccup must never roll back game state.
  begin
    perform realtime.send(
      jsonb_build_object('room_id', p_room_id, 'seq', v_seq, 'type', p_event_type),
      'room_event',
      'room:' || p_room_id::text,
      true
    );
  exception when others then
    null;
  end;
end;
$$;

create or replace function public.internal_game_state(p_room_id uuid, p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.rooms%rowtype;
  v_now timestamptz := clock_timestamp();
  v_result jsonb;
begin
  select * into v_room from public.rooms where id = p_room_id;
  if not found then
    raise exception 'ROOM_NOT_FOUND';
  end if;

  select jsonb_build_object(
    'server_now', v_now,
    'room', jsonb_build_object(
      'id', v_room.id,
      'room_code', v_room.room_code,
      'host_player_id', v_room.host_player_id,
      'topic', (
        select jsonb_build_object('id', t.id, 'name', t.name, 'description', t.description)
        from public.topics t
        where t.id = v_room.topic_id
      ),
      'status', v_room.status,
      'max_players', v_room.max_players,
      'turn_duration', v_room.turn_duration,
      'round_number', v_room.round_number,
      'turn_number', v_room.turn_number,
      'current_player_id', v_room.current_player_id,
      'turn_started_at', v_room.turn_started_at,
      'deadline_at', v_room.deadline_at,
      'winner_player_id', v_room.winner_player_id,
      'created_at', v_room.created_at,
      'started_at', v_room.started_at,
      'finished_at', v_room.finished_at
    ),
    'me', (
      select jsonb_build_object(
        'player_id', rp.id,
        'nickname', rp.nickname,
        'status', rp.status,
        'is_host', rp.id = v_room.host_player_id
      )
      from public.room_players rp
      where rp.room_id = p_room_id
        and rp.user_id = p_user_id
        and rp.status <> 'left'
      order by rp.joined_at desc
      limit 1
    ),
    'players', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', rp.id,
        'nickname', rp.nickname,
        'seat_order', rp.seat_order,
        'status', rp.status,
        'is_host', rp.id = v_room.host_player_id,
        'is_me', rp.user_id = p_user_id,
        'joined_at', rp.joined_at,
        'eliminated_at', rp.eliminated_at,
        'elimination_reason', rp.elimination_reason,
        'eliminated_turn', rp.eliminated_turn,
        'left_at', rp.left_at,
        'online', rp.status <> 'left' and rp.last_seen_at > v_now - interval '45 seconds'
      ) order by rp.seat_order)
      from public.room_players rp
      where rp.room_id = p_room_id
    ), '[]'::jsonb),
    'answers', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', ga.id,
        'player_id', ga.player_id,
        'nickname', rp.nickname,
        'turn_number', ga.turn_number,
        'submitted_answer', ga.submitted_answer,
        'result', ga.result,
        'elimination_reason', ga.elimination_reason,
        'submitted_at', ga.submitted_at,
        'response_time_ms', ga.response_time_ms,
        'canonical_answer', case
          when ga.result in ('correct', 'duplicate')
            then coalesce(nullif(ta.display_answer, ''), ta.canonical_answer)
          else null
        end
      ) order by ga.turn_number)
      from public.game_answers ga
      join public.room_players rp on rp.id = ga.player_id
      left join public.topic_answers ta on ta.id = ga.canonical_answer_id
      where ga.room_id = p_room_id
        and ga.round_number = v_room.round_number
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

create or replace function public.internal_check_finish(p_room_id uuid, p_now timestamptz)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_alive integer;
  v_winner uuid;
begin
  select count(*) into v_alive
  from public.room_players
  where room_id = p_room_id and status = 'alive';

  if v_alive <= 1 then
    select id into v_winner
    from public.room_players
    where room_id = p_room_id and status = 'alive'
    order by seat_order
    limit 1;

    update public.rooms
       set status = 'finished',
           winner_player_id = v_winner,
           current_player_id = null,
           deadline_at = null,
           finished_at = p_now,
           updated_at = p_now
     where id = p_room_id;

    perform public.emit_room_event(
      p_room_id,
      'game_finished',
      jsonb_build_object('winner_player_id', v_winner)
    );
    return true;
  end if;

  return false;
end;
$$;

create or replace function public.internal_advance_turn(p_room_id uuid, p_now timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.rooms%rowtype;
  v_current_seat smallint;
  v_next public.room_players%rowtype;
  v_next_turn integer;
  v_deadline timestamptz;
begin
  select * into v_room from public.rooms where id = p_room_id for update;
  if not found or v_room.status <> 'playing' then
    return;
  end if;

  if public.internal_check_finish(p_room_id, p_now) then
    return;
  end if;

  select seat_order into v_current_seat
  from public.room_players
  where id = v_room.current_player_id;
  if v_current_seat is null then
    v_current_seat := -1;
  end if;

  select * into v_next
  from public.room_players
  where room_id = p_room_id
    and status = 'alive'
    and seat_order > v_current_seat
  order by seat_order
  limit 1;

  if not found then
    select * into v_next
    from public.room_players
    where room_id = p_room_id
      and status = 'alive'
    order by seat_order
    limit 1;
  end if;

  if not found then
    return;
  end if;

  v_next_turn := v_room.turn_number + 1;
  v_deadline := p_now + make_interval(secs => v_room.turn_duration);

  update public.rooms
     set turn_number = v_next_turn,
         current_player_id = v_next.id,
         turn_started_at = p_now,
         deadline_at = v_deadline,
         updated_at = p_now
   where id = p_room_id;

  perform public.emit_room_event(
    p_room_id,
    'turn_started',
    jsonb_build_object(
      'turn_number', v_next_turn,
      'current_player_id', v_next.id,
      'turn_started_at', p_now,
      'deadline_at', v_deadline
    )
  );
end;
$$;

create or replace function public.internal_leave_room(p_room_id uuid, p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.rooms%rowtype;
  v_player public.room_players%rowtype;
  v_next public.room_players%rowtype;
  v_now timestamptz := clock_timestamp();
begin
  select * into v_room from public.rooms where id = p_room_id for update;
  if not found then
    raise exception 'ROOM_NOT_FOUND';
  end if;

  select * into v_player
  from public.room_players
  where room_id = p_room_id
    and user_id = p_user_id
    and status <> 'left'
  order by joined_at desc
  limit 1;
  if not found then
    raise exception 'NOT_IN_ROOM';
  end if;

  if v_room.status = 'waiting' then
    update public.room_players
       set status = 'left', left_at = v_now, last_seen_at = v_now
     where id = v_player.id;

    if v_room.host_player_id = v_player.id then
      select * into v_next
      from public.room_players
      where room_id = p_room_id and status <> 'left'
      order by seat_order
      limit 1;

      if found then
        update public.rooms
           set host_player_id = v_next.id,
               host_user_id = v_next.user_id,
               updated_at = v_now
         where id = p_room_id;
      else
        delete from public.rooms where id = p_room_id;
        return jsonb_build_object('room_deleted', true);
      end if;
    else
      update public.rooms set updated_at = v_now where id = p_room_id;
    end if;

    perform public.emit_room_event(
      p_room_id,
      'player_left',
      jsonb_build_object('player_id', v_player.id, 'nickname', v_player.nickname)
    );
    return jsonb_build_object('room_deleted', false, 'state', public.internal_game_state(p_room_id, p_user_id));
  end if;

  if v_room.status = 'playing' then
    if v_player.status = 'alive' then
      update public.room_players
         set status = 'eliminated',
             eliminated_at = v_now,
             elimination_reason = 'left_game',
             eliminated_turn = v_room.turn_number,
             last_seen_at = v_now
       where id = v_player.id;
    else
      update public.room_players
         set status = 'left', left_at = v_now, last_seen_at = v_now
       where id = v_player.id;
    end if;

    if v_room.host_player_id = v_player.id then
      select * into v_next
      from public.room_players
      where room_id = p_room_id and status = 'alive'
      order by seat_order
      limit 1;

      if not found then
        select * into v_next
        from public.room_players
        where room_id = p_room_id and status <> 'left'
        order by seat_order
        limit 1;
      end if;

      if found then
        update public.rooms
           set host_player_id = v_next.id,
               host_user_id = v_next.user_id
         where id = p_room_id;
      end if;
    end if;

    if v_player.status = 'alive' then
      if v_room.current_player_id = v_player.id then
        perform public.internal_advance_turn(p_room_id, v_now);
      elsif not public.internal_check_finish(p_room_id, v_now) then
        update public.rooms set updated_at = v_now where id = p_room_id;
      end if;
    else
      update public.rooms set updated_at = v_now where id = p_room_id;
    end if;

    perform public.emit_room_event(
      p_room_id,
      'player_left',
      jsonb_build_object('player_id', v_player.id, 'nickname', v_player.nickname)
    );
    return jsonb_build_object('room_deleted', false, 'state', public.internal_game_state(p_room_id, p_user_id));
  end if;

  -- finished
  update public.room_players
     set status = 'left', left_at = v_now, last_seen_at = v_now
   where id = v_player.id;

  if v_room.host_player_id = v_player.id then
    select * into v_next
    from public.room_players
    where room_id = p_room_id and status <> 'left'
    order by seat_order
    limit 1;

    if found then
      update public.rooms
         set host_player_id = v_next.id,
             host_user_id = v_next.user_id,
             updated_at = v_now
       where id = p_room_id;
    else
      delete from public.rooms where id = p_room_id;
      return jsonb_build_object('room_deleted', true);
    end if;
  else
    update public.rooms set updated_at = v_now where id = p_room_id;
  end if;

  perform public.emit_room_event(
    p_room_id,
    'player_left',
    jsonb_build_object('player_id', v_player.id, 'nickname', v_player.nickname)
  );
  return jsonb_build_object('room_deleted', false, 'state', public.internal_game_state(p_room_id, p_user_id));
end;
$$;

-- ---------------------------------------------------------------------------
-- Public RPCs
-- ---------------------------------------------------------------------------

create or replace function public.get_game_state(p_room_id uuid)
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

  return public.internal_game_state(p_room_id, v_uid);
end;
$$;

create or replace function public.create_room(
  p_nickname text,
  p_topic_id uuid,
  p_turn_duration integer default 20,
  p_max_players integer default 4
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_nickname text := btrim(coalesce(p_nickname, ''));
  v_code text;
  v_room_id uuid;
  v_player_id uuid;
  v_topic public.topics%rowtype;
  i integer;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;
  if char_length(v_nickname) < 1 or char_length(v_nickname) > 16 then
    raise exception 'INVALID_NICKNAME';
  end if;
  if p_turn_duration is null or p_turn_duration < 10 or p_turn_duration > 60 then
    raise exception 'INVALID_SETTINGS';
  end if;
  if p_max_players is null or p_max_players < 2 or p_max_players > 12 then
    raise exception 'INVALID_SETTINGS';
  end if;

  select * into v_topic from public.topics where id = p_topic_id and is_active = true;
  if not found then
    raise exception 'TOPIC_NOT_FOUND';
  end if;

  perform public.check_rate_limit('create:' || v_uid::text, 5, 60);

  v_code := null;
  for i in 1..12 loop
    v_code := public.generate_room_code();
    exit when not exists (select 1 from public.rooms r where r.room_code = v_code);
  end loop;
  if v_code is null or exists (select 1 from public.rooms r where r.room_code = v_code) then
    raise exception 'ROOM_CODE_GENERATION_FAILED';
  end if;

  insert into public.rooms (room_code, host_user_id, topic_id, turn_duration, max_players)
  values (v_code, v_uid, p_topic_id, p_turn_duration, p_max_players)
  returning id into v_room_id;

  insert into public.room_players (room_id, user_id, nickname, seat_order)
  values (v_room_id, v_uid, v_nickname, 0)
  returning id into v_player_id;

  update public.rooms
     set host_player_id = v_player_id
   where id = v_room_id;

  perform public.emit_room_event(
    v_room_id,
    'room_created',
    jsonb_build_object('room_id', v_room_id)
  );

  return jsonb_build_object(
    'room_id', v_room_id,
    'room_code', v_code,
    'player_id', v_player_id,
    'state', public.internal_game_state(v_room_id, v_uid)
  );
end;
$$;

create or replace function public.join_room(p_room_code text, p_nickname text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_code text := upper(regexp_replace(btrim(coalesce(p_room_code, '')), '\s+', '', 'g'));
  v_nickname text := btrim(coalesce(p_nickname, ''));
  v_room public.rooms%rowtype;
  v_player public.room_players%rowtype;
  v_count integer;
  v_next_seat smallint;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;
  if char_length(v_nickname) < 1 or char_length(v_nickname) > 16 then
    raise exception 'INVALID_NICKNAME';
  end if;

  perform public.check_rate_limit('join:' || v_uid::text, 20, 60);

  select * into v_room from public.rooms where room_code = v_code for update;
  if not found then
    raise exception 'ROOM_NOT_FOUND';
  end if;

  -- Already in this room (e.g. page refresh / reconnect): return current state.
  select * into v_player
  from public.room_players
  where room_id = v_room.id
    and user_id = v_uid
    and status <> 'left'
  order by joined_at desc
  limit 1;
  if found then
    return jsonb_build_object(
      'room_id', v_room.id,
      'room_code', v_room.room_code,
      'player_id', v_player.id,
      'state', public.internal_game_state(v_room.id, v_uid)
    );
  end if;

  if v_room.status <> 'waiting' then
    raise exception 'ROOM_ALREADY_STARTED';
  end if;

  select count(*) into v_count
  from public.room_players
  where room_id = v_room.id and status <> 'left';
  if v_count >= v_room.max_players then
    raise exception 'ROOM_FULL';
  end if;

  if exists (
    select 1 from public.room_players
    where room_id = v_room.id
      and status <> 'left'
      and lower(nickname) = lower(v_nickname)
  ) then
    raise exception 'NICKNAME_TAKEN';
  end if;

  select coalesce(max(seat_order), -1) + 1 into v_next_seat
  from public.room_players
  where room_id = v_room.id;

  insert into public.room_players (room_id, user_id, nickname, seat_order)
  values (v_room.id, v_uid, v_nickname, v_next_seat)
  returning * into v_player;

  update public.rooms set updated_at = clock_timestamp() where id = v_room.id;

  perform public.emit_room_event(
    v_room.id,
    'player_joined',
    jsonb_build_object('player_id', v_player.id, 'nickname', v_player.nickname)
  );

  return jsonb_build_object(
    'room_id', v_room.id,
    'room_code', v_room.room_code,
    'player_id', v_player.id,
    'state', public.internal_game_state(v_room.id, v_uid)
  );
end;
$$;

create or replace function public.leave_room(p_room_id uuid)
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
  return public.internal_leave_room(p_room_id, v_uid);
end;
$$;

create or replace function public.update_room_settings(
  p_room_id uuid,
  p_topic_id uuid,
  p_turn_duration integer,
  p_max_players integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_room public.rooms%rowtype;
  v_count integer;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  select * into v_room from public.rooms where id = p_room_id for update;
  if not found then
    raise exception 'ROOM_NOT_FOUND';
  end if;

  if v_room.host_player_id is null or not exists (
    select 1 from public.room_players
    where id = v_room.host_player_id and user_id = v_uid and status <> 'left'
  ) then
    raise exception 'NOT_HOST';
  end if;

  if v_room.status <> 'waiting' then
    raise exception 'ROOM_ALREADY_STARTED';
  end if;

  if p_turn_duration is null or p_turn_duration < 10 or p_turn_duration > 60 then
    raise exception 'INVALID_SETTINGS';
  end if;
  if p_max_players is null or p_max_players < 2 or p_max_players > 12 then
    raise exception 'INVALID_SETTINGS';
  end if;
  if not exists (select 1 from public.topics where id = p_topic_id and is_active = true) then
    raise exception 'TOPIC_NOT_FOUND';
  end if;

  select count(*) into v_count
  from public.room_players
  where room_id = p_room_id and status <> 'left';
  if p_max_players < v_count then
    raise exception 'MAX_PLAYERS_BELOW_CURRENT';
  end if;

  update public.rooms
     set topic_id = p_topic_id,
         turn_duration = p_turn_duration,
         max_players = p_max_players,
         updated_at = clock_timestamp()
   where id = p_room_id;

  perform public.emit_room_event(v_room.id, 'settings_updated');
  return public.internal_game_state(p_room_id, v_uid);
end;
$$;

create or replace function public.start_game(p_room_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_room public.rooms%rowtype;
  v_count integer;
  v_first uuid;
  v_now timestamptz := clock_timestamp();
  v_deadline timestamptz;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  select * into v_room from public.rooms where id = p_room_id for update;
  if not found then
    raise exception 'ROOM_NOT_FOUND';
  end if;

  if v_room.host_player_id is null or not exists (
    select 1 from public.room_players
    where id = v_room.host_player_id and user_id = v_uid and status <> 'left'
  ) then
    raise exception 'NOT_HOST';
  end if;

  if v_room.status <> 'waiting' then
    raise exception 'ROOM_ALREADY_STARTED';
  end if;

  select count(*) into v_count
  from public.room_players
  where room_id = p_room_id and status <> 'left';
  if v_count < 2 then
    raise exception 'NOT_ENOUGH_PLAYERS';
  end if;

  update public.room_players
     set status = 'alive',
         eliminated_at = null,
         elimination_reason = null,
         eliminated_turn = null,
         left_at = null
   where room_id = p_room_id
     and status <> 'left';

  select id into v_first
  from public.room_players
  where room_id = p_room_id and status = 'alive'
  order by random()
  limit 1;

  v_deadline := v_now + make_interval(secs => v_room.turn_duration);

  update public.rooms
     set status = 'playing',
         turn_number = 1,
         current_player_id = v_first,
         turn_started_at = v_now,
         deadline_at = v_deadline,
         winner_player_id = null,
         started_at = v_now,
         finished_at = null,
         updated_at = v_now
   where id = p_room_id;

  perform public.emit_room_event(
    p_room_id,
    'game_started',
    jsonb_build_object('turn_number', 1)
  );
  perform public.emit_room_event(
    p_room_id,
    'turn_started',
    jsonb_build_object(
      'turn_number', 1,
      'current_player_id', v_first,
      'turn_started_at', v_now,
      'deadline_at', v_deadline
    )
  );

  return public.internal_game_state(p_room_id, v_uid);
end;
$$;

create or replace function public.restart_game(p_room_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_room public.rooms%rowtype;
  v_now timestamptz := clock_timestamp();
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  select * into v_room from public.rooms where id = p_room_id for update;
  if not found then
    raise exception 'ROOM_NOT_FOUND';
  end if;

  if v_room.host_player_id is null or not exists (
    select 1 from public.room_players
    where id = v_room.host_player_id and user_id = v_uid and status <> 'left'
  ) then
    raise exception 'NOT_HOST';
  end if;

  if v_room.status <> 'finished' then
    raise exception 'ROOM_NOT_FINISHED';
  end if;

  update public.room_players
     set status = 'alive',
         eliminated_at = null,
         elimination_reason = null,
         eliminated_turn = null,
         left_at = null
   where room_id = p_room_id
     and status <> 'left';

  update public.rooms
     set status = 'waiting',
         round_number = round_number + 1,
         turn_number = 0,
         current_player_id = null,
         turn_started_at = null,
         deadline_at = null,
         winner_player_id = null,
         started_at = null,
         finished_at = null,
         updated_at = v_now
   where id = p_room_id;

  perform public.emit_room_event(p_room_id, 'game_restarted');
  return public.internal_game_state(p_room_id, v_uid);
end;
$$;

create or replace function public.heartbeat(p_room_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := clock_timestamp();
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  update public.room_players
     set last_seen_at = v_now
   where room_id = p_room_id
     and user_id = v_uid
     and status <> 'left';

  if not found then
    raise exception 'NOT_IN_ROOM';
  end if;

  return jsonb_build_object('server_now', v_now);
end;
$$;
