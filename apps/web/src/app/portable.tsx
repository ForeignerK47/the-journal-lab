import { Temporal } from "@js-temporal/polyfill";
import { range, type Row } from "../lib/domain";
import { dayKeyOf } from "@luxalgo/journal-core";
import { useState } from "react";
import { checked, type DB } from "../lib/cloud";
import Papa from "papaparse";
const tables = ["accounts", "trades", "reviews", "cash", "preferences"];
async function digest(s: string) {
  return Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))),
  )
    .map((x) => x.toString(16).padStart(2, "0"))
    .join("");
}
function download(name: string, s: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([s], { type: "application/octet-stream" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export function Backup({
  uid,
  db,
  done,
  selected,
  prefs,
}: {
  db: DB;
  uid: string;
  done: () => void;
  selected: Row[];
  prefs: Row;
}) {
  const [message, msg] = useState("");
  async function backup(csv: boolean) {
    try {
      const records: Record<string, any[]> = {};
      for (const t of csv ? ["trades"] : tables) {
        records[t] = [];
        for (let i = 0; ; i += 500) {
          msg("Reading " + t + " · " + i);
          const page = checked(
            await db
              .from(t)
              .select()
              .order(t === "preferences" ? "owner" : "id")
              .range(i, i + 499),
          );
          records[t].push(...page);
          if (page.length < 500) break;
        }
      }
      if (csv) {
        records.trades = records.trades!.filter((r) => {
          const a = selected.find((a) => a.id === r.account);
          if (!a || r.deleted) return false;
          const { lo, hi } = range(
              prefs.period,
              prefs.start,
              prefs.end,
              Temporal.Now.plainDateISO(a.zone),
            ),
            day = dayKeyOf(r.occurred, a.zone);
          return !lo || !hi || (day >= lo && day <= hi);
        });
        if (!records.trades.length) throw Error("No matching trades.");
      }
      const payload = JSON.stringify(records);
      if (csv)
        download(
          "history.csv",
          Papa.unparse(
            records
              .trades!.filter((r) => !r.deleted)
              .map(({ floating, marked, details, ...r }) => {
                const { floating: oldMark, marked: oldTime, ...clean } = details || {};
                return { ...r, details: JSON.stringify(clean) };
              }),
            { escapeFormulae: true },
          ),
        );
      else
        download(
          "journal.json",
          JSON.stringify({ version: 3, payload, checksum: await digest(payload) }),
        );
      msg("Download requested. Store privately.");
    } catch (e: any) {
      msg(e.message);
    }
  }
  return (
    <section className="panel stack">
      <h2>Portability</h2>
      <p>
        CSV uses selected accounts and period. Full JSON covers all dates and accounts, including
        archived and deleted rows. Download images separately from their records.
      </p>
      <button onClick={() => backup(false)}>Export JSON</button>
      <button onClick={() => backup(true)}>Trade CSV</button>
      <button
        onClick={async () => {
          try {
            let bytes = 0;
            const bucket = db.storage.from("screens");
            for (let i = 0; ; i += 100) {
              const dirs = checked(await bucket.list(uid, { limit: 100, offset: i }));
              for (const d of dirs) {
                const items = checked(await bucket.list(uid + "/" + d.name, { limit: 1000 }));
                for (const item of items) bytes += Number(item.metadata?.size || 0);
              }
              if (dirs.length < 100) break;
            }
            msg(
              (bytes / 1000000).toFixed(1) +
                " MB used in screenshots" +
                (bytes > 800000000 ? " · Approaching 1 GB" : ""),
            );
          } catch (e: any) {
            msg(e.message);
          }
        }}
      >
        Check screenshot usage
      </button>
      <label>
        Restore JSON to an empty journal
        <input
          type="file"
          accept=".json"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            try {
              const data = JSON.parse(await file.text());
              if (data.version !== 3 || (await digest(data.payload)) !== data.checksum)
                throw Error("Invalid version or checksum.");
              const records = JSON.parse(data.payload);
              if (!tables.every((t) => Array.isArray(records[t]))) throw Error("Missing tables.");
              if (!confirm("Restore " + records.trades.length + " trades into this empty journal?"))
                return;
              checked(await db.rpc("restore_records", { records }));
              msg("Restored. Reload to apply preferences.");
              done();
            } catch (e: any) {
              msg(e.message);
            }
          }}
        />
      </label>
      <p role="status">{message}</p>
    </section>
  );
}
