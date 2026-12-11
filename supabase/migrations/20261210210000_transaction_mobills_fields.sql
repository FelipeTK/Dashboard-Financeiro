-- Campos estilo Mobills: ignorar, fixa e série de recorrência.
-- status cleared/pending continua representando "foi recebida/paga".

alter table public.transactions
  add column if not exists is_ignored boolean not null default false,
  add column if not exists is_fixed boolean not null default false,
  add column if not exists recurrence_group_id uuid,
  add column if not exists recurrence_index integer,
  add column if not exists recurrence_count integer,
  add column if not exists recurrence_frequency text
    check (
      recurrence_frequency is null
      or recurrence_frequency in ('weekly', 'monthly', 'bimonthly', 'quarterly', 'semiannual', 'yearly')
    );

create index if not exists transactions_recurrence_group_idx
  on public.transactions (user_id, recurrence_group_id)
  where recurrence_group_id is not null;

create index if not exists transactions_ignored_idx
  on public.transactions (user_id, is_ignored)
  where is_ignored = true;

-- Saldo computado: só lançamentos confirmados e não ignorados.
create or replace view public.v_account_balances
with (security_invoker = true)
as
select
  a.id,
  a.user_id,
  a.name,
  a.type,
  a.color,
  a.balance
    + coalesce(
      sum(
        case
          when t.type = 'income'
            and t.status = 'cleared'
            and coalesce(t.is_ignored, false) = false
          then t.amount
          else 0
        end
      ),
      0
    )
    - coalesce(
      sum(
        case
          when t.type = 'expense'
            and t.status = 'cleared'
            and coalesce(t.is_ignored, false) = false
          then t.amount
          else 0
        end
      ),
      0
    )
    as computed_balance
from public.accounts a
left join public.transactions t on t.account_id = a.id
where a.is_archived = false
group by a.id;
