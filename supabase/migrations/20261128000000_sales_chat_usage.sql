-- Daily counters for the public sales chat (supabase/functions/sales-chat).
-- Holds no chat text and no raw IPs: bucket is sha256(day|ip), truncated.
create table if not exists public.sales_chat_usage (
  day    date not null,
  bucket text not null,
  hits   integer not null default 0,
  primary key (day, bucket)
);

alter table public.sales_chat_usage enable row level security;
-- No policies on purpose: only the service role (edge function) touches it.

create or replace function public.sales_chat_take(p_bucket text, p_bucket_cap integer, p_day_cap integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_day date := (now() at time zone 'utc')::date;
  v_all integer;
  v_one integer;
begin
  insert into public.sales_chat_usage as u (day, bucket, hits)
  values (v_day, p_bucket, 1)
  on conflict (day, bucket) do update set hits = u.hits + 1
  returning hits into v_one;

  if v_one > p_bucket_cap then
    return false;
  end if;

  insert into public.sales_chat_usage as u (day, bucket, hits)
  values (v_day, '__all__', 1)
  on conflict (day, bucket) do update set hits = u.hits + 1
  returning hits into v_all;

  if v_all > p_day_cap then
    return false;
  end if;

  -- Housekeeping: keep a week of counters at most.
  delete from public.sales_chat_usage where day < v_day - 7;
  return true;
end;
$$;

revoke all on function public.sales_chat_take(text, integer, integer) from public, anon, authenticated;
grant execute on function public.sales_chat_take(text, integer, integer) to service_role;
revoke all on table public.sales_chat_usage from anon, authenticated;
