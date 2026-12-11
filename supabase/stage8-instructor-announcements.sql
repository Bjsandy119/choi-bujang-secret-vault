-- Stage 8 storage only. Do not seed class_instructors: trusted instructor
-- assignments must be added through an authorized administrative process.
create table if not exists public.class_instructors (
  class_id text not null,
  instructor_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (class_id, instructor_id)
);

create table if not exists public.instructor_announcements (
  id text primary key default gen_random_uuid()::text,
  class_id text not null,
  title text not null check (char_length(title) between 1 and 200),
  content text not null check (char_length(content) between 1 and 10000),
  created_at timestamptz not null default now()
);

alter table public.class_instructors enable row level security;
alter table public.instructor_announcements enable row level security;
revoke all on public.class_instructors, public.instructor_announcements from anon, authenticated;
grant all on public.class_instructors, public.instructor_announcements to service_role;
