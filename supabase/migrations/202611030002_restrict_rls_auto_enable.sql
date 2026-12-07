-- Approved hardening: preserve function and event trigger, remove client execution.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

do $check$
declare
  probe_name text := 'rls_probe_' || replace(gen_random_uuid()::text, '-', '');
  rls_on boolean;
begin
  if has_function_privilege('anon', 'public.rls_auto_enable()', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.rls_auto_enable()', 'EXECUTE') then
    raise exception 'Client execution privilege remains';
  end if;
  if not exists (select 1 from pg_event_trigger
    where evtfoid='public.rls_auto_enable()'::regprocedure and evtenabled='O') then
    raise exception 'Automatic RLS event trigger is not enabled';
  end if;
  -- Subtransaction rollback removes the newly created disposable probe table.
  begin
    execute format('create table public.%I (id integer)', probe_name);
    select c.relrowsecurity into rls_on from pg_class c join pg_namespace n on n.oid=c.relnamespace
      where n.nspname='public' and c.relname=probe_name;
    if rls_on is distinct from true then
      raise exception 'Automatic RLS activation failed';
    end if;
    raise exception using errcode='ZX001', message='rollback successful probe';
  exception when sqlstate 'ZX001' then null;
  end;
  if to_regclass(format('public.%I', probe_name)) is not null then
    raise exception 'Probe table was not rolled back';
  end if;
end
$check$;
