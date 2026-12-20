import { and, inArray, desc, eq, like, asc, count } from "drizzle-orm";
import { readFilters } from "@luxalgo/journal-core";
import { db, trades, accounts } from "@/db";
import { handler, ok } from "@/server/api";
import { queryTrades, rowToTrade } from "@/server/trades-query";
export const GET = handler((request: Request) => {
  const p = new URL(request.url).searchParams,
    f = readFilters(p);
  const size = 50,
    offset = Math.min(1e8, Math.max(0, Math.floor(Number(p.get("offset")) || 0)));
  const ids = f.accounts
    ?.split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const currency = new Map(
    db
      .select({ id: accounts.id, currency: accounts.currency })
      .from(accounts)
      .all()
      .map((x) => [x.id, x.currency]),
  );
  const search = (p.get("find") || "").trim().toUpperCase();
  const order = p.get("order") === "old" ? asc : desc;
  const simple =
    Object.entries(f).every(([k, v]) => !v || ["accounts", "direction"].includes(k)) &&
    !/[%_]/.test(search);
  function pack(r: typeof trades.$inferSelect) {
    return {
      key: r.key,
      symbol: r.symbol,
      direction: r.direction,
      closed: r.closedAt,
      opened: r.openedAt,
      quantity: r.quantity,
      net: r.netPnl,
      fees: r.fees,
      status: r.status,
      currency: currency.get(r.accountId),
    };
  }
  if (simple) {
    const where = and(
      ids?.length ? inArray(trades.accountId, ids) : undefined,
      f.direction ? eq(trades.direction, f.direction as "long" | "short") : undefined,
      search ? like(trades.symbol, "%" + search + "%") : undefined,
    );
    const total = db.select({ n: count() }).from(trades).where(where).get()!.n;
    const rows = db
      .select()
      .from(trades)
      .where(where)
      .orderBy(order(trades.closedAt), order(trades.key))
      .limit(size)
      .offset(offset)
      .all();
    return ok({
      total,
      rows: rows.map((r) => pack({ ...r, status: rowToTrade(r).status })),
      path: "sqlite",
    });
  }
  // The application predicate owns timezone, custom ranges and risk filters.
  const rows = queryTrades(f)
    .rows.filter((r) => r.symbol.toUpperCase().includes(search))
    .sort(
      (a, b) =>
        (p.get("order") === "old" ? 1 : -1) *
        ((a.closedAt || "").localeCompare(b.closedAt || "") || a.key.localeCompare(b.key)),
    );
  return ok({
    total: rows.length,
    rows: rows.slice(offset, offset + size).map(pack),
    path: "predicate",
  });
});
