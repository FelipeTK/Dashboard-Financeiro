-- Precificação imobiliária flexível: metadados de cronograma, ajustes e status parcial

-- ---------------------------------------------------------------------------
-- asset_payment_groups — configuração do cronograma
-- ---------------------------------------------------------------------------

alter table public.asset_payment_groups
  add column if not exists original_amount numeric(14, 2) not null default 0,
  add column if not exists paid_amount numeric(14, 2) not null default 0,
  add column if not exists interest_rate numeric(10, 6),
  add column if not exists interest_period text
    check (interest_period is null or interest_period in ('mensal', 'anual')),
  add column if not exists interest_type text
    check (interest_type is null or interest_type in ('simples', 'composto')),
  add column if not exists correction_index text
    check (
      correction_index is null
      or correction_index in ('nenhum', 'incc', 'ipca', 'igpm', 'outro')
    ),
  add column if not exists correction_label text,
  add column if not exists correction_start_date date,
  add column if not exists amortization_method text
    check (
      amortization_method is null
      or amortization_method in ('fixas', 'price', 'sac', 'personalizado')
    ),
  add column if not exists calculation_mode text not null default 'manual'
    check (calculation_mode in ('auto', 'manual', 'import')),
  add column if not exists frequency text
    check (
      frequency is null
      or frequency in ('mensal', 'bimestral', 'trimestral', 'semestral', 'anual')
    ),
  add column if not exists installment_count integer,
  add column if not exists first_due_date date,
  add column if not exists last_due_date date,
  add column if not exists category text,
  add column if not exists payment_method text,
  add column if not exists contract_number text,
  add column if not exists contract_date date;

-- ---------------------------------------------------------------------------
-- asset_installments — valores originais vs atualizados + parcial
-- ---------------------------------------------------------------------------

alter table public.asset_installments
  drop constraint if exists asset_installments_status_check;

alter table public.asset_installments
  add constraint asset_installments_status_check
  check (status in ('pendente', 'paga', 'parcial', 'atrasada', 'cancelada'));

alter table public.asset_installments
  add column if not exists interest_amount numeric(14, 2) not null default 0,
  add column if not exists correction_amount numeric(14, 2) not null default 0,
  add column if not exists penalty_amount numeric(14, 2) not null default 0,
  add column if not exists paid_amount numeric(14, 2) not null default 0;

-- ---------------------------------------------------------------------------
-- Histórico de ajustes (correção, juros, edição manual)
-- ---------------------------------------------------------------------------

create table if not exists public.asset_installment_adjustments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  asset_id uuid not null references public.assets (id) on delete cascade,
  installment_id uuid not null references public.asset_installments (id) on delete cascade,
  adjustment_type text not null
    check (adjustment_type in ('correcao', 'juros', 'multa', 'edicao', 'boleto', 'outro')),
  reference_period text,
  previous_amount numeric(14, 2) not null,
  new_amount numeric(14, 2) not null,
  adjustment_date date not null default (timezone('utc', now())::date),
  description text,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists asset_installment_adjustments_installment_idx
  on public.asset_installment_adjustments (installment_id);

alter table public.asset_installment_adjustments enable row level security;
drop policy if exists "asset_installment_adjustments_all_own" on public.asset_installment_adjustments;
create policy "asset_installment_adjustments_all_own" on public.asset_installment_adjustments
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Campos extras em asset_properties (entrada já paga / contrato)
-- ---------------------------------------------------------------------------

alter table public.asset_properties
  add column if not exists down_payment_paid numeric(14, 2) default 0,
  add column if not exists documentation_paid numeric(14, 2) default 0,
  add column if not exists financing_contract_number text,
  add column if not exists financing_contract_date date,
  add column if not exists financing_interest_rate numeric(10, 6),
  add column if not exists financing_amortization_method text
    check (
      financing_amortization_method is null
      or financing_amortization_method in ('fixas', 'price', 'sac', 'personalizado')
    );
