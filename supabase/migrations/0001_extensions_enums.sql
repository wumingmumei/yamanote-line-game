-- 0001: extensions and enums
create extension if not exists pgcrypto;

do $$ begin
  create type public.room_status as enum ('waiting', 'playing', 'finished');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.player_status as enum ('alive', 'eliminated', 'left');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.answer_result as enum ('correct', 'wrong', 'duplicate', 'timeout');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.elimination_reason as enum ('wrong_answer', 'duplicate_answer', 'timeout', 'left_game');
exception when duplicate_object then null; end $$;
