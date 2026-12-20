-- 0009: scheduled timeout processing and stale room cleanup

create extension if not exists pg_cron;

create or replace function public.process_due_timeouts()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room record;
  v_processed integer := 0;
begin
  for v_room in
    select r.id
    from public.rooms r
    where r.status = 'playing'
      and r.deadline_at is not null
      and r.deadline_at < clock_timestamp() - interval '2 seconds'
  loop
    begin
      if public.process_timeout_internal(v_room.id) then
        v_processed := v_processed + 1;
      end if;
    exception when others then
      -- Keep processing other rooms; each call runs in its own subtransaction.
      null;
    end;
  end loop;
  return v_processed;
end;
$$;

create or replace function public.cleanup_stale_data()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rooms integer;
  v_waiting integer;
  v_finished integer;
  v_rate integer;
begin
  with deleted_waiting as (
    delete from public.rooms r
    where r.status = 'waiting'
      and r.updated_at < now() - interval '3 hours'
    returning 1
  )
  select count(*) into v_waiting from deleted_waiting;

  with deleted_finished as (
    delete from public.rooms r
    where r.status = 'finished'
      and coalesce(r.finished_at, r.updated_at) < now() - interval '24 hours'
    returning 1
  )
  select count(*) into v_finished from deleted_finished;

  with deleted_old as (
    delete from public.rooms r
    where r.created_at < now() - interval '7 days'
    returning 1
  )
  select count(*) into v_rooms from deleted_old;

  delete from public.rate_limits
  where window_start < now() - interval '1 hour';
  get diagnostics v_rate = row_count;

  return jsonb_build_object(
    'waiting_rooms_deleted', v_waiting,
    'finished_rooms_deleted', v_finished,
    'old_rooms_deleted', v_rooms,
    'rate_limit_rows_deleted', v_rate
  );
end;
$$;

revoke all on function public.process_due_timeouts() from public, anon, authenticated;
revoke all on function public.cleanup_stale_data() from public, anon, authenticated;

-- Every minute: nudge any expired turns. Connected clients also call process_timeout immediately.
select cron.schedule(
  'yamanote_process_due_timeouts',
  '* * * * *',
  $$select public.process_due_timeouts();$$
);

-- Daily at 04:15 UTC: remove expired waiting rooms, old finished rooms and stale rate-limit rows.
select cron.schedule(
  'yamanote_cleanup_stale_data',
  '15 4 * * *',
  $$select public.cleanup_stale_data();$$
);
