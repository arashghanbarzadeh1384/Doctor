# Purchase Request and Panel Provisioning

## Applicant flow

1. The applicant selects a plan on `/pricing` and fills in the clinic, physician, contact, location, and billing-cycle details on `/register`.
2. Submitting the form creates a `PENDING` purchase request only. It does not create a tenant or user, set a password, issue a session, or allow login.
3. The applicant receives an on-screen confirmation explaining that access is unavailable until the platform administrator issues credentials.

## Super-admin flow

1. Sign in at `/admin/login` and open **درخواست‌های خرید** (`/admin/purchase-requests`).
2. Review the applicant details and selected plan/cycle.
3. Enter a unique panel ID (the tenant slug), an initial password of at least 12 characters, and the agreed subscription amount in IRR.
4. Choose **ساخت پنل و صدور دسترسی**. A MongoDB transaction creates the tenant, doctor/clinic-owner account, active subscription, request status, and audit record together.
5. The panel ID, applicant email, and initial password are returned once for delivery. The password is hashed before storage and is not persisted in the purchase request. The response is marked `no-store`; the UI only holds the issued secret until closed or refreshed.
6. Deliver the credentials through a secure channel. The applicant signs in with panel ID, email, and initial password, then can change their own password under dashboard settings. Changing it revokes previous sessions and requires signing in again.

## Access and safeguards

- Only authenticated `SUPER_ADMIN` accounts can list or provision purchase requests.
- Provisioning validates the panel ID and password on the server and checks the request is still pending; duplicate requests and tenant IDs are rejected.
- The self-service password endpoint derives the account ID from the authenticated session, requires the current password, and does not accept a target user ID.
- Suspended tenants cannot sign in.
- The public request endpoint is rate-limited and never accepts a password or panel ID.

## Operational note

The plan catalog currently describes contract-based pricing. The administrator enters the agreed amount while provisioning; this flow does not collect or verify online payment.
