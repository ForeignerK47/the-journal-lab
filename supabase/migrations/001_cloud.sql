begin;
create schema journal_private;
revoke all on schema journal_private from public;
create table journal_private.owner (singleton boolean primary key default true check(singleton), id uuid unique not null references auth.users);
create function public.is_owner() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from journal_private.owner where id=auth.uid())
$$;
revoke execute on function public.is_owner from public;
grant execute on function public.is_owner to authenticated;
create table public.preferences(
 owner uuid primary key default auth.uid() references auth.users, settings jsonb not null check(jsonb_typeof(settings)='object')
);
create table public.accounts(
 id uuid primary key default gen_random_uuid(), owner uuid not null default auth.uid() references auth.users,
 name text not null check(length(trim(name)) between 1 and 100), currency text not null check(currency ~ '^[A-Z]{3}$'),
 zone text not null, opening numeric(26,8) not null, kind text not null, details jsonb not null default '{}',
 archived boolean not null default false, favorite boolean not null default false, unique(owner,id)
);
create function journal_private.validate_zone() returns trigger language plpgsql set search_path='' as $$
begin perform now() at time zone new.zone; return new;end $$;
create trigger account_zone before insert or update on public.accounts for each row execute function journal_private.validate_zone();
create table public.trades(
 id uuid primary key default gen_random_uuid(), owner uuid not null default auth.uid(), account uuid not null,
 symbol text not null check(length(trim(symbol)) between 1 and 60), side text not null check(side in ('Buy','Sell')),
 occurred timestamptz not null, opened timestamptz, created timestamptz not null default now(),
 state text not null check(state in ('Closed','Open','Draft')), net numeric(26,8), gross numeric(26,8), floating numeric(26,8), marked timestamptz,
 risk numeric(26,8) check(risk>0), details jsonb not null default '{}', batch uuid, reference text,
 deleted boolean not null default false, revision integer not null default 1,
 foreign key(owner,account) references public.accounts(owner,id),
 check(opened is null or opened<=occurred), check((state='Closed')=(net is not null)),
 check(floating is null or (state='Open' and marked is not null)), check(jsonb_typeof(details)='object')
);
create unique index external_ref on public.trades(account,reference) where not deleted;
create index timeline on public.trades(owner,account,occurred desc,id) where not deleted;
create index newest on public.trades(owner,occurred desc,id);
create index batches on public.trades(owner,batch) where batch is not null;
create view public.executions with(security_invoker=true) as
 select id as trade,account,ord,fill from public.trades cross join lateral jsonb_array_elements(details->'fills') with ordinality as f(fill,ord) where not deleted;
create table public.cash(
 id uuid primary key default gen_random_uuid(),owner uuid not null default auth.uid(),account uuid not null,
 day date not null,kind text not null check(kind in ('Deposit','Withdrawal','Payout','Fee','Reset','Challenge','Refund','Adjustment')),
 amount numeric(26,8) not null check(amount<>0 and (amount>0 or kind='Adjustment')),
 status text not null check(status in ('Requested','Pending','Approved','Received','Rejected')), memo text,reference text,
 foreign key(owner,account) references public.accounts(owner,id),unique(account,reference)
);
create index ledger on public.cash(owner,account,day);
create table public.reviews(
 id uuid primary key default gen_random_uuid(), owner uuid not null default auth.uid() references auth.users,
 account uuid,day date not null,kind text not null,body text not null check(length(body) between 1 and 100000),
 foreign key(owner,account) references public.accounts(owner,id)
);
create index review_dates on public.reviews(owner,day desc);
do $$declare t text;begin
 foreach t in array array['accounts','preferences','trades','cash','reviews'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from anon,authenticated,public',t);
 execute format('grant select,insert,update,delete on public.%I to authenticated',t);
 execute format('create policy personal on public.%I for all to authenticated using (owner=(select auth.uid()) and (select public.is_owner())) with check(owner=(select auth.uid()) and (select public.is_owner()))',t);
 end loop;
end$$;
revoke all on public.executions from anon, public;
grant select on public.executions to authenticated;

-- Account-local dates for reporting. Current capital always uses the full ledger.
create function public.overview(ids uuid[],lo date,hi date,dimension text default 'day')
returns jsonb language sql stable security invoker set search_path=public,pg_temp as $$
with a as (select * from accounts where id=any(ids)),
t as (select t.*, (occurred at time zone a.zone)::date d, a.zone from trades t join a on t.account=a.id where not deleted and state<>'Draft'),
live as (select account,coalesce(sum(net),0) realized,
 case when count(*) filter(where state='Open' and floating is null)=0 then coalesce(sum(floating),0) end floating,
 case when count(*) filter(where state='Open' and details->>'stopOutcome' is null)=0 then
 coalesce(sum(greatest(0,-(details->>'stopOutcome')::numeric)) filter(where state='Open'),0) end openrisk,
 case when count(*) filter(where state='Open' and details->>'targetOutcome' is null)=0 then
 coalesce(sum((details->>'targetOutcome')::numeric) filter(where state='Open'),0) end targets,
 min(marked) as oldest_mark, sum(net) filter(where d=(now() at time zone zone)::date) today from t group by account),
flows as (select account,sum(case when kind in ('Deposit','Refund','Adjustment') then amount else -amount end) movement,
 sum(amount) filter(where kind='Payout') paid,sum(amount) filter(where kind in ('Fee','Reset','Challenge')) costs
 from cash where status='Received' and account=any(ids) group by account),
scope as (select *,case dimension when 'day' then d::text when 'week' then to_char(d,'IYYY-IW')
 when 'month' then to_char(d,'YYYY-MM') when 'year' then to_char(d,'YYYY') when 'weekday' then to_char(d,'ID Dy')
 when 'hour' then to_char(occurred at time zone zone,'HH24') when 'direction' then side when 'instrument' then symbol
 else coalesce(nullif(details->>dimension,''),'Unassigned') end label from t where state='Closed' and (lo is null or d>=lo) and (hi is null or d<=hi)),
curve as (select *,sum(net) over(partition by account order by occurred,id) running from scope),
dd as (select *,greatest(0,max(running) over(partition by account order by occurred,id))-running dip from curve),
metrics as (select account,count(*) n,sum(net) pnl,case when count(gross)=count(*) then sum(gross) end gross,
 count(*) filter(where net>0) wins,count(*) filter(where net<0) losses,avg(net) expectancy,
 avg(net) filter(where net>0) avgwin,avg(net) filter(where net<0) avgloss,
 max(net) best,min(net) worst,coalesce(sum(net) filter(where net>0),0)/nullif(abs(sum(net) filter(where net<0)),0) pf,
 max(dip) drawdown, (array_agg(dip order by occurred desc,id desc))[1] current_dip,avg(net/risk) avgr,sum(net/risk) totalr,count(distinct d) days,
 avg(extract(epoch from occurred-opened))/60 minutes from dd group by account),
bins as (select account,label,sum(net) pnl,count(*) n from scope group by account,label)
select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'balance',a.opening+coalesce(realized,0)+coalesce(movement,0),
'floating',case when l.account is null then 0 else floating end,'openrisk',openrisk,'targets',targets,'marked',oldest_mark,'today',today,'paid',paid,'costs',costs,
'stats',to_jsonb(m),'groups',(select jsonb_agg(to_jsonb(b) order by label) from bins b where account=a.id))),'[]')
from a left join live l on l.account=a.id left join flows f on f.account=a.id left join metrics m on m.account=a.id
$$;
revoke execute on function public.overview from public;
grant execute on function public.overview to authenticated;
commit;
