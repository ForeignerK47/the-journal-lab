"use client";
import { useState, useEffect } from "react";
import { client, checked, configured, type DB } from "../lib/cloud";
import dynamic from "next/dynamic";
const Journal = dynamic(() => import("./journal"), {
  ssr: false,
  loading: () => <p>Opening journal…</p>,
});
let cloud: DB;
export default function Page() {
  const [owner, set] = useState(""),
    [message, msg] = useState(""),
    [busy, wait] = useState(false),
    [recover, reset] = useState(false);
  useEffect(() => {
    if (!configured) return;
    cloud ??= client();
    let n = 0;
    const { data } = cloud.auth.onAuthStateChange((event, s) => {
      const v = ++n;
      if (!s) {
        set("");
        return;
      }
      if (event === "PASSWORD_RECOVERY") reset(true);
      setTimeout(async () => {
        const r = await cloud.rpc("is_owner");
        if (v !== n) return;
        if (r.data === true) set(s.user.id);
        else {
          set("");
          msg("Cannot verify journal access. Check your connection and owner configuration.");
        }
      }, 0);
    });
    return () => {
      n++;
      data.subscription.unsubscribe();
    };
  }, []);
  if (owner && !recover) return <Journal db={cloud} uid={owner} key={owner} />;
  return (
    <main className="login">
      <form
        className="panel"
        onSubmit={async (e) => {
          e.preventDefault();
          let f = new FormData(e.currentTarget),
            email = String(f.get("email")),
            password = String(f.get("password"));
          wait(true);
          msg("");
          try {
            if (recover) {
              checked(await cloud.auth.updateUser({ password }));
              reset(false);
            } else if ((e.nativeEvent as SubmitEvent).submitter?.id === "forgot") {
              if (!email) throw Error("Enter your email.");
              checked(
                await cloud.auth.resetPasswordForEmail(email, {
                  redirectTo: location.origin + "/",
                }),
              );
              msg("If eligible, open the recovery link in this browser.");
            } else checked(await cloud.auth.signInWithPassword({ email, password }));
          } catch (err: any) {
            msg(err.message);
          } finally {
            wait(false);
          }
        }}
      >
        <h2>
          <img width="34" src="/journal-lab.svg" alt="" /> The Journal Lab
        </h2>
        <small>PRIVATE WORKSPACE</small>
        <h1>{recover ? "Reset password" : "Sign in"}</h1>
        {!recover && (
          <label>
            Email
            <input type="email" autoComplete="username" name="email" required />
          </label>
        )}
        <label>
          Password
          <input
            type="password"
            autoComplete={recover ? "new-password" : "current-password"}
            minLength={recover ? 12 : 1}
            name="password"
            required
          />
        </label>
        <button className="primary" disabled={!configured || busy}>
          {busy ? "Checking…" : recover ? "Save password" : "Open journal"}
        </button>
        {!recover && (
          <button id="forgot" formNoValidate disabled={!configured || busy}>
            Forgot password?
          </button>
        )}
        <p role="status">
          {configured ? message : "Cloud configuration required. Journal access is disabled."}
        </p>
      </form>
    </main>
  );
}
