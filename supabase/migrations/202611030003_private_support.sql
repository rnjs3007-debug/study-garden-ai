-- Review/apply separately. Does not assign admins or alter study_plans permissions.
begin;

create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null default auth.uid() references public.account_access(user_id) on delete restrict,
  category text not null check (category in ('이용 오류', '계정 삭제 요청', '기타')),
  title text not null check (char_length(btrim(title)) between 1 and 100),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  status text not null default '접수' check (status in ('접수', '처리 중', '완료')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index support_tickets_owner_date on public.support_tickets(student_id, created_at desc);
create table public.support_replies (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets(id) on delete restrict,
  admin_id uuid not null default auth.uid() references public.account_access(user_id) on delete restrict,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index support_replies_ticket_date on public.support_replies(ticket_id, created_at);

alter table public.support_tickets enable row level security;
alter table public.support_replies enable row level security;
revoke all on public.support_tickets, public.support_replies from public, anon, authenticated;
grant select on public.support_tickets, public.support_replies to authenticated;
grant insert (category,title,body) on public.support_tickets to authenticated;
grant update (status) on public.support_tickets to authenticated;
grant insert (ticket_id,body) on public.support_replies to authenticated;

create policy support_student_read on public.support_tickets for select to authenticated
using (student_id = (select auth.uid()) and exists (select 1 from public.account_access a where a.user_id = (select auth.uid()) and a.role = 'student' and a.account_status = 'active'));
create policy support_admin_read on public.support_tickets for select to authenticated
using (exists (select 1 from public.account_access a where a.user_id = (select auth.uid()) and a.role = 'admin' and a.account_status = 'active'));
create policy support_student_create on public.support_tickets for insert to authenticated
with check (student_id = (select auth.uid()) and status = '접수' and exists (select 1 from public.account_access a where a.user_id = (select auth.uid()) and a.role = 'student' and a.account_status = 'active'));
create policy support_admin_status on public.support_tickets for update to authenticated
using (exists (select 1 from public.account_access a where a.user_id = (select auth.uid()) and a.role = 'admin' and a.account_status = 'active'))
with check (exists (select 1 from public.account_access a where a.user_id = (select auth.uid()) and a.role = 'admin' and a.account_status = 'active'));
create policy support_reply_read on public.support_replies for select to authenticated
using (
  exists (select 1 from public.account_access a
    where a.user_id = (select auth.uid()) and a.role = 'admin' and a.account_status = 'active')
  or (
    exists (select 1 from public.account_access a
      where a.user_id = (select auth.uid()) and a.role = 'student' and a.account_status = 'active')
    and exists (select 1 from public.support_tickets t
      where t.id = support_replies.ticket_id and t.student_id = (select auth.uid()))
  )
);
create policy support_admin_reply on public.support_replies for insert to authenticated
with check (admin_id = (select auth.uid()) and exists (select 1 from public.account_access a where a.user_id = (select auth.uid()) and a.role = 'admin' and a.account_status = 'active'));

-- Atomic quota counters. A single row update serializes simultaneous requests;
-- COUNT + advisory locks alone can retain an old statement snapshot.
create table private.support_quotas (
  student_id uuid primary key references public.account_access(user_id) on delete restrict,
  day_seoul date not null,
  daily_count integer not null check (daily_count between 0 and 5),
  open_count integer not null check (open_count between 0 and 10)
);
create table private.support_audit (
  id bigint generated always as identity primary key,
  actor_id uuid not null,
  ticket_id uuid not null,
  action text not null check (action in ('reply', 'status')),
  old_status text,
  new_status text,
  created_at timestamptz not null default now()
);
revoke all on private.support_quotas, private.support_audit from public, anon, authenticated;
revoke all on sequence private.support_audit_id_seq from public, anon, authenticated;
alter table private.support_quotas enable row level security;
alter table private.support_audit enable row level security;

create function private.support_ticket_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare affected integer;
begin
  if TG_OP = 'INSERT' then
    insert into private.support_quotas as q (student_id, day_seoul, daily_count, open_count)
    values (new.student_id, (now() at time zone 'Asia/Seoul')::date, 1, 1)
    on conflict (student_id) do update
    set day_seoul = excluded.day_seoul,
        daily_count = case when q.day_seoul = excluded.day_seoul then q.daily_count + 1 else 1 end,
        open_count = q.open_count + 1
    where q.open_count < 10 and (q.day_seoul <> excluded.day_seoul or q.daily_count < 5);
    get diagnostics affected = row_count;
    if affected <> 1 then raise exception 'support_quota_exceeded' using errcode = 'P0001'; end if;
  elsif new.status is distinct from old.status then
    if old.status = '완료' and new.status <> '완료' then
      update private.support_quotas set open_count = open_count + 1 where student_id = new.student_id and open_count < 10;
      get diagnostics affected = row_count;
      if affected <> 1 then raise exception 'support_quota_exceeded' using errcode = 'P0001'; end if;
    elsif old.status <> '완료' and new.status = '완료' then
      update private.support_quotas set open_count = open_count - 1 where student_id = new.student_id;
    end if;
    insert into private.support_audit(actor_id,ticket_id,action,old_status,new_status)
    values (auth.uid(),new.id,'status',old.status,new.status);
  end if;
  new.updated_at = now();
  return new;
end;
$$;
revoke all on function private.support_ticket_guard() from public, anon, authenticated;
create trigger support_ticket_guard before insert or update on public.support_tickets
for each row execute function private.support_ticket_guard();

create function private.support_reply_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.support_audit(actor_id,ticket_id,action) values (auth.uid(),new.ticket_id,'reply');
  return new;
end;
$$;
revoke all on function private.support_reply_audit() from public, anon, authenticated;
create trigger support_reply_audit after insert on public.support_replies
for each row execute function private.support_reply_audit();

commit;
