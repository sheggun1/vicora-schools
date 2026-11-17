# VICORA School — security verification checklist

This is a test plan, not evidence that tests have passed.

## Registry
- [ ] Schema version 3 creates/extends all 14 tables without deleting rows.
- [ ] No GTMC IDs, spreadsheet references, credentials, APIs or deployment settings are present.

## Application and approval
- [ ] Validate public application inputs, per-email rate limit and idempotency.
- [ ] Applicant cannot set review state, school ID, plan or privileged role.
- [ ] Only Super Admin can list/review; only PENDING applications can be reviewed.
- [ ] Approval requires ACTIVE plan and creates ACTIVATION_PENDING school/subscription plus hashed expiring activation key.
- [ ] Interrupted approval remains PROCESSING_APPROVAL for manual reconciliation.

## Activation and school admin
- [ ] Invalid, expired, revoked and already-used keys are rejected with a generic response.
- [ ] Activation requires exact registered school contact email.
- [ ] Activation rejects the platform Super Admin email and any existing administrator email.
- [ ] Weak passwords and malformed email are rejected.
- [ ] Activation creates one SCHOOL_ADMIN with salted PBKDF2 verifier; plaintext password is never stored.
- [ ] Activation key is marked used once; school and pending subscription become ACTIVE only on successful activation.
- [ ] Unauthenticated/non-school principals cannot access school.context.
- [ ] School context derives school ID from server session; client-supplied school IDs have no effect.
- [ ] School login rejects disabled accounts, wrong passwords and rate-limited attempts.
- [ ] School sessions expire and can be revoked; stored token is only a hash.
- [ ] School admin cannot invoke platform routes.

## Platform authentication and audit
- [ ] Super Admin bootstrap remains one-time.
- [ ] Platform and school sessions have distinct roles and school binding.
- [ ] Audit records activation and login outcomes without passwords, tokens or activation keys.

## Before public deployment
- [ ] Run tests in actual Apps Script runtime.
- [ ] Test concurrent key redemption, partial multi-sheet failures and lock contention.
- [ ] Validate PBKDF2 runtime/quota and edge-level abuse controls.
- [ ] Review deployment access, tenant isolation and backup/restore.
- [ ] Complete independent security review and load testing.
