-- Remove carteiras duplicadas e impede nomes duplicados por usuário

do $$
declare
  rec record;
  keep_id uuid;
  extras uuid[];
  merged numeric(14, 2);
begin
  for rec in
    select user_id
    from public.accounts
    where name = 'Carteira' and is_archived = false
    group by user_id
    having count(*) > 1
  loop
    select id into keep_id
    from public.accounts
    where user_id = rec.user_id
      and name = 'Carteira'
      and is_archived = false
    order by created_at asc
    limit 1;

    select array_agg(id), coalesce(sum(balance), 0)
      into extras, merged
    from public.accounts
    where user_id = rec.user_id
      and name = 'Carteira'
      and is_archived = false
      and id <> keep_id;

    if extras is not null then
      update public.transactions
      set account_id = keep_id
      where account_id = any (extras);

      delete from public.accounts where id = any (extras);
    end if;

    update public.accounts
    set balance = merged
    where id = keep_id;
  end loop;
end $$;

create unique index if not exists accounts_user_name_active_uidx
  on public.accounts (user_id, lower(name))
  where is_archived = false;
