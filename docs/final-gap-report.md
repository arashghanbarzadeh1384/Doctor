# Final Gap Report

> Historical remediation checkpoint; the current source and evidence are
> summarized in `FINAL_REPORT.md` and `FINAL_PRODUCTION_READINESS_REPORT.md`.

Date: 2026-09-20

| Requirement | Status | Evidence | Remaining Issue |
| --- | --- | --- | --- |
| Lint and type safety | PASS | `npm run lint` and `npm run typecheck` pass locally. | None observed in current commands. |
| Unit and security tests | PASS | `npm run test:unit` and `npm run test:security` pass. | Coverage is not yet the full requested security matrix. |
| Real MongoDB integration strategy | PARTIAL | `docker-compose.test.yml`, `TEST_MONGODB_URI` integration suite, and CI Mongo service exist. | Current workstation has neither Docker nor `mongod`, so the suite cannot execute locally. |
| Appointment concurrency | PARTIAL | Minute-slot unique index and real-Mongo concurrent test are implemented. | Requires the supported MongoDB runtime to execute. |
| Browser E2E | PARTIAL | Playwright suite passes locally with installed Chrome via `PLAYWRIGHT_CHROME_EXECUTABLE`. | It currently covers public/access flows only; authenticated medical workflows require completed UI/domain flows. |
| Docker and worker | PARTIAL | Dockerfiles, Compose services, and `worker.ts` polling worker are present. | Docker is unavailable on this workstation; Redis is not yet wired as the rate-limit storage adapter. |
| Tenant isolation | PARTIAL | API tenant filters, patient self-scope, role-derived permissions, and real-Mongo test are implemented. | No centralized tenant repository has been applied to every service or admin exception. |
| File subsystem | PARTIAL | `MedicalFile`, authenticated upload/download/delete routes, private disk storage, MIME/extension/size validation, and audit events exist. | Real MongoDB API tests, malware scanning, and staff/patient-facing UI are still required. |
| Doctors and staff | PARTIAL | Tenant-scoped staff list/create/update/deactivate APIs, canonical roles, working hours, and audit events exist. | UI, invitation delivery, and real MongoDB authorization tests are still required. |
| Onboarding | PARTIAL | Tenant-persisted seven-step state, server-side step validation, resumable progress, and audit events are available through `/api/v1/onboarding`. | Interactive UI and secure CSV patient import are still required. |
| Finance completion | PARTIAL | Tenant-scoped pending payments, cash confirmation, immutable payment ledger entries, invoice paid balance, and payment status transitions exist. | Provider webhooks, refunds, discounts, reports, receipts, and exports are still required. |
| UI/UX completion | FAIL | Core dashboard/admin pages remain placeholders. | Functional, responsive RTL UI and state coverage are required. |
| CI | PARTIAL | GitHub Actions workflow has quality gates and Mongo service. | Authenticated browser/database workflows must be added after their UI and APIs exist. |
| Production readiness | FAIL | Critical domain modules and full verification remain incomplete. | Do not deploy as a medical/financial production service. |

## Medical file hardening checkpoint (2026-09-20)

File persistence now checks PDF/PNG/JPEG signatures in addition to declared MIME,
extension and size. Original names containing paths or control characters are
rejected. Storage keys are restricted to tenant IDs and generated filenames;
reads and deletes reject traversal. Downloads encode Persian filenames using
UTF-8 Content-Disposition, prevent caching and MIME sniffing, and audit access.
Failed metadata creation removes the uploaded file.

Security tests cover actual private filesystem round trips, invalid content,
unsafe paths/names, empty/oversize uploads, and image signature mismatches.
Route tests exercise actual authentication/permission wrappers with mocked
database/storage adapters: upload ownership checks, download tenant filters,
forbidden deletion, Persian downloads, and failed-write cleanup.
These route tests are not evidence of real MongoDB isolation. Signature checks
are not malware scanning or full document parsing. Medical file UI and real
MongoDB authorization tests remain outstanding.

## Financial transaction checkpoint (2026-09-20)

Cash confirmation now writes payment status, invoice balance, ledger entry and
audit event in one MongoDB transaction. Duplicate confirmations, non-cash manual
confirmation, closed invoices and overpayments are rejected. Payment references
use a partial unique index; payment ledger entries have a unique index. These
indexes need a reviewed migration on an existing database (see FINAL_REPORT.md).
Ledger immutability is not enforced against arbitrary direct database writes.

The Compose healthcheck initializes a replica set and waits for a writable
primary; CI uses the same Compose test environment. Integration setup generates
an isolated database per suite and retains indexes between tests. Appointment
contention now submits ten concurrent model creates. Five real-Mongo financial
tests cover confirmation races, overpayment, rollback, tenant isolation and
invalid confirmation. They have not executed locally: setup fails because
TEST_MONGODB_URI is unset, and Docker/mongod are unavailable on PATH.

Verified this checkpoint: lint, typecheck, production build, 8 unit tests and
30 security tests passed. Security tests for payment orchestration use database
mocks and do not establish transaction rollback or race safety in MongoDB.
No new browser, Docker execution or remote CI result is claimed.

## Staff and plan enforcement checkpoint (2026-09-20)

The dashboard settings route now exposes an RTL Persian staff-management screen
for clinic owners: listing, member creation, role selection, working hours,
editing and deactivation. It calls the protected staff API and presents loading,
empty, error, success, and permission-denied states. It does not implement
invitations, password delivery, reactivation, filtering, or a doctor
availability calendar.

Staff validation rejects unrecognized fields and noncanonical roles, duplicate
working days, invalid hour order, oversized name/email/password input, and
stored permission escalation. Role and status changes increment sessionVersion.
User-level database permission lists remain ignored by authorization.

The server enforces plan limits before patient creation, staff creation,
medical-file persistence, SMS enqueueing, and patient import. Patient, staff,
and import writes now check usage and mutate a tenant quota revision in the same
MongoDB transaction as the resource write, serializing concurrent changes for
those database-backed quotas. Medical-file metadata and SMS enqueue now use the
same transactional invariant. Real-Mongo concurrency regression tests cover
storage and SMS, but they cannot yet be verified here because the disposable
MongoDB binary download is blocked. `quotaRevision` is a contention marker
rather than a usage counter; plan changes still require reviewing existing
usage against the new limit.

The login and registration session cookies are now HttpOnly and the CSRF cookie
is readable for the double-submit request header. Prior cookie flags were
reversed. Security coverage now has 35 passing tests; this is not proof of a
complete browser or real-database test matrix.

The complete `npm test` command was run after this checkpoint: 15 test files
and 53 tests passed; 7 real-Mongo tests were skipped after their two suites
failed setup because `TEST_MONGODB_URI` was unset. No product assertion failed
in that run. The integration gate remains FAIL until the supported replica-set
environment is actually started and the tests complete successfully.
