-- One synthetic B-account memo backup for Stage 10; no memo body is stored in Git.
-- Apply only to the ALEPH Practice Notes project after checking the target ID and hash.
begin;
create table if not exists public.stage10_note_backups (
  public_id uuid primary key check (public_id = '8fdabdc3-a722-439b-98c0-2563afa7244f'),
  owner_id uuid not null,
  title text not null,
  content text not null,
  content_sha256 text not null check (content_sha256 ~ '^[0-9a-f]{64}$'),
  backup_version smallint not null default 1 check (backup_version = 1),
  backed_up_at timestamptz not null default now()
);
alter table public.stage10_note_backups enable row level security;
revoke all on table public.stage10_note_backups from public, anon, authenticated;
grant select, insert, update, delete on table public.stage10_note_backups to service_role;
insert into public.stage10_note_backups (public_id, owner_id, title, content, content_sha256)
select n.public_id, n.owner_id, n.title, n.content, encode(digest(n.content, 'sha256'), 'hex')
from public.notes as n
where n.public_id = '8fdabdc3-a722-439b-98c0-2563afa7244f'
  and encode(digest(n.content, 'sha256'), 'hex') = '501202de332b43a6474a830a742553eacd0f5ccb5cb90fa98d44485fc519d1b3'
on conflict (public_id) do nothing;
do $$
begin
  if not exists (
    select 1
    from public.stage10_note_backups as b
    join public.notes as n on n.public_id = b.public_id and n.owner_id = b.owner_id
    where b.public_id = '8fdabdc3-a722-439b-98c0-2563afa7244f'
      and b.content_sha256 = '501202de332b43a6474a830a742553eacd0f5ccb5cb90fa98d44485fc519d1b3'
      and encode(digest(b.content, 'sha256'), 'hex') = b.content_sha256
      and encode(digest(n.content, 'sha256'), 'hex') = b.content_sha256
  ) then
    raise exception 'STAGE10_BACKUP_ID_OWNER_HASH_VERIFICATION_FAILED';
  end if;
end;
$$;
comment on table public.stage10_note_backups is 'Private, service-role-only verified backup of one synthetic Stage 10 test memo.';
commit;
