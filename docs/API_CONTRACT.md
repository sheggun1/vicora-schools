# VICORA School — API Contract (Draft)

Source-level contract only; no endpoint is deployed. Public routes accept no privileged identity or tenant fields.

## Public
- `applications.submit`: validated school application.
- `activation.redeem`: activationKey, registered contact email, administratorName and password (14–256 chars). Consumes a valid unexpired key once, creates the first school administrator and activates school/subscription.

## Authentication
- `auth.login`: email/password. Server determines platform Super Admin versus school administrator from registered identities; never accept a role or school ID from the client.
- `auth.me`, `auth.logout`: require sessionToken. Sessions are opaque, hashed at rest, eight-hour and revocable.

## School administrator
- `school.context`: sessionToken only; returns the school bound to the session.
- `school.features.list`: sessionToken only; returns effective features for the session's own school.

## Platform Super Admin
- `platform.applications.list`, `platform.applications.review`, `platform.schools`: require validated SUPER_ADMIN session.
- `platform.features.list`, `platform.features.save`: manage catalogue metadata and platform availability. AVAILABLE + platformEnabled requires a verificationEvidence reference.
- `platform.plans.list`, `platform.plans.save`: list and create/update plans.
- `platform.plans.feature.set`: assign/remove an entitlement for an ACTIVE plan; feature must be AVAILABLE and platform-enabled.
- `platform.school.features.list`: sessionToken + schoolId; view effective entitlement and assignment.
- `platform.school.features.set`: sessionToken, schoolId, featureId, enabled, reason, optional source/startsAt/endsAt.
- `platform.school.get`: sessionToken + schoolId; returns allowlisted school profile, subscription, plan summary and feature access. Internal storage references are not returned.
- `platform.school.update`: sessionToken, schoolId and only editable profile fields (display_name, legal_name, contact_email, contact_phone, region, timezone).
- `platform.school.subscription.set`: sessionToken, schoolId, status, reason; TRIAL requires trialEndsAt, PAYMENT_DUE requires graceEndsAt.

## Feature authorization
A capability is allowed only when it is AVAILABLE and platform-enabled, the school and subscription are eligible, the plan includes it or an explicit Super Admin grant exists, no explicit school disable applies, and any assignment dates are in effect. TRIAL expires at trialEndsAt. PAYMENT_DUE is allowed only through graceEndsAt. Feature-specific data routes must call the same policy before accessing tenant data.

## Security behavior
- Passwords use salted PBKDF2-HMAC-SHA256 verifiers; never plaintext.
- Activation key is hashed at rest, single-use and expires after 72 hours.
- School admin activation email must match the approved school's registered contact email.
- Tenant identity is derived from the server-side session.
- 401 invalid/expired/revoked session; 403 forbidden; 404 not found; 409 lifecycle conflict; 422 validation; 429 rate limited.
- Never return password verifiers, session hashes, activation hashes or internal storage references.

## Deferred
School operational database provisioning, Drive storage, additional staff roles, password reset, email delivery, feature-specific data APIs and billing are not implemented. No attendance feature, route, schema or permission is included.
