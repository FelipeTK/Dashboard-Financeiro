-- Conta padrão "Carteira" no signup + backfill para usuários existentes

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'avatar_url'
  );

  insert into public.accounts (user_id, name, type, balance, color)
  values (new.id, 'Carteira', 'cash', 0, '#5a6a84');

  insert into public.categories (user_id, name, type, icon, color, monthly_budget) values
    (new.id, 'Salário', 'income', 'Briefcase', '#4ade80', null),
    (new.id, 'Freelance', 'income', 'Laptop', '#34d399', null),
    (new.id, 'Investimentos', 'income', 'TrendingUp', '#22d3ee', null),
    (new.id, 'Alimentação', 'expense', 'Utensils', '#fb7185', 1200),
    (new.id, 'Moradia', 'expense', 'Home', '#60a5fa', 2500),
    (new.id, 'Transporte', 'expense', 'Car', '#fbbf24', 600),
    (new.id, 'Lazer', 'expense', 'Sparkles', '#a78bfa', 400),
    (new.id, 'Saúde', 'expense', 'HeartPulse', '#f472b6', 350),
    (new.id, 'Assinaturas', 'expense', 'Repeat', '#38bdf8', 180),
    (new.id, 'Educação', 'expense', 'GraduationCap', '#818cf8', 300),
    (new.id, 'Outros', 'expense', 'MoreHorizontal', '#94a3b8', null);

  return new;
end;
$$;

insert into public.accounts (user_id, name, type, balance, color)
select p.id, 'Carteira', 'cash', 0, '#5a6a84'
from public.profiles p
where not exists (
  select 1
  from public.accounts a
  where a.user_id = p.id
    and a.name = 'Carteira'
    and a.is_archived = false
);
