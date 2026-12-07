-- Synthetic SQL role/claims simulation, not actual Auth signup. Always rollback.
begin;
insert into auth.users(id,email,email_confirmed_at) values
 ('f4000000-0000-4000-8000-000000000001','email-student@example.invalid',now()),
 ('f4000000-0000-4000-8000-000000000002','email-other@example.invalid',now()),
 ('f4000000-0000-4000-8000-000000000003','email-teacher@example.invalid',now()),
 ('f4000000-0000-4000-8000-000000000004','email-teacher-other@example.invalid',now());
update public.account_access set role='teacher' where user_id in ('f4000000-0000-4000-8000-000000000003','f4000000-0000-4000-8000-000000000004');
set local role authenticated;
select set_config('request.jwt.claim.sub','f4000000-0000-4000-8000-000000000001',true);
do $$ begin
 begin perform public.homework_new_code(); raise exception 'legacy code issuance allowed' using errcode='XX000'; exception when insufficient_privilege then null; end;
 begin perform public.homework_request_link(repeat('a',64),'legacy'); raise exception 'legacy code exchange allowed' using errcode='XX000'; exception when insufficient_privilege then null; end;
 begin perform public.homework_register_email('email-other@example.invalid','student','teacher'); raise exception 'student can register' using errcode='XX000'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','f4000000-0000-4000-8000-000000000003',true);
do $$ begin
 if public.homework_register_email('  EMAIL-STUDENT@example.invalid  ','가상 학생','가상 교사')<>'linked' then raise exception 'verified account not attached'; end if;
 if public.homework_register_email('email-student@example.invalid','새 라벨','새 라벨')<>'linked' then raise exception 'idempotent attach failed'; end if;
 if (select count(*) from public.homework_links where student_id='f4000000-0000-4000-8000-000000000001' and status='active')<>1 then raise exception 'duplicate link'; end if;
 if not exists(select 1 from public.homework_links where student_id='f4000000-0000-4000-8000-000000000001' and student_label='가상 학생') then raise exception 'existing active label overwritten'; end if;
 begin insert into public.homework_email_registrations(teacher_id,email,student_label,teacher_label) values(auth.uid(),'forged@example.invalid','fake','fake'); raise exception 'direct registration write allowed' using errcode='XX000'; exception when insufficient_privilege then null; end;
end $$;
select set_config('test.email_link',(select link_id::text from public.homework_email_registrations where email='email-student@example.invalid'),true);
select set_config('test.email_homework',public.homework_assign(current_setting('test.email_link')::uuid,'가상 이메일 숙제','',current_date)::text,true);
select public.homework_register_email('future-email@example.invalid','미가입 가상 학생','가상 교사');
select public.homework_register_email('cancel-email@example.invalid','취소 가상 학생','가상 교사');
select set_config('test.cancel_registration',(select id::text from public.homework_email_registrations where email='cancel-email@example.invalid'),true);
select public.homework_cancel_email(current_setting('test.cancel_registration')::uuid);
select public.homework_register_email('expired-email@example.invalid','만료 학생','가상 교사');
select public.homework_register_email('verified-insert@example.invalid','즉시 인증 학생','가상 교사');
select public.homework_register_email('suspended-teacher@example.invalid','보류 학생','가상 교사');
reset role;
update public.homework_email_registrations set expires_at=now()-interval '1 second' where email='expired-email@example.invalid';
set local role supabase_auth_admin;
do $$ begin
 if private.before_user_created('{"user":{"email":"future-email@example.invalid"}}')<>'{}'::jsonb then raise exception 'registered signup denied'; end if;
 if not (private.before_user_created('{"user":{"email":"cancel-email@example.invalid"}}') ? 'error') then raise exception 'cancelled signup allowed'; end if;
 if not (private.before_user_created('{"user":{"email":"expired-email@example.invalid"}}') ? 'error') then raise exception 'expired signup allowed'; end if;
 if not (private.before_user_created('{"user":{"email":"unknown-email@example.invalid"}}') ? 'error') then raise exception 'unknown signup allowed'; end if;
end $$;
reset role;
insert into auth.users(id,email,email_confirmed_at) values
 ('f4000000-0000-4000-8000-000000000006','verified-insert@example.invalid',now()),
 ('f4000000-0000-4000-8000-000000000007','cancel-email@example.invalid',now()),
 ('f4000000-0000-4000-8000-000000000008','expired-email@example.invalid',now());
do $$ begin
 if not exists(select 1 from public.homework_links where student_id='f4000000-0000-4000-8000-000000000006' and status='active') then raise exception 'verified insert trigger order failed'; end if;
 if exists(select 1 from public.homework_links where student_id in ('f4000000-0000-4000-8000-000000000007','f4000000-0000-4000-8000-000000000008')) then raise exception 'cancelled or expired registration linked'; end if;
end $$;
insert into auth.users(id,email) values ('f4000000-0000-4000-8000-000000000005','future-email@example.invalid');
do $$ begin
 if exists(select 1 from public.homework_links where student_id='f4000000-0000-4000-8000-000000000005') then raise exception 'unverified linked'; end if;
end $$;
update auth.users set email_confirmed_at=now() where id='f4000000-0000-4000-8000-000000000005';
do $$ begin
 if not exists(select 1 from public.homework_email_registrations where email='future-email@example.invalid' and status='linked' and link_id is not null) then raise exception 'confirmation did not attach'; end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','f4000000-0000-4000-8000-000000000004',true);
do $$ begin
 if exists(select 1 from public.homework_email_registrations where teacher_id='f4000000-0000-4000-8000-000000000003') then raise exception 'other teacher email leak'; end if;
 if exists(select 1 from public.homework_assignments where id=current_setting('test.email_homework')::uuid) then raise exception 'other teacher homework leak'; end if;
 begin perform public.homework_cancel_email(current_setting('test.cancel_registration')::uuid); raise exception 'other teacher cancellation' using errcode='XX000'; exception when insufficient_privilege then null; end;
 begin perform public.homework_link_action(current_setting('test.email_link')::uuid,'revoke'); raise exception 'other teacher revoke' using errcode='XX000'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','f4000000-0000-4000-8000-000000000002',true);
do $$ begin
 if exists(select 1 from public.homework_email_registrations) then raise exception 'student email registry leak'; end if;
 if exists(select 1 from public.homework_assignments where id=current_setting('test.email_homework')::uuid) then raise exception 'other student homework leak'; end if;
end $$;
select set_config('request.jwt.claim.sub','f4000000-0000-4000-8000-000000000001',true);
select public.homework_progress(current_setting('test.email_homework')::uuid,'complete');
do $$ begin
 begin perform public.homework_link_action(current_setting('test.email_link')::uuid,'approve'); raise exception 'legacy approval allowed' using errcode='XX000'; exception when insufficient_privilege then null; end;
end $$;
select public.homework_link_action(current_setting('test.email_link')::uuid,'revoke');
reset role;
update auth.users set email_confirmed_at=now() where id='f4000000-0000-4000-8000-000000000001';
do $$ begin
 if exists(select 1 from public.homework_links where student_id='f4000000-0000-4000-8000-000000000001' and status='active') then raise exception 'revoked auto reattached'; end if;
 if not exists(select 1 from public.homework_assignments where id=current_setting('test.email_homework')::uuid and completed_at is not null) then raise exception 'homework history lost'; end if;
 if not exists(select 1 from public.homework_email_registrations where email='email-student@example.invalid' and status='cancelled') then raise exception 'revoked registration still live'; end if;
end $$;
-- Suspended teachers cannot open signup or register additional addresses.
update public.account_access set account_status='suspended' where user_id='f4000000-0000-4000-8000-000000000003';
set local role supabase_auth_admin;
do $$ begin
 if not (private.before_user_created('{"user":{"email":"suspended-teacher@example.invalid"}}') ? 'error') then raise exception 'suspended teacher signup allowed'; end if;
end $$;
reset role;
insert into auth.users(id,email,email_confirmed_at) values ('f4000000-0000-4000-8000-000000000009','suspended-teacher@example.invalid',now());
do $$ begin
 if exists(select 1 from public.homework_links where student_id='f4000000-0000-4000-8000-000000000009') then raise exception 'suspended teacher autoattach'; end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','f4000000-0000-4000-8000-000000000003',true);
do $$ begin
 begin perform public.homework_register_email('blocked@example.invalid','가상','가상'); raise exception 'suspended teacher registered' using errcode='XX000'; exception when insufficient_privilege then null; end;
end $$;
reset role;
select 'PASS email registration, verification, signup allow/cancel/expiry, RLS, legacy removal, revocation and history' as result;
rollback;
