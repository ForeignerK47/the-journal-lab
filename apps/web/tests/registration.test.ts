import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { test, expect } from "vitest";
test("registration fails closed, permits admin-confirmed bootstrap, then locks", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      "create role anon;create role authenticated;create schema auth;create schema journal_private;create table journal_private.owner(id int);create table auth.users(id int,email text,email_confirmed_at timestamptz,is_anonymous boolean default false)",
    );
    await db.exec(readFileSync("supabase/migrations/005_registration.sql", "utf8"));
    await expect(
      db.exec("insert into auth.users(id,email) values(1,'test@example.invalid')"),
    ).rejects.toThrow("Registration is closed");
    await db.exec(
      "begin;insert into auth.users(id,email) values(2,'owner@example.invalid');update auth.users set email_confirmed_at=now() where id=2;commit;insert into journal_private.owner values(2)",
    );
    await expect(
      db.exec(
        "insert into auth.users(id,email,email_confirmed_at) values(3,'another@example.invalid',now())",
      ),
    ).rejects.toThrow("Registration is closed");
    expect((await db.query("select id from auth.users")).rows).toEqual([{ id: 2 }]);
  } finally {
    await db.close();
  }
}, 60000);
