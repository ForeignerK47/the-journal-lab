import { expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "../src/middleware";
it("limits the offline service block to synthetic review sessions", () => {
  try {
    vi.stubEnv("JOURNAL_PASSWORD", "");
    for (const path of ["mt5-sync","journal-update","ai","brokers","market-data/connections"]) {
      const req = new NextRequest("http://localhost/api/"+path);
      vi.stubEnv("R10_SAFE","1");
      expect(middleware(req).status).toBe(403);
      vi.stubEnv("R10_SAFE","0");
      expect(middleware(req).headers.get("x-middleware-next")).toBe("1");
    }
    vi.stubEnv("JOURNAL_PASSWORD","fixture");
    expect(middleware(new NextRequest("http://localhost/api/ai")).status).toBe(401);
  } finally { vi.unstubAllEnvs(); }
});
