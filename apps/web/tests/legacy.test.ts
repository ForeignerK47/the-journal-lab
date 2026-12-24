import { it, expect } from "vitest";
import { summary } from "../src/lib/dashboard";
import { widgets } from "../src/app/analytics";
import { trade } from "../src/lib/domain";
it("keeps marks out of both dashboard and open trades", () => {
  expect(widgets).not.toContain("Floating");
  expect(widgets).not.toContain("Equity");
  const t = trade(
    {
      state: "Open",
      mode: "Calculate",
      date: "2026-12-21",
      time: "10:30",
      side: "Buy",
      entry: 1,
      exit: 20,
      contract: 1,
      quantity: 1,
      symbol: "ABC",
      floating: 19,
    },
    "UTC",
  );
  expect(t).toMatchObject({ net: null, marked: null, floating: null });
  expect(t.details).not.toHaveProperty("exit");
  expect(t.details).not.toHaveProperty("floating");
});
it("uses closed trades and local trading days for legacy metrics", () => {
  const a = { id: "a", zone: "Asia/Kolkata", opening: 5000 };
  const t = {
    state: "Closed",
    occurred: "2026-12-21T23:00:00Z",
    net: 100,
    side: "Sell",
    symbol: "ABC",
    id: "1",
  };
  const { metrics, edge } = summary(
    [
      t,
      { ...t, id: "2", occurred: "2026-12-22T02:00:00Z", net: -40 },
      { ...t, deleted: true },
      { ...t, state: "Open" },
    ],
    a,
  );
  expect(metrics).toMatchObject({
    closedTrades: 2,
    netPnl: 60,
    winRate: 0.5,
    dayWinRate: 1,
    profitFactor: 2.5,
    maxDrawdown: 40,
  });
  expect(edge.score).toBeNull();
  expect(
    summary(
      Array.from({ length: 5 }, (_, i) => ({ ...t, id: String(i) })),
      a,
    ).edge.score,
  ).toBeTypeOf("number");
});
import { dashboard } from "../src/lib/dashboard";
it("builds the R12 cards, excludes open P&L and respects account currency", () => {
  const a = { id: "a", currency: "USD", opening: 5000 };
  const t = {
    id: "one",
    state: "Closed",
    account: "a",
    net: 120,
    occurred: "2026-12-01T19:00:00Z",
    symbol: "NQ",
    risk: 60,
    side: "Buy",
  };
  const r = dashboard(
    [t, { ...t, id: "two", state: "Open", net: null, floating: 500 }],
    [a],
    "Asia/Kolkata",
    "2026-12-31",
  );
  expect(r.metrics).toMatchObject({ closedTrades: 1, openTrades: 1, netPnl: 120, avgRealizedR: 2 });
  expect(r.days[0]?.date).toBe("2026-12-02");
  expect(r.calendar.month).toBe(12);
  expect(r.dailyCumulative.at(-1)?.cumNetPnl).toBe(120);
  expect(r.openPositions[0]).not.toHaveProperty("floating");
  expect(dashboard([t], [a, { ...a, id: "b", currency: "EUR" }], "UTC", null).metrics).toBeNull();
  expect(dashboard([t], [a], "UTC", null, { symbol: "ES" }).metrics?.closedTrades).toBe(0);
});
