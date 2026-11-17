# VICORA School — security verification checklist

This is a test plan, not evidence that tests have passed.

## Registry
- [ ] Schema version 4 creates/extends all 15 tables without deleting rows.
- [ ] No GTMC IDs, spreadsheet references, credentials, APIs or deployment settings are present.

## Application, approval and activation
- [ ] Validate public application inputs, per-email rate limit and idempotency.
- [ ] Applicant cannot set review state, school ID, plan or privileged role.
- [ ] Only Super Admin can list/review; only PENDING applications can be reviewed.
- [ ] Approval requires ACTIVE plan and creates ACTIVATION_PENDING school/subscription plus hashed expiring activation key.
- [ ] Invalid, expired and revoked activation keys are rejected.
- [ ] A retry after a lost activation response returns success only for the same school administrator after password verification.
- [ ] Partial activation writes can be safely resumed with the same activation key, registered email and original administrator password; mismatched credentials are rejected.
- [ ] Activation attempts are rate-limited per email over a rolling 15-minute window.
- [ ] Activation requires exact registered school contact email and a unique school-admin email.
- [ ] Weak passwords rejected; password verifier uses salted PBKDF2 and plaintext is never stored.
- [ ] Key consumed once; school and subscription become ACTIVE only on successful activation.
- [ ] Interrupted multi-sheet writes are detected and manually reconciled.

## Authentication and tenant isolation
- [ ] Super Admin bootstrap is one-time.
- [ ] Platform and school sessions have distinct roles and school binding.
- [ ] School context/features derive school ID from server session; client-supplied school IDs have no effect.
- [ ] School admin cannot invoke platform routes.
- [ ] Revoked, expired and wrong-role sessions are rejected.
- [ ] Login throttling reserves attempts atomically under concurrency; abandoned reservations fail closed.
- [ ] Login throttling and session revocation work under concurrency.

## Feature, plan and school governance
- [ ] Only Super Admin can list/save catalogue, plans, entitlements and school assignments.
- [ ] Planned/deprecated or platform-disabled features cannot be granted to plans or schools.
- [ ] Enabling a catalogue capability requires verification evidence reference.
- [ ] Plan entitlements only apply to ACTIVE plans and eligible subscriptions.
- [ ] Explicit school disable overrides plan entitlement.
- [ ] Super Admin grant/override requires a reason and is audited.
- [ ] Assignment start/end dates are validated and enforced.
- [ ] Suspended/inactive schools cannot obtain effective feature access.
- [ ] TRIAL expires at trialEndsAt; PAYMENT_DUE access ends at graceEndsAt.
- [ ] School admin cannot read another school's feature state by changing request data.
- [ ] School profile update cannot change school IDs or operational storage references.
- [ ] Subscription state changes require a reason and valid trial/grace date when applicable.
- [ ] Audit entries identify authenticated actor and target school without storing secrets.

## Before public deployment
- [ ] Run tests in actual Apps Script runtime.
- [ ] Test concurrent key redemption, governance writes, partial multi-sheet failures and LockService.
- [ ] Validate PBKDF2 runtime/quota and edge-level abuse controls.
- [ ] Review deployment access, tenant isolation and backup/restore.
- [ ] Complete independent security review and load testing.
