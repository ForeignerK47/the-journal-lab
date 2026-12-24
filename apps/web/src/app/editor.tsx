import { useState, useEffect, useRef } from "react";
import { trade, fromFills, today, amount, type Row } from "../lib/domain";
import { checked, type DB } from "../lib/cloud";
export async function compress(file: File) {
  if (!/^image\/(jpeg|webp|png)$/.test(file.type) || file.size > 20000000)
    throw Error("Use PNG, JPEG or WebP under 20 MB.");
  const img = await createImageBitmap(file),
    scale = Math.min(1, 2400 / Math.max(img.width, img.height)),
    c = document.createElement("canvas");
  c.width = img.width * scale;
  c.height = img.height * scale;
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  img.close();
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/webp", 0.88));
  if (!blob || blob.size > 5242880) throw Error("Image exceeds storage limit.");
  return blob;
}
export function Editor({
  db,
  uid,
  table,
  row,
  accounts,
  close,
  done,
  onSaved,
}: {
  db: DB;
  uid: string;
  table: string;
  row: Row;
  accounts: Row[];
  close: () => void;
  done: () => void;
  onSaved: () => void;
}) {
  const [keyId, rotate] = useState(() => row.id || crypto.randomUUID());
  const dialog = useRef<HTMLDialogElement>(null);
  const [f, set] = useState<Row>({
    account: accounts[0]?.id,
    day: today(accounts[0]?.zone || "UTC"),
    format: "Quick",
    matching: "fifo",
    stage: "Review",
    zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    currency: "USD",
    side: "Buy",
    mode: "Confirmed net",
    state: "Closed",
    status: "Received",
    kind: table === "cash" ? "Deposit" : table === "accounts" ? "Personal" : "Daily",
    ...row.details,
    ...row,
    ...(table === "trades" && row.state === "Open" ? { exit: "", net: "" } : {}),
  });
  const [busy, wait] = useState(false),
    [error, msg] = useState(""),
    [files, add] = useState<File[]>([]);
  const zone = accounts.find((a) => a.id === f.account)?.zone || f.zone;
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const field = (
    key: string,
    label: string,
    type: string | string[] = "text",
    required = false,
  ) => (
    <label key={key}>
      {label}
      {required ? " *" : ""}
      {Array.isArray(type) ? (
        <select
          required={required}
          value={f[key] ?? ""}
          onChange={(e) => set({ ...f, [key]: e.target.value })}
        >
          {type.map((x) => (
            <option key={x} value={x}>
              {key === "account" ? accounts.find((a) => a.id === x)?.name : x}
            </option>
          ))}
        </select>
      ) : type === "area" ? (
        <textarea
          required={required}
          value={f[key] ?? ""}
          onChange={(e) => set({ ...f, [key]: e.target.value })}
        />
      ) : (
        <input
          required={required}
          type={type}
          step={type === "number" ? "any" : type === "time" ? 1 : undefined}
          value={f[key] ?? ""}
          onChange={(e) => set({ ...f, [key]: e.target.value })}
        />
      )}
    </label>
  );
  const fields = (list: string) =>
    list.split(",").map((pair) => {
      const [k, l, t] = pair.split(":");
      return field(k!, l!, t);
    });
  const account = field(
    "account",
    "Account",
    accounts.map((a) => a.id),
    true,
  );
  const cancel = () => {
    if (!busy && confirm("Discard changes?")) close();
  };
  const detailed = f.format === "Detailed";
  async function save(again: boolean) {
    wait(true);
    msg("");
    try {
      let values: Row;
      const { id, owner, details, created, revision, deleted, batch, ...clean } = f;
      if (table === "accounts") {
        new Intl.DateTimeFormat("en", { timeZone: f.zone });
        if (!/^[A-Za-z]{3}$/.test(f.currency.trim()))
          throw Error("Use a three-letter currency code.");
        const { name, currency, opening, kind, zone, archived, favorite, ...more } = clean;
        values = {
          name: name.trim(),
          currency: currency.trim().toUpperCase(),
          opening: amount(opening).toString(),
          kind,
          zone,
          details: more,
        };
      } else if (table === "cash")
        values = {
          account: f.account,
          amount: amount(f.amount).toString(),
          kind: f.kind,
          status: f.status,
          day: f.day,
          memo: f.memo,
          reference: f.reference || null,
        };
      else if (table === "reviews")
        values = { account: f.account || null, kind: f.kind, day: f.day, body: f.body };
      else {
        const { occurred, opened, gross, marked, stopOutcome, targetOutcome, ...inputs } = clean;
        values = f.mode === "Executions" ? fromFills(inputs, zone) : trade(inputs, zone);
        if (
          row.id &&
          row.details?.statement &&
          f.mode === "Confirmed net" &&
          values.state === "Closed" &&
          row.account === values.account &&
          row.symbol === values.symbol &&
          row.side === values.side &&
          Number(row.net) === Number(values.net) &&
          Date.parse(row.occurred) === Date.parse(values.occurred)
        ) {
          values.gross = row.gross;
          if (!values.opened) values.opened = row.opened;
        }
      }
      const key = keyId;
      const blobs = await Promise.all(files.map(compress));
      let request = row.id
        ? db
            .from(table)
            .update(table === "trades" ? { ...values, revision: row.revision + 1 } : values)
            .eq("id", key)
        : db.from(table).insert({ ...values, id: key });
      if (table === "trades" && row.id) request = request.eq("revision", row.revision);
      checked(await request.select("id").single());
      for (let i = 0; i < blobs.length; i++) {
        const res = await db.storage
          .from("screens")
          .upload(
            uid + "/" + key + "/" + (f.stage || "Review") + "-" + crypto.randomUUID() + ".webp",
            blobs[i]!,
          );
        if (res.error) {
          alert("Record saved. Attachment upload incomplete. Reopen it to retry.");
          break;
        }
      }
      if (again) {
        onSaved();
        rotate(crypto.randomUUID());
        set({
          account: f.account,
          side: f.side,
          symbol: f.symbol,
          date: f.date,
          format: f.format,
          mode: f.mode,
          matching: f.matching,
          stage: "Review",
          state: "Closed",
        });
        add([]);
        msg("Saved. Ready for another trade.");
      } else done();
    } catch (e: any) {
      msg(e.message + " Check the record before retrying.");
    } finally {
      wait(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        cancel();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save((e.nativeEvent as SubmitEvent).submitter?.id === "another");
        }}
      >
        <header>
          <h2>
            {row.id ? "Edit" : "New"}{" "}
            {
              (
                {
                  trades: "trade",
                  accounts: "account",
                  reviews: "entry",
                  cash: "transaction",
                } as Row
              )[table]
            }
          </h2>
          <button type="button" onClick={cancel}>
            Cancel
          </button>
        </header>
        <section className="fields">
          {table === "accounts" ? (
            <>
              {field("name", "Name", "text", true)}
              {field("kind", "Account type", [
                "Personal",
                "Demo",
                "Live",
                "Challenge",
                "Funded",
                "Instant funded",
                "Evaluation",
                "Custom",
              ])}
              {field("opening", "Starting balance", "number", true)}
              {field("currency", "Currency", "text", true)}
              {field("zone", "IANA timezone", "text", true)}
              {fields(
                "start:Starting date:date,number:Account number,broker:Broker or firm,platform:Platform,leverage:Leverage,color:Colour:color,icon:Icon label",
              )}
              <h3>Objectives and limits · account currency</h3>
              {field("basis", "Drawdown basis", ["", "Static", "Trailing", "End of day", "Equity"])}
              {fields(
                "goal:Profit target:number,daily:Daily loss limit:number,maximum:Max drawdown:number,minDays:Minimum days:number,profitable:Profitable days:number,consistency:Consistency %:number,split:Profit split %:number,frequency:Payout frequency,next:Next eligible date:date,minPay:Minimum payout:number,maxPay:Maximum payout:number,notes:Notes:area",
              )}
            </>
          ) : table === "cash" ? (
            <>
              {account}
              {field("kind", "Type", [
                "Deposit",
                "Withdrawal",
                "Payout",
                "Refund",
                "Adjustment",
                "Fee",
                "Reset",
                "Challenge",
              ])}
              {field("day", "Date", "date", true)}
              {field("amount", "Amount · signed for adjustments", "number", true)}
              {field("status", "Status", [
                "Requested",
                "Pending",
                "Approved",
                "Received",
                "Rejected",
              ])}
              {fields("reference:Unique bank reference,memo:Notes:area")}
              <p>
                Only received transactions affect balance. Record a payout once, using the amount
                deducted from your account.
              </p>
            </>
          ) : table === "reviews" ? (
            <>
              {field("kind", "Review", [
                "Daily",
                "Weekly",
                "Monthly",
                "Notebook",
                "Playbook",
                "Missed",
                "Progress",
                "Plan",
                "Checklist",
                "Psychology",
              ])}
              {field("day", "Date", "date", true)}
              {field("account", "Account (optional)", ["", ...accounts.map((a) => a.id)])}
              {field("body", "Review, preparation and lessons", "area", true)}
            </>
          ) : (
            <>
              {account}
              {field("format", "Entry", ["Quick", "Detailed"])}
              {field("symbol", "Instrument", "text", true)}
              {f.mode !== "Executions" && field("side", "Direction", ["Buy", "Sell"])}
              {f.mode !== "Executions" && field("state", "Status", ["Closed", "Open", "Draft"])}
              {field("mode", "Calculation", ["Confirmed net", "Calculate", "Executions"])}
              <p>{zone} · ambiguous or skipped local times are rejected.</p>
              {f.mode === "Executions" ? (
                <>
                  <p>
                    One closed position. Enter one fill per line as YYYY-MM-DD HH:MM buy/sell
                    quantity price fee. Include all costs in fill fees.
                  </p>
                  {field("lines", "Execution rows", "area", true)}
                  {field("contract", "Account currency multiplier", "number", true)}
                  {field("matching", "Matching", ["fifo", "lifo", "wavg"])}
                </>
              ) : (
                <>
                  {field(
                    "date",
                    f.state === "Closed" ? "Realisation date" : "Trade date",
                    "date",
                    true,
                  )}
                  {field("time", "Time", "time", true)}
                  {f.mode !== "Calculate" &&
                    f.state === "Closed" &&
                    field("net", "Final net P&L", "number", true)}
                  {f.mode === "Calculate" || detailed ? (
                    <>
                      {fields(
                        "startDate:Entry date:date,startTime:Entry time:time,entry:Entry price:number",
                      )}
                      {f.state !== "Open" && field("exit", "Exit price", "number")}
                      {fields(
                        "quantity:Quantity or lots:number,contract:Contract multiplier:number,tickSize:Tick size:number,tickValue:Tick value:number,pip:Pip value:number,commission:Commission:number,exchange:Exchange fees:number,swap:Signed swap:number,other:Other costs:number,stop:Stop loss:number,target:Take profit:number,risk:Initial risk:number",
                      )}
                      <p>
                        Use account-currency multipliers. Tick values override contract size.
                        Confirmed net already includes all costs.
                      </p>
                    </>
                  ) : null}
                </>
              )}
              {detailed &&
                fields(
                  "reference:External ID,asset:Asset class,riskPct:Risk %:number,reward:Planned reward:number,ratio:Planned reward / risk,session:Session,strategy:Strategy,setup:Setup,quality:Quality,confidence:Confidence,emotion:Emotions,mistakes:Mistakes,violations:Rule violations,tags:Tags,lessons:Lessons:area",
                )}
              {field("notes", "Notes", "area")}
            </>
          )}
          {(table === "trades" || table === "reviews") && (
            <>
              {field("stage", "Screenshot stage", ["Review", "Before", "After"])}
              <label>
                Images · {files.length} selected
                <input
                  key={keyId}
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => add([...files, ...Array.from(e.target.files || [])])}
                />
              </label>
            </>
          )}
        </section>
        <p role="status">{error}</p>
        <footer>
          <button className="primary" disabled={busy}>
            {busy ? "Saving…" : "Save"}
          </button>
          {table === "trades" && !row.id && (
            <button disabled={busy} id="another">
              Save and add another
            </button>
          )}
        </footer>
      </form>
    </dialog>
  );
}
