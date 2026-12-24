import { useState } from "react";
import { EquityArea } from "./charts/equity-area";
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
          {["Cumulative P&L", "Drawdown", "P&L peak"].map((s) => (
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
      <EquityArea
        valueLabel={series}
        currency={currency}
        data={rows.filter(
          (p) => span === "All Time" || Date.parse(p.t) > end - parseInt(span) * 86400000,
        )}
      />
    </>
  );
}
