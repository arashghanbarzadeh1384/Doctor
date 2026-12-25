# 03 - Authentication and RBAC

## Authentication
- JWT stored in `HttpOnly`, `SameSite=Strict` cookie; `Secure` is forced on whenever `NODE_ENV=production`, even if the development environment flag is false.
- Session contains `userId`, `tenantId`, `role`, and permissions.
- CSRF token is issued as cookie and must accompany mutating requests.

## Roles
`SUPER_ADMIN`, `DOCTOR`, `CLINIC_OWNER`, `RECEPTIONIST`, `ACCOUNTANT`, `PATIENT`.

## Permissions
Handlers gate actions via permission checks and role defaults.

Examples:
- `patient:write` required for patient creation/update/delete.
- `appointment:write` required for scheduling/modifying appointments.
- `finance:write` required for invoices/subscriptions.
