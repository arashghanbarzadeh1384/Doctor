# Final Verification Environment Evidence

**Checkpoint:** 2026-09-28 (Asia/Tehran)  
**Overall:** NOT VERIFIED — environment-dependent production gates remain blocked.

## Verification Gates

| Gate | Status | Command | Evidence |
|---|---|---|---|
| Lint | PASS | `npm run lint` | Exit 0 after test-environment changes. |
| Typecheck | PASS | `npm run typecheck` | Exit 0 after test-environment changes. |
| Unit | PASS | `npm run test:unit` | 11 files, 26 tests passed; exit 0. |
| Full Vitest | PASS | `npm test` | 29 files, 104 tests passed; exit 0 with real MongoDB and Redis endpoints configured. |
| Mongo Integration | PASS | `npm run test:integration -- --reporter=verbose` | 6 files, 20 tests passed; exit 0. Real MongoDB replica-set transactions, rollback, quota/appointment/payment concurrency, and cross-tenant finance tests executed. |
| Security | PASS | `npm run test:security` | 12 files, 58 tests passed; exit 0. |
| Redis | PASS | `npm run test:redis` | 3 real-Redis tests passed: independent clients, separate Node process, and TTL expiry. |
| E2E | ENVIRONMENT BLOCKED | `npm run test:e2e` | Not rerun after the browser install failed. `npx playwright install chromium` timed out after 30 seconds per attempt; Chrome-control runtime failed with Windows error 5. |
| Build | PASS | `npm run build` | Next.js production build exited 0 and compiled all routes. |
| Tenant Isolation | NOT VERIFIED | `npm run test:integration -- --reporter=verbose` | Real DB tests passed for Tenant-B patient lookup under Tenant-A criteria and cross-tenant finance writes. Full resource matrix and body/query/URL/header tampering are not covered. |
| Concurrency | PASS | `npm run test:integration -- --reporter=verbose` | Real DB tests passed for appointment slot reservation, patient/storage/SMS quotas, exactly-once cash payment, and overpayment prevention. |
| Worker | NOT VERIFIED | `npm run test:integration -- --reporter=verbose` | Expired SMS processing-lease recovery test passed; worker process polling, shutdown, disconnect, and provider delivery were not run. |
| Browser | ENVIRONMENT BLOCKED | `npx playwright install chromium` | CDN timed out after 30 seconds per attempt. System Chrome exists, but browser-client setup failed with `CreateProcessAsUserW failed: 5 (Access is denied.)`. |

## Environment Inventory

| Tool/resource | Status | Observed value or exact error |
|---|---|---|
| Node.js | AVAILABLE | `v24.16.0` |
| npm | AVAILABLE | `11.13.0`; use `cmd.exe /c npm ...` because PowerShell blocks `npm.ps1`. |
| Docker | AVAILABLE in user PowerShell; CLI BLOCKED in agent shell | User provided `Docker version 29.7.2` and a running Docker Desktop Linux server. In the agent shell, `docker` returns `The term 'docker' is not recognized as the name of a cmdlet...`; the tests connected directly to the user-published localhost endpoints. |
| Docker Compose | AVAILABLE in user PowerShell; CLI BLOCKED in agent shell | User provided `Docker Compose version v5.4.0` and healthy `mongo-test`/`redis-test` containers. Agent shell has no `docker` command. |
| mongod / mongosh | MISSING as host binaries | Host commands are not on PATH; the user-started MongoDB Compose service was reachable and real integration tests passed. |
| Redis server / CLI | MISSING as host binaries | Host commands are not on PATH; the user-started Redis Compose service was reachable and live tests passed. |
| System Chrome | AVAILABLE | `C:\Program Files\Google\Chrome\Application\chrome.exe` exists. The `chrome` command alias is not on PATH. |
| Standalone Chromium | MISSING | No Chromium executable found in the expected Playwright browser directory. |
| Playwright | AVAILABLE | `npx playwright --version` → `1.63.0`. |
| Playwright Chromium | BLOCKED | `npx playwright install chromium` attempted Chrome for Testing `153.0.8010.12`; downloads from `https://cdn.playwright.dev/builds/cft/153.0.8010.12/win64/chrome-win64.zip` timed out after 30 seconds on each retry; installer reported `Failed to install browsers`. |
| Chrome-control runtime | BLOCKED | `CreateProcessAsUserW failed: 5 (Access is denied.)` while starting the browser runtime. No browser-client session was established. |
| Ports 3000, 3101 | AVAILABLE | No app/E2E listener after verification. `3101` is the dedicated E2E port configured by Playwright. |
| Ports 6379, 27017 | AVAILABLE | Direct TCP connections to the user-published Redis and MongoDB endpoints succeeded; live integration tests passed. |
| Port 3102 | AVAILABLE after cleanup | Production standalone smoke server was stopped after the HTTP health check. |
| Remote CI | NOT VERIFIED | Workflow is configured, but no remote run was started; the agent shell has no Docker CLI or `gh`, and `git status` reports `fatal: not a git repository`. |

## Environment Changes

- `docker-compose.test.yml` is the canonical ephemeral test stack: MongoDB `rs0` and Redis have healthchecks, MongoDB waits for an `rs0` writable primary, and both services publish only loopback ports. The Mongo member advertises `localhost:27017`; use the direct test connection URI below for the single published endpoint.
- `tests/integration/database.ts` now requires `TEST_MONGODB_URI`, checks for a writable replica-set primary, creates a unique `clinic_test_*` database, and drops that database during normal cleanup. It no longer falls back to downloading `mongodb-memory-server` binaries.
- The Redis integration suite now requires `TEST_REDIS_URL`; it fails explicitly rather than silently skipping when the real service is absent. `npm run test:redis` runs this suite directly.
- `.github/workflows/ci.yml` configures matching MongoDB and Redis URIs, installs Playwright Chromium, waits for the Compose healthchecks, runs tests/build/E2E, and removes the ephemeral test stack even on failure.
- `playwright.config.ts` already supports `PLAYWRIGHT_CHROME_EXECUTABLE`; its default dedicated port is `3101`, not `3000`. System Chrome compatibility is configured as an option but was not exercised in this environment.
- User-provided Compose output showed both services healthy. Using the published localhost ports, all six integration files and 20 tests passed against real MongoDB/Redis; YAML syntax parsing also passed.
- `npm test` passed 29 files/104 tests. A fresh production build succeeded; `node .next/standalone/server.js` with memory fallback disabled returned HTTP 200 from `/api/health` through live Redis, with rate-limit headers `1200` and `1199`. The temporary server was stopped; user-started Compose services were left running.
- GitHub Actions execution remains unverified. The complete tenant-resource matrix, authenticated E2E, and worker process lifecycle remain unverified.

## Reproducible Commands

### Windows PowerShell

Run from the project directory:

```powershell
$env:TEST_MONGODB_URI = 'mongodb://127.0.0.1:27017/?replicaSet=rs0&directConnection=true'
$env:TEST_REDIS_URL = 'redis://127.0.0.1:6379'
$env:REDIS_URL = $env:TEST_REDIS_URL
try {
  docker compose -f docker-compose.test.yml up -d --wait --wait-timeout 180
  if ($LASTEXITCODE -ne 0) { throw 'Test services failed to become healthy.' }
  cmd.exe /c 'npm run test:integration'
  if ($LASTEXITCODE -ne 0) { throw 'Integration tests failed.' }
  cmd.exe /c 'npm run test:redis'
  if ($LASTEXITCODE -ne 0) { throw 'Redis integration tests failed.' }
} finally {
  docker compose -f docker-compose.test.yml down -v
}
```

Run E2E with system Chrome only after browser runtime policy/access is resolved:

```powershell
$env:E2E_PORT = '3101'
$env:PLAYWRIGHT_CHROME_EXECUTABLE = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
cmd.exe /c 'npm run test:e2e'
```

### cmd.exe

```bat
docker compose -f docker-compose.test.yml up -d --wait --wait-timeout 180
set "TEST_MONGODB_URI=mongodb://127.0.0.1:27017/?replicaSet=rs0&directConnection=true"
set "TEST_REDIS_URL=redis://127.0.0.1:6379"
set "REDIS_URL=redis://127.0.0.1:6379"
npm run test:integration
npm run test:redis
docker compose -f docker-compose.test.yml down -v
```

### CI

The prepared workflow is `.github/workflows/ci.yml`. On a runner with Docker and network access, it installs Chromium, brings up the canonical Compose services with health checks, runs lint/typecheck/unit/security/integration/build/E2E, and cleans up. This workflow has not yet produced a remote run result.

## Remaining Verification Blockers

- Permit access to `cdn.playwright.dev` or provision the matching Playwright Chromium browser; then run E2E. System Chrome is present and can be selected with `PLAYWRIGHT_CHROME_EXECUTABLE`, but that option is unverified here.
- Restore Chrome-control runtime access if browser-client validation/screenshots are required; current startup fails with Windows access denied.
- Trigger the configured GitHub Actions workflow from a valid Git checkout and record its actual result.
- Expand and execute tenant authorization tests across EMR, files, subscriptions, notifications, and request tampering; selected patient/finance cases alone do not prove full tenant isolation.
- Execute the real worker process lifecycle, durable file-storage and backup/restore drills, and required UI/accessibility checks.
- The current E2E suite still contains only the existing public-page scenarios; the requested full authenticated clinic flow is not yet implemented or verified.

**Conclusion:** real MongoDB/Redis integration, distributed limiter checks, full Vitest, build, and a production standalone Redis health request are verified. Authenticated E2E, complete tenant isolation, worker lifecycle, backup/restore, accessibility, and remote CI remain NOT VERIFIED. Do not declare completion or production readiness.
