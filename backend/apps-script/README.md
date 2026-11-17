# VICORA School — Apps Script registry and authentication scaffold

Independent Apps Script source. No GTMC project or resource is used.

## Implemented in source

- Platform registry schema and non-destructive setup.
- PBKDF2-HMAC-SHA256 password derivation (120,000 iterations).
- Initial Super Admin bootstrap through temporary Script Properties.
- Failed-login rate limit: eight failures per email in a rolling 15-minute window.
- Opaque random session tokens; only SHA-256 token hashes are stored.
- Eight-hour sessions and server-side revocation.
- Append-only platform audit writer.
- Authenticated API actions: auth.login, auth.me, auth.logout and platform.schools.
- Feature policy and tenant-boundary helper.

## Still a scaffold

No Apps Script project or spreadsheet has been created, no deployment exists, and no runtime test has been performed in Google's environment. The API must not be used with real school data until Google Apps Script testing, security review, quota testing and backup/restore checks are complete.

## Setup — only after owner approval

1. Create a new Apps Script project and a new empty VICORA registry spreadsheet. Do not use any GTMC resource.
2. Copy all source files and the manifest into that project.
3. Set Script Property VICORA_REGISTRY_SPREADSHEET_ID to the ID of the new VICORA spreadsheet.
4. Run setupRegistrySchema once. It creates missing tabs and headers without clearing rows.
5. Set temporary Script Properties VICORA_BOOTSTRAP_EMAIL and VICORA_BOOTSTRAP_PASSWORD. Use a unique password of at least 14 characters. Run bootstrapSuperAdmin once. The function stores a PBKDF2-HMAC-SHA256 verifier and removes both temporary bootstrap properties. Do not paste credentials into chat, source code or GitHub.
6. Confirm the resulting PlatformAudit event and remove any temporary setup notes.

## API request examples

POST JSON action auth.login with email and password returns a session token once. Keep it private. Subsequent POST requests use action auth.me, auth.logout or platform.schools and include sessionToken. Never place session tokens in URLs or browser local storage. A production client should keep the token in memory and re-authenticate after expiry.

## Security and operational cautions

Apps Script ContentService cannot set arbitrary HTTP status codes; the intended status is included as httpStatus in the JSON envelope. The Apps Script web app endpoint is not configured here. Protect the deployment and restrict access as tightly as the chosen client model allows.

The login throttle is per email, not per source IP; Apps Script does not expose a trustworthy client IP in this web-app handler. Add edge-level abuse controls before public exposure. Session storage and audit writes require concurrency tests. A production security review must validate PBKDF2 performance and all Google platform assumptions.

No school provisioning, school admin auth, activation-key redemption, feature assignment mutation, billing, or tenant operational database is implemented yet. No attendance module, schema, route or permission exists.
