# UI Final Report

Date: 2026-09-27

## UI/UX STATUS: PARTIAL

This phase improved real, tenant-scoped workflows but is not complete. No
browser, responsive, console or network result is claimed because the supported
browser-control runtime remains blocked in this environment.

| Area | Status | Evidence |
| --- | --- | --- |
| Public Pages | PARTIAL | Landing and pricing use the shared RTL shell and real plan configuration; features, blog and contact remain placeholders. |
| Authentication | PARTIAL | Login, registration and password-reset forms call real APIs; no browser flow has run. |
| Dashboard | PARTIAL | `GET /api/v1/dashboard/metrics` now calculates tenant-scoped bounded counts, appointment trends and confirmed-payment revenue in MongoDB. Charts remain absent. |
| Patients | PARTIAL | Tenant-scoped list/search/pagination/create are live, and rows open the real profile route. Shared DataTable is still absent. |
| Patient Profile | PARTIAL | `/dashboard/patients/[id]` reads a real tenant-scoped profile with contact, emergency contact and persisted medical-history fields. Editing UI is not yet available. |
| Timeline | PARTIAL | Real registration, appointment, visit, diagnosis, prescription, payment and file-upload events are aggregated with stored timestamps. No separate follow-up or note-event model exists. |
| Appointments | PARTIAL | List/create/cancel are live. Creation now uses tenant-scoped server search, 300ms debounce, 20-row pagination and keyboard navigation. Rescheduling and Jalali picker remain absent. |
| EMR | PARTIAL | `/dashboard/emr` now has real tenant-scoped patient search, record history, create/edit flows, diagnosis, supported vitals and EMR prescription fields. Browser and dedicated UI tests remain pending. |
| Prescriptions | PARTIAL | `/dashboard/prescriptions` searches tenant-scoped patients, lists persisted EMR prescriptions, edits the owning EMR record and offers RTL print output. Standalone prescriptions, duration/instructions and PDF export are not modeled. |
| Finance | PARTIAL | `/dashboard/finance` lists tenant-scoped invoices/payments, filters invoice status, calculates only displayed outstanding balances, creates payments and confirms cash payments through real APIs. Unsupported finance operations are not simulated. |
| Files | PARTIAL | Profile lists real active files and uses the authenticated download endpoint. Upload, drag/drop, retry and delete UI remain absent. |
| Staff | PARTIAL | Existing staff management uses real APIs; it has not received shared DataTable/toast integration. |
| Onboarding | PARTIAL | Seven-step resumable wizard, server-verified completion and real CSV import are connected to onboarding, staff and patient APIs. Browser flow and dedicated import tests remain unverified. |
| Notifications | PARTIAL | Dashboard bell shows real per-user in-app notifications, unread count, timestamps and secure read updates; assigned doctors receive an appointment-created notification. |
| Admin | PARTIAL | Super-admin guard and real tenant, subscription, audit-log, MRR, ARR and churn views are implemented. User/plan/payment/revenue/security/system/settings routes remain unavailable or incomplete. |
| RTL | PARTIAL | RTL defaults, Persian locale formatting and real Persian copy exist on new work; interactive browser audit is pending. |
| Responsive | PARTIAL | Responsive layout classes exist, but 1440/1024/768/390px browser validation is blocked. |
| Accessibility | PARTIAL | Semantic lists, labels, dialog primitives, live text and combobox keyboard navigation are present in touched UI; full keyboard/contrast audit is pending. |
| Browser Validation | FAIL | Windows denied creation of the supported browser-control runtime. No screenshots or browser result exists. |
| Console Audit | FAIL | Cannot inspect without browser execution. |
| Network Audit | FAIL | Cannot inspect without browser execution. |

## API additions in this phase

- `GET /api/v1/dashboard/metrics`: role-aware, tenant-filtered, bounded
  patient/appointment/finance aggregates; it avoids loading collections into
  the browser.
- `GET /api/v1/appointments/options`: returns active doctors plus a
  tenant-scoped, query-required, paginated patient result. It no longer returns
  the previous fixed list of 100 patients.
- `GET /api/v1/patients/[id]/timeline`: returns an authorized patient profile,
  bounded related records and a timestamped timeline. Finance and EMR/file
  data are omitted for roles without their respective permissions.

## EMR

- **Route and components:** `/dashboard/emr` renders `EmrWorkspace`, with
  patient context, debounced API search, appointment selection, record history,
  supported clinical fields and mutation feedback.
- **API and security:** Uses existing authenticated EMR and patient APIs. The
  appointment list now accepts a tenant-filtered `patientId` filter; the client
  never submits a tenant identifier.
- **Permissions and isolation:** UI exposes the workspace only to owner/doctor
  roles, while the API remains the enforcement point for `emr:write` and tenant
  filters.
- **States:** Loading, patient selection, empty history, validation through
  native form constraints plus server validation, saving, success, error and
  permission-denied states are implemented.
- **Known limitations:** The current model has no clinical-notes, follow-up,
  persisted attachment-link, prescription-duration or prescription-instruction
  fields. The UI intentionally does not invent them. No browser validation or
  dedicated EMR UI test suite has run yet, so this area remains `PARTIAL`.

## Prescription

- **Route and API:** `/dashboard/prescriptions` reads only persisted
  prescription arrays from the existing patient-scoped EMR API and saves edits
  through `PUT /api/v1/emr/[id]`.
- **Tenant isolation and permissions:** Patient search and EMR retrieval remain
  server-authenticated and tenant-filtered; the workspace is visible only to
  owner/doctor roles, while API authorization remains authoritative.
- **Print:** The page provides a RTL print view containing the selected real
  patient and prescription record. It does not claim PDF export.
- **Known limitations:** The data model has no standalone prescription entity,
  duration, instructions, doctor name on the record, or independent creation
  flow. The UI directs clinicians to EMR for initial prescription creation and
  does not fabricate those absent fields. Browser/responsive validation and
  dedicated prescription UI tests have not run, so this area remains `PARTIAL`.

## Finance

- **Route and API:** `/dashboard/finance` uses the existing invoice list,
  payment list, payment creation and cash-confirmation APIs. No client tenant
  identifier is supplied.
- **Permissions and isolation:** The workspace is exposed to owner/accountant
  roles, while `finance:write`, authentication and tenant filters remain
  enforced server-side.
- **Implemented states:** Loading, empty, error, permission-denied, saving and
  success feedback are present for the supported operations.
- **Known limitations:** Current APIs do not provide refund mutations, discount
  mutations, a ledger list, server-side report filters/pagination, patient
  labels, or chart data. These capabilities are deliberately not represented
  as completed UI features. Browser validation and dedicated finance UI tests
  are pending, so this area remains `PARTIAL`.

## Onboarding

- **Route and components:** `/dashboard/onboarding` renders a seven-step
  wizard for clinic profile, working hours, staff, services, SMS, patient CSV
  import and final verification. Progress and saved values resume from tenant
  onboarding state after refresh.
- **APIs:** Uses `GET/PATCH /api/v1/onboarding`, `GET /api/v1/staff`, and
  `POST /api/v1/onboarding/import`. Import validates CSV rows on the server,
  skips existing and in-file duplicate national IDs, reports rejected row
  numbers, enforces the patient-import plan feature and patient quota, and
  persists import counts.
- **Security:** Routes require `onboarding:manage`, resolve tenant from the
  authenticated context, apply tenant-scoped patient checks and write audit
  events. Final completion checks saved profile, enabled working hours, an
  active doctor, services, SMS setup and completed prior steps server-side.
- **Known limitations:** CSV import accepts up to 500 rows / 2 MB. Required
  headers are `nationalId`, `firstName`, `lastName`, and `phone`; optional
  `birthDate` must parse as a Gregorian/ISO date. Import is disabled for plans
  without the `patientImport` feature. Browser/responsive validation and
  dedicated onboarding/import tests are pending, so status remains `PARTIAL`.

## Notifications

- **UI and endpoints:** Dashboard bell polls the authenticated inbox, shows
  unread count and Jalali timestamps, and links to the appointment list.
  `GET /api/v1/notifications` returns a bounded list;
  `PATCH /api/v1/notifications/[id]` marks a notification as read.
- **Data source:** Appointment creation writes an idempotent in-app notice for
  the assigned doctor. Notification delivery is best-effort and does not
  change the outcome of a successfully-created appointment.
- **Security:** Inbox and read updates filter by authenticated tenant and user,
  and only include `IN_APP` records. Links are limited to dashboard paths;
  CSRF protection applies to the state-changing request.
- **Validation:** Two security tests assert tenant/user scoping for inbox and
  read operations. Browser validation has not run; status remains `PARTIAL`.

## Admin

- **Access control:** The `/admin/*` layout now applies a client-side
  `SUPER_ADMIN` guard, and every data request remains protected by the existing
  server-side `withSuperAdmin` API checks.
- **Tenant management:** `/admin/tenants` supports bounded pagination, status
  filtering, tenant creation, plan changes and confirmed suspend/reactivate
  actions through the real tenant API.
- **Subscriptions and audit:** `/admin/subscriptions` lists real records with
  tenant filtering and validated status updates. `/admin/audit-logs` supports
  paginated action/tenant filters. API pagination is bounded and subscription
  status updates are schema-validated.
- **Metrics:** `/admin/mrr`, `/admin/arr` and `/admin/churn` display values from
  their existing aggregation APIs; they do not use static metric values.
- **Known limitations:** Admin users, plans, payments, revenue reports,
  security, notifications, SMS, system and settings screens do not have
  complete API/UI workflows. Browser validation and admin-specific tests have
  not run, so overall admin status remains `PARTIAL`.

## Validation this phase

| Gate | Result | Evidence |
| --- | --- | --- |
| Lint | PASS | `npm run lint` completed successfully. |
| Unit tests | PASS | `npm run test:unit`: 8 files, 21 tests passed, including CSV quoting, line breaks and malformed-quote handling. |
| Security tests | PASS | `npm run test:security`: 9 files, 37 tests passed, including notification tenant/user scope. |
| Typecheck | PASS | `npm run typecheck` completed successfully after onboarding and CSV import changes. |
| Production build | PASS | `npm run build` completed with exit code 0 and generated 55 application routes/pages. |
| E2E | FAIL | Not executed in this phase because supported browser control is blocked. |

## Remaining blockers

- Complete admin user/plan/payment/security/system/settings workflows when
  supported by secure APIs and persisted models.
- Add reusable Jalali picker, DataTable, toast and chart components, then use
  them across every operational and admin screen.
- Add file upload/delete UI and public features/blog/contact workflows.
- Add browser-capable CI E2E coverage and complete visual, accessibility,
  console and network audits before any `PASS` claim for those areas.
