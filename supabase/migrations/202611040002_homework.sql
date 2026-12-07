-- Homework notebook: trusted operator-provisioned teacher role, explicit student consent.
begin;
create table public.homework_links (
 id uuid primary key default gen_random_uuid(),
 teacher_id uuid not null references public.account_access(user_id) on delete restrict,
 student_id uuid not null references public.account_access(user_id) on delete restrict,
 teacher_label text not null check(char_length(btrim(teacher_label)) between 1 and 40),
 student_label text not null default '학생' check(char_length(btrim(student_label)) between 1 and 40),
 status text not null default 'pending' check(status in ('pending','active','rejected','revoked')),
 created_at timestamptz not null default now(), changed_at timestamptz not null default now(),
 check(teacher_id <> student_id)
);
create unique index homework_links_open_pair on public.homework_links(teacher_id,student_id) where status in ('pending','active');
create index homework_links_student on public.homework_links(student_id,status);
create index homework_links_teacher on public.homework_links(teacher_id,status);
create table private.homework_connection_codes (
 student_id uuid primary key references public.account_access(user_id) on delete restrict,
 code_hash bytea not null unique, expires_at timestamptz not null
);
alter table private.homework_connection_codes enable row level security;
revoke all on private.homework_connection_codes from public,anon,authenticated;
create table public.homework_assignments (
 id uuid primary key default gen_random_uuid(),
 link_id uuid not null references public.homework_links(id) on delete restrict,
 title text not null check(char_length(btrim(title)) between 1 and 120),
 detail text not null check(char_length(detail) <= 2000),
 due_date date not null check(due_date between date '2000-01-01' and date '2100-12-31'),
 acknowledged_at timestamptz, completed_at timestamptz,
 progress_version integer not null default 0 check(progress_version >= 0),
 reviewed_version integer, reviewed_at timestamptz,
 feedback text not null default '' check(char_length(feedback) <= 2000),
 archived_at timestamptz, created_at timestamptz not null default now(),
 check(reviewed_version is null or reviewed_version <= progress_version)
);
create index homework_assignments_link_due on public.homework_assignments(link_id,due_date);
create table private.homework_audit (
 id uuid primary key default gen_random_uuid(), actor_id uuid,
 link_id uuid not null, assignment_id uuid, event text not null,
 progress_version integer, created_at timestamptz not null default now()
);
alter table private.homework_audit enable row level security;
revoke all on private.homework_audit from public,anon,authenticated;
create function private.audit_homework() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='homework_links' then
   insert into private.homework_audit(actor_id,link_id,event) values(auth.uid(),new.id,'link:'||new.status);
 else
   insert into private.homework_audit(actor_id,link_id,assignment_id,event,progress_version)
   values(auth.uid(),new.link_id,new.id,case when tg_op='INSERT' then 'assigned' when new.archived_at is distinct from old.archived_at then 'archived' when new.progress_version is distinct from old.progress_version then 'progress' when new.reviewed_at is distinct from old.reviewed_at or new.feedback is distinct from old.feedback then 'review' else 'read' end,new.progress_version);
 end if;
 return new;
end; $$;
revoke all on function private.audit_homework() from public,anon,authenticated;
create trigger audit_homework_links after insert or update on public.homework_links for each row execute function private.audit_homework();
create trigger audit_homework_assignments after insert or update on public.homework_assignments for each row execute function private.audit_homework();
alter table public.homework_links enable row level security;
alter table public.homework_assignments enable row level security;
revoke all on public.homework_links,public.homework_assignments from public,anon,authenticated;
grant select on public.homework_links,public.homework_assignments to authenticated;

create function private.homework_role(p_id uuid,p_role text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.account_access where user_id=p_id and role=p_role and account_status='active');
$$;
revoke all on function private.homework_role(uuid,text) from public,anon,authenticated;
grant usage on schema private to authenticated;
grant execute on function private.homework_role(uuid,text) to authenticated;
create policy homework_links_read on public.homework_links for select to authenticated using (
 (student_id=(select auth.uid()) and private.homework_role((select auth.uid()),'student')) or
 (teacher_id=(select auth.uid()) and status in ('pending','active') and private.homework_role((select auth.uid()),'teacher') and private.homework_role(student_id,'student'))
);
create policy homework_read on public.homework_assignments for select to authenticated using (
 exists(select 1 from public.homework_links l where l.id=link_id and (
 (l.student_id=(select auth.uid()) and private.homework_role((select auth.uid()),'student')) or
 (l.teacher_id=(select auth.uid()) and l.status='active' and private.homework_role((select auth.uid()),'teacher') and private.homework_role(l.student_id,'student'))))
);

create function public.homework_new_code() returns text
language plpgsql security definer set search_path='' as $$
declare v_code text;
begin
 if not private.homework_role(auth.uid(),'student') then raise exception 'not allowed' using errcode='42501'; end if;
 v_code:=replace(gen_random_uuid()::text,'-','') || replace(gen_random_uuid()::text,'-','');
 insert into private.homework_connection_codes(student_id,code_hash,expires_at)
 values(auth.uid(),sha256(convert_to(v_code,'UTF8')),now()+interval '24 hours')
 on conflict(student_id) do update set code_hash=excluded.code_hash,expires_at=excluded.expires_at;
 return v_code;
end; $$;
create function public.homework_request_link(p_code text,p_label text) returns uuid
language plpgsql security definer set search_path='' as $$
declare v_student uuid; v_id uuid;
begin
 if not private.homework_role(auth.uid(),'teacher') then raise exception 'not allowed' using errcode='42501'; end if;
 if p_code is null or p_code !~ '^[a-f0-9]{64}$' or p_label is null or char_length(btrim(p_label)) not between 1 and 40 then raise exception 'invalid input'; end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,722));
 if (select count(*) from public.homework_links where teacher_id=auth.uid() and created_at>now()-interval '1 day')>=30 then raise exception 'request limit'; end if;
 select student_id into v_student from private.homework_connection_codes where code_hash=sha256(convert_to(p_code,'UTF8')) and expires_at>now() for update;
 if v_student is null or not private.homework_role(v_student,'student') then raise exception 'connection unavailable'; end if;
 insert into public.homework_links(teacher_id,student_id,teacher_label) values(auth.uid(),v_student,btrim(p_label)) returning id into v_id;
 delete from private.homework_connection_codes where student_id=v_student;
 return v_id;
end; $$;
create function public.homework_link_action(p_id uuid,p_action text,p_label text default '학생') returns void
language plpgsql security definer set search_path='' as $$
declare v public.homework_links;
begin
 select * into v from public.homework_links where id=p_id for update;
 if v.id is null then raise exception 'not allowed' using errcode='42501'; end if;
 if v.student_id=auth.uid() and private.homework_role(auth.uid(),'student') then
   if p_action='approve' and v.status='pending' and private.homework_role(v.teacher_id,'teacher') then
     if p_label is null or char_length(btrim(p_label)) not between 1 and 40 then raise exception 'invalid label'; end if;
     update public.homework_links set status='active',student_label=btrim(p_label),changed_at=now() where id=p_id;
   elsif p_action='reject' and v.status='pending' then
     update public.homework_links set status='rejected',changed_at=now() where id=p_id;
   elsif p_action='revoke' and v.status='active' then
     update public.homework_links set status='revoked',changed_at=now() where id=p_id;
   else raise exception 'invalid transition'; end if;
 elsif v.teacher_id=auth.uid() and private.homework_role(auth.uid(),'teacher') and p_action='revoke' and v.status in ('pending','active') then
   update public.homework_links set status='revoked',changed_at=now() where id=p_id;
 else raise exception 'not allowed' using errcode='42501'; end if;
end; $$;
create function public.homework_assign(p_link uuid,p_title text,p_detail text,p_due date) returns uuid
language plpgsql security definer set search_path='' as $$
declare v public.homework_links; v_id uuid;
begin
 if not private.homework_role(auth.uid(),'teacher') then raise exception 'not allowed' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,722));
 select * into v from public.homework_links where id=p_link for update;
 if v.id is null or v.teacher_id<>auth.uid() or not private.homework_role(auth.uid(),'teacher') or v.status<>'active' or not private.homework_role(v.student_id,'student') then raise exception 'not allowed' using errcode='42501'; end if;
 if (select count(*) from public.homework_assignments a join public.homework_links l on l.id=a.link_id where l.teacher_id=auth.uid() and a.created_at>now()-interval '1 day')>=200 then raise exception 'assignment limit'; end if;
 insert into public.homework_assignments(link_id,title,detail,due_date) values(p_link,btrim(p_title),p_detail,p_due) returning id into v_id;
 return v_id;
end; $$;
create function public.homework_progress(p_id uuid,p_action text) returns void
language plpgsql security definer set search_path='' as $$
declare v public.homework_links; a public.homework_assignments;
begin
 select l.* into v from public.homework_links l join public.homework_assignments h on h.link_id=l.id where h.id=p_id for update of l;
 if v.id is null or v.student_id<>auth.uid() or not private.homework_role(auth.uid(),'student') or not private.homework_role(v.teacher_id,'teacher') or v.status<>'active' then raise exception 'not allowed' using errcode='42501'; end if;
 select * into a from public.homework_assignments where id=p_id for update;
 if a.archived_at is not null then raise exception 'archived'; end if;
 if p_action='read' then
   update public.homework_assignments set acknowledged_at=coalesce(acknowledged_at,now()) where id=p_id;
 elsif p_action='complete' and a.completed_at is null then
   update public.homework_assignments set acknowledged_at=coalesce(acknowledged_at,now()),completed_at=now(),progress_version=progress_version+1 where id=p_id;
 elsif p_action='undo' and a.completed_at is not null then
   update public.homework_assignments set completed_at=null,progress_version=progress_version+1 where id=p_id;
 elsif p_action not in ('complete','undo') or p_action is null then raise exception 'invalid action';
 end if;
end; $$;
create function public.homework_review(p_id uuid,p_version integer,p_feedback text) returns void
language plpgsql security definer set search_path='' as $$
declare v public.homework_links; a public.homework_assignments;
begin
 select l.* into v from public.homework_links l join public.homework_assignments h on h.link_id=l.id where h.id=p_id for update of l;
 if v.id is null or v.teacher_id<>auth.uid() or not private.homework_role(auth.uid(),'teacher') or not private.homework_role(v.student_id,'student') or v.status<>'active' then raise exception 'not allowed' using errcode='42501'; end if;
 select * into a from public.homework_assignments where id=p_id for update;
 if a.archived_at is not null or a.completed_at is null or p_version is distinct from a.progress_version then raise exception 'progress changed'; end if;
 update public.homework_assignments set reviewed_version=progress_version,reviewed_at=now(),feedback=p_feedback where id=p_id;
end; $$;
create function public.homework_archive(p_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare v public.homework_links;
begin
 select l.* into v from public.homework_links l join public.homework_assignments h on h.link_id=l.id where h.id=p_id for update of l;
 if v.id is null or v.teacher_id<>auth.uid() or not private.homework_role(auth.uid(),'teacher') or not private.homework_role(v.student_id,'student') or v.status<>'active' then raise exception 'not allowed' using errcode='42501'; end if;
 update public.homework_assignments set archived_at=coalesce(archived_at,now()) where id=p_id;
end; $$;
revoke all on function public.homework_new_code(),public.homework_request_link(text,text),public.homework_link_action(uuid,text,text),public.homework_assign(uuid,text,text,date),public.homework_progress(uuid,text),public.homework_review(uuid,integer,text),public.homework_archive(uuid) from public,anon,authenticated;
grant execute on function public.homework_new_code(),public.homework_request_link(text,text),public.homework_link_action(uuid,text,text),public.homework_assign(uuid,text,text,date),public.homework_progress(uuid,text),public.homework_review(uuid,integer,text),public.homework_archive(uuid) to authenticated;
commit;
