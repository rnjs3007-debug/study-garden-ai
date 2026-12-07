-- Function creation is NOT hook activation. Configure Before User Created separately.
begin;

create table private.signup_allowlist (
  email text primary key check (email = lower(btrim(email)) and length(email) between 3 and 254 and position('@' in email) > 1),
  active boolean not null default true,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
alter table private.signup_allowlist enable row level security;
revoke all on private.signup_allowlist from public, anon, authenticated;
grant usage on schema private to supabase_auth_admin;
grant select on private.signup_allowlist to supabase_auth_admin;
create policy signup_allowlist_auth_read on private.signup_allowlist
  for select to supabase_auth_admin using (true);

create function private.before_user_created(event jsonb) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  candidate text;
begin
  if jsonb_typeof(event->'user'->'email') is distinct from 'string' then
    return jsonb_build_object('error',jsonb_build_object('http_code',403,'message','Signup is not available. Contact your teacher.'));
  end if;
  candidate := lower(btrim(event->'user'->>'email'));
  if candidate <> '' and exists (
    select 1 from private.signup_allowlist a
    where a.email = candidate and a.active and a.expires_at > statement_timestamp()
  ) then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object('error',jsonb_build_object('http_code',403,'message','Signup is not available. Contact your teacher.'));
end;
$$;
revoke all on function private.before_user_created(jsonb) from public, anon, authenticated;
grant execute on function private.before_user_created(jsonb) to supabase_auth_admin;

-- Consume authorization only after a successful insert, in the same transaction.
-- Never preserve a historical email/user mapping after consumption.
create function private.consume_signup_allowance() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.signup_allowlist where email=lower(btrim(new.email));
  return new;
end;
$$;
revoke all on function private.consume_signup_allowance() from public, anon, authenticated, supabase_auth_admin;
create trigger consume_signup_allowance_after_insert after insert on auth.users
for each row execute function private.consume_signup_allowance();

commit;
