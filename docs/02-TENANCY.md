# 02 - Tenant Isolation

## Tenant Identity
Tenant is resolved from subdomain slug and reinforced by JWT session payload.

## Enforcement
- Every query/filter uses `tenantId` from validated request context.
- Middleware injects tenant headers into request context for all protected routes.
- API handlers call `enforceTenantQuery(...)` before DB operations.

## IDOR / BOLA Mitigation
- IDOR attempts fail because IDs are always filtered by authenticated tenant.
- Super-admin routes are explicitly checked for role before cross-tenant operations.
