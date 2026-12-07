-- Rollback-only operator DB logic + ACL inspection, NOT an Auth-role execution.
-- MCP cannot SET ROLE supabase_auth_admin; do not grant membership for this test.
-- Actual Auth API tests must independently prove Hook activation/runtime permissions.
begin;
do $$ begin
  if exists (select 1 from private.signup_allowlist where email like 'sg-allowlist-%@example.invalid')
    or exists (select 1 from auth.users where id='f2000000-0000-4000-8000-000000000001') then
    raise exception 'fixture_collision';
  end if;
end $$;
insert into private.signup_allowlist(email,active,expires_at) values
 ('sg-allowlist-valid@example.invalid',true,now()+interval '1 hour'),
 ('sg-allowlist-expired@example.invalid',true,now()-interval '1 second'),
 ('sg-allowlist-disabled@example.invalid',false,now()+interval '1 hour');

do $$ declare result jsonb; candidate text; begin
  result := private.before_user_created('{"user":{"email":" SG-Allowlist-Valid@example.invalid "}}');
  if result <> '{}'::jsonb then raise exception 'normalized_allow_failed'; end if;
  foreach candidate in array array['sg-allowlist-missing@example.invalid','sg-allowlist-expired@example.invalid','sg-allowlist-disabled@example.invalid','','sg-allowlist-valid+other@example.invalid'] loop
    result := private.before_user_created(jsonb_build_object('user',jsonb_build_object('email',candidate)));
    if result->'error'->>'http_code' is distinct from '403' then raise exception 'deny_failed'; end if;
  end loop;
  foreach result in array array['{}'::jsonb,'{"user":{"email":null}}'::jsonb,'{"user":{"email":123}}'::jsonb,'null'::jsonb] loop
    if private.before_user_created(result)->'error'->>'http_code' is distinct from '403' then raise exception 'malformed_payload_allowed'; end if;
  end loop;
end $$;

do $$ declare target_role text; begin
  foreach target_role in array array['anon','authenticated'] loop
    if has_table_privilege(target_role,'private.signup_allowlist','SELECT,INSERT,UPDATE,DELETE')
      or has_function_privilege(target_role,'private.before_user_created(jsonb)','EXECUTE')
      or has_function_privilege(target_role,'private.consume_signup_allowance()','EXECUTE') then
      raise exception 'client_privilege_exposed';
    end if;
  end loop;
  if not has_schema_privilege('supabase_auth_admin','private','USAGE')
    or not has_table_privilege('supabase_auth_admin','private.signup_allowlist','SELECT')
    or has_table_privilege('supabase_auth_admin','private.signup_allowlist','INSERT,UPDATE,DELETE')
    or not has_function_privilege('supabase_auth_admin','private.before_user_created(jsonb)','EXECUTE')
    or has_function_privilege('supabase_auth_admin','private.consume_signup_allowance()','EXECUTE') then
    raise exception 'auth_admin_acl_incorrect';
  end if;
  if (select prosecdef from pg_proc where oid='private.before_user_created(jsonb)'::regprocedure) then
    raise exception 'hook_must_be_invoker';
  end if;
end $$;
-- A failure following Auth insert restores both account creation and allowance.
do $$ begin
  begin
    insert into auth.users(id,email) values ('f2000000-0000-4000-8000-000000000001','sg-allowlist-valid@example.invalid');
    if exists (select 1 from private.signup_allowlist where email='sg-allowlist-valid@example.invalid') then raise exception 'allowance_not_consumed'; end if;
    raise exception 'injected' using errcode='Z9001';
  exception when sqlstate 'Z9001' then null; end;
  if not exists (select 1 from private.signup_allowlist where email='sg-allowlist-valid@example.invalid')
    or exists (select 1 from auth.users where id='f2000000-0000-4000-8000-000000000001') then raise exception 'rollback_failed'; end if;
end $$;
insert into auth.users(id,email) values ('f2000000-0000-4000-8000-000000000001','sg-allowlist-valid@example.invalid');
do $$ begin
  if private.before_user_created('{"user":{"email":"sg-allowlist-valid@example.invalid"}}')->'error'->>'http_code' is distinct from '403' then raise exception 'consumed_allowance_reusable'; end if;
end $$;
-- Reissuing authorization to existing A must not leave A reusable after A -> B.
insert into private.signup_allowlist(email,expires_at) values
 ('sg-allowlist-valid@example.invalid',now()+interval '1 hour'),
 ('sg-allowlist-new@example.invalid',now()+interval '1 hour');
do $$ begin
  begin
    update auth.users set email='sg-allowlist-new@example.invalid' where id='f2000000-0000-4000-8000-000000000001';
    if exists (select 1 from private.signup_allowlist where email in ('sg-allowlist-valid@example.invalid','sg-allowlist-new@example.invalid')) then raise exception 'old_or_new_allowance_remains'; end if;
    raise exception 'injected_update_failure' using errcode='Z9001';
  exception when sqlstate 'Z9001' then null; end;
  if (select count(*) from private.signup_allowlist where email in ('sg-allowlist-valid@example.invalid','sg-allowlist-new@example.invalid')) <> 2
    or not exists (select 1 from auth.users where id='f2000000-0000-4000-8000-000000000001' and email='sg-allowlist-valid@example.invalid') then raise exception 'email_update_rollback_failed'; end if;
end $$;
-- No-op UPDATE must not consume reissued authorization.
update auth.users set email=email where id='f2000000-0000-4000-8000-000000000001';
do $$ begin
  if not exists (select 1 from private.signup_allowlist where email='sg-allowlist-valid@example.invalid') then raise exception 'no_op_update_consumed_allowance'; end if;
end $$;
update auth.users set email='sg-allowlist-new@example.invalid' where id='f2000000-0000-4000-8000-000000000001';
do $$ begin
  if exists (select 1 from private.signup_allowlist where email in ('sg-allowlist-valid@example.invalid','sg-allowlist-new@example.invalid')) then raise exception 'old_or_new_allowance_remains'; end if;
  if private.before_user_created('{"user":{"email":"sg-allowlist-valid@example.invalid"}}')->'error'->>'http_code' is distinct from '403' then raise exception 'old_email_rejoin_allowed'; end if;
  if (select count(*) from private.signup_allowlist where email in ('sg-allowlist-expired@example.invalid','sg-allowlist-disabled@example.invalid')) <> 2 then raise exception 'unrelated_allowance_modified'; end if;
end $$;
select 'passed_signup_allowlist_operator_logic_acl_and_rollback_only' as result;
rollback;
