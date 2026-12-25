# 14 - Operational Runbook

## Daily operations
- rotate logs, check `/api/health`, queue lag, error rate, login failure spikes.
- review `AuditLog` for auth failures per tenant.

## Incident playbook
- **High 401/403 spikes**: check JWT expiry/secret rotation and middleware config.
- **tenant data leak suspicion**: freeze writes, confirm tenant filters in query layer, run cross-tenant scan.
- **SMS backlog growth**: run queue worker manually (`runQueueBatch`), inspect provider secrets and callback logs.
- **payment/webhook mismatch**: validate provider secret and event-id idempotency table.

## Escalation
- severity-1: security leak / data exposure ? immediate platform hold and incident channel.
- severity-2: major feature unavailable ? notify tenant admins + on-call engineer.
- severity-3: minor validation bug ? fix in next patch release.

## Runbook for tenant onboarding/offboarding
- Onboard: create tenant, owner user, bootstrap role permissions.
- Offboard: disable users, run audit export, revoke sessions via `sessionVersion`, delete pending queue messages.

## DR and backup
- Back up MongoDB and the `clinic-uploads` named volume independently to encrypted off-host storage. Compose does not run or verify these backups.
- Restore to new isolated database and uploads-volume names first; do not overwrite the live volume during an unverified recovery.
- Validate a synthetic tenant, patient/EMR metadata, and corresponding private file bytes and hashes before routing production traffic.
- Record restore point, elapsed recovery time, and missing/orphan file count. No restore drill is currently verified.
- Do not run `docker compose down -v` against production; it removes named volumes.
- Verify CSRF/auth/security checks before opening production traffic.
