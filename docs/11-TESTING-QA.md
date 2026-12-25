# 11 - Testing & QA

## Test layers
- **Unit**: `npm run test:unit`
  - auth helper helpers, RBAC checks, tenant isolation behavior, model-level transformations.
- **Security**: `npm run test:security`
  - middleware CSRF, headers, and token/session edge cases.
- **API integration**: `npm run test:integration`
  - real MongoDB replica-set tests for transactions, indexes, tenant isolation, and concurrency; set `TEST_MONGODB_URI` or use the disposable replica-set runtime.
- **E2E**: `npm run test:e2e`
  - Playwright E2E runs on dedicated port `3101` by default (`E2E_PORT` can override it), keeping the developer app on port `3000` untouched.

## Current suite
- Eleven unit test files cover validation, audit actor identity, appointment slot keys, file storage, environment security, SMS lease recovery, plan limits, RBAC, and tenant isolation.
- Twelve security test files cover auth/session, file authorization, rate limiting, trusted client IPs, payments, staff, notifications, quotas, and webhook handling; the latest suite passed 58 tests.
- Five real-Mongo integration files cover invoices, payments, tenant/appointment, registration, and quota concurrency; execution requires a replica set. The latest full run failed during MongoDB 7.0.24 startup (`EACCES`); 17 database tests did not execute.
- A Redis integration suite covers atomic counters across independent clients and a separate Node process, plus expiration. Its three tests skip unless `TEST_REDIS_URL` points to a live Redis service.
- Playwright has three public/access tests. The latest post-change attempt could not launch because the Playwright Chromium executable was absent; no browser assertions ran. Authenticated clinical workflows remain untested.

## Required additions before production
- BOLA matrix across all resources (patients, appointments, emr, finance).
- broader authenticated end-to-end workflows beyond the currently tested public pages and access denial.
- DB-level tenant leak tests with random-object `tenantId` probing.
- RTL/mobile/accessibility regression tests on key pages.

## CI gate proposal
- `npm run typecheck`
- `npm run test:unit`
- `npm run test:security`
- `npm run build`
- `npm run lint`
- `npm run test:integration` with the Compose replica set
- Redis integration with the Compose Redis service and `TEST_REDIS_URL`
- `npm run test:e2e` with Chromium installed

## Fixtures and environment
- avoid real payment/SMS/webhook providers.
- use isolated generated test database names and deterministic tenant fixtures.
- never use a standalone MongoDB for transaction tests.
