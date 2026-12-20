"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, ArrowDownUp, Plus, Search } from "lucide-react";
import { useApi, postJson } from "@/lib/use-api";
import { Pnl } from "./pnl";
import { Button } from "./ui/button";
import { FilterBar, useFilters } from "./filter-bar";
import { usePrivacy } from "./privacy";
import { AddTradeDialog } from "./add-trade-dialog";
import { EquityArea } from "./charts/equity-area";
import { dayKeyOf } from "@luxalgo/journal-core";
import { Dialog, DialogTitle, DialogContent } from "./ui/dialog";

export function Strip({
  title,
  options,
  value,
  change,
  children,
}: {
  title: string;
  options: string[];
  value: string;
  change: (x: string) => void;
  children?: React.ReactNode;
}) {
  return (
    <div className="desk12">
      <strong>{title}</strong>
      <div className="segments12" role="group" aria-label={title}>
        {options.map((label) => (
          <button
            key={label}
            type="button"
            aria-pressed={value === label}
            onClick={() => change(label)}
          >
            {label}
          </button>
        ))}
      </div>
      {children}
    </div>
  );
}
export function NameEditor({
  id,
  name,
  refresh,
}: {
  id: string;
  name: string;
  refresh: () => void;
}) {
  const [open, set] = useState(false),
    [v, edit] = useState(name),
    [error, fail] = useState("");
  return (
    <>
      <Button
        size="sm"
        variant="outline"
        onClick={() => {
          edit(name);
          set(true);
        }}
      >
        Rename
      </Button>
      <Dialog
        open={open}
        onOpenChange={(v) => {
          if (v || name === editValue() || confirm("Discard account name changes?")) set(v);
        }}
      >
        <DialogContent>
          <DialogTitle>Rename account</DialogTitle>
          <form
            className="grid gap-4"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!v.trim()) return;
              try {
                await postJson("/api/accounts/" + id, { name: v.trim() }, "PATCH");
                refresh();
                set(false);
              } catch {
                fail("Could not update account. Try again.");
              }
            }}
          >
            <label>
              Account name
              <input
                className="mt-2 block w-full rounded-lg border p-3"
                value={v}
                onChange={(e) => edit(e.target.value)}
                required
                maxLength={100}
              />
            </label>
            {error && <span role="alert">{error}</span>}
            <Button disabled={!v.trim() || v.trim() === name}>Save name</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
  function editValue() {
    return v;
  }
}
type LedgerRow = {
  key: string;
  symbol: string;
  direction: string;
  status: string;
  net: number;
  fees: number;
  currency: string;
  quantity: number;
  opened: string;
  closed: string | null;
};
export function Ledger({ advanced }: { advanced: () => void }) {
  const { query, timeZone } = useFilters(),
    hidden = usePrivacy(),
    router = useRouter();
  const [find, set] = useState(""),
    [stable, commit] = useState(""),
    [order, sort] = useState("new"),
    [offset, page] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => {
      commit(find);
      page(0);
    }, 200);
    return () => clearTimeout(t);
  }, [find]);
  useEffect(() => page(0), [query]);
  const { data, error, refresh } = useApi<{ total: number; rows: LedgerRow[] }>(
    "/api/ledger?" +
      query +
      "&" +
      new URLSearchParams({ offset: String(offset), find: stable, order }),
  );
  const open = (r: LedgerRow) => router.push("/trades/" + encodeURIComponent(r.key) + "?" + query);
  return (
    <>
      <FilterBar
        title="Trades"
        actions={
          <AddTradeDialog
            onSaved={() => {
              page(0);
              refresh();
            }}
          />
        }
      />
      <section className="mx-4 mb-6 min-w-0 rounded-xl border bg-card">
        <div className="flex flex-wrap items-center gap-3 border-b p-4">
          <strong className="mr-auto">Trade ledger</strong>
          <label className="flex max-w-full items-center gap-2 rounded-lg border px-3 py-2 text-sm">
            <Search size={15} />
            <input
              className="min-w-0"
              aria-label="Filter ledger symbols"
              placeholder="Find symbol"
              value={find}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              sort(order === "new" ? "old" : "new");
              page(0);
            }}
          >
            <ArrowDownUp />
            {order === "new" ? "Newest" : "Oldest"}
          </Button>
          <Button size="sm" variant="outline" onClick={advanced}>
            Columns & bulk actions
          </Button>
          {!hidden && (
            <a className="text-sm underline" href={"/api/export?format=csv&" + query} download>
              Export CSV
            </a>
          )}
        </div>
        {find && (
          <p className="p-3 text-xs">
            Symbol search narrows this list. Export and bulk actions use the reporting filters.
          </p>
        )}
        <div className="trade12 hidden border-b bg-muted text-xs text-muted-foreground md:grid">
          {["Symbol", "Side", "Opened", "Closed", "Quantity", "Fees", "Net P&L", ""].map((h) => (
            <span key={h}>{h}</span>
          ))}
        </div>
        {error ? (
          <Button onClick={refresh}>Retry ledger</Button>
        ) : !data ? (
          <p role="status" className="animate-pulse p-6">
            Loading trades…
          </p>
        ) : !data.rows.length ? (
          <p className="p-6">No matching trades.</p>
        ) : (
          data.rows.map((r) => (
            <button
              key={r.key}
              className="trade12 grid w-full border-b text-sm hover:bg-muted"
              onClick={() => open(r)}
            >
              <strong>{r.symbol}</strong>
              <span>{r.direction}</span>
              <span>{dayKeyOf(r.opened, timeZone)}</span>
              <span>{r.closed ? dayKeyOf(r.closed, timeZone) : "Open"}</span>
              <span>{hidden ? "••••" : r.quantity}</span>
              <Pnl value={-r.fees} currency={r.currency} />
              {r.closed ? <Pnl value={r.net} currency={r.currency} /> : <span>—</span>}
              <ArrowUpRight size={15} />
            </button>
          ))
        )}
        <footer className="flex flex-wrap items-center gap-2 p-4 text-xs">
          <span className="mr-auto">
            {data?.total ? offset + 1 : 0}–{offset + (data?.rows.length || 0)} of{" "}
            {data?.total ?? "…"}
          </span>
          <Button variant="outline" size="sm" disabled={!offset} onClick={() => page(offset - 50)}>
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={!data || offset + 50 >= data.total}
            onClick={() => page(offset + 50)}
          >
            Next
          </Button>
        </footer>
      </section>
    </>
  );
}
export function Curve12({
  points,
  currency,
}: {
  points: { t: string; cumNetPnl: number }[];
  currency: string;
}) {
  const [series, set] = useState("Cumulative P&L"),
    [span, windowSize] = useState("All Time");
  let peak = 0;
  const rows = points.map((p) => {
    peak = Math.max(peak, p.cumNetPnl);
    return {
      ...p,
      cumNetPnl:
        series === "Drawdown" ? p.cumNetPnl - peak : series === "P&L peak" ? peak : p.cumNetPnl,
    };
  });
  const end = Date.parse(points.at(-1)?.t || "");
  return (
    <>
      <div className="mb-3 flex flex-wrap gap-2 text-xs">
        <select
          className="rounded-md border bg-card p-2"
          aria-label="Chart series"
          value={series}
          onChange={(e) => set(e.target.value)}
        >
          {["Cumulative P&L", "Drawdown", "P&L peak", "Balance", "Equity"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select
          className="ml-auto rounded-md border bg-card p-2"
          aria-label="Chart window"
          value={span}
          onChange={(e) => windowSize(e.target.value)}
        >
          {["All Time", "7 days", "30 days", "90 days"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      {["Equity", "Balance"].includes(series) ? (
        <p className="rounded-lg bg-muted p-6 text-sm">
          {series} history unavailable for this reporting series. A current snapshot cannot
          establish past account values.
        </p>
      ) : (
        <EquityArea
          valueLabel={series}
          currency={currency}
          data={rows.filter(
            (p) => span === "All Time" || Date.parse(p.t) > end - parseInt(span) * 86400000,
          )}
        />
      )}
    </>
  );
}
export function RoutineGoal({ completed, total }: { completed: number; total: number }) {
  const [goal, set] = useState(""),
    [draft, edit] = useState(""),
    [open, show] = useState(false);
  useEffect(() => {
    let g = localStorage.getItem("routine12") || "";
    set(g);
    edit(g);
  }, []);
  return (
    <div className="desk12">
      <strong>Daily routine goal</strong>
      <span>
        {goal
          ? completed +
            " of " +
            goal +
            " completed · " +
            (completed >= +goal ? "Met" : "In progress")
          : "No target set"}
      </span>
      <Button size="sm" variant="outline" onClick={() => show(!open)}>
        <Plus />
        Edit goal
      </Button>
      {open && (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            localStorage.setItem("routine12", draft);
            set(draft);
            show(false);
          }}
        >
          <input
            type="number"
            min={1}
            max={Math.max(1, total)}
            placeholder="Target"
            aria-label="Routine goal"
            className="w-24 rounded border p-2"
            value={draft}
            onChange={(e) => edit(e.target.value)}
          />
          <Button>Save</Button>
          <span>Clear to remove · This browser</span>
        </form>
      )}
    </div>
  );
}
