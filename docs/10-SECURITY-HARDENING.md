# 10 - Security Hardening

## Baseline controls
- **Authentication**: JWT in `session_token` (httpOnly cookie) + `csrf_token` cookie.
- **Cookie transport**: production forces the session and CSRF cookies' `Secure` flag; non-production environments may opt in through `SESSION_COOKIE_SECURE`.
- **Session binding**: stored `tokenVersion` from DB and user status revalidated per request.
- **Tenant checks**: `tenantId` is always derived from DB user and validated against host/header context.
- **Password policy**: bcrypt hashing, reset/forgot paths are rate limited and tenant-aware.
- **Rate limiting**: API and auth endpoints guarded by Redis-backed counters with fallback limits.
- **Security headers**: CSP, HSTS, X-Frame-Options, CORP/COEP, nosniff, COOP.
- **Error surface**: structured `AppError` + status mapping; no stack traces in responses.

## OWASP-style mitigation
- **Injection**: input parsed via Zod, regex escaping on patient search.
- **Broken auth**: middleware + per-route guard + DB-backed token versioning + session invalidation on logout.
- **Sensitive data exposure**: no raw stack; short error codes.
- **Broken access control**: all data queries pass through tenant filters and role checks.
- **Security misconfiguration**: explicit env-driven feature flags and strict defaults in `security.ts`.
- **XSS**: CSP + no inline script defaults.
- **CSRF**: mutation requests require `x-csrf-token` matching `csrf_token` cookie.
- **Components with external calls**: provider/webhook calls isolated by explicit adapters.

## Audit and security tests
- success/failure auth audit events (`AUTH_SUCCESS`, `AUTH_FAILED`).
- middleware CSRF test and auth middleware test.
- expand coverage for:
  - token replay after logout (`tokenVersion`)
  - role bypass attempts (PATIENT/others)
  - tenant header spoofing
  - webhook signature verification (kavenegar/faraz secrets)
  - sms queue race and replay tests

## Incident response
- rotate `JWT_SECRET`, webhook secrets, and provider API keys.
- invalidate sessions by increasing `User.sessionVersion`.
- review `AuditLog` on suspicious activity and lock affected user/tenant.
