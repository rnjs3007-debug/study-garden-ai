begin;
create table public.focus_sessions (
 id uuid primary key,
 student_id uuid not null references public.account_access(user_id) on delete restrict,
 plan_id uuid references public.study_plans(id) on delete restrict,
 status text not null check(status in ('running','paused','ended')),
 elapsed_seconds integer not null default 0 check(elapsed_seconds between 0 and 14400),
 running_since timestamptz,
 started_at timestamptz not null default now(),
 ended_at timestamptz,
 check ((status='running') = (running_since is not null)),
 check ((status='ended') = (ended_at is not null))
);
create unique index focus_one_open on public.focus_sessions(student_id) where status<>'ended';
create index focus_student_time on public.focus_sessions(student_id,started_at desc);
alter table public.focus_sessions enable row level security;
revoke all on public.focus_sessions from public,anon,authenticated;
grant select on public.focus_sessions to authenticated;
create policy focus_read_self on public.focus_sessions for select to authenticated using(
 student_id=(select auth.uid()) and exists(select 1 from public.account_access a where a.user_id=(select auth.uid()) and a.role='student' and a.account_status='active')
);
create table private.garden_presence (
 student_id uuid primary key references public.account_access(user_id) on delete restrict,
 visible boolean not null default false,
 last_seen timestamptz not null default now()
);
alter table private.garden_presence enable row level security;
revoke all on private.garden_presence from public,anon,authenticated;

-- No client-supplied duration or identity. Per-student transaction lock serializes tabs/retries.
create function public.garden_command(p_command text, p_session uuid default null, p_plan uuid default null, p_visible boolean default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); t timestamptz:=clock_timestamp(); s public.focus_sessions; n integer; total bigint; sharing boolean;
begin
 if uid is null or not exists(select 1 from public.account_access where user_id=uid and role='student' and account_status='active') then
  raise exception 'Active student required' using errcode='42501';
 end if;
 if p_command is null or p_command not in ('status','start','pause','resume','end','presence') then raise exception 'Invalid command' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended(uid::text,721));
 t:=clock_timestamp();
 select * into s from public.focus_sessions where student_id=uid and status<>'ended' for update;
 if p_command='start' then
  if p_session is null then raise exception 'Session id required' using errcode='22023'; end if;
  if exists(select 1 from public.focus_sessions where id=p_session and student_id=uid) then
   null; -- repeated start never creates another session, even after it ended
  elsif s.id is not null then raise exception 'A session is already open' using errcode='22023';
  else
   if p_plan is not null and not exists(select 1 from public.study_plans where id=p_plan and student_id=uid and archived_at is null) then raise exception 'Plan unavailable' using errcode='42501'; end if;
   insert into public.focus_sessions(id,student_id,plan_id,status,running_since,started_at) values(p_session,uid,p_plan,'running',t,t);
  end if;
 elsif p_command in ('pause','resume','end') then
  if p_session is null or not exists(select 1 from public.focus_sessions where id=p_session and student_id=uid) then raise exception 'Session unavailable' using errcode='42501'; end if;
  if s.id is not null and s.id=p_session then
   if s.status='running' and p_command in ('pause','end') then
    s.elapsed_seconds:=least(14400,s.elapsed_seconds+greatest(0,floor(extract(epoch from(t-s.running_since)))::integer));
   end if;
   if p_command='end' then
    update public.focus_sessions set status='ended',elapsed_seconds=s.elapsed_seconds,running_since=null,ended_at=t where id=s.id;
   elsif p_command='pause' and s.status='running' then
    update public.focus_sessions set status='paused',elapsed_seconds=s.elapsed_seconds,running_since=null where id=s.id;
   elsif p_command='resume' and s.status='paused' then
    if s.elapsed_seconds>=14400 then raise exception 'Finish this session first' using errcode='22023'; end if;
    update public.focus_sessions set status='running',running_since=t where id=s.id;
   end if;
  end if; -- old ended session mutations are idempotent and never mutate a newer session
 end if;
 if p_visible is not null and p_command='presence' then
  insert into private.garden_presence(student_id,visible,last_seen) values(uid,p_visible,t)
   on conflict(student_id) do update set visible=excluded.visible,last_seen=excluded.last_seen;
 end if;
 select * into s from public.focus_sessions where student_id=uid and status<>'ended';
 if s.status='running' and p_command in ('presence','start','resume') then
  update private.garden_presence set last_seen=t where student_id=uid and visible;
 end if;
 select coalesce(sum(elapsed_seconds),0) into total from public.focus_sessions where student_id=uid and status='ended';
 select coalesce((select visible from private.garden_presence where student_id=uid),false) into sharing;
 select count(*) into n from private.garden_presence p
 join public.account_access a on a.user_id=p.student_id and a.role='student' and a.account_status='active'
 join public.focus_sessions f on f.student_id=p.student_id and f.status='running'
 where p.visible and p.last_seen>t-interval '150 seconds' and f.elapsed_seconds+extract(epoch from(t-f.running_since))<14400;
 return jsonb_build_object('session',case when s.id is null then null else to_jsonb(s) end,'totalSeconds',total,'presentCount',n,'sharing',sharing,'serverNow',t);
end;
$$;
revoke all on function public.garden_command(text,uuid,uuid,boolean) from public,anon;
grant execute on function public.garden_command(text,uuid,uuid,boolean) to authenticated;
commit;
