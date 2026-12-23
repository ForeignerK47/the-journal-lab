import { Temporal as T } from "@js-temporal/polyfill";
import Decimal from "decimal.js";
import { dayKeyOf } from "@luxalgo/journal-core";
export type Row = Record<string, any>;
export const periods = [
  "All Time",
  "Today",
  "Yesterday",
  "Last 7 Days",
  "This Week",
  "Last Week",
  "Last 30 Days",
  "This Month",
  "Last Month",
  "Last 3 Months",
  "Last 6 Months",
  "Year to Date",
  "This Year",
  "Last Year",
  "Last 1 Year",
  "Custom Range",
];
export function range(p: string, start: string, end: string, today = T.Now.plainDateISO()) {
  const m = today.with({ day: 1 }),
    y = m.with({ month: 1 }),
    w = today.subtract({ days: today.dayOfWeek - 1 });
  let a = today,
    b = today;
  switch (p) {
    case "All Time":
      return { lo: null, hi: null };
    case "Yesterday":
      a = b = today.subtract({ days: 1 });
      break;
    case "This Week":
      a = w;
      b = w.add({ days: 6 });
      break;
    case "Last Week":
      a = w.subtract({ weeks: 1 });
      b = w.subtract({ days: 1 });
      break;
    case "This Month":
      a = m;
      b = m.with({ day: m.daysInMonth });
      break;
    case "Last Month":
      a = m.subtract({ months: 1 });
      b = m.subtract({ days: 1 });
      break;
    case "Last 7 Days":
    case "Last 30 Days":
      a = today.subtract({ days: p === "Last 7 Days" ? 6 : 29 });
      break;
    case "Last 3 Months":
    case "Last 6 Months":
    case "Last 1 Year":
      a = today.subtract({ months: p === "Last 1 Year" ? 12 : Number(p[5]) }).add({ days: 1 });
      break;
    case "This Year":
      b = y.with({ month: 12, day: 31 });
      a = y;
      break;
    case "Year to Date":
      a = y;
      break;
    case "Last Year":
      a = y.subtract({ years: 1 });
      b = y.subtract({ days: 1 });
      break;
    case "Custom Range":
      a = T.PlainDate.from(start);
      b = T.PlainDate.from(end);
      break;
  }
  if (T.PlainDate.compare(a, b) > 0) throw Error("End date precedes start date.");
  return { lo: String(a), hi: String(b) };
}
export const today = (zone: string) => dayKeyOf(new Date().toISOString(), zone);
export function instant(date: string, time: string, zone: string) {
  if (!date || !time) throw Error("Enter a date and time.");
  return T.PlainDateTime.from(date + "T" + time)
    .toZonedDateTime(zone, { disambiguation: "reject" })
    .toInstant()
    .toString();
}
const D = Decimal.clone({ precision: 40 });
export function amount(v: any) {
  if (!/^[+-]?\d+(\.\d{1,8})?$/.test(String(v)))
    throw Error("Enter an amount with up to eight decimals.");
  return new D(v);
}
export function trade(f: Row, zone: string) {
  const symbol = String(f.symbol || "")
    .trim()
    .toUpperCase();
  if (!symbol || !["Buy", "Sell"].includes(f.side)) throw Error("Check instrument and direction.");
  const state = f.state || "Closed",
    occurred = instant(f.date, f.time, zone);
  const opened = f.startDate || f.startTime ? instant(f.startDate, f.startTime, zone) : null;
  if (opened && T.Instant.compare(opened, occurred) > 0) throw Error("Exit precedes entry.");
  const risk = f.risk ? amount(f.risk) : null;
  if (risk && !risk.gt(0)) throw Error("Risk must be positive.");
  const auto = f.mode === "Calculate",
    open = state === "Open";
  let net = null,
    gross = null,
    floating = null;
  const details: Row = { ...f, zone };
  if (auto && state !== "Draft") {
    const size = amount(f.quantity),
      mult =
        f.tickSize || f.tickValue
          ? amount(f.tickValue).div(amount(f.tickSize))
          : amount(f.contract);
    if (!size.gt(0) || !mult.gt(0) || !mult.isFinite())
      throw Error("Check quantity and contract or tick values.");
    const move = (price: string) =>
      amount(price)
        .minus(amount(f.entry))
        .times(size)
        .times(mult)
        .times(f.side === "Buy" ? 1 : -1);
    const costs = ["commission", "exchange", "other"]
      .reduce((s, k) => s.plus(amount(f[k] || 0).abs()), new D(0))
      .minus(amount(f.swap || 0));
    for (const k of ["stop", "target"])
      details[k + "Outcome"] = f[k] ? move(f[k]).minus(costs).toFixed(8) : null;
    if (!open || f.exit) {
      const result = move(f.exit);
      if (open) floating = result.minus(costs).toFixed(8);
      else {
        gross = result.toFixed(8);
        net = result.minus(costs).toFixed(8);
      }
    }
  } else {
    delete details.stopOutcome;
    delete details.targetOutcome;
    if (state === "Closed") net = amount(f.net).toString();
    if (open && f.floating) floating = amount(f.floating).toString();
  }
  return {
    account: f.account,
    symbol,
    side: f.side,
    state,
    net,
    gross,
    opened,
    occurred,
    risk: risk?.toString() ?? null,
    floating,
    marked: floating === null ? null : new Date().toISOString(),
    reference: f.reference?.trim() || null,
    details,
  };
}

import { buildRoundTrips, type Execution } from "@luxalgo/journal-core";
export function fromFills(f: Row, zone: string) {
  const lines = String(f.lines || "")
    .trim()
    .split("\n");
  const executions: Execution[] = lines.map((line, i) => {
    const [date, time, side, q, price, fee] = line.trim().split(/[ ,\t]+/);
    if (
      !date ||
      !time ||
      !q ||
      !price ||
      !fee ||
      !["buy", "sell"].includes(side?.toLowerCase() || "") ||
      amount(q).lte(0)
    )
      throw Error("Check fill " + (i + 1));
    return {
      accountId: f.account,
      id: String(i),
      symbol: f.symbol.trim().toUpperCase(),
      executedAt: instant(date, time, zone),
      quantity: amount(q).toNumber(),
      side: side!.toLowerCase() as "buy" | "sell",
      price: amount(price).toNumber(),
      fee: amount(fee).abs().toNumber(),
      source: "manual",
    };
  });
  const mult = amount(f.contract);
  if (!mult.gt(0)) throw Error("Contract multiplier must be positive.");
  const trips = buildRoundTrips(executions, {
    method: f.matching || "fifo",
    multipliers: { [executions[0]!.symbol]: mult.toNumber() },
  });
  if (trips.length !== 1 || !trips[0]?.closedAt)
    throw Error("Enter one complete position, from flat to flat.");
  const t = trips[0];
  return {
    account: f.account,
    side: t.direction === "long" ? "Buy" : "Sell",
    symbol: t.symbol,
    occurred: t.closedAt,
    opened: t.openedAt,
    state: "Closed",
    reference: f.reference || null,
    gross: t.grossPnl.toFixed(8),
    net: t.netPnl.toFixed(8),
    floating: null,
    marked: null,
    risk: f.risk || null,
    details: { ...f, zone, fills: executions },
  };
}
