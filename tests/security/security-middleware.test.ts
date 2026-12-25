import { describe, expect, it } from "vitest";
import { signSession } from "../../lib/auth";
import { middleware } from "../../middleware";
import { NextRequest } from "next/server";
import { setRedisRateLimitAdapter, type RedisRateLimitAdapter } from "@/lib/rate-limit";

const rateLimitStore = new Map<string, number>();
const testRateLimitAdapter: RedisRateLimitAdapter = {
  async consume(key, windowSeconds, _limit, nowSeconds) {
    const bucket = `${key}:${Math.floor(nowSeconds / windowSeconds)}`;
    const hits = (rateLimitStore.get(bucket) || 0) + 1;
    rateLimitStore.set(bucket, hits);
    return hits;
  }
};

type NextRequestInit = Omit<RequestInit, "signal"> & { signal?: AbortSignal };

function newRequest(path: string, init: NextRequestInit = {}) {
  return new NextRequest(`http://localhost${path}`, init as any);
}

describe("security middleware", () => {
  beforeAll(() => setRedisRateLimitAdapter(testRateLimitAdapter));
  afterAll(() => setRedisRateLimitAdapter(null));

  it("strips credential-bearing registration query strings before serving the page", async () => {
    const res = await middleware(newRequest(
      "/register?name=Person&email=person%40example.com&password=secret&confirmPassword=secret"
    ));
    expect(res.status).toBe(303);
    expect(new URL(res.headers.get("location")!).pathname).toBe("/register");
    expect(new URL(res.headers.get("location")!).search).toBe("");
    expect(res.headers.get("Cache-Control")).toContain("no-store");
  });

  it("blocks CSRF on state-changing requests", async () => {
    const token = signSession({
      userId: "000000000000000000000001",
      tenantId: "000000000000000000000002",
      role: "CLINIC_OWNER",
      permissions: ["patient:write"],
      tokenVersion: 0
    });

    const req = newRequest("/api/v1/patients", {
      method: "POST",
      headers: {
        cookie: `session_token=${token}`
      }
    });
    const res = await middleware(req);
    expect(res.status).toBe(403);
    expect((await res.json()).error).toBe("CSRF_TOKEN_INVALID");
  });

  it("accepts a valid Edge-verified session and rejects a tampered session", async () => {
    const token = signSession({
      userId: "000000000000000000000001",
      tenantId: "000000000000000000000002",
      role: "CLINIC_OWNER",
      permissions: ["patient:write"],
      tokenVersion: 0
    });
    const valid = await middleware(newRequest("/api/v1/patients", {
      headers: { cookie: `session_token=${token}` }
    }));
    expect(valid.status).toBe(200);

    const parts = token.split(".");
    const tamperedToken = `${parts[0]}.${parts[1]}.AAAA`;
    const invalid = await middleware(newRequest("/api/v1/patients", {
      headers: { cookie: `session_token=${tamperedToken}` }
    }));
    expect(invalid.status).toBe(401);
  });

  it("adds security headers", async () => {
    const res = await middleware(newRequest("/api/health"));
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Frame-Options")).toBe("DENY");
    expect(res.headers.get("Referrer-Policy")).toBe("no-referrer");
    expect(res.headers.get("Content-Security-Policy")).toContain("default-src 'self'");
  });

  it("sets a per-request CSP nonce for Next.js page hydration without enabling inline scripts globally", async () => {
    const res = await middleware(newRequest("/register"));
    const nonce = res.headers.get("x-middleware-request-x-nonce");
    const csp = res.headers.get("Content-Security-Policy") || "";
    const scriptPolicy = csp.split(";").find((directive) => directive.trim().startsWith("script-src")) || "";

    expect(nonce).toMatch(/^[A-Za-z0-9+/]+=*$/);
    expect(scriptPolicy).toContain(`'nonce-${nonce}'`);
    expect(scriptPolicy).not.toContain("'unsafe-inline'");
    expect(scriptPolicy).not.toContain("'unsafe-eval'");
    expect(res.headers.get("x-middleware-override-headers")).toContain("x-nonce");
  });

  it("allows only the webhook route pattern past session and CSRF middleware", async () => {
    const webhook = await middleware(newRequest("/api/webhooks/kavenegar", { method: "POST" }));
    expect(webhook.status).toBe(200);

    const unrelated = await middleware(newRequest("/api/system/sms/run", { method: "POST" }));
    expect(unrelated.status).toBe(403);
  });

  it("allows the dedicated super-admin login endpoint without a pre-existing session", async () => {
    const response = await middleware(newRequest("/api/admin/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "admin@example.test", password: "not-used-in-middleware" })
    }));
    expect(response.status).toBe(200);
  });

  it("fails closed with 503 when the distributed rate-limit backend is unavailable", async () => {
    setRedisRateLimitAdapter({ consume: async () => { throw new Error("offline"); } });
    try {
      const response = await middleware(newRequest("/api/health"));
      expect(response.status).toBe(503);
      expect((await response.json()).error).toBe("RATE_LIMIT_BACKEND_UNAVAILABLE");
    } finally {
      setRedisRateLimitAdapter(testRateLimitAdapter);
    }
  });
});
