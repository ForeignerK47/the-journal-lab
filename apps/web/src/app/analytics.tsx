import { Rules } from "./rules";
import { useState } from "react";
import type { Row } from "../lib/domain";
export function Money({ v, c, neutral = false }: { v: any; c: string; neutral?: boolean }) {
  if (v == null || !Number.isFinite(Number(v))) return <span className="muted">N/A</span>;
  const n = Number(v);
  const fmt = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: c,
    maximumFractionDigits: n !== 0 && Math.abs(n) < 0.01 ? 8 : 2,
    signDisplay: neutral ? "auto" : "exceptZero",
  });
  return (
    <strong className={neutral || !n ? "" : n > 0 ? "gain" : "loss"}>{fmt.format(n || 0)}</strong>
  );
}
export const widgets = [
  "Balance",
  "Equity",
  "Net P&L",
  "Today",
  "Win rate",
  "Profit factor",
  "Expectancy",
  "Max drawdown",
  "Trades",
  "Average R",
  "Floating",
  "Realised curve",
  "Performance",
];
export function Analytics({
  a,
  r,
  page,
  layout,
}: {
  a: Row;
  r: Row;
  page: string;
  layout: string[];
}) {
  const [zoom, z] = useState(1);
  const s = r.stats || {},
    groups: Row[] = r.groups || [],
    money = (v: any, neutral = false) => <Money v={v} c={a.currency} neutral={neutral} />;
  const metrics: Row = {
    Balance: money(r.balance, true),
    Equity: money(r.floating == null ? null : Number(r.balance) + Number(r.floating), true),
    "Net P&L": money(s.pnl),
    Today: money(r.today),
    "Win rate": s.n ? ((100 * s.wins) / s.n).toFixed(1) + "%" : null,
    "Profit factor": s.pf?.toFixed(2) ?? (s.wins ? "∞" : null),
    Expectancy: money(s.expectancy),
    "Max drawdown": money(s.n ? -s.drawdown : null),
    Trades: s.n ?? 0,
    "Average R": s.avgr?.toFixed(2),
    Floating: money(r.floating),
  };
  const report: Row = {
    "Current drawdown": money(s.n ? -s.current_dip : null),
    "Recovery factor": s.drawdown ? (s.pnl / s.drawdown).toFixed(2) : null,
    Gross: money(s.gross),
    "Avg winner": money(s.avgwin),
    "Avg loser": money(s.avgloss),
    Largest: money(s.best),
    Smallest: money(s.worst),
    "Loss rate": s.n ? ((100 * s.losses) / s.n).toFixed(1) + "%" : null,
    "Break-even": s.n ? (((s.n - s.wins - s.losses) * 100) / s.n).toFixed(1) + "%" : null,
    Days: s.days,
    "Mean minutes": s.minutes?.toFixed(1),
    "Total R": s.totalr?.toFixed(2),
  };
  let sum = 0;
  const points: Row[] = groups.map((g) => ({
    ...g,
    x: Date.parse(g.label),
    v: (sum += Number(g.pnl)),
  }));
  const min = Math.min(0, ...points.map((p) => p.v)),
    max = Math.max(0, ...points.map((p) => p.v));
  const y = (v: number) => 170 - ((v - min) * 148) / (max - min || 1);
  const x = (p: Row) => 12 + (776 * (p.x - points[0]!.x)) / (points.at(-1)!.x - points[0]!.x || 1);
  const chart = (
    <article key="curve" className="panel wide">
      <header>
        <h2>Cumulative realised P&L</h2>
        <div>
          <button onClick={() => z(zoom === 1 ? 3 : 1)}>{zoom === 1 ? "Zoom" : "Reset"}</button>
          <button onClick={(e) => e.currentTarget.closest("article")?.requestFullscreen?.()}>
            Fullscreen
          </button>
        </div>
      </header>
      <div style={{ overflowX: zoom > 1 ? "auto" : "visible" }}>
        <svg
          style={{ width: 100 * zoom + "%" }}
          viewBox="0 0 800 190"
          role="img"
          aria-label="Cumulative realised profit and loss"
        >
          {[0, 0.25, 0.5, 0.75, 1].map((v) => (
            <path key={v} stroke="var(--line)" d={"M0 " + (22 + 148 * v) + "H800"} />
          ))}
          <path stroke="currentColor" strokeDasharray="4 5" d={"M0 " + y(0) + "H800"} />
          <polyline
            points={points.map((p) => x(p) + "," + y(p.v)).join(" ")}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="3"
          />
          {points.map((p) => (
            <circle
              key={p.label}
              cx={x(p)}
              cy={y(p.v)}
              r="4"
              fill={p.v > 0 ? "var(--profit)" : p.v < 0 ? "var(--loss)" : "currentColor"}
            >
              <title>
                {p.label} · {p.v > 0 ? "+" : ""}
                {p.v.toFixed(2)} {a.currency}
              </title>
            </circle>
          ))}
        </svg>
      </div>
      <header>
        <small>{points[0]?.label}</small>
        {money(sum)}
        <small>{points.at(-1)?.label}</small>
      </header>
    </article>
  );
  const breakdown = (
    <article key="bins" className="panel wide">
      <h2>Performance · {a.currency}</h2>
      <div className={page === "Calendar" ? "calendar" : "bins"}>
        {groups.map((g) => (
          <div className="item" key={g.label}>
            <span>{g.label}</span>
            <small>{g.n} trades</small>
            {money(g.pnl)}
          </div>
        ))}
      </div>
    </article>
  );
  return (
    <section>
      <header>
        <h2>
          {a.name} · {a.currency}
        </h2>
        <small>
          {a.zone}
          {r.marked ? " · Manual marks from " + new Date(r.marked).toLocaleString() : ""}
        </small>
      </header>
      <div className="grid">
        {(page === "Reports"
          ? [...Object.keys(report), "Performance"]
          : page === "Calendar"
            ? ["Performance"]
            : layout
        ).map((k) =>
          k === "Realised curve" ? (
            points.length ? (
              chart
            ) : null
          ) : k === "Performance" ? (
            groups.length ? (
              breakdown
            ) : null
          ) : (
            <article className="panel metric" key={k}>
              <small>{k}</small>
              <div>{metrics[k] ?? report[k] ?? "N/A"}</div>
            </article>
          ),
        )}
      </div>
      {!s.n && <p>No closed trades in this period.</p>}
      {["Risk", "Prop firms"].includes(page) && (
        <article className="panel">
          <h2>Account rules</h2>
          <p>
            Current balance {money(r.balance, true)} · Payout deductions{" "}
            {money(r.paid == null ? null : -r.paid)} · Fees{" "}
            {money(r.costs == null ? null : -r.costs)}
          </p>
          <p>
            Target {money(a.details.goal || null)} · Daily limit{" "}
            {money(a.details.daily ? -Math.abs(a.details.daily) : null)} · {a.details.basis} maximum
            loss {money(a.details.maximum ? -Math.abs(a.details.maximum) : null)}
          </p>
          <p>
            Trading days {s.days ?? 0} / {a.details.minDays || "N/A"} · Next payout{" "}
            {a.details.next || "N/A"} · Split {a.details.split ? a.details.split + "%" : "N/A"}
          </p>
          <small>
            Review eligibility manually. Intraday equity and breach history are unavailable.
          </small>
        </article>
      )}
      {["Risk", "Prop firms"].includes(page) && <Rules a={a} r={r} />}
    </section>
  );
}
