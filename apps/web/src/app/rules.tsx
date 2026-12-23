import { useState } from "react";
import type { Row } from "../lib/domain";
import { Money } from "./analytics";
import Decimal from "decimal.js";
export function Rules({ a, r }: { a: Row; r: Row }) {
  const [percent, set] = useState(""),
    [distance, stop] = useState(""),
    [value, tick] = useState("");
  const rules = a.details,
    m = (v: any) => <Money v={v} c={a.currency} />;
  const days: Row[] = r.groups || [],
    positive = days.filter((x) => x.pnl > 0),
    best = Math.max(0, ...positive.map((x) => x.pnl));
  const consistency = r.stats?.pnl > 0 ? (best / r.stats.pnl) * 100 : null;
  const budget =
    Number(percent) > 0 && r.balance > 0 ? new Decimal(r.balance).times(percent).div(100) : null;
  const risk = r.openrisk;
  return (
    <section className="panel stack">
      <h2>Risk review · {a.name}</h2>
      <div className="item">Recorded downside {risk == null ? "N/A" : m(-risk)}</div>
      <div className="item">Projected targets {m(r.targets)}</div>
      <div className="item">
        Profitable days {positive.length} / {rules.profitable || "N/A"}
      </div>
      <div className="item">
        Best day share {consistency === null ? "N/A" : consistency.toFixed(2) + "%"} · Limit{" "}
        {rules.consistency ? rules.consistency + "%" : "N/A"}
      </div>
      <div className="item">
        Target remaining {rules.goal && r.stats ? m(Math.max(0, rules.goal - r.stats.pnl)) : "N/A"}
      </div>
      <small>
        Day counts and consistency use the selected period. Open exposure requires projected
        outcomes for every position. Excludes slippage.
      </small>
      <details>
        <summary>Position sizing</summary>
        <div className="fields">
          <label>
            Balance risk %
            <input type="number" min="0" value={percent} onChange={(e) => set(e.target.value)} />
          </label>
          <label>
            Distance in ticks
            <input type="number" min="0" value={distance} onChange={(e) => stop(e.target.value)} />
          </label>
          <label>
            Tick value per unit
            <input type="number" min="0" value={value} onChange={(e) => tick(e.target.value)} />
          </label>
        </div>
        <p>
          Budget {budget ? m(budget.negated()) : "N/A"} · Maximum units before fees{" "}
          {budget && Number(distance) > 0 && Number(value) > 0
            ? budget.div(distance).div(value).toFixed(4, Decimal.ROUND_DOWN)
            : "N/A"}
        </p>
      </details>
    </section>
  );
}
