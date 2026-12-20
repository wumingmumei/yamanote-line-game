-- 0002: core tables

create table public.topics (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 60),
  description text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.topic_answers (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.topics(id) on delete cascade,
  canonical_answer text not null check (char_length(canonical_answer) between 1 and 80),
  display_answer text not null default '',
  created_at timestamptz not null default now(),
  unique (topic_id, canonical_answer)
);

create table public.topic_answer_aliases (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.topics(id) on delete cascade,
  answer_id uuid not null references public.topic_answers(id) on delete cascade,
  alias text not null,
  normalized_alias text not null check (normalized_alias <> ''),
  created_at timestamptz not null default now(),
  unique (topic_id, normalized_alias),
  unique (answer_id, normalized_alias)
);

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  room_code text not null unique check (room_code ~ '^[A-Z0-9]{6}$'),
  host_player_id uuid,
  host_user_id uuid not null,
  topic_id uuid not null references public.topics(id),
  status public.room_status not null default 'waiting',
  max_players smallint not null default 4 check (max_players between 2 and 12),
  turn_duration smallint not null default 20 check (turn_duration between 10 and 60),
  round_number integer not null default 1 check (round_number >= 1),
  turn_number integer not null default 0 check (turn_number >= 0),
  current_player_id uuid,
  turn_started_at timestamptz,
  deadline_at timestamptz,
  winner_player_id uuid,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz,
  updated_at timestamptz not null default now()
);

create table public.room_players (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  nickname text not null check (char_length(nickname) between 1 and 16),
  seat_order smallint not null check (seat_order >= 0),
  status public.player_status not null default 'alive',
  joined_at timestamptz not null default now(),
  eliminated_at timestamptz,
  elimination_reason public.elimination_reason,
  eliminated_turn integer,
  left_at timestamptz,
  last_seen_at timestamptz not null default now(),
  unique (room_id, seat_order)
);

alter table public.rooms
  add constraint rooms_host_player_fk
    foreign key (host_player_id) references public.room_players(id) on delete set null,
  add constraint rooms_current_player_fk
    foreign key (current_player_id) references public.room_players(id) on delete set null,
  add constraint rooms_winner_player_fk
    foreign key (winner_player_id) references public.room_players(id) on delete set null;

create table public.game_answers (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  round_number integer not null,
  player_id uuid not null references public.room_players(id) on delete cascade,
  turn_number integer not null,
  submitted_answer text,
  normalized_answer text,
  canonical_answer_id uuid references public.topic_answers(id) on delete set null,
  result public.answer_result not null,
  elimination_reason public.elimination_reason,
  submitted_at timestamptz not null default now(),
  response_time_ms integer,
  unique (room_id, round_number, turn_number)
);

create table public.game_events (
  id bigserial primary key,
  room_id uuid not null references public.rooms(id) on delete cascade,
  seq bigint not null,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (room_id, seq)
);

create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  count integer not null default 0,
  primary key (key, window_start)
);
