import { Temporal } from "@js-temporal/polyfill";
import { useState } from "react";
import Papa from "papaparse";
import { trade, type Row } from "../lib/domain";
import { checked, type DB } from "../lib/cloud";
import { buildRoundTrips } from "@luxalgo/journal-core";
const columns = ["date", "time", "symbol", "side", "net", "reference", "notes"];
export function Importer({ accounts, db, done }: { accounts: Row[]; db: DB; done: () => void }) {
  const [source, text] = useState(""),
    [account, pick] = useState(accounts[0]?.id),
    [map, set] = useState<Row>({}),
    [preview, show] = useState<Row[]>([]),
    [message, msg] = useState(""),
    [format, select] = useState("ISO"),
    [busy, wait] = useState(false);
  const zone = accounts.find((a) => a.id === account)?.zone;
  const csv = Papa.parse<string[]>(source, { skipEmptyLines: "greedy" }).data;
  const h = csv[0] || [];
  async function check() {
    try {
      let rows: Row[] = [];
      if (!zone) throw Error("Select an account.");
      if (format === "Statement") {
        const { parseHistory } = await import("@luxalgo/journal-importers");
        const r = parseHistory(source, { timeZone: zone });
        if (!r || r.skippedRows || r.errors?.length || r.warnings.length)
          throw Error(
            r?.errors?.join(" ") || r?.warnings.join(" ") || "Statement cannot be matched safely.",
          );
        const executions = r.executions.map((e, i) => ({
          ...e,
          id: String(i),
          source: "import" as const,
          accountId: account,
        }));
        const trips = buildRoundTrips(executions);
        if (trips.some((t) => !t.closedAt)) throw Error("Include complete closed positions only.");
        rows = trips.map((t) => ({
          account,
          symbol: t.symbol,
          side: t.direction === "long" ? "Buy" : "Sell",
          state: "Closed",
          occurred: t.closedAt,
          opened: t.openedAt,
          gross: t.grossPnl,
          net: t.netPnl,
          reference: t.key,
          details: {
            mode: "Confirmed net",
            format: "Detailed",
            date: Temporal.Instant.from(t.closedAt!)
              .toZonedDateTimeISO(zone)
              .toPlainDate()
              .toString(),
            time: Temporal.Instant.from(t.closedAt!)
              .toZonedDateTimeISO(zone)
              .toPlainTime()
              .toString(),
            statement: r.format,
            fills: executions.filter((e) => t.executionIds.includes(e.id)),
          },
        }));
      } else {
        for (let i = 1; i < csv.length; i++) {
          try {
            const f: Row = { account };
            for (const k of columns)
              f[k] = csv[i]![map[k] ?? h.findIndex((x) => x.toLowerCase().trim() === k)]?.trim();
            if (format !== "ISO") {
              let [a, b, y] = f.date.split("/");
              f.date = [y, format === "DMY" ? b : a, format === "DMY" ? a : b].join("-");
            }
            f.side = /^buy$/i.test(f.side) ? "Buy" : /^sell$/i.test(f.side) ? "Sell" : "";
            const row = trade(f, zone);
            rows.push({
              ...row,
              reference: row.reference || [row.occurred, row.symbol, row.side, row.net].join("/"),
            });
          } catch (e: any) {
            throw Error("Row " + (i + 1) + " · " + e.message);
          }
        }
      }
      if (!rows.length || rows.length > 500) throw Error("Use 1–500 trades per import.");
      if (new Set(rows.map((r) => r.reference)).size !== rows.length)
        throw Error("Duplicate references. Supply distinct IDs.");
      for (let i = 0; i < rows.length; i += 30) {
        const matches = checked(
          await db
            .from("trades")
            .select("reference")
            .eq("account", account)
            .eq("deleted", false)
            .in(
              "reference",
              rows.slice(i, i + 30).map((r) => r.reference),
            ),
        );
        if (matches.length) throw Error("Already imported · " + matches[0].reference);
      }
      show(rows);
      msg("Review " + rows.length + " trades before saving.");
    } catch (e: any) {
      msg(e.message);
    }
  }
  return (
    <section
      className="panel stack"
      onChange={() => {
        show([]);
        msg("");
      }}
    >
      <h2>Historical records</h2>
      <label>
        Account and timezone
        <select value={account} onChange={(e) => pick(e.target.value)}>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} · {a.zone}
            </option>
          ))}
        </select>
      </label>
      <select aria-label="Format" value={format} onChange={(e) => select(e.target.value)}>
        <option value="ISO">YYYY-MM-DD</option>
        <option value="DMY">DD/MM/YYYY</option>
        <option value="MDY">MM/DD/YYYY</option>
        <option>Statement</option>
      </select>
      <a
        download="template.csv"
        href={"data:text/csv," + encodeURIComponent(columns.join(",") + "\n")}
      >
        Download CSV template
      </a>
      <input
        type="file"
        accept=".csv,.tsv,.html,.txt,.xlsx"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (file) {
            set({});
            try {
              if (file.name.toLowerCase().endsWith(".xlsx")) {
                select("Statement");
                text(
                  await (
                    await import("@luxalgo/journal-importers")
                  ).xtbWorkbookToStatement(await file.arrayBuffer()),
                );
              } else text(await file.text());
            } catch (err: any) {
              text("");
              msg(err.message);
            }
          }
        }}
      />
      <textarea
        aria-label="Import data"
        placeholder="Paste spreadsheet rows with headers"
        value={source}
        onChange={(e) => text(e.target.value)}
      />
      {source && format !== "Statement" && (
        <div className="fields">
          {columns.map((c) => (
            <label key={c}>
              {c}
              <select
                value={map[c] ?? h.findIndex((x) => x.trim().toLowerCase() === c)}
                onChange={(e) => set({ ...map, [c]: Number(e.target.value) })}
              >
                <option value="-1">Unmapped</option>
                {h.map((s, i) => (
                  <option key={i} value={i}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      )}
      <button onClick={check}>Validate and preview</button>
      <p role="status">{message}</p>
      {preview.map((r) => (
        <div key={r.reference}>
          {r.occurred} · {r.symbol} {r.side}{" "}
          <b className={Number(r.net) > 0 ? "gain" : Number(r.net) < 0 ? "loss" : ""}>
            {Number(r.net) > 0 ? "+" : ""}
            {r.net}
          </b>
        </div>
      ))}
      {!!preview.length && (
        <button
          className="primary"
          disabled={busy}
          onClick={async () => {
            wait(true);
            const batch = crypto.randomUUID();
            const r = await db.from("trades").insert(preview.map((t) => ({ ...t, batch })));
            wait(false);
            if (r.error) return msg(r.error.message);
            msg("Saved " + preview.length + " trades. Batch " + batch);
            show([]);
            text("");
            done();
          }}
        >
          Confirm import
        </button>
      )}
    </section>
  );
}
