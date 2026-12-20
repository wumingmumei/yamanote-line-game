-- 0004: answer normalization, alias matching and topic helpers

create or replace function public.normalize_answer(p_text text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select lower(
    btrim(
      regexp_replace(
        normalize(coalesce(p_text, ''), NFKC),
        '\s+',
        '',
        'g'
      )
    )
  );
$$;

-- Exact lookup only: every permitted spelling must be an explicit alias.
create or replace function public.resolve_answer(p_topic_id uuid, p_normalized text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select a.answer_id
  from public.topic_answer_aliases a
  where a.topic_id = p_topic_id
    and a.normalized_alias = p_normalized
  limit 1;
$$;

-- Keep a normalized alias row in sync with topic_answers.canonical_answer.
create or replace function public.sync_topic_answer_alias()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_norm text := public.normalize_answer(new.canonical_answer);
begin
  if v_norm is not null and v_norm <> '' then
    insert into public.topic_answer_aliases (topic_id, answer_id, alias, normalized_alias)
    values (new.topic_id, new.id, new.canonical_answer, v_norm)
    on conflict (answer_id, normalized_alias) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists topic_answers_sync_alias on public.topic_answers;
create trigger topic_answers_sync_alias
  after insert on public.topic_answers
  for each row execute function public.sync_topic_answer_alias();

create or replace function public.list_topics()
returns table (id uuid, name text, description text)
language sql
stable
security definer
set search_path = ''
as $$
  select t.id, t.name, t.description
  from public.topics t
  where t.is_active = true
  order by t.name;
$$;
