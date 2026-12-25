# 04 - Database Model

## Collections
- `Tenant`, `User`, `Patient`, `Appointment`, `EMR`, `Subscription`, `Invoice`, `AuditLog`, `Notification`.

## Tenant Strategy
Each document stores `tenantId` and all repository methods enforce tenant filtering.

## Indexes
- `Tenant.slug` unique.
- `User.email + tenantId`, `User.phone + tenantId` unique.
- `Patient.nationalId + tenantId` unique.
- `Appointment` compound index on `(tenantId, doctorId, date, startTime, endTime)` for schedule scans.

## Plan Quotas
Patient creation, staff creation, patient import, medical-file metadata, and
monthly SMS enqueue check current usage and write a tenant quota revision in
the same MongoDB transaction as their database resource. The shared tenant
document serializes concurrent quota-bearing writes; transaction retries
re-read usage before accepting another resource. These paths require a replica
set. Medical-file bytes are written to the filesystem outside the MongoDB
transaction and removed on database failure; crash-time orphan recovery is not
verified. `quotaRevision` is a contention marker, not a usage counter; existing
resource counts remain the source of truth.
