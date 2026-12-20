-- 0007: row level security, privilege lockdown and RPC grants

alter table public.topics enable row level security;
alter table public.topic_answers enable row level security;
alter table public.topic_answer_aliases enable row level security;
alter table public.rooms enable row level security;
alter table public.room_players enable row level security;
alter table public.game_answers enable row level security;
alter table public.game_events enable row level security;
alter table public.rate_limits enable row level security;

-- No direct table access for clients. All reads/writes go through SECURITY DEFINER RPCs.
revoke all on table public.topics from anon, authenticated;
revoke all on table public.topic_answers from anon, authenticated;
revoke all on table public.topic_answer_aliases from anon, authenticated;
revoke all on table public.rooms from anon, authenticated;
revoke all on table public.room_players from anon, authenticated;
revoke all on table public.game_answers from anon, authenticated;
revoke all on table public.game_events from anon, authenticated;
revoke all on table public.rate_limits from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

grant usage on schema public to authenticated;

revoke all on all routines in schema public from public, anon, authenticated;

-- Membership check used by the Realtime authorization policy (boolean only, no data leak).
create or replace function public.is_room_member(p_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.room_players rp
    where rp.room_id = p_room_id
      and rp.user_id = auth.uid()
      and rp.status <> 'left'
  );
$$;

grant execute on function public.is_room_member(uuid) to authenticated;

grant execute on function public.list_topics() to authenticated;
grant execute on function public.create_room(text, uuid, integer, integer) to authenticated;
grant execute on function public.join_room(text, text) to authenticated;
grant execute on function public.leave_room(uuid) to authenticated;
grant execute on function public.update_room_settings(uuid, uuid, integer, integer) to authenticated;
grant execute on function public.start_game(uuid) to authenticated;
grant execute on function public.submit_answer(uuid, text) to authenticated;
grant execute on function public.process_timeout(uuid) to authenticated;
grant execute on function public.get_game_state(uuid) to authenticated;
grant execute on function public.restart_game(uuid) to authenticated;
grant execute on function public.heartbeat(uuid) to authenticated;
