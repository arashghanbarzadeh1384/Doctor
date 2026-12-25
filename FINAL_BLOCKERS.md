# Current Production Blockers

**Checkpoint:** 2026-09-28 (Asia/Tehran)  
**Project status:** NOT VERIFIED — do not label production ready.

Only unresolved blockers are listed here.

| Blocker | Status | Evidence and required closure |
|---|---|---|
| Complete tenant isolation and authorization coverage | NOT VERIFIED | Real-Mongo tests passed for tenant-B patient lookup and cross-tenant finance rejection, but EMR/files/subscription/notification ownership, body/query/URL/header tampering, and full endpoint matrix remain untested. |
| Trusted reverse proxy | CONFIGURATION REQUIRED | Production API middleware requires `TRUSTED_PROXY_SECRET`; ingress must strip caller-supplied custom headers and inject the authenticated secret plus a single validated client IP. Unit tests reject spoofed `x-forwarded-for`/`x-real-ip`, but no production proxy was configured or exercised. |
| Authenticated browser flows | ENVIRONMENT BLOCKED | Playwright Chromium installation timed out downloading from its CDN. System Chrome exists and the Playwright config supports `PLAYWRIGHT_CHROME_EXECUTABLE`, but no browser E2E run was made after the install attempt; browser-control runtime startup fails (`CreateProcessAsUserW`, Windows error 5). Current E2E coverage is public-page scenarios only; no authenticated workflow, responsive matrix, browser console/network, or post-change hydration behavior is verified. |
| Production Compose and remote CI | NOT VERIFIED | The user's Mongo/Redis test containers were healthy and their integration suites passed through published ports. The full web/worker deployment Compose and remote workflow were not executed. |
| Worker process lifecycle | NOT VERIFIED | Expired SMS lease recovery passed as a real Mongo integration test, but worker polling, retry/provider lifecycle, Mongo disconnect, and graceful shutdown were not run. |
| File durability and recovery | NOT VERIFIED | Medical-file upload/download authorization tests do not verify production persistence, migration, backup, restore, or orphan cleanup. No durable storage/restore drill was executed. |
| Backup and restore drill | NOT VERIFIED | Procedures are documented, but encrypted backups, retention, restore integrity, and recovery time have not been executed or measured. |
| UI completeness and accessibility | NOT VERIFIED | Required product flows/modules and loading/empty/error/success/permission states are not fully verified; keyboard, focus, screen-reader, ARIA, reduced-motion, and contrast checks remain outstanding. |
| Authorization matrix and query hardening | NOT VERIFIED | Exhaustive endpoint role/permission/ownership/tenant/rate-limit/audit coverage and bounded pagination for all large lists have not been completed and tested. |
| Monitoring and alerting | CONFIGURATION REQUIRED | Health endpoints exist, but production logs, request correlation, readiness/liveness, worker/queue health, error reporting, dashboards, and alert delivery are not configured or verified. |
| Real SMS/payment providers | CONFIGURATION REQUIRED | Provider credentials and sandbox/live delivery/settlement checks are unavailable. HMAC webhook protection is covered by security tests, but live provider behavior is not verified. |
| Clean install | NOT VERIFIED | Dependencies were updated with `npm install` and lockfile resolution succeeded, but a clean `npm ci` was not run. |
