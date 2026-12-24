"use client";
import { useEffect, useState } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { Dialog, DialogContent, DialogTitle } from "./ui/dialog";
import { Button } from "./ui/button";
import { useWorkspace } from "./bridge";
import { fmtPercent } from "@/lib/utils";
import { Pnl } from "./pnl";
import { usePrivacy } from "./privacy";
import { dayKeyOf } from "@luxalgo/journal-core";
const names = [
  "All Time",
  "Today",
  "Yesterday",
  "This week",
  "Last week",
  "Last 7 days",
  "This month",
  "Last month",
  "Last 30 days",
  "Last 90 days",
  "Last 3 months",
  "Last 6 months",
  "Last 12 months",
  "This year",
  "Last year",
  "Year to date",
  "Custom",
];
const day = (s: string, n: number) =>
  new Date(Date.parse(s) + 86400000 * n).toISOString().slice(0, 10);
function span(i: number, t: string) {
  let d = new Date(t),
    y = d.getUTCFullYear(),
    month = (n: number) => new Date(Date.UTC(y, d.getUTCMonth() + n, 1)).toISOString().slice(0, 10),
    week = day(t, -((d.getUTCDay() + 6) % 7));
  function rolling(n: number) {
    let z = month(-n);
    return day(z, Math.min(d.getUTCDate(), new Date(day(month(1 - n), -1)).getUTCDate()));
  }
  return [
    ["", ""],
    [t, t],
    [day(t, -1), day(t, -1)],
    [week, day(week, 6)],
    [day(week, -7), day(week, -1)],
    [day(t, -6), t],
    [month(0), day(month(1), -1)],
    [month(-1), day(month(0), -1)],
    [day(t, -29), t],
    [day(t, -89), t],
    ...[3, 6, 12].map((n) => [day(month(1), -1) === t ? month(1 - n) : rolling(n), t]),
    [y + "-01-01", y + "-12-31"],
    [y - 1 + "-01-01", y - 1 + "-12-31"],
    [y + "-01-01", t],
  ][i]!;
}
type Summary = {
  metrics: {
    profitFactor: number | null;
    expectancy: number | null;
    avgWin: number | null;
    avgLoss: number | null;
    maxDrawdown: number;
    netPnl: number;
    closedTrades: number;
    winRate: number;
  } | null;
  currencyScope: { currency: string; monetary: boolean };
};
export function Period10({
  from,
  to,
  timeZone,
  query,
}: {
  from: string | null;
  to: string | null;
  timeZone: string;
  query: string;
}) {
  const { page, data: x, prior: z, prefs, save } = useWorkspace();
  const p = new URLSearchParams(prefs.comparison || "");
  let [open, set] = useState(false),
    [a, A] = useState(""),
    [b, B] = useState(""),
    [c, C] = useState(""),
    [d, D] = useState(""),
    [mode, M] = useState("Off"),
    [preset, S] = useState(0),
    hidden = usePrivacy();
  const today = dayKeyOf(new Date().toISOString(), timeZone),
    prior = new URLSearchParams(query),
    compare = page === "Dashboard" && !!p.get("priorFrom") && !!p.get("priorTo") && !hidden;
  prior.set("from", p.get("priorFrom") || "");
  prior.set("to", p.get("priorTo") || "");
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => {
          A(from || "");
          B(to || "");
          C(p.get("priorFrom") || "");
          D(p.get("priorTo") || "");
          M(compare ? "Custom" : "Off");
          S(from || to ? 16 : 0);
          set(true);
        }}
      >
        {from || to ? [from, to].filter(Boolean).join(" – ") : "All Time"}
      </Button>
      <Dialog open={open} onOpenChange={set}>
        <DialogContent className="max-h-[90dvh] overflow-auto">
          <DialogTitle>Reporting period</DialogTitle>
          <div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
            {names.map((n, i) => (
              <Button
                key={n}
                className="min-h-11"
                variant={preset === i ? "default" : "outline"}
                onClick={() => {
                  S(i);
                  let [l, r] = span(i, today) || [a || today, b || today];
                  A(l!);
                  B(r!);
                  if (!i) M("Off");
                }}
              >
                {n}
              </Button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {[a, b].map((v, i) => (
              <input
                key={i}
                className="min-w-0 rounded border p-2"
                aria-label={i ? "Through" : "From"}
                type="date"
                value={v}
                onChange={(e) => {
                  S(16);
                  (i ? B : A)(e.target.value);
                }}
              />
            ))}
          </div>
          {page === "Dashboard" && (
            <label>
              Compare with{" "}
              <select
                className="rounded border bg-card p-2"
                value={mode}
                onChange={(e) => M(e.target.value)}
              >
                {[
                  "Off",
                  "Previous equivalent",
                  "Previous week",
                  "Previous month",
                  "Previous year",
                  "Custom",
                ].map((n, i) => (
                  <option disabled={i === 1 && !a} key={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          )}
          {mode === "Custom" && (
            <div className="grid grid-cols-2">
              {[c, d].map((v, i) => (
                <input
                  key={i}
                  className="min-w-0"
                  type="date"
                  aria-label={i ? "Prior through" : "Prior from"}
                  value={v}
                  onChange={(e) => (i ? D : C)(e.target.value)}
                />
              ))}
            </div>
          )}
          <Button
            disabled={
              (!!preset && (!a || !b || a > b)) || (mode === "Custom" && (!c || !d || c > d))
            }
            onClick={() => {
              let q = new URLSearchParams(p.toString());
              q.set("range", a ? "custom" : "all");
              for (let k of ["from", "to", "priorFrom", "priorTo"]) q.delete(k);
              if (a) {
                q.set("from", a);
                q.set("to", b);
              }
              if (page === "Dashboard" && mode !== "Off") {
                let [l, r] =
                  mode === "Custom"
                    ? [c, d]
                    : mode === "Previous equivalent"
                      ? [day(a, (Date.parse(a) - Date.parse(b)) / 86400000 - 1), day(a, -1)]
                      : span(
                          mode === "Previous week" ? 4 : mode === "Previous month" ? 7 : 14,
                          a || today,
                        );
                q.set("priorFrom", l!);
                q.set("priorTo", r!);
              }
              save({
                period: !a
                  ? "All Time"
                  : mode !== "Off"
                    ? "Custom Range"
                    : [
                        "All Time",
                        "Today",
                        "Yesterday",
                        "This Week",
                        "Last Week",
                        "Last 7 Days",
                        "This Month",
                        "Last Month",
                        "Last 30 Days",
                        "Last 90 Days",
                        "Last 3 Months",
                        "Last 6 Months",
                        "Last 1 Year",
                        "This Year",
                        "Last Year",
                        "Year to Date",
                      ][preset] || "Custom Range",
                start: a,
                end: b,
                comparison: q.toString(),
              });
              set(false);
            }}
          >
            Apply period
          </Button>
        </DialogContent>
      </Dialog>
      {compare && x && z && (
        <div className="basis-full text-xs">
          Baseline {p.get("priorFrom")} – {p.get("priorTo")} ·{" "}
          {x.metrics &&
          z.metrics &&
          x.currencyScope.monetary &&
          z.currencyScope.monetary &&
          x.currencyScope.currency === z.currencyScope.currency ? (
            <>
              <div className="my-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                {(["expectancy", "avgWin", "avgLoss", "maxDrawdown"] as const).map((key, i) => (
                  <span key={key} className="rounded border p-2">
                    {["Expectancy", "Average win", "Average loss", "Max drawdown"][i]}{" "}
                    {[z.metrics, x.metrics].map((m, j) => (
                      <span key={j}>
                        {j ? " → " : " "}
                        {m?.[key] == null ? (
                          "—"
                        ) : (
                          <Pnl
                            value={(i > 1 ? -1 : 1) * m[key]}
                            currency={x.currencyScope.currency || "USD"}
                          />
                        )}
                      </span>
                    ))}
                  </span>
                ))}
              </div>
              Profit factor {z.metrics.profitFactor?.toFixed(2) ?? "—"} →{" "}
              {x.metrics.profitFactor?.toFixed(2) ?? "—"} · Net{" "}
              <Pnl value={z.metrics.netPnl} currency={z.currencyScope.currency || "USD"} /> · Change{" "}
              <Pnl
                value={x.metrics.netPnl - z.metrics.netPnl}
                currency={x.currencyScope.currency || "USD"}
              />{" "}
              · Closed trades {z.metrics.closedTrades} → {x.metrics.closedTrades} · Win rate{" "}
              {z.metrics.closedTrades ? fmtPercent(z.metrics.winRate) : "—"} →{" "}
              {x.metrics.closedTrades ? fmtPercent(x.metrics.winRate) : "—"} · Relative change{" "}
              {z.metrics.netPnl === 0
                ? "—"
                : fmtPercent((x.metrics.netPnl - z.metrics.netPnl) / Math.abs(z.metrics.netPnl))}
            </>
          ) : (
            "Comparison unavailable"
          )}
        </div>
      )}
    </>
  );
}
