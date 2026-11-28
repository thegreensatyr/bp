-- Real Founding Member spot counter (cap 50).
-- Source of truth: profiles rows the Stripe webhook marked as paid Founding Members.
-- Owner/test accounts go in founding_count_exclusions so they don't use up a spot.
-- Refunds: stripe-webhook sets subscription_status = 'canceled' on a full Founding refund,
-- which frees the spot (profiles' status check has no 'refunded' value).

create table if not exists public.founding_count_exclusions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  note    text,
  added_at timestamptz not null default now()
);
alter table public.founding_count_exclusions enable row level security;
-- No policies on purpose: only the service role / SQL editor can change it.
revoke all on table public.founding_count_exclusions from anon, authenticated;

create or replace function public.founding_spots()
returns json
language sql
stable
security definer
set search_path = public
as $$
  with c as (
    select count(*)::int as taken
    from public.profiles p
    where p.subscription_tier = 'founding_member'
      and p.paid_at is not null
      and coalesce(p.subscription_status, '') <> 'canceled'
      and not exists (select 1 from public.founding_count_exclusions e where e.user_id = p.id)
  )
  select json_build_object('cap', 50, 'taken', c.taken, 'left', greatest(50 - c.taken, 0))
  from c;
$$;

-- Public read of the three numbers only (no rows, no emails).
revoke all on function public.founding_spots() from public;
grant execute on function public.founding_spots() to anon, authenticated, service_role;
