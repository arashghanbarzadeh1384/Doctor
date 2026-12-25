import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import path from "node:path";

describe("authentication cookie flags", () => {
  it("keeps JWT sessions httpOnly and exposes only the CSRF double-submit token", async () => {
    for (const route of ["login", "register"]) {
      const source = await readFile(path.join(process.cwd(), "app", "api", "auth", route, "route.ts"), "utf8");
      const sessionIndex = source.indexOf('name: "session_token"');
      const csrfIndex = source.indexOf('name: "csrf_token"');
      expect(sessionIndex).toBeGreaterThan(-1);
      expect(csrfIndex).toBeGreaterThan(sessionIndex);
      expect(source.slice(sessionIndex, csrfIndex)).toContain("httpOnly: true");
      expect(source.slice(csrfIndex)).toContain("httpOnly: false");
    }
  });
});
