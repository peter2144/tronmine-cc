create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  tron_address text not null unique
    check (tron_address ~ '^T[1-9A-HJ-NP-Za-km-z]{33}$'),
  created_at timestamptz not null default now()
);

create table public.plan_catalog (
  id text primary key,
  name text not null,
  activation_amount numeric(24, 6) not null check (activation_amount > 0),
  mining_power numeric(24, 6) not null check (mining_power > 0),
  duration_days integer not null check (duration_days > 0),
  rewards_are_variable boolean not null default true check (rewards_are_variable),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.plan_catalog (id, name, activation_amount, mining_power, duration_days)
values
  ('starter', 'Starter', 10, 10, 30),
  ('basic', 'Basic', 50, 50, 30),
  ('pro', 'Pro', 100, 100, 30),
  ('elite', 'Elite', 1000, 1000, 30);

create table public.plan_memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete restrict,
  plan_id text not null references public.plan_catalog (id) on delete restrict,
  activation_tx_hash text not null,
  started_at timestamptz not null,
  ends_at timestamptz not null,
  created_at timestamptz not null default now(),
  check (ends_at > started_at),
  unique (activation_tx_hash)
);

create table public.pool_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete restrict,
  provider text not null,
  provider_event_id text not null,
  observed_at timestamptz not null,
  mining_power numeric(24, 6) not null check (mining_power >= 0),
  verified boolean not null default false,
  source_record jsonb not null default '{}'::jsonb,
  ingested_at timestamptz not null default now(),
  unique (provider, provider_event_id)
);

create table public.reward_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete restrict,
  pool_event_id uuid not null references public.pool_events (id) on delete restrict,
  amount numeric(24, 8) not null check (amount > 0),
  asset text not null check (asset in ('TRX', 'USDT')),
  calculation_version text not null,
  calculated_at timestamptz not null default now(),
  unique (pool_event_id, calculation_version)
);

create function public.require_verified_pool_event()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  source_user uuid;
  source_verified boolean;
begin
  select event.user_id, event.verified
    into source_user, source_verified
    from public.pool_events as event
    where event.id = new.pool_event_id;

  if not found or source_verified is distinct from true then
    raise exception 'Rewards require a verified mining-pool event';
  end if;

  if source_user is distinct from new.user_id then
    raise exception 'Reward owner must match the mining-pool event owner';
  end if;

  return new;
end;
$function$;

create trigger reward_entries_require_verified_pool_event
  before insert on public.reward_entries
  for each row execute function public.require_verified_pool_event();

create table public.chain_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete restrict,
  network text not null check (network in ('tron-mainnet', 'tron-nile')),
  tx_hash text not null,
  log_index integer not null default 0 check (log_index >= 0),
  direction text not null check (direction in ('deposit', 'withdrawal', 'plan_activation')),
  asset text not null check (asset in ('TRX', 'USDT')),
  amount numeric(24, 8) not null check (amount > 0),
  confirmations integer not null default 0 check (confirmations >= 0),
  verified_at timestamptz,
  observed_at timestamptz not null default now(),
  unique (network, tx_hash, log_index)
);

create table public.withdrawal_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete restrict,
  destination text not null
    check (destination ~ '^T[1-9A-HJ-NP-Za-km-z]{33}$'),
  asset text not null check (asset in ('TRX', 'USDT')),
  amount numeric(24, 8) not null check (amount > 0),
  status text not null default 'pending'
    check (status in ('pending', 'processing', 'completed', 'rejected')),
  tx_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index plan_memberships_user_started_idx
  on public.plan_memberships (user_id, started_at desc);
create index pool_events_user_observed_idx
  on public.pool_events (user_id, observed_at desc);
create index reward_entries_user_calculated_idx
  on public.reward_entries (user_id, calculated_at desc);
create index chain_transactions_user_observed_idx
  on public.chain_transactions (user_id, observed_at desc);
create index withdrawal_requests_user_created_idx
  on public.withdrawal_requests (user_id, created_at desc);

alter table public.profiles enable row level security;
alter table public.plan_catalog enable row level security;
alter table public.plan_memberships enable row level security;
alter table public.pool_events enable row level security;
alter table public.reward_entries enable row level security;
alter table public.chain_transactions enable row level security;
alter table public.withdrawal_requests enable row level security;

create policy "Users read their own profile"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

create policy "Anyone can read active plan terms"
  on public.plan_catalog for select to anon, authenticated
  using (active);

create policy "Users read their own memberships"
  on public.plan_memberships for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users read their own pool events"
  on public.pool_events for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users read their own reward entries"
  on public.reward_entries for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users read their own chain transactions"
  on public.chain_transactions for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users read their own withdrawal requests"
  on public.withdrawal_requests for select to authenticated
  using ((select auth.uid()) = user_id);

revoke insert, update, delete on public.profiles from anon, authenticated;
revoke insert, update, delete on public.plan_catalog from anon, authenticated;
revoke insert, update, delete on public.plan_memberships from anon, authenticated;
revoke insert, update, delete on public.pool_events from anon, authenticated;
revoke insert, update, delete on public.reward_entries from anon, authenticated;
revoke insert, update, delete on public.chain_transactions from anon, authenticated;
revoke insert, update, delete on public.withdrawal_requests from anon, authenticated;

grant select on public.plan_catalog to anon, authenticated;
grant select on public.profiles, public.plan_memberships, public.pool_events,
  public.reward_entries, public.chain_transactions, public.withdrawal_requests
  to authenticated;
