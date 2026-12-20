"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Moon, Sun } from "lucide-react";
import { THEME_KEY, themePreference, type Theme } from "@/lib/theme";
import { cn } from "@/lib/utils";

const ThemeContext = createContext({
  theme: "dark" as Theme,
  ready: false,
  select: (_theme: Theme) => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>("dark");
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const apply = (next: Theme) => {
    document.documentElement.classList.toggle("dark", next === "dark");
    setTheme(next);
  };
  useEffect(() => {
    // Read the pre-paint result, including its storage-unavailable fallback.
    setTheme(document.documentElement.classList.contains("dark") ? "dark" : "light");
    setReady(true);
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const follow = () => {
      if (localStorage.getItem("r12-system") === "yes") apply(mq.matches ? "dark" : "light");
    };
    mq.addEventListener("change", follow);
    follow();
    const sync = (event: StorageEvent) => {
      if (event.key === THEME_KEY || event.key === null) {
        apply(themePreference(event.newValue));
        setError("");
      }
    };
    window.addEventListener("storage", sync);
    return () => {
      mq.removeEventListener("change", follow);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const select = (next: Theme) => {
    apply(next);
    try {
      localStorage.setItem(THEME_KEY, next);
      setError("");
    } catch {
      setError("Appearance changed, but your browser could not save it for next time.");
    }
  };
  return (
    <ThemeContext.Provider value={{ theme, ready, select }}>
      {children}
      {error && (
        <p
          role="status"
          className="fixed bottom-4 right-4 z-50 max-w-[calc(100vw-32px)] rounded-lg border bg-popover px-4 py-3 text-sm text-popover-foreground shadow-lg"
        >
          {error}
        </p>
      )}
    </ThemeContext.Provider>
  );
}

export function ThemeSwitch({ vertical = false }: { vertical?: boolean }) {
  const { theme, ready, select } = useContext(ThemeContext);
  return (
    <div
      role="group"
      aria-label="Theme"
      className={cn(
        "relative flex items-center gap-1.5 rounded-md border border-input bg-background p-0.5 shadow-sm after:absolute after:bg-border",
        vertical
          ? "w-9 flex-col after:top-1/2 after:h-px after:w-5"
          : "h-10 w-full after:left-1/2 after:h-5 after:w-px lg:h-8",
      )}
    >
      {(["light", "dark"] as const).map((mode) => {
        const Icon = mode === "light" ? Sun : Moon;
        return (
          <button
            key={mode}
            type="button"
            aria-label={mode === "light" ? "Light mode" : "Dark mode"}
            aria-pressed={theme === mode}
            disabled={!ready}
            onClick={() => {
              localStorage.setItem("r12-system", "no");
              select(mode);
              window.dispatchEvent(new Event("ui10"));
            }}
            className={cn(
              "grid place-items-center rounded-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-primary aria-pressed:text-primary-foreground",
              vertical ? "h-8 w-full" : "h-full flex-1",
            )}
          >
            <Icon aria-hidden="true" className="size-4" />
          </button>
        );
      })}
    </div>
  );
}

export function Appearance() {
  const { theme, select } = useContext(ThemeContext);
  const [style, set] = useState("modern");
  const [system, sys] = useState(false);
  useEffect(() => {
    const sync = () => {
      set(document.documentElement.dataset.ui || "modern");
      sys(localStorage.getItem("r12-system") === "yes");
    };
    sync();
    window.addEventListener("ui10", sync);
    return () => window.removeEventListener("ui10", sync);
  }, []);
  return (
    <div className="card-sheen rounded-xl border bg-card p-5 space-y-5">
      {style === "modern" && (
        <div className="grid grid-cols-2 gap-3">
          {["modern", "legacy"].map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={style === v}
              className="min-w-0 rounded-xl border p-3 text-left capitalize aria-pressed:border-primary"
              onClick={() => {
                set(v);
                localStorage.setItem("r12-ui", v);
                document.documentElement.dataset.ui = v;
                window.dispatchEvent(new Event("ui10"));
              }}
            >
              <div aria-hidden className="mb-2 flex h-24 gap-1 rounded-lg bg-muted p-2">
                <span className="w-1/5 rounded bg-card" />
                <div
                  className="grid flex-1 gap-1"
                  style={{ gridTemplateColumns: "repeat(" + (v === "modern" ? 5 : 3) + ",1fr)" }}
                >
                  {Array.from({ length: v === "modern" ? 5 : 3 }, (_, i) => (
                    <i key={i} className="rounded bg-card" />
                  ))}
                  <svg
                    viewBox="0 0 90 34"
                    className="col-span-full w-full rounded bg-card"
                    preserveAspectRatio="none"
                  >
                    <path
                      d="M3 28L16 16L23 20L40 10L51 18L69 7L87 4"
                      stroke={v === "modern" ? "var(--brand)" : "var(--profit)"}
                      strokeWidth="2"
                      fill="none"
                    />
                  </svg>
                </div>
              </div>
              {v}
            </button>
          ))}
        </div>
      )}
      <label className="grid gap-2">
        Interface
        <select
          aria-label="Interface"
          className="rounded-md border bg-background p-3"
          value={style}
          onChange={(e) => {
            let v = e.target.value;
            set(v);
            localStorage.setItem("r12-ui", v);
            document.documentElement.dataset.ui = v;
            window.dispatchEvent(new Event("ui10"));
          }}
        >
          <option value="modern">Modern</option>
          <option value="legacy">Legacy</option>
        </select>
      </label>
      <label className="grid gap-2">
        Colour mode
        <select
          aria-label="Colour mode"
          className="rounded-md border bg-background p-3"
          value={system ? "system" : theme}
          onChange={(e) => {
            let v = e.target.value;
            sys(v === "system");
            localStorage.setItem("r12-system", v === "system" ? "yes" : "no");
            select(
              v === "system"
                ? matchMedia("(prefers-color-scheme: dark)").matches
                  ? "dark"
                  : "light"
                : (v as Theme),
            );
          }}
        >
          <option value="light">Light</option>
          <option value="dark">Dark</option>
          <option value="system">System</option>
        </select>
      </label>
      <p className="text-sm text-muted-foreground">
        Saved on this device. Dashboard layouts are separate for each interface and screen size.
        Trading records stay shared.
      </p>
    </div>
  );
}
