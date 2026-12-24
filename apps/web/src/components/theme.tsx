"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import { useWorkspace } from "./bridge";
export function ThemeSwitch({ vertical = false }: { vertical?: boolean }) {
  const { dark, save } = useWorkspace(),
    theme = dark ? "dark" : "light",
    ready = true,
    select = (v: string) => save({ theme: v === "light" ? "Light" : "Dark" });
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
