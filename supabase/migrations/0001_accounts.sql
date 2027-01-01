-- Optional accounts for SD Playground: drill progress and saved systems, one owner per row.
-- Run this once in the Supabase SQL editor. Setup steps are in docs/accounts.md.

create table public.progress (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  drill_id   text        not null check (drill_id ~ '^[a-z0-9-]{1,60}$'),
  tries      integer     not null default 0 check (tries >= 0),
  hints      integer     not null default 0 check (hints >= 0),
  saw_answer boolean     not null default false,
  solved     boolean     not null default false,
  solved_at  timestamptz,
  primary key (user_id, drill_id)
);

create table public.systems (
  user_id  uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  name     text        not null check (char_length(name) between 1 and 80),
  data     text        not null check (octet_length(data) <= 100000),
  saved_at timestamptz not null,
  primary key (user_id, name)
);

-- The key in the browser is public, so these policies are what keeps users apart.
alter table public.progress enable row level security;
alter table public.systems  enable row level security;

create policy "own progress" on public.progress for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own systems" on public.systems for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.progress, public.systems from anon, authenticated;
grant select, insert, update, delete on public.progress, public.systems to authenticated;

-- One account must not be able to fill the whole database.
create function public.limit_rows_per_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  owned integer;
begin
  -- One insert at a time per user, so that parallel requests cannot all pass the check at once
  perform pg_advisory_xact_lock(hashtext(tg_table_name), hashtext(new.user_id::text));
  execute format('select count(*) from public.%I where user_id = $1', tg_table_name) into owned using new.user_id;
  if owned > 200 then
    raise exception 'An account can hold at most 200 rows in %', tg_table_name using errcode = 'check_violation';
  end if;
  return null;
end;
$$;
revoke all on function public.limit_rows_per_user() from public, anon, authenticated;

create trigger limit_progress after insert on public.progress
  for each row execute function public.limit_rows_per_user();
create trigger limit_systems after insert on public.systems
  for each row execute function public.limit_rows_per_user();

-- Lets users delete themselves. The rows above go with them (on delete cascade).
create function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = 'insufficient_privilege';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;
revoke all on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
