# UI Implementation Baseline

Date: 2026-09-20

## Scope reviewed

Reviewed App Router pages/layouts, providers, Tailwind configuration, the tenant
session context, current API routes and the existing staff-management client
screen. This is a baseline, not evidence that an endpoint is browser-validated.

## Existing routes and state

| Area | Existing route(s) | Current UI state | Real API connection |
| --- | --- | --- | --- |
| Root/public | `/`, `/landing`, `/pricing`, `/features`, `/blog`, `/contact` | Root, landing and pricing are minimal static content; several public pages are three-line placeholders. | No public data API used. |
| Authentication | `/login`, `/register`, `/forgot-password`, `/reset-password` | Server-posted forms, several corrupted Persian strings, no client validation/loading/error/success UX. | Form actions reach real auth routes. |
| Dashboard shell | `/dashboard/*` | No `/dashboard` index route; layout is a bare centered main element. No sidebar, navigation, topbar, breadcrumbs or responsive mobile navigation. | Tenant provider requests `/api/auth/me`. |
| Patients | `/dashboard/patients` | Placeholder text only. | No UI connection; APIs support list/create/update/delete. |
| Appointments | `/dashboard/appointments` | Placeholder text only. | No UI connection; APIs support list/create/update. |
| EMR | `/dashboard/emr`, `/dashboard/prescriptions` | Placeholder text only. | No UI connection; EMR APIs exist but require existing patient, doctor and appointment IDs. |
| Finance | `/dashboard/finance` | Placeholder text only. | No UI connection; invoice/payment/subscription APIs exist. |
| Settings/team | `/dashboard/settings` | Functional staff form/list in Persian, with loading/empty/error/success states. | Uses `/api/auth/me` and `/api/v1/staff`. |
| Admin | `/admin/{tenants,subscriptions,audit-logs,mrr,arr,churn}` | All pages are minimal placeholders and the layout is bare. | Admin tenant and audit APIs exist; other metrics APIs need review before UI. |

## Existing components and data layer

- There is no shared application component library under `components/`.
- TanStack Query and Radix packages are installed but not used by product pages.
- `TenantProvider` exposes user ID, tenant ID, role, loading state and refresh
  via `/api/auth/me`; it currently does not expose a permission map.
- The staff page has local fetch state; no shared API error translation, toast,
  skeleton, page header, data table, empty-state, form-control or dialog
  component exists.
- Tailwind is configured with its default theme. Global CSS only sets a system
  font stack and RTL document direction. Vazirmatn is not bundled, and there
  are no semantic color, radius, shadow or spacing tokens.

## Verified UI issues

- Numerous Persian strings are incorrectly encoded and render as mojibake or
  question marks in source pages.
- Dashboard, admin and public layouts have no navigation structure.
- There is no consistent responsive behavior beyond individual utility classes.
- Auth controls have no client-side status, accessible error summary, password
  visibility control, confirmation password or redirect-after-success behavior.
- Most product routes have no loading, empty, error, permission-denied or
  populated state because they do not fetch data.
- No browser validation, mobile validation, keyboard audit, console audit or
  screenshot capture has been performed for this UI phase.

## Backend/API inventory relevant to UI

- Auth: register, login, logout, current user, forgot/reset password.
- Tenant-scoped: patients, appointments, EMR, files, staff, onboarding,
  invoices, payments and subscriptions.
- Admin: tenants, subscriptions, audit logs, MRR, ARR and churn.
- Supporting APIs: health, SMS queue/run and provider webhooks.

Several desired screens have no adequate backend read model yet, including a
combined dashboard metrics endpoint, patient timeline/profile aggregation,
notification center, prescription-specific list/print API, invoice reports and
all requested admin routes beyond the inventory above. They must not display
invented records or metrics.

## Implementation order

1. Establish shared tokens, typography, primitives, authenticated application
   shell and permission-aware navigation.
2. Replace authentication and public entry screens with real forms and plan
   information sourced from `lib/plan-limits.ts`.
3. Build API-connected patient, appointment, EMR and finance screens with
   explicit empty/error/loading states; introduce only minimal secure APIs where
   a real UI cannot be built from existing endpoints.
4. Implement onboarding and files, then targeted admin screens.
5. Run browser, responsive, accessibility and network/console checks. Record
   factual outcomes in `docs/ui-final-report.md`.
