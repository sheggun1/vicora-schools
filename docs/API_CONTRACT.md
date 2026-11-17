# VICORA School — API Contract (Draft)

These are proposed contracts, not deployed endpoints. Authenticated routes require HTTPS, a valid revocable server-side session and server-side tenant resolution.

## Public onboarding
- POST /v1/applications — submit a validated school application; rate-limited and idempotent.
- GET /v1/activation/status — validate activation flow without disclosing whether arbitrary keys exist.
- POST /v1/activation/redeem — redeem a one-time activation secret; persist only its hash.

## Platform Super Admin
- GET /v1/platform/schools — paginated registry with filters.
- GET /v1/platform/schools/{schoolId} — school metadata and provisioning state.
- POST /v1/platform/schools/{schoolId}/approve — approve/reject with audit reason.
- POST /v1/platform/schools/{schoolId}/provision — idempotent provisioning job.
- GET /v1/platform/features — capability catalogue.
- POST /v1/platform/features — register a capability as PLANNED.
- PATCH /v1/platform/features/{featureId} — update metadata/status; only verified capabilities may become AVAILABLE.
- GET /v1/platform/schools/{schoolId}/features — effective access and assignment provenance.
- PUT /v1/platform/schools/{schoolId}/features/{featureId} — grant/deny with reason, optional expiry and audit.
- GET /v1/platform/plans — plan catalogue.
- PUT /v1/platform/plans/{planId}/features/{featureId} — plan entitlement.
- GET /v1/platform/audit — paginated, permission-checked audit events.

## School administrator
- GET /v1/school/context — derive tenant from session; do not accept tenant ID from browser.
- GET /v1/school/features — effective feature set for this tenant.
- GET /v1/school/settings — settings visible to this school.
- PATCH /v1/school/settings — update only tenant-owned, role-authorized fields.

## Security behavior
- 401 invalid, expired or revoked session.
- 403 authenticated but unauthorized, tenant mismatch or feature not granted.
- 404 unknown resource; avoid cross-tenant existence leaks.
- 409 idempotency conflict or invalid lifecycle transition.
- 422 validation failure.
- 429 rate limit exceeded.

Never trust schoolId, role, feature flags, plan status or administrator identity from client JSON. Resolve them from the authenticated principal and registry. Validate inputs, allowlist writable fields and audit privileged mutations. Never return activation secrets, password hashes, session tokens or internal storage IDs.

## Feature decision response

A read-only response may expose feature key/display metadata, effective enabled state, platform availability, plan inclusion, school override state and applicable limits. It must not allow the client to set the effective state directly.
