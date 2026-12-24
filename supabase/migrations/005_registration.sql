-- Private single-user installation. Keep email confirmation required and signups disabled.
-- Admin creation confirms the owner inside the same transaction.
begin;
create function journal_private.registration_gate() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from journal_private.owner)
 or not exists(select 1 from auth.users where id=new.id and email_confirmed_at is not null and email is not null and not is_anonymous)
 then raise exception 'Registration is closed'; end if;
 return null;
end
$$;
revoke all on function journal_private.registration_gate() from public,anon,authenticated;
create constraint trigger journal_registration_gate after insert on auth.users
deferrable initially deferred for each row execute function journal_private.registration_gate();
commit;
