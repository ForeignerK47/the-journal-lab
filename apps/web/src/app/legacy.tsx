import { useState, useEffect } from "react";
import { Temporal } from "@js-temporal/polyfill";
import { computeMetrics, computeEdgeScore, type RoundTrip } from "@luxalgo/journal-core";
import { type DB, checked } from "../lib/cloud";
import { type Row, range } from "../lib/domain";
import { Money } from "./analytics";

export function summary(rows: Row[], a: Row) {
  const trades: RoundTrip[] = rows
    .filter((t) => t.state === "Closed" && !t.deleted)
    .map((t) => ({
      key: t.id,
      accountId: a.id,
      symbol: t.symbol,
      direction: t.side === "Buy" ? "long" : "short",
      status: t.net > 0 ? "win" : t.net < 0 ? "loss" : "breakeven",
      openedAt: t.opened || t.occurred,
      closedAt: t.occurred,
      durationMs: t.opened ? Date.parse(t.occurred) - Date.parse(t.opened) : undefined,
      netPnl: Number(t.net),
      grossPnl: Number(t.gross ?? t.net),
      fees: Number(t.gross ?? t.net) - Number(t.net),
      quantity: 0,
      openQuantity: 0,
      avgEntry: 0,
      executionCount: 0,
      executionIds: [],
      exits: [],
    }));
  const metrics = computeMetrics(trades, { timeZone: a.zone, initialBalance: Number(a.opening) });
  return { metrics, edge: computeEdgeScore(metrics) };
}
export function Legacy({ a, r, db, prefs }: { a: Row; r: Row; db: DB; prefs: Row }) {
  const [history, set] = useState<Row[]>([]),
    [error, fail] = useState(""),
    [month, choose] = useState("");
  const days: Row[] = r.groups || [];
  const months = [...new Set(days.map((d) => String(d.label).slice(0, 7)))];
  const current =
    month || months.at(-1) || Temporal.Now.plainDateISO(a.zone).toString().slice(0, 7);
  const first = Temporal.PlainDate.from(current + "-01");
  useEffect(() => {
    const ctrl = new AbortController();
    (async () => {
      const { lo, hi } = range(
        prefs.period,
        prefs.start,
        prefs.end,
        Temporal.Now.plainDateISO(a.zone),
      );
      const all: Row[] = [];
      if (!r.stats?.n) return;
      while (all.length < r.stats.n) {
        let q = db
          .from("trades")
          .select("id,state,symbol,side,occurred,opened,net,gross")
          .eq("account", a.id)
          .eq("deleted", false)
          .eq("state", "Closed");
        if (lo && hi)
          q = q
            .gte(
              "occurred",
              Temporal.PlainDate.from(lo).toZonedDateTime(a.zone).toInstant().toString(),
            )
            .lt(
              "occurred",
              Temporal.PlainDate.from(hi)
                .add({ days: 1 })
                .toZonedDateTime(a.zone)
                .toInstant()
                .toString(),
            );
        const batch: Row[] = checked(
          await q
            .order("occurred")
            .order("id")
            .range(all.length, all.length + 499)
            .abortSignal(ctrl.signal),
        );
        if (!batch.length) break;
        all.push(...batch);
      }
      if (all.length !== r.stats.n) throw Error("Trades changed. Refresh the dashboard.");
      if (!ctrl.signal.aborted) set(all);
    })().catch((e) => {
      if (!ctrl.signal.aborted) fail(e.message);
    });
    return () => ctrl.abort();
  }, [a, r, db, prefs]);
  const { metrics: m, edge } = summary(history, a);
  const money = (v: any) => <Money v={v} c={a.currency} />;
  const pct = (v: number | null) => (v == null ? "—" : (100 * v).toFixed(1) + "%");
  let total = 0;
  const values = days.map((d) => (total += Number(d.pnl)));
  const low = Math.min(0, ...values),
    high = Math.max(0, ...values);
  const path = [0, ...values]
    .map((v, i) =>
      [(i * 480) / (days.length || 1), 146 - ((v - low) * 140) / (high - low || 1)].join(","),
    )
    .join(" ");
  const max = Math.max(1e-8, ...days.map((d) => Math.abs(d.pnl)));
  const cards = (items: Row) => (
    <div className="classicCards">
      {Object.entries(items).map(([k, v]) => (
        <article key={k} className="panel metric">
          <small>{k}</small>
          <div>{v ?? "—"}</div>
        </article>
      ))}
    </div>
  );
  const hours = Array.from({ length: 24 }, () => ({ n: 0, pnl: 0 }));
  for (const t of history) {
    const hour = Temporal.Instant.from(t.opened || t.occurred).toZonedDateTimeISO(a.zone).hour;
    hours[hour]!.n++;
    hours[hour]!.pnl += Number(t.net);
  }
  return (
    <section className="classic">
      <header>
        <h2>
          {a.name} · {a.currency}
        </h2>
        <span>
          Balance <Money v={r.balance} c={a.currency} neutral />
        </span>
      </header>
      {error ? (
        <p role="alert">{error}</p>
      ) : history.length !== Number(r.stats?.n || 0) ? (
        <p>Loading closed trades…</p>
      ) : (
        <>
          {cards({
            "Net P&L": money(r.stats?.pnl),
            "Trade win %": pct(m.winRate),
            "Profit factor": m.profitFactorIsInfinite ? "∞" : m.profitFactor?.toFixed(2),
            "Day win %": pct(m.dayWinRate),
            "Avg win / loss": m.avgWinLossRatio?.toFixed(2),
          })}
          <div className="classicCharts">
            <article className="panel">
              <h2>Edge Score</h2>
              {edge.score == null ? (
                <p>Requires 5 closed trades · {history.length}/5</p>
              ) : (
                <>
                  <h1>{edge.score} / 100</h1>
                  {Object.entries(edge.components).map(([k, v]) => (
                    <div key={k}>
                      <small>{k.replace(/([A-Z])/g, " $1")}</small>{" "}
                      <meter min={0} max={100} value={v} />
                    </div>
                  ))}
                </>
              )}
            </article>
            <article className="panel">
              <h2>Daily net cumulative P&L</h2>
              {days.length ? (
                <>
                  <svg
                    viewBox="-3 0 486 155"
                    role="img"
                    aria-label="Cumulative closed profit and loss"
                  >
                    <polyline points={path} fill="none" stroke="var(--accent)" strokeWidth="3" />
                  </svg>
                  <header>
                    <small>{days[0]?.label}</small>
                    {money(total)}
                    <small>{days.at(-1)?.label}</small>
                  </header>
                </>
              ) : (
                <p>No closed trades in this period.</p>
              )}
            </article>
            <article className="panel">
              <h2>Net daily P&L</h2>
              <div className="dailyBars">
                {days.map((d) => (
                  <div
                    key={d.label}
                    title={d.label + " · " + d.pnl + " " + a.currency}
                    style={{
                      background: d.pnl < 0 ? "var(--loss)" : "var(--profit)",
                      height: (Math.abs(d.pnl) * 50) / max + "%",
                      top: (d.pnl < 0 ? 50 : 50 - (d.pnl * 50) / max) + "%",
                    }}
                  />
                ))}
              </div>
            </article>
          </div>
          <div className="classicPair">
            <article className="panel">
              <header>
                <h2>Calendar</h2>
                <select
                  aria-label="Trading month"
                  value={current}
                  onChange={(e) => choose(e.target.value)}
                >
                  {(months.length ? months : [current]).map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </header>
              <div className="monthGrid">
                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((x) => (
                  <small key={x}>{x}</small>
                ))}
                {Array.from({ length: first.daysInMonth }, (_, i) => {
                  const day = days.find((d) => d.label === first.add({ days: i }).toString());
                  return (
                    <div key={i} style={{ gridColumn: i === 0 ? first.dayOfWeek : undefined }}>
                      <small>{i + 1}</small>
                      {day && (
                        <>
                          {money(day.pnl)}
                          <small>{day.n} trades</small>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </article>
            <article className="panel">
              <h2>Activity · {history.length} closed</h2>
              {!history.length && <p>No closed trades yet.</p>}
              {history
                .slice(-8)
                .reverse()
                .map((t) => (
                  <div className="item" key={t.id}>
                    <span>
                      {t.symbol} · {t.side}
                      <br />
                      <small>
                        {Temporal.Instant.from(t.occurred)
                          .toZonedDateTimeISO(a.zone)
                          .toPlainDate()
                          .toString()}
                      </small>
                    </span>
                    {money(t.net)}
                  </div>
                ))}
            </article>
          </div>
          {cards({
            "Max drawdown": money(history.length ? -m.maxDrawdown : null),
            Streaks: m.maxWinStreak + "W / " + m.maxLossStreak + "L",
            "Expectancy / trade": money(m.expectancy),
            "Avg duration":
              m.avgDurationMs == null ? null : Math.round(m.avgDurationMs / 60000) + " min",
            "Best / worst day": days.length ? (
              <>
                {money(Math.max(...days.map((d) => d.pnl)))} /{" "}
                {money(Math.min(...days.map((d) => d.pnl)))}
              </>
            ) : null,
          })}
          <article className="panel">
            <h2>Trade time performance</h2>
            <small>Entry hour where recorded, otherwise close hour · {a.zone}</small>
            <div className="bins">
              {hours.map((h, i) =>
                h.n ? (
                  <div key={i} className="item">
                    {i}:00 · {h.n} trades {money(h.pnl)}
                  </div>
                ) : null,
              )}
            </div>
          </article>
        </>
      )}
    </section>
  );
}
