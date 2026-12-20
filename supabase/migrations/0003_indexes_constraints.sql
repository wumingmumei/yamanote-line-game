-- 0003: indexes and partial unique constraints

create unique index room_players_one_active_per_user
  on public.room_players (room_id, user_id)
  where status <> 'left';

create unique index room_players_unique_nickname_ci
  on public.room_players (room_id, lower(nickname))
  where status <> 'left';

create index room_players_room_status_idx
  on public.room_players (room_id, status, seat_order);

create index room_players_user_idx
  on public.room_players (user_id);

create index rooms_status_deadline_idx
  on public.rooms (status, deadline_at);

create index rooms_updated_at_idx
  on public.rooms (updated_at);

create index topics_active_idx
  on public.topics (is_active);

create index topic_answers_topic_idx
  on public.topic_answers (topic_id);

create index game_answers_room_round_idx
  on public.game_answers (room_id, round_number, turn_number);

create unique index game_answers_one_correct_answer
  on public.game_answers (room_id, round_number, canonical_answer_id)
  where result = 'correct';

create index game_events_room_seq_idx
  on public.game_events (room_id, seq desc);
