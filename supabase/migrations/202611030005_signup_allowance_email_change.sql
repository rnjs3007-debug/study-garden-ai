begin;
create or replace function private.consume_signup_allowance() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    -- Clear reissued authorization for the former address as well as the new one.
    -- OLD is referenced only for UPDATE; the existing INSERT trigger remains valid.
    delete from private.signup_allowlist
      where email in (lower(btrim(old.email)), lower(btrim(new.email)));
  else
    delete from private.signup_allowlist where email=lower(btrim(new.email));
  end if;
  return new;
end;
$$;
revoke all on function private.consume_signup_allowance() from public, anon, authenticated, supabase_auth_admin;
create trigger consume_signup_allowance_after_email_change
after update of email on auth.users
for each row when (old.email is distinct from new.email)
execute function private.consume_signup_allowance();
commit;
