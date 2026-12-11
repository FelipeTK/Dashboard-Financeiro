-- Campos extras de imóvel + tipo documentação nos grupos de pagamento

alter table public.asset_properties
  add column if not exists country text default 'Brasil',
  add column if not exists neighborhood text,
  add column if not exists street_number text,
  add column if not exists documentation_amount numeric(14, 2) default 0,
  add column if not exists down_payment_installments integer,
  add column if not exists documentation_installments integer,
  add column if not exists financing_installments integer,
  add column if not exists financing_installment_value numeric(14, 2),
  add column if not exists first_installment_date date;

alter table public.asset_payment_groups
  drop constraint if exists asset_payment_groups_kind_check;

alter table public.asset_payment_groups
  add constraint asset_payment_groups_kind_check
  check (
    kind in (
      'entrada',
      'mensal',
      'intermediaria',
      'anual',
      'financiamento',
      'documentacao',
      'extraordinario',
      'parcelas',
      'outro'
    )
  );
