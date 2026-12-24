"use client";
import { useState, useRef, type ReactNode } from "react";
import { Maximize2, Minus, Plus, RotateCcw } from "lucide-react";
import { usePrivacy } from "../privacy";
export function ChartFrame({
  children,
  height,
}: {
  children: ReactNode;
  height: number | `${number}%`;
}) {
  const [zoom, set] = useState(1),
    frame = useRef<HTMLDivElement>(null);
  if (usePrivacy())
    return (
      <div style={{ height }} className="grid place-items-center text-muted-foreground">
        Chart hidden
      </div>
    );
  return (
    <div
      ref={frame}
      className="journal-chart-frame relative bg-card group fullscreen:!h-screen"
      style={{ height }}
    >
      <div className="absolute right-2 top-0 z-10 flex rounded-lg border bg-card opacity-90 lg:opacity-0 group-focus-within:opacity-100 group-hover:opacity-100">
        {[
          [Minus, "Zoom out", () => set(Math.max(1, zoom - 1))],
          [Plus, "Zoom in", () => set(Math.min(8, zoom + 1))],
          [RotateCcw, "Reset chart", () => set(1)],
          [
            Maximize2,
            "Fullscreen",
            () =>
              document.fullscreenElement
                ? document.exitFullscreen()
                : frame.current?.requestFullscreen?.(),
          ],
        ].map((tuple) => {
          const [Icon, label, fn] = tuple as [typeof Plus, string, () => void];
          return (
            <button
              type="button"
              key={label}
              aria-label={label}
              title={label}
              className="p-2 hover:bg-accent"
              onClick={fn}
            >
              <Icon size={15} />
            </button>
          );
        })}
      </div>
      <div
        className={zoom > 1 ? "h-full overflow-x-auto overflow-y-hidden" : "h-full overflow-hidden"}
        tabIndex={0}
        aria-label="Chart, scroll horizontally when zoomed"
      >
        <div style={{ width: zoom * 100 + "%", height: "100%" }}>{children}</div>
      </div>
    </div>
  );
}
