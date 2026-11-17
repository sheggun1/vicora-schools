# VICORA School — API Contract (Draft)

Source-level contract only; no endpoint is deployed. Public routes accept no privileged identity or tenant fields.

## Public
- `applications.submit`: validated school application.
- `activation.redeem`: activationKey, registered contact email, administratorName and password (14–256 chars). Consumes a valid unexpired key once, creates the first school administrator and activates school/subscription.

## Authentication
- `auth.login`: email/password. Server determines platform Super Admin versus school administrator from registered identities; never accept a role or school ID from the client.
- `auth.me`, `auth.logout`: require sessionToken. Sessions are opaque, hashed at rest, eight-hour and revocable.

## School administrator
- `school.context`: sessionToken only; returns the school bound to the validated session.
- `school.features.list`: sessionToken only; returns effective features for the session's own school. Client-supplied school ID is ignored/not accepted.

## Platform Super Admin
- `platform.applications.list`, `platform.applications.review`, `platform.schools`: require validated SUPER_ADMIN session.
- `platform.features.list`: list catalogue.
- `platform.features.save`: create/update capability metadata and platform availability. AVAILABLE + platformEnabled requires a verificationEvidence reference.
- `platform.plans.list`, `platform.plans.save`: list and create/update plans.
- `platform.plans.feature.set`: assign/remove a feature entitlement for an ACTIVE plan; feature must be AVAILABLE and platform-enabled.
- `platform.school.features.list`: sessionToken + schoolId; view effective entitlement and assignment.
- `platform.school.features.set`: sessionToken, schoolId, featureId, enabled, reason, optional source/startsAt/endsAt. Source must be SUPER_ADMIN_GRANT or SUPER_ADMIN_OVERRIDE.

## Feature authorization
A capability is allowed only when it is AVAILABLE and platform-enabled, the school and subscription are eligible, the plan includes it or an explicit Super Admin grant exists, no explicit school disable applies, and any assignment dates are in effect. This is enforced by the backend helper; feature-specific data routes must call the same policy before accessing tenant data.

## Security behavior
- Passwords use salted PBKDF2-HMAC-SHA256 verifiers; never plaintext.
- Activation key is hashed at rest, single-use and expires after 72 hours.
- School admin activation email must match the approved school's registered contact email.
- Tenant identity is derived from the server-side session.
- 401 invalid/expired/revoked session; 403 forbidden; 404 not found; 409 lifecycle conflict; 422 validation; 429 rate limited.
- Never return password verifiers, session hashes, activation hashes or internal storage references.

## Deferred
School operational database provisioning, Drive storage, additional staff roles, password reset, email delivery, feature-specific data APIs and billing are not implemented. No attendance feature, route, schema or permission is included.
