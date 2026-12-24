import type { Row } from "../lib/domain";
import { Money } from "./analytics";

export function Rules({ a, r }: { a: Row; r: Row }) {
  const rules = a.details,
    m = (v: any) => <Money v={v} c={a.currency} />;
  const days: Row[] = r.groups || [],
    positive = days.filter((x) => x.pnl > 0),
    best = Math.max(0, ...positive.map((x) => x.pnl));
  const consistency = r.stats?.pnl > 0 ? (best / r.stats.pnl) * 100 : null;
  return (
    <section className="panel stack">
      <h2>Payout progress · {a.name}</h2>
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
      <small>Day counts and consistency use the selected period.</small>
    </section>
  );
}
