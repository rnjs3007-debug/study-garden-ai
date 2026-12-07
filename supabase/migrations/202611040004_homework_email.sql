-- Teacher email registration replaces connection-code/approval UX.
begin;
create table public.homework_email_registrations (
 id uuid primary key default gen_random_uuid(),
 teacher_id uuid not null references public.account_access(user_id) on delete restrict,
 email text not null check(email=lower(btrim(email)) and char_length(email) between 3 and 254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
 student_label text not null check(char_length(btrim(student_label)) between 1 and 40),
 teacher_label text not null check(char_length(btrim(teacher_label)) between 1 and 40),
 status text not null default 'waiting' check(status in ('waiting','linked','cancelled')),
 link_id uuid references public.homework_links(id) on delete restrict,
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default (now()+interval '30 days'),
 unique(teacher_id,email)
);
alter table public.homework_email_registrations enable row level security;
revoke all on public.homework_email_registrations from public,anon,authenticated;
grant select on public.homework_email_registrations to authenticated;
create policy homework_email_read on public.homework_email_registrations for select to authenticated using (
 teacher_id=(select auth.uid()) and private.homework_role((select auth.uid()),'teacher')
);
create index homework_email_waiting on public.homework_email_registrations(email) where status='waiting';

-- Called only by trusted triggers/RPCs. No user-editable metadata is consulted.
create function private.attach_homework_email(p_student uuid) returns void
language plpgsql security definer set search_path='' as $$
declare v_email text; r public.homework_email_registrations; v_link uuid;
begin
 select lower(btrim(u.email)) into v_email from auth.users u join public.account_access a on a.user_id=u.id
 where u.id=p_student and u.email_confirmed_at is not null and a.role='student' and a.account_status='active';
 if v_email is null then return; end if;
 perform pg_advisory_xact_lock(hashtextextended(v_email,724));
 for r in select * from public.homework_email_registrations
   where email=v_email and status='waiting' and expires_at>statement_timestamp() order by id for update
 loop
   if not private.homework_role(r.teacher_id,'teacher') or r.teacher_id=p_student then continue; end if;
   select id into v_link from public.homework_links where teacher_id=r.teacher_id and student_id=p_student and status in ('active','pending') for update;
   if v_link is null then
     insert into public.homework_links(teacher_id,student_id,teacher_label,student_label,status)
     values(r.teacher_id,p_student,r.teacher_label,r.student_label,'active') returning id into v_link;
   else
     update public.homework_links set status='active',teacher_label=case when status='pending' then r.teacher_label else teacher_label end,student_label=case when status='pending' then r.student_label else student_label end,changed_at=now() where id=v_link;
   end if;
   update public.homework_email_registrations set status='linked',link_id=v_link where id=r.id;
 end loop;
end; $$;
revoke all on function private.attach_homework_email(uuid) from public,anon,authenticated,supabase_auth_admin;

create function private.attach_homework_after_auth() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 perform private.attach_homework_email(new.id);
 return new;
end; $$;
revoke all on function private.attach_homework_after_auth() from public,anon,authenticated,supabase_auth_admin;
-- The z-prefix ensures provision_student_after_signup has created account_access first.
create trigger z_homework_email_after_auth_insert after insert on auth.users for each row execute function private.attach_homework_after_auth();
create trigger z_homework_email_after_auth_confirm after update of email,email_confirmed_at on auth.users
 for each row when (new.email_confirmed_at is not null) execute function private.attach_homework_after_auth();

create function public.homework_register_email(p_email text,p_student_label text,p_teacher_label text) returns text
language plpgsql security definer set search_path='' as $$
declare v_email text:=lower(btrim(p_email)); v_student uuid; v_id uuid; v_status text;
begin
 if not private.homework_role(auth.uid(),'teacher') then raise exception 'not allowed' using errcode='42501'; end if;
 if v_email is null or char_length(v_email) not between 3 and 254 or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
 or p_student_label is null or char_length(btrim(p_student_label)) not between 1 and 40
 or p_teacher_label is null or char_length(btrim(p_teacher_label)) not between 1 and 40 then raise exception 'invalid input'; end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,722));
 perform pg_advisory_xact_lock(hashtextextended(v_email,724));
 if exists(select 1 from auth.users where id=auth.uid() and lower(btrim(email))=v_email) then raise exception 'invalid input'; end if;
 if not exists(select 1 from public.homework_email_registrations where teacher_id=auth.uid() and email=v_email)
 and (select count(*) from public.homework_email_registrations where teacher_id=auth.uid())>=100 then raise exception 'registration limit'; end if;
 insert into public.homework_email_registrations(teacher_id,email,student_label,teacher_label)
 values(auth.uid(),v_email,btrim(p_student_label),btrim(p_teacher_label))
 on conflict(teacher_id,email) do update set student_label=excluded.student_label,teacher_label=excluded.teacher_label,
 status='waiting',link_id=null,expires_at=now()+interval '30 days'
 returning id into v_id;
 select u.id into v_student from auth.users u join public.account_access a on a.user_id=u.id
 where lower(btrim(u.email))=v_email and u.email_confirmed_at is not null and a.role='student' and a.account_status='active';
 if v_student is not null then perform private.attach_homework_email(v_student); end if;
 select status into v_status from public.homework_email_registrations where id=v_id;
 return v_status;
end; $$;
revoke all on function public.homework_register_email(text,text,text) from public,anon,authenticated;
grant execute on function public.homework_register_email(text,text,text) to authenticated;

create function public.homework_cancel_email(p_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare v_email text;
begin
 if not private.homework_role(auth.uid(),'teacher') then raise exception 'not allowed' using errcode='42501'; end if;
 select email into v_email from public.homework_email_registrations where id=p_id and teacher_id=auth.uid();
 if v_email is null then raise exception 'not allowed' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended(v_email,724));
 update public.homework_email_registrations set status='cancelled' where id=p_id and teacher_id=auth.uid() and status='waiting';
 if not found then raise exception 'registration changed'; end if;
end; $$;
revoke all on function public.homework_cancel_email(uuid) from public,anon,authenticated;
grant execute on function public.homework_cancel_email(uuid) to authenticated;

-- Keep the existing signup hook and manual allowance semantics. A cancelled/expired
-- registration never authorizes signup; no manual allowance is overwritten/deleted.
create function private.homework_email_signup_allowed(p_email text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.homework_email_registrations r join public.account_access a on a.user_id=r.teacher_id
 where r.email=p_email and r.status='waiting' and r.expires_at>statement_timestamp() and a.role='teacher' and a.account_status='active');
$$;
revoke all on function private.homework_email_signup_allowed(text) from public,anon,authenticated;
grant execute on function private.homework_email_signup_allowed(text) to supabase_auth_admin;
create or replace function private.before_user_created(event jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare candidate text;
begin
 if jsonb_typeof(event->'user'->'email') is distinct from 'string' then
   return jsonb_build_object('error',jsonb_build_object('http_code',403,'message','Signup is not available. Contact your teacher.'));
 end if;
 candidate:=lower(btrim(event->'user'->>'email'));
 if candidate<>'' and (exists(select 1 from private.signup_allowlist a where a.email=candidate and a.active and a.expires_at>statement_timestamp())
 or private.homework_email_signup_allowed(candidate)) then return '{}'::jsonb; end if;
 return jsonb_build_object('error',jsonb_build_object('http_code',403,'message','Signup is not available. Contact your teacher.'));
end; $$;
revoke all on function private.before_user_created(jsonb) from public,anon,authenticated;
grant execute on function private.before_user_created(jsonb) to supabase_auth_admin;

-- Disable the old code issuance and code exchange APIs as well as UI controls.
revoke all on function public.homework_new_code(),public.homework_request_link(text,text) from public,anon,authenticated;
create or replace function public.homework_link_action(p_id uuid,p_action text,p_label text default '학생') returns void
language plpgsql security definer set search_path='' as $$
declare v public.homework_links;
begin
 select * into v from public.homework_links where id=p_id for update;
 if v.id is null or p_action is distinct from 'revoke' then raise exception 'not allowed' using errcode='42501'; end if;
 if not ((v.student_id=auth.uid() and private.homework_role(auth.uid(),'student'))
 or (v.teacher_id=auth.uid() and private.homework_role(auth.uid(),'teacher'))) then raise exception 'not allowed' using errcode='42501'; end if;
 if v.status not in ('active','pending') then raise exception 'invalid transition'; end if;
 update public.homework_links set status='revoked',changed_at=now() where id=p_id;
 update public.homework_email_registrations set status='cancelled' where link_id=p_id;
end; $$;
revoke all on function public.homework_link_action(uuid,text,text) from public,anon,authenticated;
grant execute on function public.homework_link_action(uuid,text,text) to authenticated;

-- Existing verified teacher/student pending pairs no longer need a second approval.
-- Keep their IDs and all homework history; rejected/revoked pairs are not revived.
update public.homework_links l set status='active',changed_at=now()
where l.status='pending' and private.homework_role(l.teacher_id,'teacher') and private.homework_role(l.student_id,'student')
and exists(select 1 from auth.users u where u.id=l.student_id and u.email_confirmed_at is not null);
commit;
