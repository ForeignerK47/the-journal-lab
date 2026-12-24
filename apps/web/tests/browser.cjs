const { chromium } = require("playwright"),
  assert = require("node:assert"),
  { PGlite } = require("@electric-sql/pglite"),
  { readFileSync } = require("node:fs");
(async () => {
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
    `insert into auth.users values ('${owner}');insert into journal_private.owner(id) values ('${owner}');set role authenticated; set journal.claim='${owner}'`,
  );
  let browser = await chromium.launch({
      executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
      args: ["--no-sandbox"],
    }),
    p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  let exceptions = [];
  p.on("pageerror", (e) => exceptions.push(e.message));
  p.setDefaultTimeout(7000);
  await p.route("https://journal-test.supabase.co/**", async (route) => {
    const req = route.request(),
      u = new URL(req.url()),
      t = u.pathname.split("/").at(-1),
      body = req.postDataJSON?.bind(req),
      method = req.method();
    let result = null;
    try {
      if (t === "token")
        result = {
          user: { id: owner, email: "test@example.invalid" },
          access_token: "browser-fixture",
          refresh_token: "fixture",
          expires_in: 3600,
          token_type: "bearer",
        };
      else if (t === "logout") result = {};
      else if (t === "is_owner") result = true;
      else if (t === "overview") {
        let { ids, lo, hi, dimension } = body();
        result = (await db.query("select overview($1,$2,$3,$4) as o", [ids, lo, hi, dimension]))
          .rows[0].o;
      } else if (["preferences", "accounts", "trades", "cash", "reviews"].includes(t)) {
        let x = method === "GET" ? {} : body(),
          keys = Object.keys(x);
        if (!keys.every((k) => /^[a-z_]+$/.test(k))) throw Error("Bad test parameter");
        let sql = "select * from " + t;
        if (method === "POST")
          sql =
            "insert into " +
            t +
            " (" +
            keys.join(",") +
            ") values (" +
            keys.map((k, i) => "$" + (i + 1)).join(",") +
            ")" +
            (t === "preferences"
              ? " on conflict(owner) do update set settings=excluded.settings"
              : "") +
            " returning *";
        if (method === "PATCH")
          sql =
            "update " +
            t +
            " set " +
            keys.map((k, i) => k + "=$" + (i + 1)).join(",") +
            " where id=$" +
            (keys.length + 1) +
            " returning *";
        if (method === "GET" && t === "trades")
          sql += " where deleted=" + String(u.searchParams.get("deleted") === "eq.true");
        const rows = (
          await db.query(sql, [
            ...Object.values(x),
            ...(method === "PATCH" ? [u.searchParams.get("id").slice(3)] : []),
          ])
        ).rows;
        result = req.headers().accept?.includes("object") ? rows[0] : rows;
      }
      await route.fulfill({ json: result ?? {}, headers: { "access-control-allow-origin": "*" } });
    } catch (e) {
      console.log(t, e.message);
      await route.fulfill({ status: 400, json: { message: e.message } });
    }
  });
  let btn = (name) => p.getByRole("button", { name, exact: true }).first(),
    label = (n) => p.getByLabel(n).first();
  try {
    await p.goto("http://127.0.0.1:3489/");
    await label("Email").fill("test@example.invalid");
    await label("Password").fill("fixture-only");
    await btn("Open journal").click();
    await btn("Create account").click();
    let dialog = p.getByRole("dialog"),
      fill = (s, v) => dialog.getByLabel(s).first().fill(v);
    await fill("Name", "Synthetic USD");
    await fill("Starting balance", "25000");
    await fill("IANA timezone", "Asia/Kolkata");
    await btn("Save").click();
    await btn("Trade").click();
    await fill("Instrument", "EURUSD");
    await fill("Realisation date", "2022-12-15");
    await fill("Time", "13:25");
    await fill("Final net", "125.25");
    await btn("Save").click();
    await p.getByText("+$125.25", { exact: true }).first().waitFor();
    await p.reload();
    await p.getByText("$25,125.25", { exact: true }).first().waitFor();
    console.log("Account, historical entry and capital after reload PASS");
    await btn("Settings").click();
    await label("Interface").selectOption("Legacy");
    await label("Colour mode").selectOption("Dim");
    await btn("Trades").click();
    await btn("Edit").click();
    await fill("Final net", "-50");
    await btn("Save").click();
    await p
      .getByText("−$50.00", { exact: true })
      .or(p.getByText("-$50.00", { exact: true }))
      .first()
      .waitFor();
    await btn("Dashboard").click();
    await p.getByText("$24,950.00", { exact: true }).first().waitFor();
    console.log("Legacy edit and recalculation PASS");
    await btn("Privacy mode").click();
    await p.getByText("Private view").waitFor();
    assert(!(await p.locator("body").innerText()).includes("24,950"));
    await btn("Privacy mode").click();
    let n = 0,
      overflow = [];
    for (let style of ["Legacy", "Modern"]) {
      await btn("Settings").click();
      await label("Interface").selectOption(style);
      for (let i = 0; i < 15; i++) {
        await p.setViewportSize({ width: 1440, height: 900 });
        await p.locator("aside nav button").nth(i).click();
        await p.waitForTimeout(350);
        for (let width of [320, 360, 375, 390, 412, 430, 768, 1024, 1366, 1440, 1920]) {
          await p.setViewportSize({ width, height: 840 });
          if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth))
            overflow.push([style, i, width]);
          n++;
        }
      }
    }
    console.log("observations", n, "overflow", overflow, "exceptions", exceptions);
    await btn("Sign out").click();
    await btn("Open journal").waitFor();
    console.log("Logout PASS");
    assert(!overflow.length && !exceptions.length);
  } catch (e) {
    console.log((await p.locator("body").innerText()).slice(-450), exceptions);
    throw e;
  } finally {
    await browser.close();
    await db.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
