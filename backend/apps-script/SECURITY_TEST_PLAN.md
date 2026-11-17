# VICORA School — security verification checklist

This is a test plan, not evidence that tests have passed.

## Registry
- [ ] Setup fails without VICORA_REGISTRY_SPREADSHEET_ID.
- [ ] Setup creates all 14 tables on a new empty VICORA registry.
- [ ] Re-running setup preserves rows and appends only missing headers.
- [ ] No GTMC IDs, spreadsheet references, credentials, APIs or deployment settings are present.

## Public applications
- [ ] Missing/oversized fields, invalid email/phone and unsupported school type are rejected.
- [ ] Applicant cannot set review status, school ID, plan, role or approval fields.
- [ ] Per-email limit is enforced over the rolling 60-minute window.
- [ ] Same valid idempotency key returns the original application without creating a duplicate.
- [ ] Different request reference creates a distinct application.
- [ ] Application data is stored only in VICORA registry.

## Super Admin review
- [ ] Unauthenticated and non-Super-Admin requests cannot list or review applications.
- [ ] Unknown application returns NOT_FOUND.
- [ ] Only PENDING applications can be reviewed; repeated decisions return CONFLICT.
- [ ] Rejection requires an audit reason and creates no school, subscription or key.
- [ ] Approval requires an existing ACTIVE plan.
- [ ] Approval creates a unique school ID and ACTIVATION_PENDING school.
- [ ] Approval creates a PENDING_ACTIVATION subscription for the selected plan.
- [ ] Activation key has sufficient entropy, is stored only as a hash, expires in 72 hours and is returned only once to the authenticated reviewer.
- [ ] Audit metadata contains no activation secret or hash.
- [ ] Simulated failure between sheet writes is detected and safely recoverable; no duplicate school or key on retry.

## Authentication, authorization and audit
- [ ] Bootstrap succeeds once and removes temporary credential properties.
- [ ] Password verifier is salted PBKDF2-HMAC-SHA256, not plaintext.
- [ ] Failed-login throttle, session expiry and revocation work.
- [ ] Platform routes require Super Admin role.
- [ ] Audit events are appended and do not contain credentials or secrets.

## Before public deployment
- [ ] Run all tests in actual Apps Script runtime.
- [ ] Test lock contention, partial write recovery and idempotency under concurrency.
- [ ] Validate PBKDF2 runtime and execution quotas.
- [ ] Add edge-level abuse controls; Apps Script handler has no trustworthy client IP.
- [ ] Review deployment access model, secret delivery, tenant isolation and backup/restore.
- [ ] Perform independent security review and load testing.
