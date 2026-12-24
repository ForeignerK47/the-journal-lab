import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { test, expect } from "vitest";
test("fresh migrations, owner isolation, day boundaries, capital and history scaling", async () => {
  const db = new PGlite();
  await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql as $$ select current_setting('journal.claim')::uuid $$;
grant usage on schema auth to authenticated;
create schema storage; create table storage.buckets(id text,name text,public boolean,file_size_limit int,allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text);alter table storage.objects enable row level security;
grant usage on schema storage to authenticated;grant select,insert on storage.objects to authenticated;
create function storage.foldername(text) returns text[] language sql as $$select string_to_array($1,'/')$$;`);
  for (let f of ["001_cloud", "002_storage", "003_restore", "004_permissions"])
    await db.exec(readFileSync("supabase/migrations/" + f + ".sql", "utf8"));
  let owner = "11111111-1111-4111-8111-111111111111",
    other = "22222222-2222-4222-8222-222222222222";
  await db.exec(
    `insert into auth.users values ('${owner}'),('${other}'); insert into journal_private.owner(id) values ('${owner}');set role anon;`,
  );
  await expect(db.query("select * from accounts")).rejects.toThrow();
  await db.exec(`reset role;set role authenticated;set journal.claim='${owner}';`);
  expect((await db.query("select * from trades")).rows).toHaveLength(0);
  await db.exec(`insert into accounts(id,name,kind,currency,opening,zone) values ('${owner}','Test','Funded','USD',25000,'Asia/Kolkata');
insert into storage.objects values('screens','${owner}/test');
insert into trades(account,symbol,side,occurred,state,net) values ('${owner}','EURUSD','Sell','2022-12-14 19:00Z','Closed',100),('${owner}','EURUSD','Buy','2022-12-15 20:00Z','Closed',-25);
insert into cash(account,day,kind,amount,status) values ('${owner}','2022-12-16','Deposit',500,'Received'),('${owner}','2022-12-17','Payout',50,'Pending');`);
  let report = async (lo = "null", hi = "null") =>
    (await db.query<any>(`select overview(array['${owner}'::uuid],${lo},${hi}) r`)).rows[0].r[0];
  expect((await report()).stats).toMatchObject({ pnl: 75, drawdown: 25, pf: 4 });
  expect(await report("'2022-12-15'", "'2022-12-15'")).toMatchObject({
    balance: 25575,
    stats: { pnl: 100 },
  });
  await db.exec(
    "update trades set net=40 where net=100;update cash set status='Received' where kind='Payout'",
  );
  expect((await report()).balance).toBe(25465);
  await db.exec("update trades set deleted=true where net=-25");
  expect((await report()).balance).toBe(25490);
  await db.exec(`set journal.claim='${other}'`);
  for (let t of ["accounts", "trades", "cash", "storage.objects"])
    expect((await db.query("select * from " + t)).rows).toHaveLength(0);
  await expect(
    db.exec(`insert into storage.objects values('screens','${other}/file')`),
  ).rejects.toThrow();
  await expect(
    db.exec(
      "insert into accounts(name,currency,zone,kind,opening) values('x','USD','UTC','Demo',1)",
    ),
  ).rejects.toThrow();
  await db.exec(`set journal.claim='${owner}';delete from trades`);
  const snapshot = (
    await db.query<any>(
      "select jsonb_build_object('accounts',(select jsonb_agg(a) from accounts a),'trades','[]'::jsonb,'reviews','[]'::jsonb,'cash',(select jsonb_agg(c) from cash c),'preferences','[]'::jsonb) as doc",
    )
  ).rows[0].doc;
  await expect(db.query("select restore_records($1)", [snapshot])).rejects.toThrow();
  await db.exec("delete from cash;delete from accounts");
  await db.query("select restore_records($1)", [snapshot]);
  expect((await report()).balance).toBe(25450);
  let prev = 0;
  for (let n of [100, 1000, 10000, 50000, 100000]) {
    let start = Date.now();
    await db.exec(
      `insert into trades(account,symbol,side,occurred,state,net) select '${owner}','TEST','Buy','2020-01-01'::timestamptz + i*interval '1 hour','Closed',case when i%2=0 then 2 else -1 end from generate_series(${prev + 1},${n}) i`,
    );
    let mid = Date.now();
    expect((await report()).stats.pnl).toBe(n / 2);
    console.log(
      "Rows, incremental write ms, report ms, bytes",
      n,
      mid - start,
      Date.now() - mid,
      (await db.query("select pg_total_relation_size('trades') size")).rows,
    );
    prev = n;
  }
  await db.close();
}, 180000);
