-- Student pilot only. Apply to a fresh development project, never an unreviewed production DB.
begin;

create schema if not exists private;
revoke all on schema private from public;

create table public.account_access (
  user_id uuid primary key references auth.users(id) on delete restrict,
  role text not null default 'student' check (role in ('student', 'teacher', 'admin')),
  account_status text not null default 'active' check (account_status in ('active', 'suspended'))
);
alter table public.account_access enable row level security;
revoke all on public.account_access from anon, authenticated;
grant select on public.account_access to authenticated;
create policy account_read_self on public.account_access for select to authenticated
  using (user_id = (select auth.uid()));

create function private.provision_student() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Never copy role or status from user-editable metadata.
  insert into public.account_access (user_id, role, account_status) values (new.id, 'student', 'active');
  return new;
end;
$$;
revoke all on function private.provision_student() from public, anon, authenticated;
create trigger provision_student_after_signup after insert on auth.users
for each row execute function private.provision_student();

create table public.study_plans (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null default auth.uid() references public.account_access(user_id) on delete restrict,
  subject text not null check (subject in ('국어', '수학', '영어', '사회', '과학', '기타')),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  target_date date not null check (target_date between date '2000-01-01' and date '2100-12-31'),
  minutes integer not null check (minutes between 1 and 1440),
  completed boolean not null default false,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index study_plans_student_date on public.study_plans(student_id, target_date);
alter table public.study_plans enable row level security;
revoke all on public.study_plans from anon, authenticated;
grant select on public.study_plans to authenticated;
-- IDs, ownership, and audit timestamps are not writable through the client API.
grant insert (subject, title, target_date, minutes) on public.study_plans to authenticated;
grant update (subject, title, target_date, minutes, completed, archived_at) on public.study_plans to authenticated;

create policy plans_read_own on public.study_plans for select to authenticated
using (student_id = (select auth.uid()) and exists (
  select 1 from public.account_access a where a.user_id = (select auth.uid()) and a.role = 'student' and a.account_status = 'active'
));
create policy plans_insert_own on public.study_plans for insert to authenticated
with check (student_id = (select auth.uid()) and exists (
  select 1 from public.account_access a where a.user_id = (select auth.uid()) and a.role = 'student' and a.account_status = 'active'
));
create policy plans_update_own on public.study_plans for update to authenticated
using (student_id = (select auth.uid()) and exists (
  select 1 from public.account_access a where a.user_id = (select auth.uid()) and a.role = 'student' and a.account_status = 'active'
))
with check (student_id = (select auth.uid()) and exists (
  select 1 from public.account_access a where a.user_id = (select auth.uid()) and a.role = 'student' and a.account_status = 'active'
));
-- No DELETE policy or grant: the UI archives plans instead of destroying records.
create function private.touch_plan() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
revoke all on function private.touch_plan() from public, anon, authenticated;
create trigger touch_plan_before_update before update on public.study_plans
for each row execute function private.touch_plan();

commit;
