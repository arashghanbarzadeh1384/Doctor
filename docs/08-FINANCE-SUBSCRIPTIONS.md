# 08 - Finance & Subscriptions

## Purpose
This module provides recurring subscription and invoice accounting aligned to tenant boundaries.

- `Subscription` stores plan and period windows per tenant.
- `Invoice` stores charge records and can reference `patientId` and `appointmentId`.
- Both resources are tenant-isolated by filtering with `_id` + `tenantId`.
- Audit logs are written on create/update/delete flows.

## Entities
- `Subscription`
  - `tenantId` (required), `planId`, `amount`, `billingCycle`, `status`
  - `currentPeriodStart`, `currentPeriodEnd`
  - `invoices: []` (linked invoice IDs)
- `Invoice`
  - `tenantId`, `patientId?`, `appointmentId?`, `subscriptionId?`
  - `amount`, `currency`, `items`, `status`

## API behavior
- `POST /api/v1/finance/subscriptions`
  - validates payload with Zod
  - enforces period boundaries and numeric precision for amounts
  - links invoice list updates atomically where possible
- `PATCH /api/v1/finance/subscriptions/:id`
  - allows status and plan updates only by authenticated tenant roles
- `GET /api/v1/finance/invoices`
  - returns tenant-filtered invoices only
- `POST /api/v1/finance/invoices`
  - validates tenant ownership for patient/appointment/subscription
  - prevents mismatched relations and missing tenant joins
- `PATCH /api/v1/finance/invoices/:id`
  - updates amount/items/status with business rules only

## Security rules
- write operations require `finance:write` permission.
- all finance routes run through `withPermission` and `requireTenantContext`.
- no route performs cross-tenant updates without matching `tenantId` filter.

## Data integrity
- subscription-id linking only if invoice and subscription are in same tenant.
- subscription invoice list is normalized to avoid duplicate IDs before response.
- session-based authorization from DB user record, not token payload trust.

## Pending hardening backlog
- transaction boundaries between `Invoice.create` and `Subscription` mutation.
- ledger-style balance snapshots and reconciliation job.
- refund/chargeback API and immutable audit trails.
