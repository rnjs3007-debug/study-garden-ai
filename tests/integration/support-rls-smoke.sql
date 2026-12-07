-- MANUAL, NOT EXECUTED. Requires migration 003 and an explicitly approved
-- development DB SQL session with SET ROLE rights. Auth/RLS simulation, not real JWT.
-- Everything is rolled back. On any error, issue ROLLBACK; do not COMMIT.
begin;
insert into auth.users(id,email) values
 ('f0000000-0000-4000-8000-000000000001','support-a@example.invalid'),
 ('f0000000-0000-4000-8000-000000000002','support-b@example.invalid'),
 ('f0000000-0000-4000-8000-000000000003','support-admin@example.invalid');
update public.account_access set role='admin' where user_id='f0000000-0000-4000-8000-000000000003';
set local role authenticated;
select set_config('request.jwt.claim.sub','f0000000-0000-4000-8000-000000000001',true);
insert into public.study_plans(subject,title,target_date,minutes) values ('기타','support smoke',current_date,5);
insert into public.support_tickets(category,title,body) select '기타','smoke '||n,'synthetic body' from generate_series(1,5) n;
do $$ begin
  if (select count(*) from public.support_tickets) <> 5 then raise exception 'own read failed'; end if;
  begin
    insert into public.support_tickets(category,title,body) values ('기타','sixth','blocked');
    raise exception 'daily limit bypassed' using errcode='XX000';
  exception when sqlstate 'P0001' then null; end;
  update public.support_tickets set status='완료';
  if found then raise exception 'student status mutation'; end if;
  begin
    insert into public.support_replies(ticket_id,body) select id,'forged' from public.support_tickets limit 1;
    raise exception 'student reply allowed' using errcode='XX000';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.support_tickets(student_id,category,title,body) values ('f0000000-0000-4000-8000-000000000002','기타','forged owner','blocked');
    raise exception 'owner column writable' using errcode='XX000';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.support_tickets(status,category,title,body) values ('완료','기타','forged status','blocked');
    raise exception 'status insert writable' using errcode='XX000';
  exception when insufficient_privilege then null; end;
  begin
    perform * from private.support_quotas;
    raise exception 'quota exposed' using errcode='XX000';
  exception when insufficient_privilege then null; end;
end $$;

select set_config('request.jwt.claim.sub','f0000000-0000-4000-8000-000000000002',true);
do $$ begin
  if exists(select 1 from public.support_tickets) then raise exception 'other tickets visible'; end if;
  if exists(select 1 from public.support_replies) then raise exception 'other replies visible'; end if;
end $$;

select set_config('request.jwt.claim.sub','f0000000-0000-4000-8000-000000000003',true);
do $$ begin
  if (select count(*) from public.support_tickets where student_id='f0000000-0000-4000-8000-000000000001') <> 5 then raise exception 'admin read failed'; end if;
  if exists(select 1 from public.study_plans) then raise exception 'admin plan access expanded'; end if;
  begin
    perform * from private.support_audit;
    raise exception 'audit exposed' using errcode='XX000';
  exception when insufficient_privilege then null; end;
end $$;
insert into public.support_replies(ticket_id,body) select id,'admin answer' from public.support_tickets where student_id='f0000000-0000-4000-8000-000000000001' order by title limit 1;
select set_config('test.support_ticket',(select id::text from public.support_tickets where student_id='f0000000-0000-4000-8000-000000000001' and title='smoke 1'),true);
do $$ begin
  begin
    insert into public.support_replies(ticket_id,admin_id,body) values (current_setting('test.support_ticket')::uuid,'f0000000-0000-4000-8000-000000000002','forged admin');
    raise exception 'admin_id writable' using errcode='XX000';
  exception when insufficient_privilege then null; end;
end $$;
update public.support_tickets set status='완료' where student_id='f0000000-0000-4000-8000-000000000001' and title='smoke 1';
-- Repeating completion must not decrement the counter or duplicate the audit.
update public.support_tickets set status='완료' where student_id='f0000000-0000-4000-8000-000000000001' and title='smoke 1';
select set_config('request.jwt.claim.sub','f0000000-0000-4000-8000-000000000002',true);
do $$ begin
  if exists(select 1 from public.support_replies) then raise exception 'B sees A actual reply'; end if;
  begin
    insert into public.support_replies(ticket_id,body) values (current_setting('test.support_ticket')::uuid,'B replies to A');
    raise exception 'B reply allowed' using errcode='XX000';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
  if (select count(*) from private.support_audit where actor_id='f0000000-0000-4000-8000-000000000003') <> 2 then raise exception 'audit missing'; end if;
  if (select open_count from private.support_quotas where student_id='f0000000-0000-4000-8000-000000000001') <> 4 then raise exception 'completion repeat changed counter'; end if;
end $$;
-- Same simulated subject after administrator access is revoked.
update public.account_access set account_status='suspended' where user_id='f0000000-0000-4000-8000-000000000003';
set local role authenticated;
select set_config('request.jwt.claim.sub','f0000000-0000-4000-8000-000000000003',true);
do $$ begin
  if exists(select 1 from public.support_tickets) or exists(select 1 from public.support_replies) then raise exception 'revoked admin read'; end if;
  update public.support_tickets set status='처리 중' where id=current_setting('test.support_ticket')::uuid;
  if found then raise exception 'revoked admin write'; end if;
  begin
    insert into public.support_replies(ticket_id,body) values (current_setting('test.support_ticket')::uuid,'revoked admin');
    raise exception 'revoked admin reply' using errcode='XX000';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
update public.account_access set account_status='active' where user_id='f0000000-0000-4000-8000-000000000003';
-- Simulate date rollover only in this transaction; not a wall-clock test.
update private.support_quotas set day_seoul=current_date-2 where student_id='f0000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub','f0000000-0000-4000-8000-000000000001',true);
insert into public.support_tickets(category,title,body) select '기타','next day '||n,'synthetic' from generate_series(1,5) n;
do $$ begin
  if (select count(*) from public.support_replies) <> 1 then raise exception 'owner reply missing'; end if;
end $$;
select set_config('request.jwt.claim.sub','f0000000-0000-4000-8000-000000000003',true);
update public.support_tickets set status='접수' where student_id='f0000000-0000-4000-8000-000000000001' and title='smoke 1';
reset role;
update private.support_quotas set day_seoul=current_date-2 where student_id='f0000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub','f0000000-0000-4000-8000-000000000001',true);
do $$ begin
  begin
    insert into public.support_tickets(category,title,body) values ('기타','eleventh open','blocked');
    raise exception 'open limit bypassed' using errcode='XX000';
  exception when sqlstate 'P0001' then null; end;
end $$;
reset role;
update public.account_access set account_status='suspended' where user_id='f0000000-0000-4000-8000-000000000001';
set local role authenticated;
do $$ begin
  if exists(select 1 from public.support_tickets) or exists(select 1 from public.support_replies) then raise exception 'suspended read'; end if;
end $$;
reset role;
update public.account_access set role='teacher', account_status='active' where user_id='f0000000-0000-4000-8000-000000000001';
set local role authenticated;
do $$ begin
  if exists(select 1 from public.support_tickets) or exists(select 1 from public.support_replies) then raise exception 'teacher read'; end if;
end $$;
reset role;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ begin
  begin
    perform * from public.support_tickets;
    raise exception 'anonymous allowed' using errcode='XX000';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
