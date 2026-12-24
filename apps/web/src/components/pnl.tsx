import { cn, fmtMoney, pnlClass } from "@/lib/utils";
import { MonetaryValue, usePrivacy } from "./privacy";

/** Signed P&L text — the sign carries polarity; color only reinforces it. */
export function Pnl({
  value,
  className,
  currency = "USD",
}: {
  value: number;
  className?: string;
  currency?: string;
}) {
  if (usePrivacy())
    return (
      <span className="text-muted-foreground" aria-label="Hidden">
        ••••
      </span>
    );
  return (
    <span className={cn("tnum", pnlClass(value), className)}>
      <MonetaryValue>{fmtMoney(value, currency).replace("-", "−")}</MonetaryValue>
    </span>
  );
}
