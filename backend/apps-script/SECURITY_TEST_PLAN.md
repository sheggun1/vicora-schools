# VICORA School — security verification checklist

This is a test plan, not evidence that the tests have already passed.

## Registry setup
- [ ] Setup fails when VICORA_REGISTRY_SPREADSHEET_ID is absent.
- [ ] Setup creates all 13 expected tabs on a new empty registry.
- [ ] Running setup twice does not clear or duplicate existing rows.
- [ ] Existing header rows are extended without deleting data.

## Authentication
- [ ] Bootstrap succeeds once and refuses a second bootstrap.
- [ ] Temporary bootstrap password and email properties are removed after success.
- [ ] Stored password verifier is salted PBKDF2-HMAC-SHA256, not plaintext.
- [ ] Wrong email and wrong password return the same public error.
- [ ] Eight failed attempts in the rolling 15-minute window trigger throttling.
- [ ] Successful login returns a session token once; only its hash is stored.
- [ ] Expired and revoked sessions are rejected.
- [ ] Logout revokes the session server-side.
- [ ] Session token is never accepted from URL parameters.

## Authorization and data exposure
- [ ] Unauthenticated requests cannot access platform.schools.
- [ ] Non-Super-Admin principals cannot access platform routes.
- [ ] School list excludes operational_database_ref and storage_root_ref.
- [ ] Feature access is denied unless the capability is AVAILABLE and enabled.
- [ ] An explicit school-level deny overrides a plan entitlement.
- [ ] An expired trial or assignment is denied.
- [ ] Browser-supplied tenant IDs never establish tenant authorization.

## Audit
- [ ] Bootstrap, login success/failure and logout are recorded.
- [ ] Audit metadata rejects password, token, secret, credential and hash fields.
- [ ] Audit rows are append-only at the application layer.

## Before public deployment
- [ ] Validate PBKDF2 runtime and execution quotas in Apps Script.
- [ ] Validate concurrency and lock behaviour under parallel login attempts.
- [ ] Review Google deployment access model and token handling.
- [ ] Add source-IP abuse controls at an edge layer.
- [ ] Complete independent security review, tenant isolation tests and backup/restore tests.
