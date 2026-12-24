begin;
alter function public.is_owner() set schema journal_private;
revoke all on function journal_private.is_owner() from anon,public;
grant usage on schema journal_private to authenticated;
grant execute on function journal_private.is_owner() to authenticated;
create function public.is_owner() returns boolean language sql stable security invoker set search_path='' as $$
  select journal_private.is_owner()
$$;
revoke all on function public.is_owner(),public.overview(uuid[],date,date,text),public.restore_records(jsonb) from public,anon;
grant execute on function public.is_owner() to authenticated;
commit;
