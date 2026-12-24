import { useState } from "react";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogTitle } from "./ui/dialog";
import { SlidersHorizontal, Plus, RefreshCw } from "lucide-react";
import { useWorkspace } from "./bridge";
import type { Row } from "../lib/domain";
export function Header({
  rows,
  filters,
  change,
  add,
}: {
  rows: Row[];
  filters: Row;
  change: (f: Row) => void;
  add?: () => void;
}) {
  const { page, prefs, save, refresh, accounts } = useWorkspace();
  const [open, set] = useState(false),
    [draft, edit] = useState<Row>({});
  const count = Object.values(filters).filter(Boolean).length;
  return (
    <div className="journal-filter-bar sticky z-10 flex min-h-14 min-w-0 flex-wrap items-center gap-2 border-b bg-background/95 px-4 py-2 backdrop-blur">
      <h1 className="mr-auto min-w-0 font-serif text-2xl leading-tight font-normal italic">
        {page === "Journal" ? "Daily journal" : page}
      </h1>
      {page === "Dashboard" && (
        <>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              edit(filters);
              set(true);
            }}
          >
            <SlidersHorizontal />
            Filters{count ? " · " + count : ""}
          </Button>
          <Dialog open={open} onOpenChange={set}>
            <DialogContent>
              <DialogTitle>Dashboard filters</DialogTitle>
              {["symbol", "side", "strategy", "setup", "outcome"].map((k) => (
                <label className="grid gap-1 text-sm capitalize" key={k}>
                  {k}
                  <select
                    className="rounded-md border bg-card p-2"
                    value={draft[k] || ""}
                    onChange={(e) => edit({ ...draft, [k]: e.target.value })}
                  >
                    <option value="">All</option>
                    {(k === "outcome"
                      ? ["Win", "Loss", "Break-even", "Open"]
                      : Array.from(new Set(rows.map((t) => t[k]).filter(Boolean)))
                    ).map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
              ))}
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => edit({})}>
                  Clear
                </Button>
                <Button
                  onClick={() => {
                    change(draft);
                    set(false);
                  }}
                >
                  Apply filters
                </Button>
              </div>
            </DialogContent>
          </Dialog>
          <select
            className="rounded-md border bg-background px-2 py-1.5 text-xs"
            aria-label="Interface"
            value={prefs.r12Style || "Modern"}
            onChange={(e) => save({ r12Style: e.target.value })}
          >
            <option>Modern</option>
            <option>Legacy</option>
          </select>
        </>
      )}
      <Button variant="ghost" size="icon" aria-label="Refresh" onClick={refresh}>
        <RefreshCw />
      </Button>
      {add && accounts.length > 0 && (page === "Dashboard" || page === "Trades") && (
        <Button size="sm" onClick={add}>
          <Plus />
          Add trade
        </Button>
      )}
    </div>
  );
}
