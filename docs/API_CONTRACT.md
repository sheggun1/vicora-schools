# VICORA School — API Contract (Draft)

These are source-level contracts, not deployed endpoints. Authenticated routes require a valid revocable server-side session. The public application route accepts no privileged fields.

## Public onboarding
- POST action `applications.submit`: schoolName, schoolType, applicantName, applicantEmail, applicantPhone, optional region and idempotencyKey. Returns applicationId and PENDING status.
- Activation-key redemption and status checking are not implemented yet.

## Platform Super Admin
- POST action `platform.applications.list`: sessionToken; returns allowlisted application fields.
- POST action `platform.applications.review`: sessionToken, applicationId, decision (APPROVE or REJECT), reason; APPROVE additionally requires planId for an existing ACTIVE plan.
- Approval creates registry metadata only: school status ACTIVATION_PENDING, subscription PENDING_ACTIVATION and a 72-hour single-use-intended activation key. Only its hash is stored. Raw key is returned once in the authenticated approval response.
- POST action `platform.schools`: sessionToken; returns allowlisted school metadata.

## Security behavior
- 401 invalid, expired or revoked session.
- 403 authenticated but unauthorized.
- 404 unknown resource.
- 409 invalid lifecycle transition / already-reviewed application.
- 422 validation failure.
- 429 per-email throttle.
- Do not trust client-supplied review status, school ID, plan state, role or tenant membership.
- Do not expose operational storage references, password verifiers, session hashes or activation-key hashes.

## Deferred
School provisioning, activation-key redemption, school administrator authentication, feature assignment mutation, billing and tenant operational databases remain unimplemented. No attendance feature, route, schema or permission is included.
