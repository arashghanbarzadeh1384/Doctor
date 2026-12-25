# Final Full-System Audit & Project Inventory

> Historical point-in-time audit captured before remediation later on
> 2026-09-27. Do not use its blocker statuses as current; see
> `FINAL_PRODUCTION_READINESS_REPORT.md` and the remediation update in
> `FINAL_REPORT.md`.

**Audit date:** 2026-09-27  
**Scope:** Current workspace source, configuration, documentation, and locally executable checks. No application code was changed for this audit. Only this report and `FINAL_BLOCKERS.md` are deliverables.  
**Evidence rule:** A source file establishes that code is present, not that runtime behavior works. Runtime/browser/database claims are limited to checks actually executed below.

## 1. Executive Summary

| Area | Current evidence |
|---|---|
| Product | Persian/RTL multi-tenant clinic SaaS with patient, appointment, EMR, billing, onboarding, file, SMS, notification, and platform-admin code. |
| Architecture | Next.js App Router monolith: React client components, route handlers, shared TypeScript libraries, and Mongoose models. No separate `services/` or repository layer was found. |
| Frontend | 25 page routes in App Router; core clinic flows have client UI components. `features`, `blog`, and `contact` are heading-only. Browser behavior is NOT VERIFIED. |
| Backend | Next route handlers; schemas/validation and authorization helpers exist. Several reads are unbounded and some multi-document flows lack a transaction. |
| Database | MongoDB/Mongoose models; local deployment Compose configures Mongo replica set. Integration tests require `TEST_MONGODB_URI`, absent in this run. |
| Authentication | Custom HS256 JWT, bcryptjs cost 12, HTTP-only session cookie, CSRF double-submit cookie, user status/session-version lookup. Email verification and functional MFA are absent. |
| Authorization | Six role names and ten permission identifiers in `lib/tenant.ts`; API handlers call role permission wrappers. The runtime endpoints are not browser-verified. |
| Multi-tenancy | Tenant IDs are added to core clinic queries via authenticated context and `withTenantFilter`; targeted mock tests pass. Full MongoDB cross-tenant and concurrency tests did not execute. |
| UI/UX | Persian RTL root layout and Jalali/IRR format helpers exist. Responsive CSS patterns exist, but viewport and accessibility checks were not executed. |
| Security | Controls exist for auth, CSRF, validation, file signatures/path checks, and authorization tests. Build warns Node `crypto` is imported by middleware-reachable `lib/security.ts` despite Edge Runtime incompatibility; runtime headers/browser behavior not verified. |
| Payments | Invoice and payment records, ledger, and transactional cash confirmation code exist. No online payment gateway is present; real database transaction tests were skipped. |
| SMS | Mongo-backed notification queue, Kavenegar/Faraz adapters, HMAC webhook handler, retry statuses, and worker loop exist. No provider credentials or live delivery verification were established. |
| Workers | `worker.ts` repeatedly consumes queue batches; worker was not started or integration-tested. |
| Infrastructure | Dockerfiles and Compose files exist. Docker CLI is unavailable, so images/containers/replica set were not run. Upload persistence is not mounted in Compose. |
| Testing | `lint`, `typecheck`, unit and security suites pass. Full Vitest fails because integration DB URI is absent; E2E cannot start because port 3000 is occupied. |
| Deployment | CI workflow defines quality/test/build/E2E steps but no deployment step. No successful remote CI run or production deployment was observed. |

**Overall Status: PARTIAL**

**Critical Blockers:** real Mongo integration/concurrency verification absent; middleware imports Node-only crypto through `lib/security.ts` and build warns about Edge incompatibility; medical files are on local filesystem without a Compose persistent volume; Docker/browser runtime checks unavailable.

**High Risk:** webhook endpoint is not in middleware public-path allowlist, so external unauthenticated provider callbacks are intercepted by session auth; reset SMS uses a stable per-user idempotency key and subsequent recovery requests may not enqueue a fresh message; in-memory rate limiting is not distributed and trusts caller-provided `x-forwarded-for`; register tenant/user writes are not atomic; count-then-create plan limits are raceable; several API reads are unbounded; invoice/subscription association can partially persist.

**Medium Risk:** no email verification or working MFA despite schema fields; no online payment processor/refund workflow; appointment schedule lacks holidays/breaks/waitlist; no malware scan or file backup; audit coverage/actor accuracy is inconsistent; old UI audit docs contradict current components; public content is incomplete.

**Low Risk:** unused or unverified dependencies, generated/suspicious root files, duplicate indexes, and cosmetic/accessibility details remain unassessed at runtime.

## 2. Complete Project Structure

Source/workspace tree observed. `node_modules/` and `.next/` exist but their generated/dependency internals are omitted; no `.git/` directory was present. `.private-uploads/` and `test-results/` exist; `test-results` contains `.last-run.json`. Root also has `debug.txt`, `tsconfig.tsbuildinfo`, and pre-existing `FINAL_REPORT.md`.

```text
.
├── .github/workflows/ci.yml
├── .private-uploads/                 # Local private file storage; no files enumerated
├── .vscode/settings.json
├── app/
│   ├── (admin)/admin/{layout,arr,audit-logs,churn,mrr,subscriptions,tenants}/
│   ├── (auth)/{layout,forgot-password,login,register,reset-password}/
│   ├── (dashboard)/dashboard/{layout,page,dashboard-overview,appointments,emr,finance,onboarding,patients,patients/[id],prescriptions,settings}/
│   ├── (public)/{layout,blog,contact,features,landing,pricing}/
│   ├── api/admin/{arr,audit-logs,churn,mrr,subscriptions,tenants}/
│   ├── api/auth/{forgot-password,login,logout,me,register,reset-password}/
│   ├── api/health/
│   ├── api/system/sms/{queue,run}/
│   ├── api/v1/{appointments,appointments/options,appointments/[id],dashboard/metrics,emr,emr/[id],files,files/[id],finance/invoices,finance/payments,finance/payments/[id],finance/subscriptions,notifications,notifications/[id],onboarding,onboarding/import,patients,patients/[id],patients/[id]/timeline,staff,staff/[id]}/
│   ├── api/webhooks/[provider]/
│   ├── globals.css, layout.tsx, page.tsx
├── components/{admin,appointments,auth,dashboard,emr,finance,notifications,onboarding,patients,prescriptions,public,ui}/
├── docs/{01-ARCHITECTURE,02-TENANCY,03-AUTH-RBAC,04-DATABASE,05-API,06-APPOINTMENT-ENGINE,07-EMR-TIMELINE,08-FINANCE-SUBSCRIPTIONS,09-SMS-QUEUE,10-SECURITY-HARDENING,11-TESTING-QA,12-DEPLOYMENT-DEVOPS,13-PERSIAN-RTL,14-OPERATIONAL-RUNBOOK}.md
├── docs/{final-gap-report,final-remediation-baseline,ui-final-gap-report,ui-final-report,ui-implementation-baseline}.md
├── lib/{api,api-admin,appointment-slots,audit,auth,db,env,errors,file-storage,format,in-app-notifications,patient-csv,payments,persian,plan-limits,rate-limit,security,sms-provider,sms-queue,staff,tenant-context,tenant-query,tenant,validation}.ts[x]
├── models/{Appointment,AuditLog,EMR,Invoice,LedgerEntry,MedicalFile,Notification,Patient,Payment,Subscription,Tenant,User}.ts
├── providers/app-providers.tsx
├── scripts/mongo-health.js
├── tests/{e2e,integration,security,unit}/...
├── types/third-party.d.ts
├── Dockerfile, Dockerfile.worker, docker-compose.yml, docker-compose.test.yml
├── worker.ts, middleware.ts
├── package.json, package-lock.json, next.config.ts, eslint.config.mjs, playwright.config.ts, vitest.config.mjs, tsconfig.json, postcss.config.mjs, tailwind.config.ts, next-env.d.ts
├── .env, .env.example, debug.txt, tsconfig.tsbuildinfo, FINAL_REPORT.md
└── test-results/.last-run.json
```

`app/` contains pages and API routes; `components/` contains UI flows; `lib/` contains shared auth, validation, tenant, data, storage, payment, SMS and formatting helpers; `models/` contains Mongoose schemas; `tests/` contains Vitest/Playwright suites; `docs/` contains 19 Markdown documents; `scripts/` contains a Mongo replica-set health/init script. `services/` and `public/` directories were not present. No duplicate separate backend architecture was found. Potential unused/suspicious items: `.env` must be treated as sensitive (its values were not inspected or reproduced); `debug.txt` is 22 bytes; `tsconfig.tsbuildinfo` and `test-results/.last-run.json` are generated artifacts; `FINAL_REPORT.md` overlaps newer reports. No Git metadata was available for determining tracked/dead files.

## 3. Technology Stack Inventory

Versions below are installed `node_modules` versions when available (`npm ls --depth=0`), otherwise package manifest ranges. Status describes evidence, not suitability.

| Technology | Version | Purpose / location | Production relevance | Status |
|---|---:|---|---|---|
| Next.js | 15.5.25 installed; `^15.2.4` declared | App Router pages, route handlers, middleware; `app/`, `middleware.ts` | Core runtime | PARTIAL: production build passes; runtime Edge warning and HTTP not verified |
| React / React DOM | 19.3.0 installed; `^19.1.0` declared | UI and client components | Core runtime | PARTIAL |
| TypeScript | 5.9.3 installed; `^5.8.3` declared | App/API/model source | Core runtime tooling | PASS for typecheck |
| Tailwind CSS | 3.4.19 installed; `^3.4.17` declared | Styling in components and globals | Core UI | PARTIAL: no browser viewport review |
| shadcn/ui | Not installed/identified as a package or generated component system | `components/ui/` is custom Button/state code | None established | MISSING as shadcn; do not count it as implemented |
| Radix UI | Multiple `@radix-ui/*` packages declared; dialog installed 1.1.23 | Package inventory only; no confirmed app import found in the audited UI | Unclear | NOT VERIFIED / likely unused |
| TanStack Query / Table | 5.102.8 / 8.21.3 installed | Dependencies present; application usage not established | None proven | NOT VERIFIED / likely unused |
| React Hook Form / resolvers | 7.88.0 / 5.9.1 installed | Dependencies present; auth/forms use component state and manual handlers | None proven | NOT VERIFIED / likely unused |
| Zod | 3.25.76 installed | Request/env validation in `lib/validation.ts`, `lib/env.ts` | Core input validation | PASS: tests/build exercise some schemas |
| MongoDB / Mongoose | MongoDB image `mongo:8.0`; Mongoose 8.24.4 | Persistent store, models and transactions | Core persistence | PARTIAL: integration tests did not connect |
| Redis | Redis image `redis:7-alpine`; no Redis client dependency found | `REDIS_URL` config and optional limiter adapter shape | Distributed rate limiting not wired | PARTIAL |
| Queue | MongoDB `Notification` records plus custom polling worker | `lib/sms-queue.ts`, `worker.ts` | SMS jobs | PARTIAL: no worker execution test |
| Authentication | `jsonwebtoken` 9.0.2; custom HS256 JWT | `lib/auth.ts`, route wrappers | Core auth | PARTIAL: unit/security tests, no browser/session lifecycle E2E |
| Password hashing | `bcryptjs` 2.4.3, 12 rounds | `lib/auth.ts` | Credential storage | PARTIAL: no dedicated hash/policy test evidence |
| Date/calendar | `moment-jalaali` 0.10.5 plus `Intl` Persian calendar | `lib/persian.ts`, `lib/format.ts` | Persian dates and display | PARTIAL: date-format helper exists; timezone and calendar flows not browser-tested |
| Charts | No chart package identified | Dashboard/admin display cards, aggregations | None | MISSING |
| File storage | Local Node filesystem, `PRIVATE_UPLOAD_DIR` | `lib/file-storage.ts`, file routes | Medical docs | PARTIAL: unit/security file tests; persistence and malware handling absent |
| SMS providers | Direct `fetch` adapters for Kavenegar and FarazSMS | `lib/sms-provider.ts` | External SMS | PARTIAL: adapters exist; credentials/provider delivery not verified |
| Testing | Vitest 3.2.7, jsdom 26.1.0, Supertest 7.1.1, mongodb-memory-server 10.1.6 declared | unit/security/integration test source | Quality gates | PARTIAL: runs recorded below |
| Playwright | 1.63.0 | `tests/e2e/`, `playwright.config.ts` | Browser QA | FAIL in this environment: dev server cannot bind occupied port 3000 |
| Docker | Dockerfiles/Compose declared; CLI absent | web, worker, Mongo, Redis | Deployment/test infrastructure | NOT VERIFIED; cannot run containers |
| CI/CD | GitHub Actions workflow file | `.github/workflows/ci.yml` | CI quality pipeline | PARTIAL: file reviewed; no remote run; no deploy job |

Suspicious/redundant dependency evidence: packages for Query/Table, RHF/resolvers and Radix appear unused by reviewed components; no charting, Redis client, email delivery, payment-provider SDK, or antivirus dependency exists. No deprecation failure appeared in lint/build; dependency advisory/vulnerability scan was not run.

## 4. Frontend Route Inventory

Common evidence: document root sets `lang="fa" dir="rtl"`; dashboard pages render a client shell that reads auth context; API authorization is separate and stronger than hiding nav links. No route below has successful browser evidence in this audit. State columns describe source implementation only; `NOT VERIFIED` means no direct runtime check.

| Path | Type / purpose | Auth / permission / tenant | API / UI and states | Responsive / RTL / accessibility / browser |
|---|---|---|---|---|
| `/` | Public landing alias | Public / none / no | Shared landing component; static plan CTA/content, no API. | Responsive classes and RTL present; accessibility/browser NOT VERIFIED |
| `/landing` | Public landing | Public / none / no | Same landing component; no API. | Same as `/`; browser NOT VERIFIED |
| `/features` | Public features | Public / none / no | Heading-only page, no API or operational states. | NOT VERIFIED |
| `/pricing` | Public pricing | Public / none / no | Pricing component uses local plan constants; not live billing data. | Responsive/RTL code evidence; browser NOT VERIFIED |
| `/blog` | Public blog | Public / none / no | Heading-only page, no article API/content workflow. | NOT VERIFIED |
| `/contact` | Public contact | Public / none / no | Heading-only page, no submit/API workflow. | NOT VERIFIED |
| `/login` | Authentication | Public / none / no | Controlled form POSTs to login API; validation/loading/error and dashboard redirect in code. | RTL form code; browser NOT VERIFIED |
| `/register` | Authentication/tenant creation | Public / none / no | Controlled form POSTs to registration API; validation/loading/error and redirect. | RTL form code; browser NOT VERIFIED |
| `/forgot-password` | Credential recovery | Public / none / no | Controlled POST; generic success UI in code. | Browser NOT VERIFIED |
| `/reset-password` | Credential recovery | Public / none / no | Token/password POST; token read from query and client removes it after mount. | Browser NOT VERIFIED |
| `/dashboard` | Clinic dashboard | Client auth shell; metrics API checks role and tenant | Mongo-backed metrics and upcoming appointments; loading/error code present. | Responsive shell classes; browser NOT VERIFIED |
| `/dashboard/patients` | Patient list/CRUD | Auth; `patient:read/write`; tenant filter | API integration, search, pagination, create/update/delete source present. | Browser NOT VERIFIED |
| `/dashboard/patients/[id]` | Patient profile/timeline | Auth; tenant and patient role checks in APIs | Profile/timeline API-backed UI. | Browser NOT VERIFIED |
| `/dashboard/appointments` | Appointment management | Auth; `appointment:write`; tenant filter | API-backed scheduling CRUD and slot selection; no complete calendar modes. | Browser NOT VERIFIED |
| `/dashboard/emr` | Clinical records | Auth; `emr:write`; tenant filter | API-backed EMR create/read/update/delete and patient selection. | Browser NOT VERIFIED |
| `/dashboard/prescriptions` | Prescriptions embedded in EMR | Auth through EMR API; tenant-scoped | UI edits/prints embedded medication entries; no standalone prescription model/API. | Browser NOT VERIFIED |
| `/dashboard/finance` | Finance workspace | Auth; `finance:write`; tenant scope | Invoice/payment API interactions in source. | Browser NOT VERIFIED |
| `/dashboard/settings` | Staff management | Client nav owner-only; API `staff:manage` | API-backed staff list/create/update/deactivate. | Browser NOT VERIFIED |
| `/dashboard/onboarding` | Clinic setup | Owner role/client nav; API `onboarding:manage` | Seven-step persistence/import API source. | Browser NOT VERIFIED |
| `/admin/tenants` | Platform administration | Client guard; API requires `SUPER_ADMIN` | Tenant API and management component present. | Browser NOT VERIFIED |
| `/admin/subscriptions` | Platform subscriptions | Client guard; API requires `SUPER_ADMIN` | Admin subscription component/API. | Browser NOT VERIFIED |
| `/admin/audit-logs` | Platform audit viewing | Client guard; API requires `SUPER_ADMIN` | Audit log component/API. | Browser NOT VERIFIED |
| `/admin/mrr` | Admin metrics | Client guard; API requires `SUPER_ADMIN` | Aggregation API/component. | Browser NOT VERIFIED |
| `/admin/arr` | Admin metrics | Client guard; API requires `SUPER_ADMIN` | Aggregation API/component. | Browser NOT VERIFIED |
| `/admin/churn` | Admin metrics | Client guard; API requires `SUPER_ADMIN` | Aggregation API/component. | Browser NOT VERIFIED |

For routes without detail, API permissions are PARTIAL for evidence and UI loading/empty/error/success/responsive/accessibility behavior is NOT VERIFIED unless explicitly described. No separate admin dashboard, user/doctor, payments, security, SMS, or settings page was found.

Route-by-route presentation status (source code is not runtime proof):

| Path | Loading / empty / error / success states | Responsive source | RTL source | Accessibility | Browser tested |
|---|---|---|---|---|---|
| `/` | NOT VERIFIED | PARTIAL | PARTIAL | NOT VERIFIED | NOT VERIFIED |
| `/landing` | NOT VERIFIED | PARTIAL | PARTIAL | NOT VERIFIED | NOT VERIFIED |
| `/features` | MISSING | NOT VERIFIED | PARTIAL | NOT VERIFIED | NOT VERIFIED |
| `/pricing` | NOT VERIFIED | PARTIAL | PARTIAL | NOT VERIFIED | NOT VERIFIED |
| `/blog` | MISSING | NOT VERIFIED | PARTIAL | NOT VERIFIED | NOT VERIFIED |
| `/contact` | MISSING | NOT VERIFIED | PARTIAL | NOT VERIFIED | NOT VERIFIED |
| `/login` | PARTIAL | PARTIAL | PARTIAL | NOT VERIFIED | NOT VERIFIED |
| `/register` | PARTIAL | PARTIAL | PARTIAL | NOT VERIFIED | NOT VERIFIED |
| `/forgot-password` | PARTIAL | PARTIAL | PARTIAL | NOT VERIFIED | NOT VERIFIED |
| `/reset-password` | PARTIAL | PARTIAL | PARTIAL | NOT VERIFIED | NOT VERIFIED |
| `/dashboard` | PARTIAL | PARTIAL | PARTIAL | NOT VERIFIED | NOT VERIFIED |
| `/dashboard/patients` | PARTIAL | PARTIAL | PARTIAL | NOT VERIFIED | NOT VERIFIED |
| `/dashboard/patients/[id]` | NOT VERIFIED | PARTIAL | PARTIAL | NOT VERIFIED | NOT VERIFIED |
| `/dashboard/appointments` | PARTIAL | PARTIAL | PARTIAL | NOT VERIFIED | NOT VERIFIED |
| `/dashboard/emr` | PARTIAL | PARTIAL | PARTIAL | NOT VERIFIED | NOT VERIFIED |
| `/dashboard/prescriptions` | PARTIAL | PARTIAL | PARTIAL | NOT VERIFIED | NOT VERIFIED |
| `/dashboard/finance` | PARTIAL | PARTIAL | PARTIAL | NOT VERIFIED | NOT VERIFIED |
| `/dashboard/settings` | PARTIAL | PARTIAL | PARTIAL | NOT VERIFIED | NOT VERIFIED |
| `/dashboard/onboarding` | PARTIAL | PARTIAL | PARTIAL | NOT VERIFIED | NOT VERIFIED |
| `/admin/tenants` | PARTIAL | PARTIAL | PARTIAL | NOT VERIFIED | NOT VERIFIED |
| `/admin/subscriptions` | PARTIAL | PARTIAL | PARTIAL | NOT VERIFIED | NOT VERIFIED |
| `/admin/audit-logs` | PARTIAL | PARTIAL | PARTIAL | NOT VERIFIED | NOT VERIFIED |
| `/admin/mrr` | PARTIAL | PARTIAL | PARTIAL | NOT VERIFIED | NOT VERIFIED |
| `/admin/arr` | PARTIAL | PARTIAL | PARTIAL | NOT VERIFIED | NOT VERIFIED |
| `/admin/churn` | PARTIAL | PARTIAL | PARTIAL | NOT VERIFIED | NOT VERIFIED |

`PARTIAL` states mean the corresponding reusable/client state code exists in audited components, not that every path triggers it correctly. The root `<html lang="fa" dir="rtl">` is the implementation evidence for RTL; no rendering result is claimed.

## 5. Public UI

| Page | Visual / functional status | API / responsive / RTL / accessibility | Content status |
|---|---|---|---|
| Landing (`/`, `/landing`) | PARTIAL: shared hero/site shell and CTA are present; no content/browser QA | No API; responsive class evidence; RTL root; accessibility NOT VERIFIED | Mostly authored/static copy |
| Features | PARTIAL: heading only | No API or page-level state; browser NOT VERIFIED | Incomplete placeholder page |
| Pricing | PARTIAL: plan cards/configured constants | No live billing API; browser NOT VERIFIED | Static plan data, not a subscription purchase flow |
| Blog | PARTIAL: heading only | No API/article source; browser NOT VERIFIED | Incomplete placeholder page |
| Contact | PARTIAL: heading only | No form/API; browser NOT VERIFIED | Incomplete placeholder page |
| FAQ | MISSING as a distinct route/section found in route inventory | NOT VERIFIED | No standalone FAQ content found |
| Navigation/footer | PARTIAL: shared public shell exists; full functionality not browser-checked | Responsive class evidence; accessibility NOT VERIFIED | Static site links |

Repository search found no source `TODO`/`FIXME` markers in the scanned application/docs source. Relevant occurrences: input attributes named `placeholder` are normal search-field placeholders; docs (`docs/final-gap-report.md`, `docs/ui-final-gap-report.md`, `docs/ui-final-report.md`, `docs/ui-implementation-baseline.md`) describe placeholder pages, several descriptions now stale because core UI components were subsequently added. No runtime scan for hidden fake/dummy data was performed. Metrics and plan display values require source review per endpoint; do not treat static public plan constants as live tenant billing state.

## 6. Authentication UI

Login/register/forgot/reset components prevent default navigation and submit via `fetch` POST. They maintain client loading/error states; login/register redirect to dashboard after success; forgot password returns generic success; reset-password redirects to login after success. Form schema checks are performed on server. Session discovery is client-context-driven; dashboard shell shows loading/denied states. Logout sends POST with CSRF header, refreshes user context, then redirects to login even in a finally block. `withAuth` verifies JWT, queries active user and compares `sessionVersion`.

**PARTIAL:** No successful browser flow was observed. No integration coverage of session expiry/logout-all/reset SMS delivery. Email verification, MFA/OTP login, login history and suspicious-login detection are NOT IMPLEMENTED. `User` has 2FA fields, but no active enrollment/challenge flow was found. Reset link token is transported in query before client cleanup. Registration creates tenant then user without a transaction.

## 7. Dashboard UI and Metrics

`/api/v1/dashboard/metrics` calculates counters from Mongo queries for a tenant: patient total/today, appointment totals/upcoming and invoice/revenue aggregation (backend-side). `dashboard-overview.tsx` fetches this endpoint and formats amounts/numbers/Jalali dates. Upcoming appointments have a bounded time range in the endpoint; the appointment list API itself is unbounded. UI presents cards/list rather than a chart-library visualization. Notification count is sourced from notification API. Activity feed and reminder scheduling are not established as independent modules. Real-data behavior remains NOT VERIFIED because database/browser runs were not available.

## 8. Patient System

| Feature | Frontend / backend / DB | Authorization / tenant / test evidence | Browser / gap |
|---|---|---|---|
| List/search/filter | Patient management UI; `GET /api/v1/patients` uses escaped regex across names and exact national ID. No advanced structured filters found. | `patient:read`; tenant filter; patient role narrowed to own linked ID. Mock tenant tests pass. | NOT VERIFIED; pagination is present, DB indexes for text search not established. |
| Pagination | `page`, validated `limit` and total count; defaults 50. | Tenant-filtered query/count. | NOT VERIFIED. |
| Create/edit/delete | UI calls patient API; create/update schemas and allowlisted update fields; delete scoped by tenant. | `patient:write`; tenant filters; mock tests cover cross-tenant read/delete. | NOT VERIFIED; delete does not show cascade/removal of linked EMR/files/appointments or audit event. |
| Profile / timeline | Profile UI and `/patients/[id]/timeline`; aggregations/read queries include tenant and patient ID. | Patient role profile ID check; tenant filter. | NOT VERIFIED; timeline queries have no pagination/bounds visible. |
| Medical history | Patient model persists allergies, chronic diseases, surgeries, medications, family history, notes and emergency contact. | Tenant scoped; patient write permission. | NOT VERIFIED. Vitals are represented on EMR, not patient history model. |
| Tests | `tests/unit/tenant-isolation.test.ts` (2) and relevant file/route security suites | Mock-based, not real Mongo or end-to-end. | Browser NOT VERIFIED. |

## 9. Appointment System

Create, update, delete and statuses (`SCHEDULED`, `COMPLETED`, `CANCELLED`, `NO_SHOW`) are represented. UI/API offer doctor/patient selection; server checks patient and active doctor belong to tenant. Overlap is checked before write. Slot helper generates minute-level keys; schema has a unique compound index on tenant, doctor, slot date, slot keys, which is the concurrency backstop for conflicts. Update catches duplicate-key errors and returns conflict.

**Concurrency finding: NOT VERIFIED.** A real Mongo test named `allows exactly one concurrent reservation for the same doctor slot` exists but was skipped because `TEST_MONGODB_URI` is absent. Thus DB uniqueness is configured, but actual atomic double-booking prevention has no executed integration evidence.

Working hours exist in tenant/staff records and onboarding data, but enforcement against appointment availability was not established. Holidays, breaks, waitlist, explicit walk-ins, month/week calendar views and comprehensive reschedule/confirmation workflows are NOT SUPPORTED/NOT FOUND. Appointment list `find()` has no pagination/limit; date filter is optional, so broad requests can return an unbounded tenant dataset.

## 10. EMR System

`EMR` model/API/UI provide create/read/update/delete, patient/doctor/appointment associations, chief complaint, diagnosis description and ICD-10 string, vitals (BP/HR/temp/weight), embedded prescriptions (medication/dosage/frequency), and attachment string references. APIs validate referenced patient/doctor/appointment under tenant; queries and mutations include tenant ID. Patient timeline queries EMR records.

**NOT SUPPORTED BY CURRENT BACKEND:** separate clinical history snapshots, vitals history model, structured ICD-10 catalog validation, EMR version/history/audit trail, follow-up workflow, attachment lifecycle linking automatically to EMR, and separate prescription records. No EMR PDF/print workflow was established. APIs allow hard delete. Browser and real database flow NOT VERIFIED. Security role granularity is broad within a tenant: no clinician-to-patient assignment restriction was identified.

## 11. Prescription System

No `Prescription` model or standalone prescription API exists. Medication, dosage and frequency are embedded in EMR and are persisted through EMR create/update API. The prescription screen selects a patient and displays/edits embedded entries; it includes browser print invocation. Duration, instructions, quantity/refills, signed-prescription workflow, standalone create/delete, and independent prescription history are NOT SUPPORTED BY CURRENT BACKEND. UI changes are only persisted when its EMR save path executes; browser test NOT VERIFIED.

## 12. Finance / Accounting

`Invoice`, `Payment`, `LedgerEntry` models and invoice/payment APIs exist. Invoice creation can associate a tenant patient/appointment/subscription. Invoice API GET returns all tenant invoices without pagination. Payment API creates payment records and lists tenant records without pagination. Cash confirmation service uses `mongoose.connection.transaction`, reads/writes payment/invoice/ledger, checks outstanding balance, and logs audit event. A unique partial ledger index prevents repeated PAYMENT ledger entries per payment; transaction retry/rollback/concurrency tests exist but did not run against DB. Security unit tests (7 payment confirmation tests) pass with mocks.

| Capability | Finding |
|---|---|
| Invoices / payments / outstanding | Implemented at API/model level; real DB state NOT VERIFIED. |
| Cash | Manual cash confirmation path; transaction code exists; integration NOT VERIFIED. |
| Card/transfer/online | Methods can be represented, but confirmation demands provider path and no payment processor integration was found. **INTERFACE/RECORD ONLY**, not a real payment gateway. |
| Refunds/receipts | Model has REFUNDED enum/ledger refund type; full refund API and receipt workflow not found. NOT IMPLEMENTED as end-to-end features. |
| Discounts | Invoice has discount amount/ledger enum; complete guarded discount flow not demonstrated. |
| Reports/export | Admin MRR/ARR/churn aggregations exist; no verified daily/weekly/monthly/yearly export/report UI. |
| Audit | Cash confirmation and some admin/staff/file actions log; broad invoice/payment mutations do not consistently audit. |

Risk: invoice route creates invoice before validating/updating optional subscription association; a later error can leave the invoice persisted without the association. Payment integration/webhook signatures for payment gateways are absent. Currency is IRR in model defaults; integer/decimal handling and financial reconciliation were not independently verified.

## 13. Subscription System

Plan constants in `lib/plan-limits.ts` define BASIC/PRO/PREMIUM/CLINIC quotas and feature flags. Server quota checks are called for patient creation, staff creation, storage upload, SMS enqueue and patient import/feature path. Plan-limit unit/security tests pass. Subscription model supports monthly/yearly periods and statuses; tenant API allows create/status change, admin API lists/status-updates. There is no verified payment/billing provider, renewal scheduler, invoice collection, cancellation/proration/upgrade/downgrade lifecycle, or expiry worker. Quota checks are read-count-then-write and are not atomic; concurrent writes can exceed limits. Storage size check also races. Limits for individual feature flags are not consistently shown enforced beyond patient import/SMS/provider settings.

## 14. Staff / Doctor System

Staff UI/API support listing/create/update/deactivation, roles DOCTOR/RECEPTIONIST/ACCOUNTANT, working hours, password hash creation, role/status sessionVersion increment, tenant scoping, and audit events. Staff authorization tests (2) pass, including stored-permission escalation case. `CLINIC_OWNER` has `staff:manage`.

No invite/email flow, user activation verification, temporary password delivery, dedicated doctor scheduling/availability endpoint, role/permission editor, or doctor-specific patient ownership enforcement was found. Staff list has no explicit pagination. Create path takes a password directly. Onboarding's staff step checks for an active doctor; it does not replace team management.

## 15. Onboarding

Seven-step UI and `Tenant.onboarding` persistence are present: profile, hours, staff/doctor gate, services/tariffs, SMS settings, patient CSV import, final review. GET/PATCH APIs enforce owner permission and store progression. CSV import API includes size/row handling, duplicate checks and row errors; unit tests cover quoted CSV/CRLF/escaped quotes. Complete resume behavior, each-step validation and final state were not exercised in browser or real DB. Step 5 stores gateway/sender selection only; credentials are not configured in wizard. Step 3 is an existence gate, not staff provisioning. Import encoding evidence is UTF-8 focused; legacy Persian encodings not established.

## 16. File / Medical Document System

Private local filesystem storage uses tenant-prefixed UUID-generated keys, filename sanitation, MIME+extension allowlist (PDF/JPEG/PNG), size cap, signature checks, path resolution containment, exclusive create and mode `0600`. API checks patient and optional EMR ownership, enforces storage quota, stores metadata, deletes orphan bytes if metadata creation fails, tenant-filters download/delete, emits audit entries, streams bytes with attachment disposition and no-store/nosniff/CSP. Security/unit suites for storage/auth pass (20 suite tests across file authorization/storage; see Section 35).

Limitations: no malware scanning, content disarm, signed URL, cloud/object storage, integrity checksum, recovery process, or executed backup. Local volume is not mounted by Compose; container recreation loses uploaded files. Metadata and filesystem delete are not atomic (file removed before metadata status update). Orphan recovery is not implemented. Browser/runtime permission behavior NOT VERIFIED.

## 17. SMS System

Provider abstraction and Kavenegar/FarazSMS direct HTTP adapters exist; provider API keys are optional env vars and absent from `.env.example`. Mongo `Notification` model acts as queue; enqueue has tenant/idempotency unique key, max 5 tries and backoff; worker polls and claims records, updates SENT/FAILED/RETRYING. Statuses exist; `worker.ts` has SIGINT/SIGTERM loop and JSON logs. SMS queue/run API routes exist, but live provider configuration or send was not tested.

OTP login, appointment reminder/confirmation/cancellation/rescheduling automation and provider delivery-status reconciliation are NOT ESTABLISHED. Forgot-password sends reset code by SMS, but uses one stable `forgot-password:<userId>` idempotency key; because enqueue uses `$setOnInsert`, a sent/failed prior record can prevent a later fresh reset SMS. Provider adapter reports the internal idempotency key as `externalId` rather than parsing provider message ID. Webhook uses HMAC, but middleware public-path config does not allow `/api/webhooks/*`; unauthenticated provider calls are rejected before the handler. Dead-letter UI/requeue/queue monitoring absent.

## 18. Notifications

One `Notification` model stores SMS and `IN_APP`. In-app helper writes tenant/user target, payload, status/time and idempotency. Inbox API filters by tenant, authenticated user and `IN_APP`, limits results, calculates unread count, sanitizes href to `/dashboard/`; item PATCH is tenant/user scoped. UI `NotificationCenter` exists. Security tests (2) pass with mocks. Browser and delivery/action behavior NOT VERIFIED. No separate email channel or richer notification action system. Notification’s tenant/idempotency unique index is global per tenant (appropriate for the shared model if keys are unique across channels); index/query consequences were not integration-tested.

## 19. Admin Panel

| Page/API | UI / data / authorization | Audit / verification |
|---|---|---|
| Tenants | Management component calls paginated Mongo-backed admin tenants API; create/update | API checks `SUPER_ADMIN`; create/update writes audit. NOT browser-tested. |
| Subscriptions | Component and paginated Mongo API; status update | API checks `SUPER_ADMIN`; mutation audit coverage not established. NOT browser-tested. |
| Audit logs | Viewer and paginated Mongo API | `SUPER_ADMIN`; returns matching logs. NOT browser-tested. |
| MRR/ARR/churn | Metric component; aggregation/count APIs against subscriptions | `SUPER_ADMIN`; data calculations not runtime-verified. |
| Dashboard/users/doctors/plans/payments/revenue/security/notifications/SMS/system/settings | No dedicated routes/pages found in tree | MISSING as dedicated admin modules. |

Admin layout client guard improves navigation visibility only; APIs independently enforce role. Metric UI is not an admin full dashboard. Placeholders in previous UI reports do not fully describe current screens; see docs audit.

## 20. RBAC / Authorization

Permission vocabulary in `lib/tenant.ts`: `read:all`, `write:all`, `tenant:manage`, `billing:manage`, `staff:manage`, `onboarding:manage`, `patient:read`, `patient:write`, `appointment:write`, `emr:write`, `finance:write`.

| Role | Effective permissions from role table |
|---|---|
| SUPER_ADMIN | all 11 identifiers above |
| CLINIC_OWNER | staff:manage, onboarding:manage, patient:read, patient:write, appointment:write, emr:write, finance:write |
| DOCTOR | patient:read, emr:write, appointment:write |
| RECEPTIONIST | patient:read, patient:write, appointment:write |
| ACCOUNTANT | finance:write, patient:read |
| PATIENT | patient:read |

`withAuth` reloads role/session state from DB, uses role permission map rather than stored user permissions, and `withPermission` checks server-side role permission. `tests/unit/permission-matrix.test.ts` and staff authorization tests include stored permission escalation cases and pass. Patient ID is constrained for patient role in patient routes. Most resource mutations use tenant filters. Admin APIs use `withSuperAdmin`.

Limits: authorization is coarse tenant-wide, with no doctor-to-patient/resource assignments. `emr:write` gates both read/write/delete. UI nav filters by role, not granular permission. No complete endpoint matrix or systematic negative test for every API/role was run. Privilege test evidence is mocked and narrow, not exhaustive.

## 21. Multi-Tenancy

**Observed flow:** request → middleware API auth/rate/CSRF checks → route `withAuth` verifies JWT and reloads user/status/sessionVersion → tenant is sourced from current DB user (tenant roles) → optional request host/header hint must match the user tenant except SUPER_ADMIN → `withPermission` uses DB role → handler derives tenant ID with `requireTenantContext` → core model queries use `{ tenantId, ...resource filter }` via `withTenantFilter` → MongoDB.

`tenantId` sources: registration creates tenant; database user stores tenant relation; authenticated user DB record is authoritative for ordinary staff/clinic requests. Body tenant IDs are ignored/overwritten in major create routes or used only as resource IDs that are checked under current tenant. Query `tenantId` is only used by SUPER_ADMIN audit/subscription administration or in signed provider webhook payload. `x-tenant-id`/subdomain are hints and regular users are rejected on mismatch; SUPER_ADMIN tenant API is global. The webhook payload-provided tenant is trusted only after HMAC signature validation, but callback is middleware-blocked as described.

| Model | Tenant key / index evidence | Isolation and concern |
|---|---|---|
| Tenant | Root entity; unique slug/domain | Admin global; not tenant child |
| User | Optional for SUPER_ADMIN; indexed tenant; compound unique tenant/email and tenant/phone | Normal staff lookup scoped; auth lookup by user `_id` is global by design. |
| Patient | Required tenant index; unique tenant/nationalId | Core list/profile/mutation tenant-filtered; patient tenant list tests mocked. |
| Appointment | Required tenant; compound doctor/date/slot unique, tenant/date/status | API list and mutation scoped; options and indexes present. Concurrency test unexecuted. |
| EMR | Required tenant index; tenant/patient/date index | API list/item writes scoped; tenant-level clinician access broad. |
| Invoice | Required tenant; tenant/status/issuedAt index | API tenant scoped; GET unbounded. |
| Payment | Required tenant; tenant/invoice/date and tenant/providerReference unique partial | Service scopes tenant; online provider absent. |
| LedgerEntry | Required tenant; tenant/date and tenant/payment/type unique partial | Created in transaction path; broad per-invoice listing not established. |
| MedicalFile | Required tenant/patient; tenant/patient/date and globally unique storageKey | File route filters tenant; disk path tenant prefix. |
| Notification | Required tenant; unique tenant/idempotency | Inbox tenant/user scoped; worker is global system consumer. |
| Subscription | Required tenant, single tenant index | Tenant API filtered; status lifecycle incomplete. |
| AuditLog | Required tenant; tenant/date | Admin global query can be filtered by tenant; write coverage varies. |

Suspicious/unscoped source queries found by route scan: `User.findById(authPayload.userId)` (identity lookup, expected); auth routes find tenant/user from supplied slug/email (expected public auth context); SUPER_ADMIN routes operate globally by design; worker polls `Notification` globally (system queue); reset token lookup globally by hashed token (token is random and hashed). These are not automatically cross-tenant vulnerabilities, but depend on intended trust boundaries. `withTenantFilter` shallow-merges and forcibly overwrites tenantId, preventing caller-supplied `tenantId` from winning. Test evidence is mock-based; full database isolation is NOT VERIFIED.

## 22. Authentication Security

Password hashing: bcryptjs cost 12. Password schemas in `lib/validation.ts` are present; policy details not independently enumerated here. JWT HS256 issuer/expiry configured; JWT validated against allowlisted algorithm; HTTP-only session cookie, `SameSite=Strict`, path `/`, max-age from session TTL; `secure` depends on `SESSION_COOKIE_SECURE` and schema default is false. `.env.example` does not set the secure flag, while Compose web overrides true. CSRF cookie is readable by JS and matched against `x-csrf-token` for protected state-changing APIs. User status and `sessionVersion` are reloaded/check on protected handlers; logout increments session version. Reset token is random 32-byte hex stored hashed with 15-minute expiry and reset increments sessionVersion.

Not found: email verification, functional MFA, all-device logout endpoint, login history, anomaly detection, recovery email transport. Forgot-password response avoids account enumeration, but per-IP controls are not established. Auth reset code sends via SMS queue. No HTTP/browser validation of flags or expiration occurred. Password in the user's earlier screenshot is outside this audit; any exposed credential should be rotated immediately.

## 23. Security Audit

| Control | Status | Evidence | Remaining risk |
|---|---|---|---|
| XSS | NOT VERIFIED | React output and CSP source; no runtime/content-security tests | No browser CSP/hydration validation; user-controlled clinical text rendering needs review. |
| CSRF | PARTIAL | Middleware compares CSRF cookie/header; one middleware unit test passes; session SameSite Strict | No origin check; auth endpoints are intentionally public; Edge execution uncertain. |
| NoSQL injection | PARTIAL | Zod schemas, Mongoose sanitizeFilter/strictQuery; regex is escaped | Full payload fuzzing absent; audit all dynamic filters. |
| IDOR/BOLA | PARTIAL | Tenant filters and patient self-ID check; targeted mock tests | No comprehensive per-route matrix; doctor-to-patient assignment absent. |
| Privilege escalation | PARTIAL | Role table server enforcement; stored-permission tests pass | Not exhaustive across API routes. |
| Brute force | PARTIAL | Route-local rate-limit calls | Local in-memory by default, caller-controlled forwarding header, no successful end-to-end blocking proof. |
| Session hijacking | PARTIAL | HTTP-only, SameSite Strict, JWT expiry, sessionVersion | `secure` false by default; production env enforcement absent; browser flags not observed. |
| SSRF | PARTIAL | Provider URLs hard-coded | No arbitrary URL input found in adapters; broad repo test not run. |
| Path traversal | PARTIAL | Generated tenant/UUID keys, regex path allowlist, resolved path containment; tests pass | Local filesystem persistence/restore gaps remain. |
| Prototype pollution / mass assignment | PARTIAL | Zod + patient allowlist; staff schema validation | Not systematically tested. |
| Open redirect | PARTIAL | Client auth redirects hard-coded; notification href constrained | Whole app redirect search not fully verified. |
| Replay/idempotency | PARTIAL | Unique notification/ledger keys; HMAC webhook | Reset SMS key reused; provider callback path blocked; no replay integration test. |
| Enumeration | PARTIAL | Forgot-password generic response | Registration exposes tenant-exists response; rate limits not distributed. |
| File abuse | PARTIAL | extension/MIME/signature/size/path checks and auth | no malware scan; disk backup absent; no adversarial browser test. |
| CORS | NOT VERIFIED | No explicit CORS configuration found | Runtime cross-origin response behavior not tested. |
| CSP/security headers | NOT VERIFIED | Source sets policies; build warning concerns middleware runtime | Actual HTTP headers impossible to capture in this environment. |

## 24. Security Headers

`lib/security.ts` sets CSP, Referrer-Policy, Permissions-Policy, X-Frame-Options, X-Content-Type-Options, HSTS, COOP and CORP; unit test checks CSP/X-Frame-Options/Referrer-Policy. Actual HTTP response headers are **NOT VERIFIED**: the local port 3000 was occupied, HTTP request timed out, and browser runtime could not start (Windows `CreateProcessAsUserW` access denied). Build warning: Node `crypto` imported from `lib/security.ts` is unsupported in Edge Runtime; middleware imports that module. Whether all middleware responses execute and carry these headers is therefore unresolved. HSTS is unconditional in source, even if deployed over HTTP; production/proxy behavior not observed. No explicit CORS policy found.

## 25. Rate Limiting

Middleware applies an IP-keyed API ceiling of 1200 per 60 seconds. Login has tenant+email key (8/300s); registration tenant+email (8/300s); forgot uses tenant+identifier (6/300s); reset uses raw token key (20/300s). Rate-limit unit test exercises configured blocking and passes. `lib/rate-limit.ts` has optional Redis adapter interface, but no Redis client/adapter wiring was identified; fallback is in-process `Map`, which resets with process restart and does not coordinate replicas. IP comes from `x-forwarded-for` or `x-real-ip` without demonstrated trusted-proxy normalization; a direct caller may spoof this. SMS enqueue has quota count but no independent send/IP throttling. OTP flow not found. Real distributed blocking NOT VERIFIED.

## 26. Audit Logging

`AuditLog` records tenant, actor, action, target, targetId, IP, user agent, metadata and timestamps. Calls exist for auth success/failure, staff actions, file upload/download/delete, cash confirmation, admin tenant creation/update and selected other actions. Coverage is not universal: patient update/delete, invoice creation, payment creation, and subscription changes do not all show audit calls in reviewed handlers. `logAuditEvent` fabricates a random ObjectId when actor is omitted; failed auth of unknown email passes a random user ID, so actor identity is not truthfully represented. Metadata is Mixed and admin tenant update records update data; secret/medical-data redaction policy was not found. Log retention/tamper protection not configured. Audit logging tests are narrow/mock-based.

## 27. Database Audit

All models listed in Section 21 use Mongoose schemas, timestamps except LedgerEntry explicitly also uses timestamps; each has status enums where applicable. Details:

| Model / collection | Main persisted data | Validation/index summary | Status / issue |
|---|---|---|---|
| Tenant | name, slug, domain, plan/status, settings, onboarding | required/enum fields; unique slug/domain (domain sparse); timestamps | PARTIAL; onboarding subdocument validation is light |
| User | tenant/patient refs, contact, password hash, role, permissions, hours, 2FA/reset/session/status | role/status enums; unique tenant/email and tenant/phone; reset token/expiry | PARTIAL; 2FA fields unused; duplicate tenant index alongside compounds |
| Patient | identity/contact, sex/birth, medical history, emergency contact | unique tenant/nationalId; timestamps | PARTIAL; deletion integrity/cascade absent |
| Appointment | doctor/patient, date/time/slot keys, state, type, notes/payment status | slot unique compound; tenant/date and doctor/date indexes | PARTIAL; concurrent proof skipped |
| EMR | refs, chief complaint, diagnosis, vitals, prescription subdocs, attachment refs | tenant/patient/date index; timestamps | PARTIAL; hard delete and no version history |
| Invoice | tenant/patient/appointment, amount/paid/discount/currency/status/items | tenant/status/issued index; enums/min only on paid/discount | PARTIAL; create + subscription attach not atomic |
| Payment | tenant/invoice, amount/method/status/provider ref, creator/time | amount min 1; tenant/invoice/date; unique partial provider ref | PARTIAL; gateway absent |
| LedgerEntry | tenant/invoice/payment/type/amount/currency/creator/metadata | tenant/date; unique partial payment/type | PARTIAL; financial flows beyond cash not verified |
| Subscription | tenant/plan/amount/cycle/status/period/invoice refs | cycle/status enums; timestamps; no listed compound index | PARTIAL; lifecycle/service transitions absent |
| MedicalFile | tenant/patient/EMR/uploader, names/key/MIME/size/status | unique storageKey; tenant/patient/date; size min 1 | PARTIAL; FS/DB non-atomic removal and no AV |
| Notification | tenant/user/channel/provider/recipient/payload/status/attempts/idem/delivery/read | status/channel/provider enums; unique tenant/idempotency | PARTIAL; shared SMS/in-app collection |
| AuditLog | tenant/actor/action/target/network/metadata | tenant/date index; timestamps | PARTIAL; metadata may be broad, retention absent |

Noted query/index concerns: patient search uses regex and may scan within tenant; appointments, invoices, payments, staff list and EMR timeline are unbounded; dashboard aggregates/counts scale with collection size; some single-field tenant indexes may duplicate compound prefixes. Mongoose transactions require replica set; only Compose config sets one. No index migration/production data migration plan or executed consistency audit.

## 28. Performance

**Critical:** no measured production workload or profiling; do not infer throughput. **High:** unbounded appointment/invoice/payment/staff/EMR/timeline queries; in-memory limiter map grows by arbitrary key dimensions; repeated count query for pagination; Mongo dashboard aggregations/counters on demand; local files have no object-store/CDN. **Medium:** regex search unindexed; per-request `withAuth` DB lookup; no cache layer; no chart code-splitting/perf evidence; plan count checks race. **Low/NOT VERIFIED:** responsive bundle and image load performance unknown. Some pages use client components and reasonable page chunk sizes in successful Next build; no Lighthouse or load test performed.

## 29. Worker / Background Jobs

`worker.ts` opens MongoDB, polls `runQueueBatch(100)` on configurable `SMS_WORKER_INTERVAL_MS` (default 5s), logs JSON error/fatal/shutdown and handles SIGINT/SIGTERM. Queue claims with conditional `findOneAndUpdate`, increments attempts, uses retry delays, and writes terminal FAILED status. No worker start/run test, health endpoint, graceful DB disconnect, lease timeout/recovery for PROCESSING jobs, or dead-letter UI. If worker crashes after claim, a record can remain PROCESSING without automatic reclaim. `runQueueBatch` global scan relies on shared Notification queue. Docker worker image exists but was not built/run.

## 30. Observability

| Capability | State |
|---|---|
| Logs | PARTIAL: worker structured JSON for failure/shutdown; other code has sparse app-level logging. |
| Health | PARTIAL: `/api/health` route and Mongo Compose health script; liveness/readiness separation unverified. |
| Metrics/error tracking/alerts | MISSING: no monitoring SDK/service/config found. |
| Queue/worker monitoring | MISSING beyond Mongo notification status and console JSON. |
| DB monitoring | Documentation/config only; no live dashboard or telemetry. |
| SMS delivery monitoring | PARTIAL status/error fields; no verified provider receipts/operational dashboard. |

## 31. Docker / Infrastructure

Web Dockerfile uses Node 22 Alpine multi-stage, `npm ci`, production standalone output, non-root `nextjs`; worker image uses non-root `worker`. Compose defines web, worker, Mongo 8 replica set, Redis 7 and health dependencies, persistent Mongo volume; test Compose defines isolated Mongo port 27018. Network is default internal Compose network; Mongo/Redis lack published ports in production Compose; Redis has no auth/TLS/persistence configuration. `.env` is loaded directly by Compose. **Critical file data issue:** `.private-uploads` is not mounted as a volume in Compose or shared with worker; uploaded documents do not have container-level durability. Docker CLI command failed because `docker` is unavailable, so no container startup, health or replica-set init was observed.

## 32. CI/CD

`.github/workflows/ci.yml` declares checkout, Node 22, `npm ci`, Playwright Chromium install, lint, typecheck, unit, security, test Mongo Compose up, integration tests, build, E2E, logs on failure and teardown. This is a CI quality pipeline; no deploy/publish/rollback step exists. The file is structurally consistent on inspection. No successful remote CI execution was observed. Local integration/E2E limitations differ from CI because local Docker/DB/browser server are unavailable.

## 33. Backup / Restore

No executable Mongo backup/restore script, file backup, retention/encryption policy, restore verification, or disaster recovery automation was found. Operational documentation describes deployment/runbook concepts but documentation is not evidence of an executed restore. Mongo Compose volume persists data locally only; upload directory lacks volume. Backup/restore status: MISSING/NOT VERIFIED.

## 34. Environment Variables

Values from `.env` are intentionally not displayed. `Required` reflects schema/default behavior, not recommended production configuration.

| Variable | Required | Secret | Used by | Purpose | Documented |
|---|---|---|---|---|---|
| `NODE_ENV` | Defaulted | No | Next/env | Runtime mode | Yes in `.env.example` |
| `APP_NAME` | Defaulted | No | env | Display name | Yes |
| `NEXT_PUBLIC_APP_BASE_URL` | Defaulted | No | registration cookie domain/URLs | App base | Yes |
| `MONGODB_URI` | Defaulted in schema | Yes/credential-bearing in deployments | Mongoose/web/worker | Mongo connection | Yes |
| `JWT_SECRET` | Required length≥32 in production; dev/test fallback exists | Yes | JWT/env | Session signing | Placeholder in example; never expose actual value |
| `REDIS_URL` | Defaulted | Yes if credentialed | limiter/env/Compose | Redis endpoint | Yes |
| `RATE_LIMIT_REDIS_FALLBACK_MAX` | Defaulted | No | middleware limiter | Global in-memory fallback ceiling | Yes |
| `SESSION_COOKIE_SECURE` | Default false | No | auth cookies | Secure cookie attribute | Not in `.env.example`; Compose overrides web |
| `WEBHOOK_KAVE_SECRET` | Optional default empty | Yes | webhook handler | Kavenegar HMAC | Not in example |
| `WEBHOOK_FARAZ_SECRET` | Optional default empty | Yes | webhook handler | FarazSMS HMAC | Not in example |
| `KAVE_NEGAR_API_KEY` | Optional default empty | Yes | SMS adapter | Provider credential | Not in example |
| `KAVE_NEGAR_TEMPLATE_ID` | Optional default empty | No/possibly provider config | SMS adapter | Provider sender/template field | Not in example |
| `FARAZSMS_API_KEY` | Optional default empty | Yes | SMS adapter | Provider credential | Not in example |
| `DEFAULT_TENANT_LOCALE` | Defaulted | No | env | Locale | Yes |
| `SESSION_TTL_DAYS` | Defaulted | No | auth/env | JWT/cookie lifetime | Yes |
| `OTP_TTL_SECONDS` | Defaulted | No | env | OTP lifetime; OTP flow not found | Yes |
| `PRIVATE_UPLOAD_DIR` | Defaulted | No | file storage | Local upload root | Yes |
| `MAX_MEDICAL_FILE_BYTES` | Defaulted | No | file storage | Upload size cap | Yes |
| `SMS_WORKER_INTERVAL_MS` | Default in `worker.ts` | No | worker | Poll interval | No |
| `TEST_MONGODB_URI` | Required for integration tests | Possibly credentials | integration tests/CI | Test DB connection | CI only |
| `MONGO_RS_HOST` | Default in health script; Compose sets it | No | Mongo health script | Replica-set member hostname | Compose/script |
| `CI` | Optional | No | Playwright config | Server reuse behavior | CI |
| `E2E_BASE_URL` | Optional | No | Playwright config | External target URL | Config only |
| `PLAYWRIGHT_CHROME_EXECUTABLE` | Optional | No | Playwright config | Browser executable path | Config only |

Undocumented/incomplete: worker interval and SMS/webhook provider variables are absent from `.env.example`; test URI only appears in CI/test guidance. Runtime secrets are NOT reproduced.

## 35. Test Inventory

Framework: Vitest for `.test.ts`; Playwright for `.spec.ts`. Suite totals reflect actual isolated commands below; the whole-suite run counts 66 Vitest test instances (59 passed, 7 skipped) and fails on two DB setup suites. Listed integration case bodies are NOT EXECUTED in the local run.

| Category / file | Cases (declared) | Execution result / representative tests |
|---|---:|---|
| Unit `tests/unit/appointment-slots.test.ts` | 1 | PASS; deterministic slot keys |
| Unit `tests/unit/file-storage.test.ts` | 1 | PASS; allowed file/path validation |
| Unit `tests/unit/patient-csv.test.ts` | 3 | PASS; UTF-8 quoting/CRLF/error handling |
| Unit `tests/unit/permission-matrix.test.ts` | 3 | PASS; role/wildcards/stored permissions |
| Unit `tests/unit/plan-limits.test.ts` | 3 | PASS; plan quotas |
| Unit `tests/unit/rbac.test.ts` | 1 | PASS; patient write denied |
| Unit `tests/unit/staff-validation.test.ts` | 7 expanded | PASS; role/email/update schema |
| Unit `tests/unit/tenant-isolation.test.ts` | 2 | PASS; mock cross-tenant read/delete |
| Integration `tests/integration/payments.test.ts` | 5 | NOT EXECUTED; requires `TEST_MONGODB_URI`; concurrent confirm, overpay, rollback, cross-tenant, online/cancel checks |
| Integration `tests/integration/tenant-and-appointment.test.ts` | 2 | NOT EXECUTED; requires `TEST_MONGODB_URI`; cross-tenant DB and concurrent slot reservation |
| Security `tests/security/auth-cookie-flags.test.ts` | 1 | PASS; cookie flag contract |
| Security `tests/security/file-authorization.test.ts` | 7 | PASS; file auth, tenant, ownership, audit/rollback |
| Security `tests/security/file-storage.test.ts` | 13 expanded | PASS; signatures, size, MIME, path |
| Security `tests/security/notification-authorization.test.ts` | 2 | PASS; tenant/user scoping |
| Security `tests/security/payment-confirmation.test.ts` | 7 expanded | PASS; transaction orchestration mocks |
| Security `tests/security/plan-limit-bypass.test.ts` | 2 | PASS; quota service before create |
| Security `tests/security/rate-limit.test.ts` | 1 | PASS; in-process threshold |
| Security `tests/security/security-middleware.test.ts` | 3 | PASS; query clean redirect, CSRF, source headers |
| Security `tests/security/staff-authorization.test.ts` | 2 | PASS; permission escalation, tenant filter |
| E2E `tests/e2e/public-and-access.spec.ts` | 2 | NOT EXECUTED; server could not bind port 3000 |

No dedicated API contract matrix, accessibility, visual-regression, worker, live SMS, malware, multi-tenant real DB full suite, or UI role matrix test files were found. Some test names expand with `test.each`, explaining higher Vitest counts than declarations.

## 36. Actual Test Execution

| Command | Result / exit | Evidence |
|---|---|---|
| `npm install` | NOT RUN | Audit-only instruction prohibits dependency/workspace mutation; `node_modules` already exists. |
| `npm run lint` | PASS / 0 | `eslint .` |
| `npm run typecheck` | PASS / 0 | `tsc --noEmit` |
| `npm test` | FAIL / 1 | 17 files passed, 2 integration suites failed setup; 59 passed, 7 skipped; missing `TEST_MONGODB_URI`. |
| `npm run test:unit` | PASS / 0 | 8 files, 21 tests passed. |
| `npm run test:integration` | FAIL / 1 | 2 suites could not open DB; `TEST_MONGODB_URI` required; seven test cases skipped. Environment blocker, not demonstrated feature failure. |
| `npm run test:e2e` | FAIL / 1 | Playwright `webServer` failed with `EADDRINUSE :::3000`; no test executed. Repeated once; same error. |
| `npm run test:security` | PASS / 0 | 9 files, 38 tests passed. |
| `npm run build` | PASS / 0 | Next 15.5.25 compiled and generated 55 pages/routes. Warning: Node `crypto` import unsupported in Edge Runtime through middleware import trace. |
| `docker version` | NOT RUN / command unavailable | `docker` not recognized; environment blocker. |
| Browser runtime | NOT VERIFIED | Browser skill bootstrap failed Windows `CreateProcessAsUserW` error 5 (access denied). |

## 37. Browser Audit

Browser-client runtime could not start because its kernel process was denied by Windows sandbox (`CreateProcessAsUserW failed: 5`). Playwright E2E was separately attempted but its web server could not bind port 3000. An HTTP probe to localhost timed out. Landing, login, register, dashboard, patient/profile, appointment, EMR, prescriptions, finance, staff, onboarding and admin visual, console, network, hydration, keyboard, RTL and responsive behavior are all **NOT VERIFIED**. No screenshots or browser success are claimed.

## 38. UI/UX Audit

Evidence from source only: Persian text/root RTL, shared public/dashboard shells, reusable buttons/loading/empty/error/denied state components, responsive utility classes, form labels and status regions exist. Core patient/appointment/EMR/finance/staff/onboarding/admin components exist and call APIs. Public features/blog/contact remain heading-only. Chart visuals, FAQ, admin areas listed in Section 19, and full scheduling calendar modes are missing. Prescription surface is embedded-EMR display rather than a standalone prescription module. UI strings in terminal source display mojibake due shell encoding; source file encoding/render was not browser-verified, so actual user-facing Persian rendering status is NOT VERIFIED. State components do not prove all routes use each state. Visual hierarchy, spacing, mobile menu, modals, contrast and accessibility were not inspected live.

## 39. Responsive Audit

| Width | Status | Evidence |
|---:|---|---|
| 1440px | NOT VERIFIED | No browser/viewport run |
| 1024px | NOT VERIFIED | No browser/viewport run |
| 768px | NOT VERIFIED | No browser/viewport run |
| 390px | NOT VERIFIED | No browser/viewport run |

Responsive Tailwind classes/mobile nav exist in source but do not establish layout correctness at any target width.

## 40. Accessibility Audit

**PARTIAL source evidence:** semantic headings/forms/labels, some `aria-label`, `aria-live`-style status roles, mobile menu controls, `aria-current`, and accessible button labels occur. No axe/ARIA test, keyboard walkthrough, screen-reader test, focus trapping/restoration review, contrast audit, reduced-motion review, form error association audit, or browser check was executed. Accessibility status is NOT VERIFIED, with source affordances PARTIAL.

## 41. Code Quality Audit

`npm run lint` and `npm run typecheck` pass. Static search found `any` casts in onboarding/timeline handlers and `as any` in test request helper; type assertions also appear around Mongoose aggregate data. Several UI components are large/dense single files (appointment, patient, onboarding, finance, prescription); some finance/prescription JSX is compressed into very long lines. Business logic exists in route handlers and client components rather than a uniform service/repository layer. Shared HTTP/CSRF logic is duplicated across UI components. No source TODO/FIXME, `console.log`, or commented-out implementation was found in searched source; worker uses console error/info intentionally. Empty catches/ignored promises and dead-code usage were not exhaustively proven. No static security/dependency scan was run. Generated `tsconfig.tsbuildinfo`, `.next`, `test-results`, `debug.txt` require cleanup/ignore policy review; no Git metadata to check tracking.

## 42. Documentation Audit

| File | Exists | Accuracy / gaps |
|---|---|---|
| `docs/01-ARCHITECTURE.md` | Yes | Design documentation; runtime architecture/build is monolithic Next. Actual deployment not proven. |
| `docs/02-TENANCY.md` | Yes | Tenant design; real Mongo boundary suite unexecuted. |
| `docs/03-AUTH-RBAC.md` | Yes | Role/auth descriptions need compare to actual six-role map and absent email/MFA. |
| `docs/04-DATABASE.md` | Yes | Model outline; lacks executed migration/index/restore evidence. |
| `docs/05-API.md` | Yes | Contracts; route inventory and behavioral tests incomplete. |
| `docs/06-APPOINTMENT-ENGINE.md` | Yes | Slot/index design; concurrency claim remains unverified. |
| `docs/07-EMR-TIMELINE.md` | Yes | Must state unsupported history/follow-up/standalone prescription elements. |
| `docs/08-FINANCE-SUBSCRIPTIONS.md` | Yes | Must distinguish cash record/confirmation from unavailable online gateway. |
| `docs/09-SMS-QUEUE.md` | Yes | Must state provider delivery/webhook middleware issue and worker not run. |
| `docs/10-SECURITY-HARDENING.md` | Yes | Configuration claims are not runtime verification; Edge warning material. |
| `docs/11-TESTING-QA.md` | Yes | Some lines describe mocked DB/MongoMock despite current skipped integration runs; refresh commands/results. |
| `docs/12-DEPLOYMENT-DEVOPS.md` | Yes | Documented config only; Docker unavailable and no deployment/backup proof. |
| `docs/13-PERSIAN-RTL.md` | Yes | Source supports RTL/Jalali utilities; visual/font/calendar behavior not verified. |
| `docs/14-OPERATIONAL-RUNBOOK.md` | Yes | Operational instructions are not proof of actual monitoring/restore. |
| `docs/final-gap-report.md` | Yes | Older UI status says multiple core screens are placeholders; now stale versus present client components. |
| `docs/final-remediation-baseline.md` | Yes | Historical baseline; verify against current source before use. |
| `docs/ui-final-gap-report.md` | Yes | Explicitly stale for EMR/prescription/finance/admin pages that now have components. |
| `docs/ui-final-report.md` | Yes | Partially stale; public incomplete statements still align. |
| `docs/ui-implementation-baseline.md` | Yes | Stale: describes most dashboard modules as placeholders. |

`FINAL_REPORT.md` also exists at root but was not treated as the final audit artifact. No docs claim is treated as test evidence. This report and `FINAL_BLOCKERS.md` are newly created audit outputs.

## 43. Deployment Readiness

| Concern | Evidence classification |
|---|---|
| Production environment/domain/HTTPS/reverse proxy | Documented/configurable only; no deployed environment inspected. |
| MongoDB/Redis | Compose config exists; containers not started; production auth/TLS/backups NOT VERIFIED. |
| Worker | Image and command exist; not deployed or run. |
| Storage | Local filesystem code; no Compose volume/object storage/backup. |
| Secrets | `.env` exists; actual values not inspected; CI uses a test secret; secure secret manager absent from files. |
| Firewall/network | Default Compose network; external production firewall not known. |
| Monitoring/logs | Worker JSON logs and health path only; monitoring/alerting missing. |
| Rollback/migrations | No observed release/rollback or migration automation. |
| Health checks | Mongo/Redis Compose checks and API health route source exist; runtime not run. |

Deployment status: NOT VERIFIED. Do not infer production configuration from local Compose or a successful build.

## 44. Production Readiness Matrix

| Area | Status | Evidence | Critical? | Remaining work |
|---|---|---|---|---|
| Architecture | PARTIAL | Next monolith, lint/type/build pass | No | Define operational/service boundaries if needed |
| Frontend | PARTIAL | 25 routes/components; no browser validation | No | Browser flow, public placeholders, states |
| Backend | PARTIAL | API route handlers; unit/security tests | Yes | Integration and endpoint-wide auth tests |
| Database | PARTIAL | 12 Mongoose models/indexes; no test DB run | Yes | Integration, migrations, transaction/data integrity |
| Authentication | PARTIAL | JWT/bcrypt/cookie/session version code | Yes | Runtime cookie, recovery delivery, email/MFA controls |
| Authorization | PARTIAL | role wrappers/tests | Yes | exhaustive role/API/resource-level test |
| Tenant Isolation | PARTIAL | core tenant filters + mocks | Yes | real Mongo isolation/concurrency proof and query sweep |
| Patients | PARTIAL | CRUD/model/timeline | Yes | test cascade/audit/patient access in DB/browser |
| Appointments | PARTIAL | unique slot index and conflict checks | Yes | execute real concurrency suite; add schedule features |
| EMR | PARTIAL | tenant-scoped CRUD fields | Yes | clinical integrity, assignment, audit/history |
| Prescriptions | PARTIAL | embedded medication fields only | No | dedicated lifecycle/fields if required |
| Finance | PARTIAL | invoices, cash transaction source | Yes | execute transaction tests; gateway/refund/reconciliation |
| Subscriptions | PARTIAL | limits/status APIs | Yes | billing lifecycle and atomic quotas |
| Staff | PARTIAL | CRUD/deactivate and session bump | Yes | invitation/verification and ownership rules |
| Onboarding | PARTIAL | wizard/API/import code | No | real persistence/resume/browser verification |
| Files | PARTIAL | validation/private local stream | Yes | persistent encrypted storage, AV, recovery, DB/FS atomicity |
| SMS | PARTIAL | adapters/queue/worker code | Yes | real provider test, reset idempotency, callback reachability |
| Notifications | PARTIAL | tenant/user inbox and UI source | No | browser/live tests, delivery operations |
| Admin | PARTIAL | six admin pages/APIs | Yes | missing admin modules, verify metrics and permissions |
| UI/UX | PARTIAL | Persian RTL components; no browser | No | live visual/state review |
| Accessibility | NOT VERIFIED | Source labels/ARIA only | No | automated/manual audit |
| Performance | NOT VERIFIED | source query review only | No | paginate endpoints, load/profile tests |
| Worker | PARTIAL | polling/retry/shutdown source | Yes | execute, reclaim stuck jobs, monitor |
| Docker | NOT VERIFIED | Dockerfiles/Compose; no CLI | Yes | build/start/health validation, persistent file volume |
| CI/CD | PARTIAL | quality CI file, no remote run/deploy | No | observe CI; add release/deploy if in scope |
| Monitoring | MISSING | basic health/log only | Yes | metrics, error tracking, alerting |
| Backup | MISSING | no executed/provisioned backup workflow | Yes | database and file backup/restore test |
| Testing | PARTIAL | 59 passing Vitest; integration/E2E blocked | Yes | DB-backed suite and E2E on free port |
| Browser Validation | NOT VERIFIED | browser runtime denied; Playwright server bind failed | No | run browser validation in supported environment |
| Documentation | PARTIAL | 19 docs, several UI baselines stale | No | reconcile docs with current source/test results |
| Deployment | NOT VERIFIED | local config only, no deployed instance | Yes | configure and run deployment acceptance checklist |

## 45. Critical Blocker List

### P0 — Must Fix Before Release

- **No P0 confirmed cross-tenant data disclosure was reproduced in this audit.** This is not a positive assurance; real MongoDB isolation tests were not executed.
- **Medical-file persistence/durability is not established:** Compose has no upload volume; container replacement can lose medical files. A backup/recovery plan is absent.

### P1 — Must Fix Before Production

- Middleware Edge compatibility warning: middleware imports `lib/security.ts`, which imports Node `crypto`; Next build warns this module is unsupported in Edge runtime. Verify and remove incompatibility before relying on middleware controls.
- Provider webhooks are inaccessible to unauthenticated external callers: `/api/webhooks/*` is not in middleware public allowlist although route uses HMAC validation.
- Forgot-password SMS idempotency reuses one key per user; `$setOnInsert` can prevent subsequent recovery messages from being queued.
- Integration tests for tenant isolation, appointment races, payment concurrency, rollback and cross-tenant finance do not execute without test MongoDB.
- In-process rate limiting is not distributed; trusted-proxy IP normalization is not demonstrated, permitting bypass across replicas or forged forwarded-IP values.
- Count-then-write quotas are raceable; concurrent patient/staff/storage/SMS/import writes can exceed plan limit.
- Appointment/invoice/payment/staff/EMR/timeline reads include unbounded patterns, exposing resource exhaustion as data grows.
- Registration creates tenant and user in separate writes; user creation failure can leave an orphan tenant.
- Invoice creation can persist before optional subscription association fails; transaction/rollback not used for the combined operation.
- File storage has no durable shared volume/backups and no malware scanning; medical-document recovery/integrity controls absent.

### P2 — Important

- MFA/email verification, invitation workflow, broad audit coverage and resource-specific clinician authorization are absent or incomplete.
- Payment gateway, refunds/receipts, subscription billing/renewal lifecycle and operational SMS webhook/delivery reconciliation are not implemented/verified.
- Public features/blog/contact/FAQ and several admin sections are missing/incomplete; docs describing UI are stale.
- User/session cookie `secure` flag defaults false unless deployment explicitly sets it; production env validation does not enforce true.
- Audit fallback actor uses fabricated ObjectId for unauthenticated/unknown actor events; some financial/patient mutations lack audit entries.
- No malware scanning, signed URLs/object storage, or file backup/restore; filesystem deletion and metadata update are not atomic.

### P3 — Future

- Add real responsive/accessibility/visual QA, load profiling, centralized structured logging/metrics/alerts, lifecycle documentation, and index/migration review.
- Remove unused dependencies and generated/temp artifacts after confirming Git tracking and build policy.

## 46. Final Project Scorecard

| Dimension | Status | Basis |
|---|---|---|
| Architecture | PARTIAL | Buildable monolithic architecture; runtime/deployment gaps |
| Backend | PARTIAL | Routes and validation exist; DB integrations unexecuted |
| Frontend | PARTIAL | Core UI source exists; many pages incomplete and browser blocked |
| UI/UX | PARTIAL | RTL source evidence; no live visual checks |
| Security | PARTIAL | Targeted suites pass; Edge warning, real isolation/runtime controls unverified |
| Testing | PARTIAL | Unit/security/lint/type/build pass; integration/E2E blocked |
| Infrastructure | PARTIAL | Docker config source exists; Docker unavailable; storage durability gap |
| Deployment | NOT VERIFIED | No deployment was inspected or performed |
| Production Readiness | FAIL | Multiple unresolved P1 risks and missing runtime/DB/browser evidence |

## 47. Final Audit Report Files

This report is `FINAL_FULL_SYSTEM_AUDIT.md`. The prioritized blocker register is `FINAL_BLOCKERS.md`. No application code, configuration, or architecture was changed in the audit phase.

## 48. Absolute Audit Rule

This report records only observed source and executed checks. PASS is used only for commands/tests that returned success; NOT VERIFIED is used for behavior without runtime evidence. The audit stops here; remediation is not part of this phase.
## 49. Later Verification Addendum — 2026-09-27

This document is a historical audit snapshot. Subsequent remediation changed the test replica-set host mapping and CI MongoDB URIs to port `27017`; the correction has not been exercised because Docker is unavailable locally and no remote CI run was available. Current verified checks are recorded in `FINAL_REPORT.md` and `FINAL_PRODUCTION_READINESS_REPORT.md`. The latest integration attempt still failed before test execution because the MongoDB binary download returned `EACCES`; do not interpret the existing integration test definitions as execution evidence.

## 50. CSP and Production Browser Follow-up — 2026-09-27

Browser E2E exposed that the earlier `script-src 'self'` blocked Next.js hydration. Middleware now forwards a request-scoped nonce and matching CSP; page rendering is dynamic to attach that nonce to bootstrap scripts. Development-only `unsafe-eval` is not enabled in production. Production standalone browser tests passed 3/3, including form mismatch/no-URL-leak and registration-page overflow checks at 1440/1024/768/390px. This verifies only the covered public interactions, not authenticated clinic workflows. The latest full Vitest run remains blocked at real-Mongo setup (`EACCES`; 74 passed, 15 skipped, 4 integration suites failed to initialize). Dynamic SSR’s operational impact and all other listed blockers remain subject to review.

## 51. Audit Actor Attribution Follow-up — 2026-09-27

Anonymous failed-login attempts no longer receive a fabricated ObjectId. Audit events now allow an absent `actorUserId` and persist explicit `actorType` values; authenticated actors retain their real user id. Two unit tests cover anonymous/user attribution. Latest `npm test` reports 76 passed, 15 real-Mongo tests skipped, and four integration suites unable to initialize due to MongoDB download `EACCES`. Comprehensive audit coverage, historic records, and DB-backed verification remain outstanding.

## 52. Invoice Transaction Follow-up — 2026-09-27

Invoice creation now transactionally validates tenant-owned references, inserts the invoice, associates it to a tenant-scoped subscription, and records its audit event. Two real-Mongo tests cover commit and cross-tenant/missing-subscription rollback. They remain unexecuted: the latest full test run reports 76 passed, 17 skipped, and five integration suites unable to initialize due to MongoDB download `EACCES`. Latest build and production smoke E2E passed; financial integrity is still not verified.
