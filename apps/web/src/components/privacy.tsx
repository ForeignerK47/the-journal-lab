"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "./ui/button";
import { HoverHint } from "./ui/tooltip";
import { useWorkspace } from "./bridge";
export const usePrivacy = () => !!useWorkspace().prefs.privacy;
export function PrivacyToggle({ iconOnly = false }: { iconOnly?: boolean }) {
  const { prefs, save } = useWorkspace(),
    enabled = !!prefs.privacy,
    ready = true,
    error = "",
    toggle = () => save({ privacy: !enabled });
  return (
    <div className="space-y-2">
      <Button
        className={iconOnly ? "h-9 w-9 rounded-lg p-0" : "w-full justify-start gap-2"}
        size="sm"
        variant={enabled ? "secondary" : "outline"}
        aria-label={`Privacy mode ${enabled ? "on" : "off"}`}
        aria-pressed={enabled}
        disabled={!ready}
        onClick={toggle}
        title="Hide balances, P&L and trade prices across the journal"
      >
        {enabled ? <EyeOff /> : <Eye />}
        {!iconOnly && "Privacy mode"}
        {!iconOnly && <span className="ml-auto text-xs">{enabled ? "On" : "Off"}</span>}
      </Button>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function MonetaryValue({ children }: { children: ReactNode }) {
  return usePrivacy() ? <span aria-label="Monetary value hidden">••••</span> : children;
}

export function MonetaryField({
  children,
  sensitive = true,
}: {
  children: ReactNode;
  sensitive?: boolean;
}) {
  const enabled = usePrivacy();
  return enabled && sensitive ? (
    <HoverHint content="Turn off privacy mode to edit this value">
      <div
        className="flex h-9 items-center rounded-md border px-3 text-sm"
        aria-label="Monetary value hidden"
        tabIndex={0}
      >
        ••••
      </div>
    </HoverHint>
  ) : (
    children
  );
}
