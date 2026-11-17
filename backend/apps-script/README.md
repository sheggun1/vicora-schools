# VICORA School — independent Apps Script registry scaffold

This is a separate VICORA-owned Apps Script codebase. It has no GTMC project, data, spreadsheet, credentials, APIs or deployment dependency.

## Implemented in source

- Non-destructive registry schema (14 tables).
- Platform Super Admin bootstrap, salted PBKDF2-HMAC-SHA256 password verifier, login throttling and revocable hashed sessions.
- Public school application submission and authenticated Super Admin approve/reject workflow.
- Approval creates a pending school, subscription and one-time 72-hour activation key; only the key hash is stored.
- Activation redemption creates the first SCHOOL_ADMIN account using the approved school's registered contact email, activates the school and its pending subscription.
- School administrator login, logout, session validation and tenant-derived school context.
- Platform and school identities have separate roles; school ID is bound to the server-side session, never accepted from the client.

## API actions

- Public application: `applications.submit`.
- Public activation: `{"action":"activation.redeem","activationKey":"...","email":"approved-contact@example.com","administratorName":"...","password":"at-least-14-characters"}`.
- Shared login: `{"action":"auth.login","email":"...","password":"..."}`; server-side identity lookup selects Super Admin or school-admin authentication.
- School context: `{"action":"school.context","sessionToken":"..."}`.
- Platform: `platform.schools`, `platform.applications.list`, `platform.applications.review`.
- Session: `auth.me`, `auth.logout`.

## Registry schema update

Set `VICORA_REGISTRY_SPREADSHEET_ID` to a NEW, empty VICORA-owned spreadsheet in this Apps Script project's Script Properties, then run `setupRegistrySchema()`. Schema version 3 adds administrator credential fields and school_id to Sessions without clearing rows. Never use a GTMC spreadsheet or ID.

## Activation rules

Activation requires the approved school's registered contact email and a password of 14–256 characters. The key is single-use and expires after 72 hours. Successful redemption creates the first SCHOOL_ADMIN, marks the school ACTIVE and activates its PENDING_ACTIVATION subscription. Password verifiers use PBKDF2-HMAC-SHA256; raw passwords and activation keys are not stored. An email already registered as a school administrator cannot be reused.

## Not yet implemented / not live

No Apps Script project, spreadsheet, deployment, real plan, school or credentials have been created. No Google Drive folders or tenant operational databases are provisioned. No real activation or login has been run. Runtime, security, concurrency, quota, browser and end-to-end tests have not been run. Do not use with real school data yet.

## Security cautions

Login throttling is per email, not per IP. Add edge-level abuse controls before public exposure. Apps Script ContentService returns intended HTTP status in the JSON envelope. Sheets writes across tabs are not transactional; interrupted activation requires manual reconciliation of administrator, key, school and subscription rows. Test LockService contention, PBKDF2 performance, session revocation, tenant isolation and backup/restore before production.
