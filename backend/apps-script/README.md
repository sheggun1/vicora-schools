# VICORA School — independent Apps Script registry scaffold

This is a separate VICORA-owned Apps Script codebase. It has no GTMC project, data, spreadsheet, credentials, APIs or deployment dependency.

## Implemented in source

- Non-destructive registry schema (13 original tables plus application throttling).
- Super Admin bootstrap, PBKDF2-HMAC-SHA256 password verifier, login throttling and revocable hashed sessions.
- Append-only audit writer.
- Public school application submission with validation, email-based rate limiting and optional idempotency reference.
- Authenticated Super Admin application listing and approve/reject workflow.
- Approval creates a registry school record, pending subscription and one-time activation key (only its SHA-256 hash is stored).
- Activation key is returned only in the approval response and expires after 72 hours.
- Approval does not create external resources or activate school-admin access. The application is marked PROCESSING_APPROVAL before its multi-sheet writes; if Apps Script stops part-way through, it remains locked for manual reconciliation rather than allowing a retry that could create duplicate school records. This is a recovery safeguard, not an automatic transaction.

## API actions

All requests are POST JSON to the eventual Apps Script web-app URL.

- Public: `{"action":"applications.submit","schoolName":"...","schoolType":"SECONDARY","applicantName":"...","applicantEmail":"...","applicantPhone":"...","region":"Nigeria","idempotencyKey":"optional-unique-reference"}`
- Super Admin: `{"action":"platform.applications.list","sessionToken":"..."}`
- Super Admin: `{"action":"platform.applications.review","sessionToken":"...","applicationId":"...","decision":"APPROVE","planId":"...","reason":"..."}`
- Rejection uses `decision:"REJECT"` and a required reason; planId is not needed.

Supported school types: PRIMARY, SECONDARY, NURSERY_PRIMARY, COMBINED, OTHER.

## Registry schema update

Set `VICORA_REGISTRY_SPREADSHEET_ID` to a NEW, empty VICORA-owned spreadsheet in this Apps Script project's Script Properties, then run `setupRegistrySchema()`. It adds the ApplicationAttempts table and extends the SchoolApplications and ActivationKeys headers without clearing existing rows. Do not use any GTMC spreadsheet or ID.

Create an ACTIVE plan in the Plans tab before approving an application. The approval creates the Schools row with status `ACTIVATION_PENDING`, a `PENDING_ACTIVATION` subscription and a hashed one-time key. The raw key is shown once to the authenticated Super Admin; deliver it securely to the applicant outside this API. Never put it in audit metadata or logs.

## Not yet implemented / not live

No Apps Script project, spreadsheet, deployment, real plan, school or credentials have been created. No Google Drive folders or tenant databases are provisioned. Activation-key redemption and school administrator account creation are not implemented. Runtime, security, concurrency, quota, browser and end-to-end tests have not been run. Do not use with real school data yet.

## Security cautions

The application throttle is per email, not per IP. Add edge-level abuse controls before public exposure. Apps Script ContentService returns intended HTTP status in the JSON envelope. Test LockService behavior and transactional recovery: Apps Script Sheets writes are not a multi-sheet database transaction. A PROCESSING_APPROVAL application requires manual inspection of Schools, Subscriptions and ActivationKeys; revoke any orphaned key and reconcile rows before changing its status. Do not simply reset it to PENDING.
