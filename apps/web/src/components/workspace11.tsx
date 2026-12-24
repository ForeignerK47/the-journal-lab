"use client";
import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Star, ChevronDown, Layers, Search } from "lucide-react";
import { useWorkspace, Link } from "./bridge";
import { usePrivacy } from "./privacy";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogTitle } from "./ui/dialog";
import { Period10 } from "./period10";
import { Pnl } from "./pnl";
import { fmtPercent, fmtMoney } from "@/lib/utils";
export function useModern() {
  return useWorkspace().prefs.r12Style !== "Legacy";
}
export function Workspace11() {
  const { page, prefs, accounts, save, error, refresh, zone, from, to } = useWorkspace(),
    privacy = usePrivacy();
  const [open, set] = useState(false),
    [query, search] = useState(""),
    [draft, select] = useState<string[]>([]),
    [stars, star] = useState<string[]>([]);
  const ids: string[] = accounts.filter((a) => prefs.ids?.includes(a.id)).map((a) => a.id),
    list = accounts.map((a) => ({
      ...a,
      id: String(a.id),
      name: String(a.name),
      currency: a.currency,
      broker: a.details?.broker || a.broker || "Manual",
    }));
  const current = list.find((a) => ids[0] === a.id);
  const groups = Array.from(new Set(list.map((a) => a.broker || "Manual")));
  function apply(all = false) {
    save({ ids: all ? null : draft });
    set(false);
  }
  if (privacy || !accounts.length) return null;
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

      <div className="mr-auto" />
      <Period10 from={from} to={to} timeZone={zone} query="" />
      {!privacy && page === "Dashboard" && <PeriodReview />}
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
  const { prefs, accounts } = useWorkspace(),
    privateMode = usePrivacy(),
    matches = accounts.filter((x) => !prefs.ids || prefs.ids.includes(x.id)),
    a = matches.length ? matches : accounts;
  const account = a.length === 1 ? a[0] : null;
  const show = (v?: number) =>
    privateMode
      ? "••••"
      : account && v != null
        ? fmtMoney(v, account.currency).replace("+", "")
        : "—";
  return (
    <section className="card-sheen h-full px-4 pt-5 pl-8 text-xs text-muted-foreground">
      Starting balance
      <div className="my-2 text-2xl font-semibold text-foreground tabular-nums">
        {show(account?.opening)}
      </div>
      {account ? account.name : "Select one account"}
    </section>
  );
}

function PeriodReview() {
  const [open, set] = useState(false);
  const { data, error, refresh } = useWorkspace();
  const m = data?.metrics,
    c = data?.currencyScope.currency || "USD";
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => set(true)}>
        Overview
      </Button>
      <Dialog open={open} onOpenChange={set}>
        <DialogContent className="max-h-[88dvh] overflow-auto max-sm:top-auto max-sm:bottom-0 max-sm:translate-y-0">
          <DialogTitle>Reporting overview</DialogTitle>
          <p className="text-sm text-muted-foreground">
            Closed trades for the selected accounts and period.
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
                ["Gross P&L", data.costsKnown ? m.grossPnl : null],
                ["Net costs", data.costsKnown ? -m.fees : null],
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
            <Link className="underline" href="/trades">
              Review trades
            </Link>
            <Link className="underline" href="/reports">
              Open reports
            </Link>{" "}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
