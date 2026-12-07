begin;
-- Aggregate inside PostgreSQL so PostgREST's row cap cannot truncate session totals.
-- SECURITY INVOKER deliberately retains focus_sessions SELECT RLS for the caller.
create function public.plan_focus_totals(p_ids uuid[])
returns table(plan_id uuid, elapsed_seconds bigint)
language sql stable security invoker set search_path='' as $$
 select f.plan_id, sum(f.elapsed_seconds)::bigint
 from public.focus_sessions f
 where f.student_id=(select auth.uid()) and f.status='ended' and f.plan_id=any(p_ids)
 group by f.plan_id;
$$;
revoke all on function public.plan_focus_totals(uuid[]) from public,anon,authenticated;
grant execute on function public.plan_focus_totals(uuid[]) to authenticated;
commit;
