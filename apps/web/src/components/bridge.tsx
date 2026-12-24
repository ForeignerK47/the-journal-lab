import { createContext, useContext, type ComponentProps } from "react";
import type { Row } from "../lib/domain";
import type { StatsPayload } from "./dashboard";
export const Workspace = createContext<{
  page: string;
  prefs: Row;
  accounts: Row[];
  save: (change: Row) => void;
  open: (path: string) => void;
  refresh: () => void;
  data: StatsPayload | null;
  prior: StatsPayload | null;
  error: string;
  dark: boolean;
  zone: string;
  from: string | null;
  to: string | null;
}>(null!);
export const useWorkspace = () => useContext(Workspace);
export function Link({ href = "", onClick, ...props }: ComponentProps<"a">) {
  const { open } = useWorkspace();
  return (
    <a
      {...props}
      href={"#" + href.split("?")[0]}
      onClick={(e) => {
        onClick?.(e);
        if (!e.defaultPrevented) {
          e.preventDefault();
          open(href.split("?")[0]!);
        }
      }}
    />
  );
}
export function usePathname() {
  const { page } = useWorkspace();
  return page === "Dashboard" ? "/" : "/" + page.toLowerCase().replaceAll(" ", "-");
}
