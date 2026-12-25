import { describe, expect, it } from "vitest";
import { secureCookiesEnabled } from "@/lib/env";

describe("session cookie transport policy", () => {
  it("forces Secure cookies in production even if the configured flag is false", () => {
    expect(secureCookiesEnabled("production", "false")).toBe(true);
  });

  it("preserves the explicit setting outside production", () => {
    expect(secureCookiesEnabled("development", "false")).toBe(false);
    expect(secureCookiesEnabled("test", "true")).toBe(true);
  });
});
