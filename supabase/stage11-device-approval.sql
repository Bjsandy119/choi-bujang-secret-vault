-- Stage 11: server-only device approval requests. Fingerprints are HMACs of request headers, not browser-stored keys.
create table if not exists public.device_approvals (
  request_id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  fingerprint_hash text not null check (fingerprint_hash ~ '^[0-9a-f]{64}$'),
  status text not null default 'pending' check (status in ('pending', 'approved', 'denied')),
  requested_at timestamptz not null default now(),
  approved_at timestamptz,
  constraint device_approvals_user_fingerprint_unique unique (user_id, fingerprint_hash),
  constraint device_approvals_approved_time_check check ((status = 'approved') = (approved_at is not null))
);
create index if not exists device_approvals_pending_idx on public.device_approvals (status, requested_at);
alter table public.device_approvals enable row level security;
revoke all on table public.device_approvals from public, anon, authenticated;
grant select, insert, update, delete on table public.device_approvals to service_role;

create or replace function public.approve_device_request(p_request_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare changed integer;
begin
  update public.device_approvals set status = 'approved', approved_at = now()
    where request_id = p_request_id and status = 'pending';
  get diagnostics changed = row_count;
  return changed = 1;
end;
$$;
revoke all on function public.approve_device_request(uuid) from public, anon, authenticated;
grant execute on function public.approve_device_request(uuid) to service_role;
