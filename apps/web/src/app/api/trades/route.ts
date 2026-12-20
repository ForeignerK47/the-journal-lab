import { db, accounts } from "@/db";
import { mt5Gains } from "@/server/trade-gain";
import { readFilters } from "@luxalgo/journal-core";
import { computeMetrics } from "@luxalgo/journal-core";
import { handler, ok } from "@/server/api";
import { getTimeZone } from "@/server/settings";
import { queryTrades, type TradeFilters } from "@/server/trades-query";

const filtersFrom = (url: URL): TradeFilters => readFilters(url.searchParams);

export const GET = handler(async (request: Request) => {
  const url = new URL(request.url);
  const { rows, trades } = queryTrades(filtersFrom(url));
  const timeZone = getTimeZone();
  const metrics = computeMetrics(trades, { timeZone });
  const currencies = new Map(
    db
      .select({ id: accounts.id, currency: accounts.currency })
      .from(accounts)
      .all()
      .map((a) => [a.id, a.currency]),
  );
  const gain = mt5Gains();
  // Page only the transport. Metrics must include every matching row.
  const limit = Number(url.searchParams.get("limit")),
    offset = Number(url.searchParams.get("offset"));
  const start = Number.isSafeInteger(offset) && offset > 0 ? offset : 0;
  const paged = Number.isSafeInteger(limit) && limit > 0;
  const page = paged ? rows.slice(start, start + Math.min(limit, 1000)) : rows;
  const listView = url.searchParams.get("view") === "list";
  return ok({
    timeZone,
    total: rows.length,
    trades: page.map((row, i) => {
      const index = paged ? start + i : i;
      const { notes, exitsJson, executionIdsJson, tagsJson, mistakesJson, ...summary } = row;
      return {
        ...(listView ? summary : row),
        ...gain(row),
        currency: currencies.get(row.accountId),
        contractMultiplier: trades[index]!.contractMultiplier ?? null,
        tags: trades[index]!.annotations?.tags ?? [],
        mistakes: trades[index]!.annotations?.mistakes ?? [],
        reviewed: row.reviewedAt !== null,
      };
    }),
    metrics,
  });
});
