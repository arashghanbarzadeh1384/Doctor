import { NextResponse } from "next/server";

export function createCspNonce() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes));
}

export function contentSecurityPolicy(nonce?: string, development = false) {
  return [
    "default-src 'self'",
    `script-src 'self'${nonce ? ` 'nonce-${nonce}'` : ""}${development ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "connect-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'"
  ].join("; ");
}

export function setSecurityHeaders(response: NextResponse, nonce?: string, development = false) {
  response.headers.set("Content-Security-Policy", contentSecurityPolicy(nonce, development));

  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
  response.headers.set("Cross-Origin-Opener-Policy", "same-origin");
  response.headers.set("Cross-Origin-Resource-Policy", "same-site");
  return response;
}

export function parseCsrfTokenFromCookie(headers: Headers) {
  const cookie = headers.get("cookie");
  if (!cookie) return null;
  const parts = cookie.split(";").map((item) => item.trim());
  const tokenPair = parts.find((item) => item.startsWith("csrf_token="));
  if (!tokenPair) return null;
  return tokenPair.split("=")[1];
}

export function createCsrfToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}
