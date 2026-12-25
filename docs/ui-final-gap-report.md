# UI Final Gap Report

Date: 2026-09-20

## Scope and method

This is an implementation audit of the current route tree and reusable UI
components. A route is marked `COMPLETE` only when its required product
workflow is implemented against a real API; browser validation is tracked
separately and has not been inferred from source review.

## Current routes

| Route | Status | Evidence and remaining gap |
| --- | --- | --- |
| `/` | PARTIAL | Uses the RTL public shell and real product content, but responsive/browser validation is pending. |
| `/landing` | PARTIAL | Uses the same product landing experience without invented metrics; visual validation is pending. |
| `/pricing` | PARTIAL | Reads plan limits from application configuration; commercial prices are intentionally not fabricated. |
| `/features` | PLACEHOLDER | Heading-only public route. |
| `/blog` | PLACEHOLDER | Heading-only public route; no real article source or empty state. |
| `/contact` | PLACEHOLDER | Heading-only public route; no submission workflow. |
| `/login` | PARTIAL | Real login request, validation and loading/error states; authenticated browser flow is unverified. |
| `/register` | PARTIAL | Real registration request and password confirmation; authenticated browser flow is unverified. |
| `/forgot-password` | PARTIAL | Connected to the real password-reset request route; browser validation is pending. |
| `/reset-password` | PARTIAL | Connected to the real password-reset route; browser validation is pending. |
| `/dashboard` | PARTIAL | Shows API-backed counts, but the browser currently fetches broad lists for some aggregates. A bounded metrics endpoint is required. |
| `/dashboard/patients` | PARTIAL | Tenant-scoped search, pagination and creation work through the patient API; profile, editing and shared table adoption are absent. |
| `/dashboard/patients/[id]` | MISSING | No patient profile, tabs or integrated medical timeline route exists. |
| `/dashboard/appointments` | PARTIAL | Real list, create and cancellation operations exist; patient options are capped and no server-side combobox or rescheduling UI exists. |
| `/dashboard/emr` | PLACEHOLDER | Static description only; no record-selection, create, edit, attachment or prescription workflow. |
| `/dashboard/prescriptions` | PLACEHOLDER | Static description only; no list, editor, printing or delete workflow. |
| `/dashboard/finance` | PLACEHOLDER | Static description only; no invoices, payments, ledger, reports or charts interface. |
| `/dashboard/settings` | PARTIAL | Staff management is connected to real APIs; broader clinic settings and onboarding entry points are absent. |
| `/admin/tenants` | PLACEHOLDER | Heading-only route despite an API route existing. |
| `/admin/subscriptions` | PLACEHOLDER | Heading-only route despite an API route existing. |
| `/admin/arr` | PLACEHOLDER | Heading-only route. |
| `/admin/churn` | PLACEHOLDER | Heading-only route. |
| `/admin/mrr` | PLACEHOLDER | Heading-only route. |
| `/admin/audit-logs` | PLACEHOLDER | Heading-only route despite an API route existing. |
| `/admin` | MISSING | No administrative overview route. |
| `/admin/users` | MISSING | No route or corresponding UI. |
| `/admin/plans` | MISSING | No route or corresponding UI. |
| `/admin/payments` | MISSING | No route or corresponding UI. |
| `/admin/revenue` | MISSING | No route or corresponding UI. |
| `/admin/security` | MISSING | No route or corresponding UI. |
| `/admin/notifications` | MISSING | No route or corresponding UI. |
| `/admin/sms` | MISSING | No route or corresponding UI. |
| `/admin/system` | MISSING | No route or corresponding UI. |
| `/admin/settings` | MISSING | No route or corresponding UI. |

## Shared capabilities

| Capability | Status | Evidence and remaining gap |
| --- | --- | --- |
| Tenant-aware dashboard shell | PARTIAL | Permission-aware navigation, responsive drawer and real logout are implemented; browser verification is pending. |
| RTL / Persian formatting | PARTIAL | RTL defaults and Persian date/number formatting are in place; all interactive components still need browser review. |
| Loading, empty, error, denied states | PARTIAL | Reusable state components exist and are used in core lists; placeholder routes have no operational states. |
| Reusable data table | MISSING | Patient and appointment tables are separately implemented. |
| Toast feedback | MISSING | Mutations show inline feedback only. |
| Jalali date picker | MISSING | Native Gregorian date inputs remain. |
| Charts | MISSING | No chart component or chart dependency is present. |
| Notification center | MISSING | No notification UI or icon exists. |
| Medical file management | MISSING | Secure file APIs exist, but no upload/list/download/delete UI exists. |
| Seven-step onboarding | MISSING | API exists, but no user-facing progression or patient-import UI exists. |
| Patient timeline | MISSING | No aggregated, tenant-scoped timeline API or UI exists. |
| Printable prescription | MISSING | No prescription UI or print view exists. |
| Browser / responsive / a11y audit | BLOCKED | Browser-control kernel could not start on this Windows environment because access was denied. No screenshots, console or network results exist. |

## Prioritized implementation order

1. Replace unbounded dashboard aggregation and the capped appointment patient list with tenant-scoped bounded APIs.
2. Add the patient profile and timeline data contract, then its operational UI.
3. Replace EMR, prescription, finance and file placeholders using existing APIs and only the smallest necessary secure API additions.
4. Add onboarding, notifications, shared table/toast/Jalali/chart primitives, then public and admin product screens.
5. Run automated checks and attempt browser validation again; retain blocked status unless the browser actually runs.
