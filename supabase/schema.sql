-- PocketMate database schema for Supabase (PostgreSQL).
-- Run once in: Supabase dashboard > SQL Editor > New query > paste > Run. Safe to re-run.
--
-- Design notes (useful for the viva):
--  * One table per kind of data, every row owned by a user (user_id -> auth.users, ON DELETE CASCADE).
--  * Row Level Security is ON for every table: a signed-in user can only read or change their own rows.
--  * Primary keys are (user_id, id) or (user_id, name), so ids created in the browser never collide between users.
--  * CHECK constraints repeat the app's validation rules, so bad data is rejected even if the API is called directly.

-- ---------- helpers ----------
create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;

-- ---------- profiles (one row per user: settings + budget) ----------
create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  name         text not null default '' check (char_length(name) <= 100),
  account_type text not null default 'Student account' check (account_type in ('Student account', 'Personal account')),
  currency     text not null default 'INR' check (currency in ('INR', 'USD', 'EUR', 'GBP')),
  budget_cycle text not null default 'monthly' check (budget_cycle in ('weekly', 'monthly', 'yearly')),
  budget       numeric(14,2) not null default 0 check (budget >= 0),
  onboarded    boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- ---------- categories (with optional spending limit) ----------
create table if not exists public.categories (
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 20),
  emoji        text not null default '🏷️' check (char_length(emoji) <= 8),
  budget_limit numeric(14,2) check (budget_limit > 0),
  position     integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  primary key (user_id, name)
);

-- ---------- transactions ----------
create table if not exists public.transactions (
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id           text not null,
  date         date not null,
  type         text not null check (type in ('Expense', 'Income')),
  category     text not null,
  amount       numeric(14,2) not null check (amount > 0),
  description  text not null default '' check (char_length(description) <= 80),
  account      text not null default 'Cash',
  bill_id      text,
  split_id     text,
  recurring_id text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  primary key (user_id, id)
);
create index if not exists transactions_user_date_idx on public.transactions (user_id, date desc);

-- ---------- goals and pools ----------
create table if not exists public.savings (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id         text not null,
  kind       text not null check (kind in ('goal', 'pool')),
  name       text not null check (char_length(name) between 1 and 30),
  saved      numeric(14,2) not null default 0 check (saved >= 0),
  target     numeric(14,2) not null check (target > 0),
  emoji      text not null default '🎯',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- ---------- bills ----------
create table if not exists public.bills (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id         text not null,
  name       text not null check (char_length(name) between 1 and 30),
  amount     numeric(14,2) not null check (amount > 0),
  day        smallint not null check (day between 1 and 31),
  auto       boolean not null default false,
  icon       text not null default '▣',
  paid_month text check (paid_month ~ '^\d{4}-\d{2}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- ---------- recurring transactions ----------
create table if not exists public.recurring (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id          text not null,
  type        text not null check (type in ('Expense', 'Income')),
  category    text not null,
  amount      numeric(14,2) not null check (amount > 0),
  description text not null default '' check (char_length(description) <= 80),
  account     text not null default 'Bank',
  freq        text not null check (freq in ('weekly', 'monthly')),
  day         smallint not null check (day between 1 and 31),
  next_date   date not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  primary key (user_id, id)
);

-- ---------- friends ("You" is implicit) ----------
create table if not exists public.people (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 24),
  position   integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, name)
);

-- ---------- shared expenses ----------
-- shares: {"You": 250, "Rahul": 250}   paid: {"Rahul": "2026-12-10"} (who has settled, and when)
create table if not exists public.splits (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id         text not null,
  date       date not null,
  name       text not null check (char_length(name) between 1 and 100),
  total      numeric(14,2) not null check (total > 0),
  paid_by    text not null,
  shares     jsonb not null default '{}'::jsonb,
  paid       jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- ---------- contact form messages (anyone may send; only the sender can read their own) ----------
create table if not exists public.contact_messages (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid default auth.uid() references auth.users (id) on delete set null,
  name       text not null check (char_length(name) between 1 and 100),
  email      text not null check (char_length(email) between 3 and 254),
  topic      text not null default '' check (char_length(topic) <= 60),
  message    text not null check (char_length(message) between 1 and 2000),
  created_at timestamptz not null default now()
);

-- ---------- keep updated_at fresh ----------
do $$
declare t text;
begin
  foreach t in array array['profiles','categories','transactions','savings','bills','recurring','people','splits'] loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- ---------- Row Level Security ----------
alter table public.profiles         enable row level security;
alter table public.categories       enable row level security;
alter table public.transactions     enable row level security;
alter table public.savings          enable row level security;
alter table public.bills            enable row level security;
alter table public.recurring        enable row level security;
alter table public.people           enable row level security;
alter table public.splits           enable row level security;
alter table public.contact_messages enable row level security;

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

do $$
declare t text;
begin
  foreach t in array array['categories','transactions','savings','bills','recurring','people','splits'] loop
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format('create policy "own rows" on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

drop policy if exists "anyone can send a message" on public.contact_messages;
create policy "anyone can send a message" on public.contact_messages for insert to anon, authenticated
  with check (user_id is null or user_id = (select auth.uid()));
drop policy if exists "read own messages" on public.contact_messages;
create policy "read own messages" on public.contact_messages for select to authenticated
  using (user_id = (select auth.uid()));

-- ---------- privileges (RLS above still decides which rows) ----------
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.profiles, public.categories, public.transactions, public.savings,
  public.bills, public.recurring, public.people, public.splits to authenticated;
grant insert on public.contact_messages to anon;
grant select, insert on public.contact_messages to authenticated;

-- ---------- create a profile automatically when someone signs up ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name, account_type)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'name', ''), 100),
    case when new.raw_user_meta_data ->> 'account_type' = 'Personal account' then 'Personal account' else 'Student account' end
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- let a signed-in user delete their own account (cascades to all their rows) ----------
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- Optional WhatsApp number for friends
alter table public.people add column if not exists phone text check (phone ~ '^[0-9]{8,15}$');
