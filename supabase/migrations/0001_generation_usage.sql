-- Counts AI miniatures per device per month, so free use stays within budget.
-- Only the server function (service role) can touch this table.

create table if not exists public.generation_usage (
  device_id text not null,
  month text not null,              -- e.g. '2026-12'
  count integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (device_id, month)
);

alter table public.generation_usage enable row level security;
-- No policies on purpose: the app itself can never read or write this table.

-- Atomically adds one generation if the device and the whole app are under their monthly limits.
create or replace function public.claim_generation(p_device text, p_month text, p_device_limit int, p_global_limit int)
returns table (allowed boolean, used int, device_limit int)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_used int;
  v_total int;
begin
  select coalesce(sum(count), 0) into v_total from generation_usage where month = p_month;
  if v_total >= p_global_limit then
    select coalesce(max(count), 0) into v_used from generation_usage where device_id = p_device and month = p_month;
    return query select false, v_used, p_device_limit;
    return;
  end if;

  insert into generation_usage (device_id, month, count)
  values (p_device, p_month, 0)
  on conflict (device_id, month) do nothing;

  update generation_usage
     set count = count + 1, updated_at = now()
   where device_id = p_device and month = p_month and count < p_device_limit
  returning count into v_used;

  if v_used is null then
    select count into v_used from generation_usage where device_id = p_device and month = p_month;
    return query select false, v_used, p_device_limit;
  else
    return query select true, v_used, p_device_limit;
  end if;
end;
$$;

-- Gives back a credit when the AI provider failed, so users aren't charged for errors.
create or replace function public.refund_generation(p_device text, p_month text)
returns void
language sql
security definer
set search_path = public
as $$
  update generation_usage set count = greatest(count - 1, 0), updated_at = now()
   where device_id = p_device and month = p_month;
$$;

revoke all on function public.claim_generation(text, text, int, int) from public, anon, authenticated;
revoke all on function public.refund_generation(text, text) from public, anon, authenticated;
