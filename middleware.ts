import { NextRequest, NextResponse } from "next/server";
import { env } from "@/lib/env";
import { verifyEdgeSession, type EdgeAuthPayload } from "@/lib/edge-session";
import { consumeRateLimit } from "@/lib/rate-limit";
import { resolveClientIp } from "@/lib/client-ip";
import { resolveTenantByHost } from "@/lib/tenant";
import { createCspNonce, contentSecurityPolicy, setSecurityHeaders } from "@/lib/security";

const PUBLIC_PATHS = [
  "/api/auth/login",
  "/api/admin/auth/login",
  "/api/auth/register",
  "/api/auth/forgot-password",
  "/api/auth/reset-password",
  "/api/health",
  "/_next",
  "/favicon.ico"
];

function isPublicPath(pathname: string) {
  return PUBLIC_PATHS.some((publicPath) =>
    pathname === publicPath || pathname.startsWith(publicPath + "/")
  ) || /^\/api\/webhooks\/[^/]+$/.test(pathname);
}

async function createRateLimitResponse(remaining: number, resetAt: number) {
  const response = NextResponse.json({ error: "RATE_LIMIT_EXCEEDED" }, { status: 429 });
  response.headers.set("X-RateLimit-Limit", "1200");
  response.headers.set("X-RateLimit-Remaining", String(remaining));
  response.headers.set("X-RateLimit-Reset", String(resetAt));
  return setSecurityHeaders(response);
}

function parseCsrfToken(req: NextRequest) {
  const cookieToken = req.cookies.get("csrf_token")?.value;
  const headerToken = req.headers.get("x-csrf-token");
  return cookieToken && headerToken && cookieToken === headerToken;
}

async function parseTokenFromCookies(req: NextRequest): Promise<EdgeAuthPayload | null> {
  const token = req.cookies.get("session_token")?.value;
  if (!token) return null;
  return verifyEdgeSession(token);
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const sensitiveAuthQueryKeys: Record<string, string[]> = {
    "/register": ["name", "email", "phone", "tenantSlug", "password", "confirmPassword"],
    "/login": ["email", "tenantSlug", "password"],
    "/forgot-password": ["identifier", "tenantSlug", "email", "phone"]
  };
  const sensitiveKeys = sensitiveAuthQueryKeys[pathname];
  if (
    req.method === "GET" &&
    sensitiveKeys?.some((key) => req.nextUrl.searchParams.has(key))
  ) {
    const cleanUrl = req.nextUrl.clone();
    cleanUrl.search = "";
    const response = NextResponse.redirect(cleanUrl, 303);
    response.headers.set("Cache-Control", "no-store, max-age=0");
    return setSecurityHeaders(response);
  }

  if (pathname.startsWith("/api")) {
    const tenantResolver = resolveTenantByHost(req.headers.get("host"));
    let rateLimit;
    try {
      if (env.NODE_ENV === "production" && !env.TRUSTED_PROXY_SECRET) {
        return setSecurityHeaders(
          NextResponse.json({ error: "TRUSTED_PROXY_CONFIGURATION_REQUIRED" }, { status: 503 })
        );
      }
      const ip = resolveClientIp(req.headers);
      rateLimit = await consumeRateLimit(`ip:${ip}`, 60, env.RATE_LIMIT_REDIS_FALLBACK_MAX);
    } catch {
      return setSecurityHeaders(
        NextResponse.json({ error: "RATE_LIMIT_BACKEND_UNAVAILABLE" }, { status: 503 })
      );
    }
    if (!rateLimit.allowed) {
      return createRateLimitResponse(rateLimit.remaining, rateLimit.resetAt);
    }

    const response = NextResponse.next();
    response.headers.set("X-RateLimit-Limit", String(rateLimit.limit));
    response.headers.set("X-RateLimit-Remaining", String(rateLimit.remaining));
    response.headers.set("X-RateLimit-Reset", String(rateLimit.resetAt));

    const tenantFromSlug = tenantResolver?.bySubdomain;
    const hasCsrf = parseCsrfToken(req);
    const mutating = ["POST", "PATCH", "PUT", "DELETE"].includes(req.method);

    if (mutating && !isPublicPath(pathname) && !hasCsrf) {
      return setSecurityHeaders(
        NextResponse.json({ error: "CSRF_TOKEN_INVALID" }, { status: 403 })
      );
    }

    if (!isPublicPath(pathname)) {
      const authPayload = await parseTokenFromCookies(req);
      if (!authPayload) {
        return setSecurityHeaders(
          NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 })
        );
      }
      response.headers.set("x-user-id", authPayload.userId);
      response.headers.set("x-user-role", authPayload.role);
      response.headers.set("x-user-permissions", JSON.stringify(authPayload.permissions || []));
      const tenantContext = tenantFromSlug || authPayload.tenantId;
      if (tenantContext) {
        response.headers.set("x-tenant-id", tenantContext);
      }
    } else if (tenantFromSlug) {
      response.headers.set("x-tenant-id", tenantFromSlug);
    }

    return setSecurityHeaders(response);
  }

  const nonce = createCspNonce();
  const development = env.NODE_ENV === "development";
  const csp = contentSecurityPolicy(nonce, development);
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  return setSecurityHeaders(response, nonce, development);
}

export const config = {
  runtime: "nodejs",
  matcher: [
    "/api/:path*",
    "/((?!_next/static|_next/image|favicon.ico).*)"
  ]
};
