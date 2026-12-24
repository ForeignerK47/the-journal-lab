import { it, expect } from "vitest";
import { summary } from "../src/app/legacy";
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
