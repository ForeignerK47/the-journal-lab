"use client";
import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Star, ChevronDown, Layers, Search } from "lucide-react";
import { useApi } from "@/lib/use-api";
import { usePrivacy } from "./privacy";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogTitle } from "./ui/dialog";
import { useFilters } from "./filter-bar";
import { Freshness, Period10 } from "./period10";
import { Pnl } from "./pnl";
import { fmtPercent, fmtMoney } from "@/lib/utils";
export function useModern() {
  const [modern, set] = useState(false);
  useEffect(() => {
    const sync = () => set(document.documentElement.dataset.ui === "modern");
    sync();
    window.addEventListener("ui10", sync);
    return () => window.removeEventListener("ui10", sync);
  }, []);
  return modern;
}
type Account = {
  id: string;
  name: string;
  currency: string;
  broker: string;
  archivedAt: string | null;
  initialBalance: number;
  snapshot?: { balance?: number; equity?: number };
};
export function Workspace11() {
  const route = usePathname(),
    router = useRouter(),
    params = useSearchParams(),
    f = useFilters(),
    privacy = usePrivacy();
  const { data, error, refresh } = useApi<{ accounts: Account[] }>("/api/accounts");
  const [open, set] = useState(false),
    [query, search] = useState(""),
    [draft, select] = useState<string[]>([]),
    [stars, star] = useState<string[]>([]);
  const ids = params.get("accounts")?.split(",").filter(Boolean) || [];
  const list = data?.accounts.filter((a) => !a.archivedAt || ids.includes(a.id)) || [];
  const current = list.find((a) => ids[0] === a.id);
  const groups = Array.from(new Set(list.map((a) => a.broker || "Manual")));
  function apply(all = false) {
    const q = new URLSearchParams(params.toString());
    if (all) q.delete("accounts");
    else q.set("accounts", draft.join(","));
    if (!q.size) q.set("range", "all");
    router.replace(route + "?" + q, { scroll: false });
    set(false);
  }
  return (
    <section
      aria-label="Reporting workspace"
      className="flex min-w-0 flex-wrap items-center gap-2 border-b bg-card px-4 py-2.5 text-xs"
    >
      <Button
        variant="outline"
        size="sm"
        className="max-w-full"
        onClick={() => {
          refresh();
          select(ids);
          search("");
          star((localStorage.getItem("stars12") || "").split(",").filter(Boolean));
          set(true);
        }}
      >
        <Layers size={15} />
        <span className="truncate">
          {privacy
            ? "Accounts"
            : ids.length > 1
              ? ids.length + " accounts"
              : ids.length
                ? current?.name || "Selected account"
                : "All accounts"}
        </span>
        <ChevronDown size={14} />
      </Button>
      <Freshness />
      <div className="mr-auto" />
      <Period10 {...f} />
      {!privacy && <PeriodReview query={f.query} route={route} />}
      <Dialog open={open} onOpenChange={set}>
        <DialogContent className="max-h-[88dvh] overflow-y-auto max-sm:top-auto max-sm:bottom-0 max-sm:translate-y-0">
          <DialogTitle>Reporting accounts</DialogTitle>
          {privacy ? (
            <p>Turn off Privacy Mode to identify accounts.</p>
          ) : (
            <>
              <label className="flex items-center gap-2 rounded-md border p-3">
                <Search size={16} />
                <input
                  className="min-w-0 flex-1"
                  placeholder="Search accounts"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
              </label>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => select(list.map((a) => a.id))}>
                  Select all
                </Button>
                <Button variant="ghost" onClick={() => select([])}>
                  Clear
                </Button>
              </div>
              {error && <p role="alert">Could not load accounts.</p>}
              {!list.some((a) => a.name.toLowerCase().includes(query.toLowerCase())) && (
                <p>No matches</p>
              )}
              {groups.map((g) => (
                <div key={g}>
                  <strong className="text-xs uppercase text-muted-foreground">{g}</strong>
                  {list
                    .filter(
                      (a) =>
                        (a.broker || "Manual") === g &&
                        a.name.toLowerCase().includes(query.toLowerCase()),
                    )
                    .sort((a, b) => Number(stars.includes(b.id)) - Number(stars.includes(a.id)))
                    .map((a) => (
                      <div key={a.id} className="flex items-center gap-2 border-b text-sm">
                        <label className="flex min-h-11 flex-1 items-center gap-3 break-all">
                          <input
                            type="checkbox"
                            checked={draft.includes(a.id)}
                            onChange={() =>
                              select(
                                draft.includes(a.id)
                                  ? draft.filter((x) => x !== a.id)
                                  : [...draft, a.id],
                              )
                            }
                          />
                          {a.name} · {a.currency}
                        </label>
                        <button
                          className="p-3"
                          aria-label={"Favourite " + a.name}
                          aria-pressed={stars.includes(a.id)}
                          onClick={() => {
                            const next = stars.includes(a.id)
                              ? stars.filter((x) => x !== a.id)
                              : [...stars, a.id];
                            star(next);
                            localStorage.setItem("stars12", next.join(","));
                          }}
                        >
                          <Star size={16} fill={stars.includes(a.id) ? "currentColor" : "none"} />
                        </button>
                      </div>
                    ))}
                </div>
              ))}
              {new Set(list.filter((a) => draft.includes(a.id)).map((a) => a.currency)).size >
                1 && <p>Mixed currencies. Combined monetary metrics unavailable.</p>}
              <div className="flex justify-between">
                <Button variant="outline" onClick={() => apply(true)}>
                  All accounts
                </Button>
                <Button disabled={!draft.length} onClick={() => apply()}>
                  Apply selection
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
export function Snapshot11() {
  const p = useSearchParams(),
    privateMode = usePrivacy();
  const a = useApi<{ accounts: Account[] }>("/api/accounts").data?.accounts.find(
    (a) => a.id === p.get("accounts"),
  );
  const show = (v?: number) =>
    privateMode ? "••••" : a && v != null ? fmtMoney(v, a.currency).replace("+", "") : "—";
  return (
    <section className="card-sheen h-full px-4 pt-5 pl-8 text-xs text-muted-foreground">
      {a?.snapshot ? "Balance & equity" : "Starting balance"}
      <div className="my-2 text-2xl font-semibold text-foreground tabular-nums">
        {show(a?.snapshot ? a.snapshot.balance : a?.initialBalance)}
      </div>
      {a ? "Equity " + show(a.snapshot?.equity) : "Select one account"}
    </section>
  );
}

type Overview = {
  currencyScope: { currency: string; monetary: boolean };
  metrics: null | {
    winRate: number;
    netPnl: number;
    closedTrades: number;
    grossPnl: number;
    fees: number;
    expectancy: number | null;
    maxDrawdown: number;
  };
};
function PeriodReview({ query, route }: { query: string; route: string }) {
  const [open, set] = useState(false);
  const { data, error, refresh } = useApi<Overview>(
    open ? "/api/stats?view=overview&" + query : null,
  );
  const m = data?.metrics,
    c = data?.currencyScope.currency || "USD";
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => set(true)}>
        {route === "/risk" ? "Historical performance" : "Overview"}
      </Button>
      <Dialog open={open} onOpenChange={set}>
        <DialogContent className="max-h-[88dvh] overflow-auto max-sm:top-auto max-sm:bottom-0 max-sm:translate-y-0">
          <DialogTitle>Reporting overview</DialogTitle>
          <p className="text-sm text-muted-foreground">
            Closed trades for the selected accounts and period. Live risk, snapshots and transaction
            dates stay independent.
          </p>
          {error ? (
            <Button onClick={refresh}>Retry summary</Button>
          ) : !data ? (
            <div role="status" className="animate-pulse rounded bg-muted p-5">
              Loading performance…
            </div>
          ) : !m ? (
            <p>Choose accounts with one reporting currency.</p>
          ) : !m.closedTrades ? (
            <p>No closed trades in this selection.</p>
          ) : (
            <dl className="grid grid-cols-2 gap-2 tabular-nums">
              {[
                ["Net P&L", m.netPnl],
                ["Gross P&L", m.grossPnl],
                ["Fees", -m.fees],
                ["Maximum drawdown", -Math.abs(m.maxDrawdown)],
                ["Expectancy", m.expectancy],
                ["Win rate", fmtPercent(m.winRate)],
              ].map(([k, v]) => (
                <div key={String(k)} className="min-w-0 rounded-lg border p-3">
                  <dt className="text-xs text-muted-foreground">{k}</dt>
                  <dd className="mt-1 text-lg font-semibold [overflow-wrap:anywhere]">
                    {typeof v === "number" ? <Pnl value={v} currency={c} /> : (v ?? "—")}
                  </dd>
                </div>
              ))}
            </dl>
          )}
          <div className="flex flex-wrap gap-3 text-sm">
            <a className="underline" href={"/trades?" + query}>
              Review trades
            </a>
            <a className="underline" href={"/reports?" + query}>
              Open reports
            </a>
            <a className="ml-auto underline" download href={"/api/export?format=csv&" + query}>
              Export CSV
            </a>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
