import { Shell } from "../components/shell";
import { Header } from "../components/header";
import { Workspace } from "../components/bridge";
import { DashboardContent } from "../components/dashboard";
import { dashboard, readHistory } from "../lib/dashboard";
import { TooltipProvider } from "../components/ui/tooltip";
import { useLayoutEffect, useMemo } from "react";
import { Security } from "./security";
import { useEffect, useState, useRef } from "react";
import {
  LayoutDashboard,
  BookOpen,
  ChartColumn,
  CalendarDays,
  Wallet,
  Notebook,
  Settings,
  Landmark,
  Target,
  Upload,
  Tags,
  TriangleAlert,
  Menu,
  Plus,
  Sun,
  Eye,
  EyeOff,
  ArrowLeftRight,
} from "lucide-react";
import { Temporal } from "@js-temporal/polyfill";
import { range, periods, type Row } from "../lib/domain";
import { checked, type DB } from "../lib/cloud";
import { Analytics, widgets, Money } from "./analytics";
import { Editor } from "./editor";
import { Files } from "./files";
import dynamic from "next/dynamic";
const Importer = dynamic(() => import("./importer").then((m) => m.Importer));
const Backup = dynamic(() => import("./portable").then((m) => m.Backup));
const routes = {
  Dashboard: LayoutDashboard,
  Trades: ArrowLeftRight,
  Calendar: CalendarDays,
  Journal: BookOpen,
  Reports: ChartColumn,
  "Prop firms": Landmark,
  Accounts: Wallet,
  Notebook,
  Playbooks: Tags,
  Progress: Target,
  Missed: TriangleAlert,
  Ledger: Landmark,
  Import: Upload,
  Settings,
};
const defaults: Row = {
  r12Style: "Modern",
  theme: "System",
  period: "All Time",
  layout: widgets,
  privacy: false,
};
const select = (title: string, value: string, list: string[], change: (v: string) => void) => (
  <select aria-label={title} value={value} onChange={(e) => change(e.target.value)}>
    {list.map((k) => (
      <option key={k}>{k}</option>
    ))}
  </select>
);
export default function Journal({ db, uid }: { db: DB; uid: string }) {
  const [page, go] = useState("Dashboard"),
    [prefs, apply] = useState<Row>(defaults),
    [ready, start] = useState(false),
    [saved, setSaved] = useState(false);
  const [accounts, list] = useState<Row[]>([]),
    [stats, report] = useState<Row[]>([]),
    [rows, show] = useState<Row[]>([]),
    [offset, skip] = useState(0),
    [dimension, group] = useState("instrument"),
    [search, find] = useState(""),
    [archived, archive] = useState(false),
    [trash, bin] = useState(false),
    [file, open] = useState("");
  const [error, msg] = useState(""),
    [loading, load] = useState(false),
    [modal, edit] = useState<Row | null>(null),
    [seq, update] = useState(0),
    [online, connect] = useState(true);
  const refresh = () => update((v) => v + 1),
    queue = useRef(Promise.resolve());
  function save(change: Row) {
    if ("ids" in change || "period" in change) {
      skip(0);
      open("");
      if ("ids" in change) filter({});
    }
    const settings = { ...prefs, ...change };
    apply(settings);
    queue.current = queue.current
      .then(async () => {
        checked(await db.from("preferences").upsert({ owner: uid, settings }));
      })
      .catch((e) => msg("Preference not saved. " + e.message));
  }
  function navigate(path: string) {
    show([]);
    report([]);
    go(path);

    skip(0);
    find("");
    open("");
    bin(false);
    archive(false);
  }
  const [current, setCurrent] = useState<Row[] | null>(null),
    [baseline, setBaseline] = useState<Row[] | null>(null),
    [filters, filter] = useState<Row>({}),
    [system, systemDark] = useState(() => matchMedia("(prefers-color-scheme: dark)").matches);
  const dark =
    prefs.theme === "Dark" || prefs.theme === "Dim" || (prefs.theme === "System" && system);
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const sync = () => systemDark(media.matches);
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  useLayoutEffect(() => {
    document.documentElement.dataset.ui = prefs.r12Style === "Legacy" ? "legacy" : "modern";
    document.documentElement.classList.toggle("dark", dark);
    document.documentElement.classList.toggle("dim", prefs.theme === "Dim");
    window.dispatchEvent(new Event("ui10"));
  }, [prefs.r12Style, prefs.theme, dark]);
  const active = accounts.filter((a) => !a.archived),
    matching = active.filter((a) => prefs.ids == null || prefs.ids.includes(a.id)),
    selected = matching.length ? matching : active,
    ids = selected.map((a) => a.id);
  const zone = selected[0]?.zone || "UTC";
  const { lo: from, hi: to } = range(
    prefs.period,
    prefs.start,
    prefs.end,
    Temporal.Now.plainDateISO(zone),
  );
  const comparison = new URLSearchParams(prefs.comparison || "");
  const data = useMemo(
    () =>
      current && page === "Dashboard" && !prefs.privacy
        ? dashboard(current, selected, zone, to, filters)
        : null,
    [current, accounts, prefs, filters, page],
  );
  const prior = useMemo(
    () =>
      baseline && page === "Dashboard" && !prefs.privacy
        ? dashboard(baseline, selected, zone, comparison.get("priorTo"), filters)
        : null,
    [baseline, accounts, prefs, filters, page],
  );
  const masked = prefs.privacy,
    review = (
      { Notebook: "Notebook", Playbooks: "Playbook", Missed: "Missed", Progress: "Progress" } as Row
    )[page];
  const newRow = (table = "trades", row: Row = {}) => edit({ table, row });
  useEffect(() => {
    const status = () => connect(navigator.onLine);
    status();
    window.addEventListener("online", status);
    window.addEventListener("offline", status);
    return () => {
      window.removeEventListener("online", status);
      window.removeEventListener("offline", status);
    };
  }, []);
  useEffect(() => {
    let valid = true;
    (async () => {
      const [a, p] = await Promise.all([
        db.from("accounts").select().order("favorite", { ascending: false }).order("name"),
        db.from("preferences").select().maybeSingle(),
      ]);
      if (valid) {
        list(checked(a));
        if (!ready) apply({ ...defaults, ...checked(p)?.settings });
        start(true);
      }
    })().catch((e) => msg(e.message));
    return () => {
      valid = false;
    };
  }, [seq, online]);
  useEffect(() => {
    setCurrent(null);
    setBaseline(null);
    if (!ready || masked) return;
    const ctrl = new AbortController();
    let valid = true;
    load(true);
    show([]);
    report([]);
    msg("");
    const timer = setTimeout(async () => {
      try {
        if (page === "Dashboard") {
          const [now, prev] = await Promise.all([
            readHistory(db, selected, zone, from, to, ctrl.signal),
            comparison.get("priorFrom")
              ? readHistory(
                  db,
                  selected,
                  zone,
                  comparison.get("priorFrom"),
                  comparison.get("priorTo"),
                  ctrl.signal,
                )
              : null,
          ]);
          if (valid) {
            setCurrent(now);
            setBaseline(prev);
          }
          return;
        }
        const reports = ["Reports", "Calendar", "Prop firms"].includes(page);
        if (reports) {
          const zones = Array.from(new Set(selected.map((a) => a.zone)));
          const results = await Promise.all(
            zones.map(async (zone) =>
              checked(
                await db.rpc("overview", {
                  ids: selected.filter((a) => a.zone === zone).map((a) => a.id),
                  ...range(prefs.period, prefs.start, prefs.end, Temporal.Now.plainDateISO(zone)),
                  dimension: page === "Reports" ? dimension : "day",
                }),
              ),
            ),
          );
          if (valid) report(results.flat());
          return;
        }
        const table =
          page === "Trades" || page === "Import"
            ? "trades"
            : page === "Ledger"
              ? "cash"
              : "reviews";
        if (["Accounts", "Settings"].includes(page)) return;
        const { lo, hi } = range(
          prefs.period,
          prefs.start,
          prefs.end,
          selected.length === 1 ? Temporal.Now.plainDateISO(selected[0]!.zone) : undefined,
        );
        let q = db.from(table).select();
        if (table === "trades") {
          if (!ids.length) return;
          q = q.in("account", ids).eq("deleted", trash).order("occurred", { ascending: false });
          if (page === "Import") q = q.not("batch", "is", null);
          if (search) q = q.ilike("symbol", "%" + search + "%");
          if (lo && hi)
            q = q.or(
              selected
                .map((a) => {
                  const { lo, hi } = range(
                    prefs.period,
                    prefs.start,
                    prefs.end,
                    Temporal.Now.plainDateISO(a.zone),
                  ) as { lo: string; hi: string };
                  const zone = a.zone,
                    from = Temporal.PlainDate.from(lo).toZonedDateTime(zone).toInstant(),
                    until = Temporal.PlainDate.from(hi)
                      .add({ days: 1 })
                      .toZonedDateTime(zone)
                      .toInstant();
                  return (
                    "and(account.eq." +
                    a.id +
                    ",occurred.gte." +
                    String(from) +
                    ",occurred.lt." +
                    String(until) +
                    ")"
                  );
                })
                .join(","),
            );
        } else {
          if (table === "cash") {
            if (!ids.length) return;
            q = q.in("account", ids);
          } else {
            q = ids.length
              ? q.or("account.is.null,account.in.(" + ids.join(",") + ")")
              : q.is("account", null);
            if (review) q = q.eq("kind", review);
            else if (page === "Journal")
              q = q.in("kind", ["Daily", "Weekly", "Monthly", "Plan", "Checklist", "Psychology"]);
            if (search) q = q.ilike("body", "%" + search + "%");
          }
          if (lo && hi) q = q.gte("day", lo).lte("day", hi);
          q = q.order("day", { ascending: false });
        }
        const result = checked(
          await q
            .order("id")
            .range(offset, offset + 40)
            .abortSignal(ctrl.signal),
        );
        if (valid) {
          if (!result.length && offset > 0) skip(Math.max(0, offset - 40));
          else show(result);
        }
      } catch (e: any) {
        if (valid) msg(e.message);
      } finally {
        if (valid) load(false);
      }
    }, 170);
    return () => {
      valid = false;
      ctrl.abort();
      clearTimeout(timer);
    };
  }, [
    ready,
    page,
    accounts,
    dimension,
    offset,
    prefs.ids,
    prefs.period,
    prefs.start,
    prefs.end,
    prefs.comparison,
    masked,
    search,
    trash,
    online,
  ]);
  async function mutate(task: PromiseLike<any>) {
    try {
      checked(await task);
      refresh();
    } catch (e: any) {
      msg(e.message);
    }
  }
  const add = () => (!active.length ? newRow("accounts") : newRow("trades", { format: "Quick" }));
  const pagination = (
    <footer>
      <button disabled={!offset} onClick={() => skip(offset - 40)}>
        Previous
      </button>
      Page {offset / 40 + 1}
      <button disabled={rows.length <= 40} onClick={() => skip(offset + 40)}>
        Next
      </button>
    </footer>
  );
  const layout: string[] = Array.isArray(prefs.layout)
    ? prefs.layout.filter((k: string) => widgets.includes(k))
    : widgets;
  const logout = async () => {
    const r = await db.auth.signOut();
    if (r.error) msg(r.error.message);
    else location.replace("/");
  };
  async function route(path: string) {
    const [, slug, id] = path.split("/");
    if (slug === "trades" && id) {
      try {
        const row = checked(
          await db
            .from("trades")
            .select()
            .eq("id", decodeURIComponent(id))
            .eq("deleted", false)
            .single(),
        );
        newRow("trades", row);
      } catch (e: any) {
        msg(e.message);
      }
      return;
    }
    if (slug === "journal" && id)
      save({ period: "Custom Range", start: id, end: id, comparison: "" });
    const next =
      Object.keys(routes).find((k) => k.toLowerCase().replaceAll(" ", "-") === slug) || "Dashboard";
    if (page !== next) navigate(next);
    else refresh();
  }
  if (!ready) return <div className="p-6">{error || "Loading preferences…"}</div>;
  return (
    <TooltipProvider delayDuration={350} skipDelayDuration={150}>
      <Workspace.Provider
        value={{
          page,
          prefs,
          accounts: active,
          save,
          open: route,
          refresh,
          data,
          prior,
          error,
          dark,
          zone,
          from,
          to,
        }}
      >
        <Shell>
          {!masked && (
            <Header
              rows={current || []}
              filters={filters}
              change={filter}
              add={trash || !ids.length ? undefined : add}
            />
          )}
          {!masked && page === "Dashboard" && selected.length > 0 && (
            <DashboardContent
              key={prefs.r12Style}
              data={data}
              loading={!data && !error}
              error={error}
              refresh={refresh}
              query=""
            />
          )}
          <div className="cloud" style={{ padding: page === "Dashboard" ? 0 : 16 }}>
            {!online && (
              <p role="alert">Offline · changes are not synced. Reconnect before saving.</p>
            )}
            {!ready ? (
              <p>{error || "Loading preferences…"}</p>
            ) : masked ? (
              <section className="panel">
                <h2>Private view</h2>
                <p>Journal details are hidden.</p>
                <button onClick={() => save({ privacy: false })}>Turn off Privacy Mode</button>
              </section>
            ) : (
              <>
                {error && <p role="alert">{error}</p>}
                {!active.length &&
                  [
                    "Dashboard",
                    "Trades",
                    "Ledger",
                    "Import",
                    "Calendar",
                    "Reports",
                    "Prop firms",
                  ].includes(page) && (
                    <article className="panel">
                      <h2>Start your journal</h2>
                      <p>Create an account with its starting balance and trading timezone.</p>
                      <button className="primary" onClick={() => newRow("accounts")}>
                        Create account
                      </button>
                    </article>
                  )}
                {!!active.length && !ids.length && !["Accounts", "Settings"].includes(page) && (
                  <p>Choose accounts to see their records.</p>
                )}
                {page === "Reports" &&
                  select(
                    "Group results",
                    dimension,
                    [
                      "instrument",
                      "direction",
                      "session",
                      "strategy",
                      "setup",
                      "weekday",
                      "hour",
                      "day",
                      "week",
                      "month",
                      "year",
                    ],
                    group,
                  )}
                {stats.map((r) => {
                  const a = selected.find((x) => x.id === r.id);
                  return a ? (
                    <Analytics key={a.id} a={a} r={r} layout={layout} page={page} />
                  ) : null;
                })}
                {page === "Accounts" && (
                  <>
                    <header>
                      <input
                        placeholder="Search accounts"
                        value={search}
                        onChange={(e) => find(e.target.value)}
                      />
                      <button onClick={() => archive(!archived)}>
                        {archived ? "Active" : "Archived"}
                      </button>
                      <button onClick={() => newRow("accounts")}>Create account</button>
                    </header>
                    {accounts
                      .filter(
                        (a) =>
                          a.archived === archived &&
                          a.name.toLowerCase().includes(search.toLowerCase()),
                      )
                      .map((a) => (
                        <article className="panel" key={a.id}>
                          <h2>{a.name}</h2>
                          <p>
                            {a.kind} · {a.zone} · Starting{" "}
                            <Money v={a.opening} c={a.currency} neutral />
                          </p>
                          <footer>
                            <button onClick={() => newRow("accounts", a)}>Edit</button>
                            <button
                              onClick={() =>
                                newRow("accounts", { ...a, id: undefined, name: a.name + " copy" })
                              }
                            >
                              Duplicate
                            </button>
                            <button
                              onClick={() =>
                                mutate(
                                  db
                                    .from("accounts")
                                    .update({ favorite: !a.favorite })
                                    .eq("id", a.id),
                                )
                              }
                            >
                              {a.favorite ? "Unfavourite" : "Favourite"}
                            </button>
                            <button
                              onClick={() =>
                                mutate(
                                  db
                                    .from("accounts")
                                    .update({ archived: !archived })
                                    .eq("id", a.id),
                                )
                              }
                            >
                              {archived ? "Restore" : "Archive"}
                            </button>
                            {archived && (
                              <button
                                onClick={() => {
                                  if (confirm("Delete this empty account?"))
                                    void mutate(db.from("accounts").delete().eq("id", a.id));
                                }}
                              >
                                Delete
                              </button>
                            )}
                          </footer>
                        </article>
                      ))}
                  </>
                )}
                {page === "Import" && !!active.length && (
                  <>
                    <Importer key={ids.join(",")} accounts={selected} db={db} done={refresh} />
                    <h2>Import history</h2>
                    {Array.from(new Set(rows.slice(0, 40).map((r) => r.batch))).map((batch) => (
                      <div key={batch} className="item">
                        {batch}
                        <button
                          onClick={() => {
                            if (confirm("Move every trade in this batch to trash?"))
                              void mutate(
                                db.from("trades").update({ deleted: true }).eq("batch", batch),
                              );
                          }}
                        >
                          Roll back batch
                        </button>
                      </div>
                    ))}
                    {pagination}
                  </>
                )}
                {(page === "Trades" || page === "Ledger" || page === "Journal" || review) && (
                  <>
                    <header>
                      {page !== "Ledger" && (
                        <input
                          placeholder={page === "Trades" ? "Search instruments" : "Search entries"}
                          value={search}
                          onChange={(e) => {
                            skip(0);
                            find(e.target.value);
                          }}
                        />
                      )}
                      {page === "Trades" ? (
                        <button
                          onClick={() => {
                            bin(!trash);
                            skip(0);
                          }}
                        >
                          {trash ? "Trade history" : "Trash"}
                        </button>
                      ) : (
                        <button
                          onClick={() =>
                            page === "Ledger"
                              ? active.length
                                ? newRow("cash")
                                : newRow("accounts")
                              : newRow("reviews", {
                                  kind: review || "Daily",
                                  day:
                                    from && from === to
                                      ? from
                                      : Temporal.Now.plainDateISO(zone).toString(),
                                })
                          }
                        >
                          New entry
                        </button>
                      )}
                    </header>
                    {!rows.length && !loading && <p>No matching records.</p>}
                    {rows.slice(0, 40).map((r) => {
                      const table =
                          page === "Trades" ? "trades" : page === "Ledger" ? "cash" : "reviews",
                        a = accounts.find((x) => x.id === r.account),
                        c = a?.currency || "USD";
                      return (
                        <article className="panel record" key={r.id}>
                          <header>
                            <h2>
                              {r.symbol || r.kind} {r.side} <small>{a?.name}</small>
                            </h2>
                            <small>
                              {r.occurred
                                ? new Date(r.occurred).toLocaleString("en-GB", {
                                    timeZone: a?.zone,
                                  })
                                : r.day}{" "}
                              · {r.state || r.status}
                            </small>
                          </header>
                          {table === "trades" && (
                            <>
                              <Money v={r.state === "Closed" ? r.net : null} c={c} />{" "}
                              {r.risk && r.net != null && (
                                <span className={r.net > 0 ? "gain" : r.net < 0 ? "loss" : ""}>
                                  {r.net > 0 ? "+" : ""}
                                  {(r.net / r.risk).toFixed(2)}R
                                </span>
                              )}
                              {r.details.stop && (
                                <>
                                  {" "}
                                  <span className="loss">SL</span> {r.details.stop}{" "}
                                  <Money v={r.details.stopOutcome} c={c} />
                                </>
                              )}
                              {r.details.target && (
                                <>
                                  {" "}
                                  <span className="gain">TP</span> {r.details.target}{" "}
                                  <Money v={r.details.targetOutcome} c={c} />
                                </>
                              )}
                            </>
                          )}
                          {table === "cash" && (
                            <Money
                              v={
                                ["Withdrawal", "Payout", "Fee", "Reset", "Challenge"].includes(
                                  r.kind,
                                )
                                  ? -r.amount
                                  : r.amount
                              }
                              c={c}
                              neutral={false}
                            />
                          )}
                          <p>{r.body || r.details?.notes || r.memo}</p>
                          <footer>
                            {!trash && <button onClick={() => newRow(table, r)}>Edit</button>}
                            {table === "trades" && !trash && (
                              <button
                                onClick={() =>
                                  newRow(table, {
                                    ...r,
                                    id: undefined,
                                    reference: null,
                                    details: { ...r.details, reference: "" },
                                  })
                                }
                              >
                                Duplicate
                              </button>
                            )}
                            {table !== "cash" && (
                              <button onClick={() => open(file === r.id ? "" : r.id)}>
                                Images
                              </button>
                            )}
                            {table !== "reviews" && (
                              <button
                                onClick={() => {
                                  if (confirm(trash ? "Restore trade?" : "Delete this record?"))
                                    void mutate(
                                      table === "trades"
                                        ? db.from(table).update({ deleted: !trash }).eq("id", r.id)
                                        : db.from(table).delete().eq("id", r.id),
                                    );
                                }}
                              >
                                {trash ? "Restore" : "Delete"}
                              </button>
                            )}
                          </footer>
                          {file === r.id && <Files db={db} path={uid + "/" + r.id} />}
                        </article>
                      );
                    })}
                    {pagination}
                  </>
                )}
                {page === "Settings" && (
                  <>
                    <section className="panel stack">
                      <h2>Appearance</h2>
                      <label>
                        Interface
                        {select("Interface", prefs.r12Style, ["Modern", "Legacy"], (style) =>
                          save({ r12Style: style }),
                        )}
                      </label>
                      <label>
                        Colour mode
                        {select(
                          "Colour mode",
                          prefs.theme,
                          ["Light", "Dark", "Dim", "System"],
                          (theme) => save({ theme }),
                        )}
                      </label>
                    </section>
                    <button onClick={logout}>Sign out</button>
                    <Security db={db} />
                    <Backup db={db} uid={uid} selected={selected} prefs={prefs} done={refresh} />
                    <section className="panel">
                      <h2>About</h2>
                      <h3>The Journal Lab Cloud · v3.0.0</h3>
                      <p>
                        Build {process.env.NEXT_PUBLIC_BUILD || "development"} ·{" "}
                        {process.env.NEXT_PUBLIC_DATE || "Unreleased"}
                      </p>
                      <p>Manual trading records, private cloud storage and mobile reporting.</p>
                      <small>ForeignerK47 · Based on LuxAlgo Trade Journal · MIT</small>
                    </section>
                  </>
                )}
                {modal && (
                  <Editor
                    db={db}
                    uid={uid}
                    table={modal.table}
                    row={modal.row}
                    accounts={
                      selected.length
                        ? [...selected, ...active.filter((a) => !ids.includes(a.id))]
                        : active
                    }
                    close={() => {
                      edit(null);
                      if (saved) refresh();
                      setSaved(false);
                    }}
                    onSaved={() => setSaved(true)}
                    done={() => {
                      edit(null);
                      setSaved(false);
                      refresh();
                    }}
                  />
                )}
              </>
            )}
          </div>
        </Shell>
      </Workspace.Provider>
    </TooltipProvider>
  );
}
