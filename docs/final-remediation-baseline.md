# Final Remediation Baseline

Date: 2026-09-20

## Baseline status

The repository builds and passes TypeScript type checking, but it is not ready
for production. The existing test commands do not start successfully in the
Windows sandbox, the lint script uses a deprecated Next.js command, and the
medical SaaS domain is incomplete.

## Commands executed before remediation

| Command | Baseline result | Root cause / observation |
| --- | --- | --- |
| `npm install` | PASS | Dependencies are installed and lockfile-compatible. |
| `npm run lint` | FAIL | `next lint` is deprecated and ESLint patching fails with the installed ESLint integration. |
| `npm run typecheck` | PASS | `tsc --noEmit` completed successfully. |
| `npm test` | FAIL | Vitest/esbuild cannot resolve `vitest.config.mjs` in this Windows sandbox. |
| `npm run test:unit` | FAIL | Same Vitest config-loader failure. |
| `npm run test:integration` | FAIL | The initial suite could not start because it had no supported real MongoDB runtime. |
| `npm run test:e2e` | FAIL | Same config-loader failure; no E2E suite exists. |
| `npm run test:security` | FAIL | Same config-loader failure. |
| `npm run build` | PASS | Next.js production build completed, while emitting the ESLint patch warning. |

## Confirmed gaps

- Tenant filtering is implemented ad hoc in API routes, not through a mandatory
  tenant-aware repository boundary.
- Stored permissions can add capabilities beyond the user role.
- A patient role can read tenant-wide patient resources.
- Rate limiting does not reject requests because callers check for a negative
  remaining count while the limiter clamps the value at zero.
- CSRF tokens are stored in an HTTP-only cookie with no frontend delivery path.
- Appointment overlap validation is a non-atomic read followed by a write.
- Password-reset validation scans every unexpired reset record.
- UI pages, onboarding, files, staff, worker, infrastructure, and browser E2E
  coverage are incomplete.

## Remediation order

1. Repair lint and test execution, then add real MongoDB-backed test support.
2. Harden tenant context, RBAC, patient ownership, rate limiting, CSRF, and
   reset-token lookup.
3. Make appointment booking atomic and prove it under concurrency.
4. Complete the highest-value domain APIs and user interfaces with secure
   authorization.
5. Add worker, container, CI, operational documentation, and browser tests.

## Integration runtime

The integration suite accepts `TEST_MONGODB_URI` or starts a disposable
single-node MongoDB replica set with `mongodb-memory-server`. The automatic
mode needs permission to download its MongoDB binary on first run. In this
environment that download returned `EACCES`, so the real-Mongo integration
tests remain unverified. For an explicit local replica-set deployment:

```sh
docker compose -f docker-compose.test.yml up -d --wait --wait-timeout 120
TEST_MONGODB_URI='mongodb://127.0.0.1:27017/?directConnection=true&replicaSet=rs0' npm run test:integration
docker compose -f docker-compose.test.yml down -v
```

The healthcheck initializes a single-node replica set and waits for its writable
primary. Each integration suite uses a generated `clinic_test_*` database;
cleanup between tests deletes documents while preserving indexes. Final teardown
drops only the generated database. See `FINAL_REPORT.md` for the current results;
the failures above describe the historical baseline, not the current lint setup.
