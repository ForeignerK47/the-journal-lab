create function public.restore_records(records jsonb) returns void language plpgsql security invoker set search_path=public,pg_temp as $$
declare t text;
begin
 if not public.is_owner() then raise exception 'Owner required';end if;
 perform pg_advisory_xact_lock(3141517);
 if exists(select from accounts) or exists(select from reviews) then raise exception 'Requires empty journal';end if;
 foreach t in array array['accounts','trades','cash','reviews','preferences'] loop
 if jsonb_typeof(records->t) is distinct from 'array' then raise exception 'Invalid archive';end if;
 if t='preferences' then delete from preferences;end if;
 execute format('insert into public.%I select (jsonb_populate_record(null::public.%I,x || jsonb_build_object(''owner'',auth.uid()))).* from jsonb_array_elements($1) x',t,t) using records->t;
 end loop;
end $$;
revoke execute on function public.restore_records from public;
grant execute on function public.restore_records to authenticated;
