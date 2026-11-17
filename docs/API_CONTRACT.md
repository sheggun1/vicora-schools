# VICORA School — API Contract (Draft)

Source-level contract only; no endpoint is deployed. Public routes accept no privileged identity or tenant fields.

## Public
- `applications.submit`: validated school application.
- `activation.redeem`: activationKey, registered contact email, administratorName and password (14–256 chars). Consumes a valid unexpired key once, creates the first school administrator and activates school/subscription.

## Authentication
- `auth.login`: email/password. Server determines platform Super Admin versus school administrator from registered identities; never accept a role or school ID from the client.
- `auth.me`, `auth.logout`: require sessionToken. Sessions are opaque, hashed at rest, eight-hour and revocable.

## School administrator
- `school.context`: sessionToken only; returns the school bound to the validated session. Client-supplied school ID is not accepted.

## Platform Super Admin
- `platform.applications.list`, `platform.applications.review`, `platform.schools`: require a validated SUPER_ADMIN session.

## Security behavior
- Passwords use salted PBKDF2-HMAC-SHA256 verifiers; never plaintext.
- Activation key is hashed at rest, single-use and expires after 72 hours.
- School admin activation email must match the approved school's registered contact email.
- Tenant identity is derived from the server-side session.
- 401 invalid/expired/revoked session; 403 forbidden; 404 not found; 409 lifecycle conflict; 422 validation; 429 rate limited.
- Never return password verifiers, session hashes, activation hashes or internal storage references.

## Deferred
School operational database provisioning, Drive storage, additional staff roles, password reset, email delivery, feature assignment mutation and billing are not implemented. No attendance feature, route, schema or permission is included.
