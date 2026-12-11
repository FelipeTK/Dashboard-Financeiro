-- Planejamento (objetivos) + Patrimônio (bens, parcelas, arquivos)

-- ---------------------------------------------------------------------------
-- Extensão de goals → objetivos financeiros
-- ---------------------------------------------------------------------------

alter table public.goals
  add column if not exists description text,
  add column if not exists category text not null default 'outro',
  add column if not exists priority text not null default 'media'
    check (priority in ('baixa', 'media', 'alta')),
  add column if not exists status text not null default 'nao_iniciado'
    check (status in ('nao_iniciado', 'em_andamento', 'concluido', 'pausado')),
  add column if not exists cover_image_url text,
  add column if not exists notes text,
  add column if not exists related_asset_id uuid;

update public.goals
set status = case when is_completed then 'concluido' else 'em_andamento' end
where status = 'nao_iniciado' and (current_amount > 0 or is_completed);

create table if not exists public.goal_contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  goal_id uuid not null references public.goals (id) on delete cascade,
  amount numeric(14, 2) not null check (amount > 0),
  kind text not null check (kind in ('deposit', 'withdrawal')),
  occurred_on date not null default (timezone('utc', now())::date),
  note text,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists goal_contributions_user_id_idx on public.goal_contributions (user_id);
create index if not exists goal_contributions_goal_id_idx on public.goal_contributions (goal_id);

alter table public.goal_contributions enable row level security;

drop policy if exists "goal_contributions_all_own" on public.goal_contributions;
create policy "goal_contributions_all_own" on public.goal_contributions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Assets (patrimônio unificado)
-- ---------------------------------------------------------------------------

create table if not exists public.assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('property', 'vehicle', 'household', 'other')),
  name text not null,
  description text,
  status text not null default 'ativo',
  acquisition_date date,
  acquisition_value numeric(14, 2) not null default 0 check (acquisition_value >= 0),
  market_value numeric(14, 2) not null default 0 check (market_value >= 0),
  cover_image_url text,
  notes text,
  related_goal_id uuid references public.goals (id) on delete set null,
  is_archived boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists assets_user_id_idx on public.assets (user_id);
create index if not exists assets_kind_idx on public.assets (user_id, kind);

drop trigger if exists assets_set_updated_at on public.assets;
create trigger assets_set_updated_at
before update on public.assets
for each row execute function public.set_updated_at();

alter table public.assets enable row level security;
drop policy if exists "assets_all_own" on public.assets;
create policy "assets_all_own" on public.assets
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- FK tardia goals.related_asset_id → assets
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'goals_related_asset_id_fkey'
  ) then
    alter table public.goals
      add constraint goals_related_asset_id_fkey
      foreign key (related_asset_id) references public.assets (id) on delete set null;
  end if;
end $$;

create table if not exists public.asset_properties (
  asset_id uuid primary key references public.assets (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  development_name text,
  property_type text check (property_type in ('apartamento', 'casa', 'terreno', 'sala_comercial', 'outro')),
  builder text,
  address text,
  city text,
  state text,
  zip_code text,
  block text,
  unit text,
  bedrooms smallint,
  bathrooms smallint,
  parking_spots smallint,
  built_area numeric(12, 2),
  private_area numeric(12, 2),
  expected_delivery_date date,
  actual_delivery_date date,
  down_payment numeric(14, 2) default 0,
  fgts_amount numeric(14, 2) default 0,
  financed_amount numeric(14, 2) default 0,
  paid_to_builder numeric(14, 2) default 0,
  financial_institution text,
  acquisition_mode text check (acquisition_mode in ('avista', 'parcelado', 'financiamento_bancario', 'financiamento_construtora'))
);

alter table public.asset_properties enable row level security;
drop policy if exists "asset_properties_all_own" on public.asset_properties;
create policy "asset_properties_all_own" on public.asset_properties
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.asset_vehicles (
  asset_id uuid primary key references public.assets (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  brand text,
  model text,
  version text,
  manufacture_year integer,
  model_year integer,
  color text,
  plate text,
  mileage integer,
  chassis text,
  down_payment numeric(14, 2) default 0,
  financed_amount numeric(14, 2) default 0,
  financial_institution text,
  installment_count integer,
  installment_value numeric(14, 2),
  first_due_date date,
  expected_payoff_date date
);

alter table public.asset_vehicles enable row level security;
drop policy if exists "asset_vehicles_all_own" on public.asset_vehicles;
create policy "asset_vehicles_all_own" on public.asset_vehicles
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.asset_household_items (
  asset_id uuid primary key references public.assets (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  category text,
  brand text,
  model text,
  location text,
  condition text,
  serial_number text,
  warranty_until date
);

alter table public.asset_household_items enable row level security;
drop policy if exists "asset_household_items_all_own" on public.asset_household_items;
create policy "asset_household_items_all_own" on public.asset_household_items
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.asset_other_items (
  asset_id uuid primary key references public.assets (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  category text,
  condition text
);

alter table public.asset_other_items enable row level security;
drop policy if exists "asset_other_items_all_own" on public.asset_other_items;
create policy "asset_other_items_all_own" on public.asset_other_items
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Pagamentos (reutilizável entre tipos de bem)
-- ---------------------------------------------------------------------------

create table if not exists public.asset_payment_groups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  asset_id uuid not null references public.assets (id) on delete cascade,
  name text not null,
  kind text not null default 'parcelas'
    check (kind in ('entrada', 'mensal', 'intermediaria', 'anual', 'financiamento', 'extraordinario', 'parcelas', 'outro')),
  institution text,
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists asset_payment_groups_asset_id_idx on public.asset_payment_groups (asset_id);

drop trigger if exists asset_payment_groups_set_updated_at on public.asset_payment_groups;
create trigger asset_payment_groups_set_updated_at
before update on public.asset_payment_groups
for each row execute function public.set_updated_at();

alter table public.asset_payment_groups enable row level security;
drop policy if exists "asset_payment_groups_all_own" on public.asset_payment_groups;
create policy "asset_payment_groups_all_own" on public.asset_payment_groups
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.asset_installments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  asset_id uuid not null references public.assets (id) on delete cascade,
  payment_group_id uuid not null references public.asset_payment_groups (id) on delete cascade,
  description text not null,
  installment_number integer not null default 1,
  original_amount numeric(14, 2) not null check (original_amount >= 0),
  current_amount numeric(14, 2) not null check (current_amount >= 0),
  due_date date not null,
  paid_date date,
  status text not null default 'pendente'
    check (status in ('pendente', 'paga', 'atrasada', 'cancelada')),
  payment_method text,
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists asset_installments_asset_id_idx on public.asset_installments (asset_id);
create index if not exists asset_installments_due_date_idx on public.asset_installments (user_id, due_date);

drop trigger if exists asset_installments_set_updated_at on public.asset_installments;
create trigger asset_installments_set_updated_at
before update on public.asset_installments
for each row execute function public.set_updated_at();

alter table public.asset_installments enable row level security;
drop policy if exists "asset_installments_all_own" on public.asset_installments;
create policy "asset_installments_all_own" on public.asset_installments
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.asset_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  asset_id uuid not null references public.assets (id) on delete cascade,
  payment_group_id uuid references public.asset_payment_groups (id) on delete set null,
  installment_id uuid references public.asset_installments (id) on delete set null,
  amount numeric(14, 2) not null check (amount > 0),
  paid_on date not null default (timezone('utc', now())::date),
  is_extraordinary boolean not null default false,
  payment_method text,
  notes text,
  receipt_path text,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists asset_payments_asset_id_idx on public.asset_payments (asset_id);

alter table public.asset_payments enable row level security;
drop policy if exists "asset_payments_all_own" on public.asset_payments;
create policy "asset_payments_all_own" on public.asset_payments
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Custos, manutenção, mídia e histórico
-- ---------------------------------------------------------------------------

create table if not exists public.asset_expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  asset_id uuid not null references public.assets (id) on delete cascade,
  description text not null,
  category text not null default 'outro',
  amount numeric(14, 2) not null check (amount >= 0),
  occurred_on date not null,
  is_recurring boolean not null default false,
  notes text,
  created_at timestamptz not null default timezone('utc', now())
);

alter table public.asset_expenses enable row level security;
drop policy if exists "asset_expenses_all_own" on public.asset_expenses;
create policy "asset_expenses_all_own" on public.asset_expenses
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.asset_maintenance_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  asset_id uuid not null references public.assets (id) on delete cascade,
  description text not null,
  category text not null default 'outro',
  amount numeric(14, 2) not null default 0 check (amount >= 0),
  occurred_on date not null,
  mileage integer,
  notes text,
  created_at timestamptz not null default timezone('utc', now())
);

alter table public.asset_maintenance_records enable row level security;
drop policy if exists "asset_maintenance_records_all_own" on public.asset_maintenance_records;
create policy "asset_maintenance_records_all_own" on public.asset_maintenance_records
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.asset_images (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  asset_id uuid not null references public.assets (id) on delete cascade,
  storage_path text not null,
  caption text,
  category text not null default 'geral',
  is_cover boolean not null default false,
  created_at timestamptz not null default timezone('utc', now())
);

alter table public.asset_images enable row level security;
drop policy if exists "asset_images_all_own" on public.asset_images;
create policy "asset_images_all_own" on public.asset_images
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.asset_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  asset_id uuid not null references public.assets (id) on delete cascade,
  storage_path text not null,
  file_name text not null,
  mime_type text,
  category text not null default 'outro',
  created_at timestamptz not null default timezone('utc', now())
);

alter table public.asset_documents enable row level security;
drop policy if exists "asset_documents_all_own" on public.asset_documents;
create policy "asset_documents_all_own" on public.asset_documents
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.asset_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  asset_id uuid not null references public.assets (id) on delete cascade,
  event_type text not null,
  title text not null,
  details text,
  occurred_on timestamptz not null default timezone('utc', now())
);

alter table public.asset_history enable row level security;
drop policy if exists "asset_history_all_own" on public.asset_history;
create policy "asset_history_all_own" on public.asset_history
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.asset_valuation_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  asset_id uuid not null references public.assets (id) on delete cascade,
  market_value numeric(14, 2) not null check (market_value >= 0),
  recorded_on date not null default (timezone('utc', now())::date),
  notes text,
  created_at timestamptz not null default timezone('utc', now())
);

alter table public.asset_valuation_history enable row level security;
drop policy if exists "asset_valuation_history_all_own" on public.asset_valuation_history;
create policy "asset_valuation_history_all_own" on public.asset_valuation_history
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Storage privado para patrimônio / capas de objetivos
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('patrimonio', 'patrimonio', false)
on conflict (id) do update set public = excluded.public;

drop policy if exists "patrimonio_owner_select" on storage.objects;
drop policy if exists "patrimonio_owner_insert" on storage.objects;
drop policy if exists "patrimonio_owner_update" on storage.objects;
drop policy if exists "patrimonio_owner_delete" on storage.objects;

create policy "patrimonio_owner_select"
on storage.objects for select
using (
  bucket_id = 'patrimonio'
  and auth.uid()::text = (storage.foldername(name))[1]
);

create policy "patrimonio_owner_insert"
on storage.objects for insert
with check (
  bucket_id = 'patrimonio'
  and auth.uid()::text = (storage.foldername(name))[1]
);

create policy "patrimonio_owner_update"
on storage.objects for update
using (
  bucket_id = 'patrimonio'
  and auth.uid()::text = (storage.foldername(name))[1]
)
with check (
  bucket_id = 'patrimonio'
  and auth.uid()::text = (storage.foldername(name))[1]
);

create policy "patrimonio_owner_delete"
on storage.objects for delete
using (
  bucket_id = 'patrimonio'
  and auth.uid()::text = (storage.foldername(name))[1]
);
