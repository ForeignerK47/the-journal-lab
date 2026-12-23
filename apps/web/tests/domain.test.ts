import { it, expect } from "vitest";
import { trade, instant, range, periods } from "../src/lib/domain";
import { Temporal } from "@js-temporal/polyfill";
const row = {
  date: "2022-12-15",
  time: "09:30",
  side: "Sell",
  symbol: "XAUUSD",
  net: "100.01",
  commission: "5",
  swap: "-1",
};
it("respects explicit net despite costs", () =>
  expect(trade(row, "Asia/Kolkata")).toMatchObject({
    net: "100.01",
    occurred: "2022-12-15T04:00:00Z",
    gross: null,
  }));
it("short gold, overnight fee, locked profit", () => {
  const t = trade(
    {
      ...row,
      mode: "Calculate",
      contract: "100",
      quantity: "0.5",
      entry: "1920.50",
      exit: "1918.50",
      stop: "1920",
    },
    "UTC",
  );
  expect(Number(t.net)).toBe(94);
  expect(Number(t.details.stopOutcome)).toBe(19);
});
it("tick valuation, swap credit and loss", () =>
  expect(
    Number(
      trade(
        {
          ...row,
          mode: "Calculate",
          side: "Buy",
          entry: "100",
          exit: "99.5",
          quantity: 2,
          tickSize: 0.25,
          tickValue: 1.25,
          swap: 2,
        },
        "UTC",
      ).net,
    ),
  ).toBe(-8));
it("no fake mark or P&L", () =>
  expect(trade({ ...row, state: "Open" }, "UTC")).toMatchObject({ net: null, floating: null }));
it("rejects missing facts", () =>
  expect(() => trade({ ...row, mode: "Calculate" }, "UTC")).toThrow());
it("rejects gaps and folds", () => {
  for (const [d, t] of [
    ["2024-03-10", "02:30"],
    ["2024-11-03", "01:30"],
  ])
    expect(() => instant(d!, t!, "America/New_York")).toThrow();
  expect(instant("2010-12-01", "13:00", "America/New_York")).toBe("2010-12-01T18:00:00Z");
});
it("historical windows", () => {
  const r = (p: string) =>
    range(p, "1998-01-01", "2022-12-15", Temporal.PlainDate.from("2024-03-01"));
  for (const p of periods) expect(r(p).lo || "").toBeTypeOf("string");
  expect(r("All Time")).toEqual({ lo: null, hi: null });
  expect(r("Last Month")).toEqual({ lo: "2024-02-01", hi: "2024-02-29" });
});
import { fromFills } from "../src/lib/domain";
it("multiple entries and partial exits with fees", () => {
  for (const matching of ["fifo", "lifo", "wavg"]) {
    const t = fromFills(
      {
        symbol: "ABC",
        contract: "1",
        matching,
        lines:
          "2022-01-01 10:00 buy 1 100 1\n2022-01-01 11:00 buy 1 110 1\n2022-01-01 12:00 sell 1 120 1\n2022-01-02 12:00 sell 1 100 1",
      },
      "UTC",
    );
    expect(Number(t.net)).toBe(6);
  }
});
