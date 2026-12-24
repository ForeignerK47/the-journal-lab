import { Temporal } from "@js-temporal/polyfill";
import { computeMetrics, computeEdgeScore, type RoundTrip } from "@luxalgo/journal-core";
import { type DB, checked } from "../lib/cloud";
import { type Row, range } from "../lib/domain";
export function summary(rows: Row[], a: Row) {
  const trades: RoundTrip[] = rows
    .filter((t) => t.state === "Closed" && !t.deleted)
    .map((t) => ({
      key: t.id,
      accountId: t.account || a.id,
      symbol: t.symbol,
      direction: t.side === "Buy" ? "long" : "short",
      status: t.net > 0 ? "win" : t.net < 0 ? "loss" : "breakeven",
      openedAt: t.opened || t.occurred,
      closedAt: t.occurred,
      durationMs: t.opened ? Date.parse(t.occurred) - Date.parse(t.opened) : undefined,
      netPnl: Number(t.net),
      grossPnl: Number(t.gross ?? t.net),
      fees: Number(t.gross ?? t.net) - Number(t.net),
      quantity: Number(t.qty || 0),
      openQuantity: 0,
      avgEntry: Number(t.entry || 0),
      executionCount: 0,
      executionIds: [],
      exits: [],
    }));
  const metrics = computeMetrics(trades, { timeZone: a.zone, initialBalance: Number(a.opening) });
  return { trades, metrics, edge: computeEdgeScore(metrics) };
}
import type { StatsPayload } from "../components/dashboard";
import {
  dailyStats,
  byHour,
  calendarMonthFromDays,
  dailyCumulativeFromDays,
} from "@luxalgo/journal-core";
import { calendarRunningPnl } from "./calendar-insights";

export async function readHistory(
  db: DB,
  accounts: Row[],
  zone: string,
  lo: string | null,
  hi: string | null,
  signal: AbortSignal,
) {
  const rows: Row[] = [];
  if (!accounts.length) return rows;
  const instant = (day: string, offset = 0) =>
    Temporal.PlainDate.from(day).add({ days: offset }).toZonedDateTime(zone).toInstant().toString();
  while (!signal.aborted) {
    let query = db
      .from("trades")
      .select(
        "id,account,state,symbol,side,occurred,opened,net,gross,risk,entry:details->>entry,qty:details->>quantity,strategy:details->>strategy,setup:details->>setup",
      )
      .eq("deleted", false)
      .in(
        "account",
        accounts.map((a) => a.id),
      )
      .in("state", ["Closed", "Open"]);
    if (lo) query = query.gte("occurred", instant(lo));
    if (hi) query = query.lt("occurred", instant(hi, 1));
    const batch: Row[] = checked(
      await query
        .order("occurred")
        .order("id")
        .range(rows.length, rows.length + 499)
        .abortSignal(signal),
    );
    rows.push(...batch);
    if (batch.length < 500) break;
  }
  return rows;
}

export function dashboard(
  rows: Row[],
  accounts: Row[],
  timeZone: string,
  end: string | null,
  filters: Row = {},
): StatsPayload {
  const sourceCurrencies = Array.from(new Set<string>(accounts.map((a) => a.currency)));
  const currency = sourceCurrencies.length === 1 ? sourceCurrencies[0]! : null;
  const selected = rows.filter(
    (t) =>
      !t.deleted &&
      (t.state === "Closed" || t.state === "Open") &&
      (!filters.symbol || t.symbol === filters.symbol) &&
      (!filters.side || t.side === filters.side) &&
      (!filters.strategy || t.strategy === filters.strategy) &&
      (!filters.setup || t.setup === filters.setup) &&
      (!filters.outcome ||
        (t.state === "Closed"
          ? t.net > 0
            ? "Win"
            : t.net < 0
              ? "Loss"
              : "Break-even"
          : "Open") === filters.outcome),
  );
  const initialBalance = accounts.reduce((s, a) => s + Number(a.opening), 0);
  const { metrics, trades, edge } = summary(selected, { zone: timeZone, opening: initialBalance });
  const timed = new Set(selected.filter((t) => t.opened).map((t) => t.id));
  const days = dailyStats(trades, timeZone);
  const date = Temporal.PlainDate.from(end || Temporal.Now.plainDateISO(timeZone));
  const rr = selected.filter((t) => t.state === "Closed" && t.risk > 0);
  metrics.tradesWithRisk = rr.length;
  metrics.avgRealizedR = rr.length ? rr.reduce((s, t) => s + t.net / t.risk, 0) / rr.length : null;
  const openPositions = selected
    .filter((t) => t.state === "Open")
    .map((t) => ({
      key: t.id,
      symbol: t.symbol,
      direction: t.side === "Buy" ? "long" : "short",
      openedAt: t.opened || t.occurred,
      quantity: t.qty == null || t.qty === "" ? NaN : Number(t.qty),
      avgEntry: t.entry == null || t.entry === "" ? NaN : Number(t.entry),
      currency: currency || "",
    }));
  metrics.openTrades = openPositions.length;
  metrics.totalTrades += openPositions.length;
  return {
    costsKnown: trades.length > 0 && selected.every((t) => t.state !== "Closed" || t.gross != null),
    timeZone,
    metrics: currency ? metrics : null,
    edgeScore: currency ? edge : null,
    initialBalance,
    days,
    dailyCumulative: dailyCumulativeFromDays(days),
    calendar: calendarMonthFromDays(days, date.year, date.month),
    calendarCurrencies: sourceCurrencies,
    runningPnl: calendarRunningPnl(trades, timeZone),
    buckets: {
      hour: byHour(
        trades.filter((t) => timed.has(t.key)),
        timeZone,
      ),
    },
    openPositions,
    recentTrades: trades
      .slice(-10)
      .reverse()
      .map((t) => ({
        key: t.key,
        symbol: t.symbol,
        closedAt: t.closedAt!,
        netPnl: t.netPnl,
        currency: currency || "",
        status: t.status,
      })),
    currencyScope: {
      currency,
      sourceCurrencies,
      monetary: !!currency,
      converted: false,
      missingCurrencies: [],
    },
    currencyGroups: currency
      ? []
      : sourceCurrencies.map((c) => {
          const group = accounts.filter((a) => a.currency === c);
          return {
            currency: c,
            metrics: summary(
              selected.filter((t) => group.some((a) => a.id === t.account)),
              { zone: timeZone, opening: group.reduce((s, a) => s + Number(a.opening), 0) },
            ).metrics,
          };
        }),
  };
}
