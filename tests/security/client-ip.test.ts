import { describe, expect, it } from "vitest";
import { resolveClientIp, trustedProxyHeaders } from "@/lib/client-ip";

describe("trusted client IP resolution", () => {
  it("ignores spoofable forwarding headers without proxy authentication", () => {
    const headers = new Headers({
      "x-forwarded-for": "203.0.113.44",
      "x-real-ip": "203.0.113.45"
    });

    expect(resolveClientIp(headers, { nodeEnv: "production", trustedProxySecret: "proxy-shared-secret" }))
      .toBe("untrusted-proxy");
  });

  it("uses only the canonical IP injected by an authenticated trusted proxy", () => {
    const headers = new Headers({
      "x-forwarded-for": "198.51.100.99",
      [trustedProxyHeaders.secret]: "proxy-shared-secret",
      [trustedProxyHeaders.clientIp]: "203.0.113.44"
    });

    expect(resolveClientIp(headers, { nodeEnv: "production", trustedProxySecret: "proxy-shared-secret" }))
      .toBe("203.0.113.44");
  });

  it("rejects malformed IP values even from a trusted proxy", () => {
    const headers = new Headers({
      [trustedProxyHeaders.secret]: "proxy-shared-secret",
      [trustedProxyHeaders.clientIp]: "203.0.113.44, 198.51.100.99"
    });

    expect(resolveClientIp(headers, { nodeEnv: "production", trustedProxySecret: "proxy-shared-secret" }))
      .toBe("untrusted-proxy");
  });

  it("uses a stable local identity in development and never trusts browser-supplied IP headers", () => {
    const headers = new Headers({ "x-forwarded-for": "203.0.113.44" });
    expect(resolveClientIp(headers, { nodeEnv: "development", trustedProxySecret: "" })).toBe("127.0.0.1");
  });
});
