import { useState } from "react";
import { checked, type DB } from "../lib/cloud";
export function Security({ db }: { db: DB }) {
  const [status, msg] = useState(""),
    [password, set] = useState("");
  return (
    <section className="panel stack">
      <h2>Account security</h2>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            checked(await db.auth.updateUser({ password }));
            set("");
            msg("Password updated.");
          } catch (e: any) {
            msg(e.message);
          }
        }}
      >
        <label>
          New password
          <input
            value={password}
            type="password"
            minLength={12}
            required
            autoComplete="new-password"
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <button>Update password</button>
      </form>
      <button
        onClick={async () => {
          const r = await db.auth.signOut({ scope: "others" });
          msg(
            r.error?.message ||
              "Other refresh sessions revoked. Issued access tokens remain valid until expiry.",
          );
        }}
      >
        Sign out other devices
      </button>
      <p role="status">{status}</p>
    </section>
  );
}
