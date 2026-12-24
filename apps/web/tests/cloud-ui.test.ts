import { TooltipProvider } from "../src/components/ui/tooltip";
import { expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Workspace } from "../src/components/bridge";
import { Header } from "../src/components/header";
import { dashboard } from "../src/lib/dashboard";
import { range } from "../src/lib/domain";
import { Temporal } from "@js-temporal/polyfill";

function heading(page: string, hasAccount = true, trash = false) {
  const value = {
    page,
    prefs: {},
    accounts: hasAccount ? [{ id: "a" }] : [],
  } as unknown as React.ContextType<typeof Workspace>;
  return renderToStaticMarkup(
    createElement(
      TooltipProvider,
      null,
      createElement(
        Workspace.Provider,
        { value },
        createElement(Header, {
          rows: [],
          filters: {},
          change: () => {},
          add: trash ? undefined : () => {},
        }),
      ),
    ),
  );
}
it.each([
  "Dashboard",
  "Trades",
  "Calendar",
  "Journal",
  "Reports",
  "Prop firms",
  "Notebook",
  "Playbooks",
  "Progress",
  "Missed",
  "Import",
  "Accounts",
  "Ledger",
  "Settings",
])("limits trade creation on %s", (page) => {
  expect(heading(page).includes("Add trade")).toBe(["Dashboard", "Trades"].includes(page));
  expect(heading(page, false)).not.toContain("Add trade");
});
it("hides trade creation from trash", () =>
  expect(heading("Trades", true, true)).not.toContain("Add trade"));
it("keeps unknown costs distinct from zero and excludes drafts", () => {
  const a = [{ id: "a", zone: "UTC", currency: "USD", opening: 1000 }];
  const t = {
    account: "a",
    state: "Closed",
    occurred: "2026-12-20T12:00:00Z",
    symbol: "NQ",
    net: 100,
    id: "1",
  };
  const d = dashboard([t, { ...t, state: "Draft", id: "2" }], a, "UTC", null);
  expect(d.costsKnown).toBe(false);
  expect(d.metrics?.totalTrades).toBe(1);
  expect(dashboard([{ ...t, gross: 100 }], a, "UTC", null).costsKnown).toBe(true);
});
it("rolls the 90 day date window", () =>
  expect(range("Last 90 Days", "", "", Temporal.PlainDate.from("2026-12-24"))).toEqual({
    lo: "2026-09-26",
    hi: "2026-12-24",
  }));
