-- 自由貯金への手動追加（ボーナスなど）
-- - 貯金への追加は type = 'income' かつ funding = 'savings' の取引として記録する
--   funding は「どの財布から払ったか／どの財布に入れたか」を表す
-- - savings_balance() に貯金への追加を足す

-- ---------------------------------------------------------------------------
-- transactions.funding: 貯金に使えるのは支出（払う）と収入（追加する）
-- ---------------------------------------------------------------------------
alter table public.transactions
  drop constraint transactions_savings_only_expense,
  add constraint transactions_savings_expense_or_income
    check (funding = 'budget' or type in ('expense', 'income'));

-- ---------------------------------------------------------------------------
-- 自由貯金の残高
-- 終わった期間の余りの合計 + 貯金への追加の合計 − 貯金から払った支出の合計
-- ---------------------------------------------------------------------------
create or replace function public.savings_balance(p_household_id uuid)
returns integer
language sql
stable
security invoker
set search_path = ''
as $$
  with bounds as (
    select
      date_trunc('week', today)::date as this_week,
      date_trunc('month', today)::date as this_month
    from (select (now() at time zone 'Asia/Tokyo')::date as today) t
  ),
  -- 最初の週予算から今週まで。今週も月の判定に使う
  weeks as (
    select
      w::date as week_start,
      (select b.amount from public.budgets b
       where b.household_id = p_household_id
         and b.period = 'week'
         and b.effective_from <= w::date
       order by b.effective_from desc
       limit 1) as budget
    from bounds,
      generate_series(
        (select min(b.effective_from) from public.budgets b
         where b.household_id = p_household_id and b.period = 'week')::timestamp,
        this_week::timestamp,
        interval '1 week'
      ) as w
  ),
  months as (
    select
      m::date as month_start,
      (m + interval '1 month' - interval '1 day')::date as month_end,
      (select b.amount from public.budgets b
       where b.household_id = p_household_id
         and b.period = 'month'
         and b.effective_from <= m::date
       order by b.effective_from desc
       limit 1) as budget
    from bounds,
      generate_series(
        (select min(b.effective_from) from public.budgets b
         where b.household_id = p_household_id and b.period = 'month')::timestamp,
        (this_month - interval '1 month')::timestamp,
        interval '1 month'
      ) as m
  ),
  periods as (
    select w.week_start as starts_on, w.week_start + 6 as ends_on, w.budget
    from weeks w, bounds
    where w.budget is not null and w.week_start < bounds.this_week
    union all
    select m.month_start, m.month_end, m.budget
    from months m
    where m.budget is not null
      and not exists (
        select 1 from weeks w
        where w.budget is not null
          and w.week_start <= m.month_end
          and w.week_start + 6 >= m.month_start
      )
  )
  select (
    coalesce((
      select sum(
        p.budget - coalesce((
          select sum(t.amount) from public.transactions t
          where t.household_id = p_household_id
            and t.type = 'expense'
            and t.funding = 'budget'
            and t.occurred_on between p.starts_on and p.ends_on
        ), 0)
      )
      from periods p
    ), 0)
    + coalesce((
      select sum(case t.type when 'income' then t.amount else -t.amount end)
      from public.transactions t
      where t.household_id = p_household_id
        and t.funding = 'savings'
    ), 0)
  )::integer;
$$;

revoke all on function public.savings_balance(uuid) from public, anon;
grant execute on function public.savings_balance(uuid) to authenticated;
