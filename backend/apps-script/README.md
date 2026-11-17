# VICORA School — standalone Apps Script backend

This is a separate VICORA-owned Apps Script codebase. It has no GTMC project, data, spreadsheet, credentials, APIs or deployment dependency.

## Editable configuration

At the top of `Code.gs`, edit the `VICORA_CONFIG` section for non-secret settings such as the registry spreadsheet ID. The supplied VICORA spreadsheet ID is already filled in.

Do not put `VICORA_PLATFORM_ADMIN_KEY`, bootstrap passwords, API secrets or private keys in `Code.gs`. Add those only under Apps Script **Project Settings → Script Properties**. The bootstrap email and password are temporary setup properties and are deleted after successful Super Admin creation; the platform setup key is also consumed then.

## Simple deployment (one code file)

1. Create a **standalone** Google Apps Script project named `VICORA School Backend`.
2. Open `Code.gs` in this folder, copy its entire contents, and paste them into the project's single `Code.gs` file.
3. Keep the project's `appsscript.json` manifest separately; Apps Script requires a manifest file and it is not JavaScript source.
4. Save and run the documented setup functions only after adding the required Script Properties and authorizing the spreadsheet.
5. Do not deploy publicly until the runtime and security checks below are complete.

All backend `.gs` modules have been combined, in dependency order, into `Code.gs`. You do not need to create separate `.gs` files.

## Implemented in source

- Non-destructive registry schema (15 tables).
- Platform Super Admin bootstrap, salted PBKDF2-HMAC-SHA256 password verifier, login throttling and revocable hashed sessions.
- Public school application submission and authenticated Super Admin approve/reject workflow.
- Approval creates a pending school, subscription and one-time 72-hour activation key; only the key hash is stored.
- Activation redemption creates the first SCHOOL_ADMIN account using the approved school's registered contact email, activates the school and its pending subscription.
- School administrator login, logout, session validation and tenant-derived school context.
- Platform feature catalogue management, plan creation/update, plan-feature entitlements and per-school feature grants/overrides.
- School profile editing, school/subscription detail view and subscription lifecycle status changes, including trial and payment grace dates.
- Added `school-admin.html` / `school-admin.js` sign-in and school dashboard UI. It keeps the session token in memory only and displays the authenticated school's profile, subscription and effective features.
- School admins can retrieve effective feature access for their own tenant; tenant ID is derived from the validated session.
- Tenant provisioning source: school approval creates a separate operational spreadsheet and Drive folder, stores their IDs in the central registry, and creates the initial tenant tables. Provisioning records resource IDs incrementally so an interrupted setup can be resumed by reconciliation.
- Tenant operational schema for students, staff, academic years, terms, classes, subjects, assessments, scores, fees, payments, timetables, homework, submissions, courses, lessons, announcements, parent accounts/links, notifications, documents, school settings and backups.
- Feature-gated, tenant-scoped generic record list/get/create/update/archive APIs; school IDs are resolved from the validated server session, never from the request body. Inputs use table-specific field allowlists, basic email/date/numeric checks, unique student admission/staff numbers, assessment score ceilings, and formula-injection protection.
- Score approval endpoint, school overview counts, tenant backup creation/listing, and protected platform audit listing.
- Default feature catalogue entries are seeded as PLANNED and disabled; a Super Admin must verify and enable a capability before it can be assigned to a plan or school.
- Governance writes are audited with the authenticated actor, school target and reason.

## API actions

Public: `applications.submit`, `activation.redeem`.

Authentication: `auth.login`, `auth.me`, `auth.logout`.

School administrator: `school.context`, `school.features.list`, `school.overview`, `school.reports.summary`, `school.records.list`, `school.records.get`, `school.records.create`, `school.records.update`, `school.records.archive`, `school.scores.approve`, `school.backups.create`, `school.backups.list`.

Platform Super Admin:
- `platform.schools`, `platform.applications.list`, `platform.applications.review`, `platform.applications.recover` (Super Admin recovery of an approval interrupted after its school record was created)
- `platform.features.list`, `platform.features.save`
- `platform.plans.list`, `platform.plans.save`, `platform.plans.feature.set`
- `platform.school.features.list`, `platform.school.features.set`
- `platform.school.get`, `platform.school.update`, `platform.school.subscription.set`, `platform.school.provision` (Super Admin retry/recovery for tenant provisioning)
- `platform.audit.list` (Super Admin only; returns the newest audit events, with a maximum requested limit of 250)

Feature catalogue save requires a stable lowercase featureId, name, description, category, implementationStatus and platformEnabled. A feature can be platform-enabled only when AVAILABLE; enabling it requires a verificationEvidence reference. This is an administrative assertion, not automated proof that tests passed. Only platform-enabled AVAILABLE features can be added to plans or enabled for a school.

A per-school feature assignment requires schoolId, featureId, enabled and a reason. Source is SUPER_ADMIN_GRANT or SUPER_ADMIN_OVERRIDE. Optional startsAt/endsAt must be valid dates. Explicit school disable overrides plan entitlement. Explicit grant/override may enable a platform-ready capability outside the plan. School admins cannot mutate assignments or plans.

School profile updates accept only display_name, legal_name, contact_email, contact_phone, region and timezone. Storage references and school IDs are immutable through this endpoint. Subscription status changes accept TRIAL (requires trialEndsAt), ACTIVE, PAYMENT_DUE (requires graceEndsAt), EXPIRED, SUSPENDED or CANCELLED, plus a required reason. Trial and payment grace expiry are enforced by the feature policy.

## Registry schema update

The combined `Code.gs` is preconfigured to use the new VICORA-owned registry spreadsheet. Edit `VICORA_CONFIG.registrySpreadsheetId` at the top of `Code.gs` to change the default; an optional Script Properties value named `VICORA_REGISTRY_SPREADSHEET_ID` overrides that default. Run `setupRegistrySchema()` only after confirming that this is the intended VICORA spreadsheet. Registry schema version 4 contains 15 tables and adds missing headers without clearing rows. It also seeds the platform feature catalogue with disabled PLANNED entries. Never use a GTMC spreadsheet or ID.

Each approved school receives its own spreadsheet and Drive folder through `provisionSchoolTenant_`. The tenant schema is version 1. Apps Script manifest scopes include Google Sheets and Drive access. Tenant resource IDs are stored in `Schools.operational_database_ref` and `Schools.storage_root_ref` and are not returned to school users.

## Important security and lifecycle notes

- School activation requires the approved school's registered contact email and a password of 14–256 characters.
- Activation key is single-use-intended, hashed at rest, expires after 72 hours and redemption attempts are throttled per administrator email.
- Password verifiers use PBKDF2-HMAC-SHA256; raw passwords and activation keys are not stored.
- Initial Super Admin bootstrap additionally requires `VICORA_PLATFORM_ADMIN_KEY` (minimum 32 characters) in Apps Script Script Properties. It is a one-time setup gate, not a browser/API login token, and is deleted after successful bootstrap. Normal platform access uses the Super Admin email/password login and revocable server-side sessions.
- Sessions are opaque, hashed at rest, eight-hour and revocable.
- School ID is bound to the server-side session. Client-supplied school IDs are not used for school-admin access.
- Plan entitlement, platform availability, subscription state, school state and explicit assignment are evaluated server-side.
- Audit metadata rejects secret-like values and records authenticated actor identity.
- Apps Script Sheets writes are not transactional. Interrupted approval or activation requires manual reconciliation; do not blindly retry.

## Not yet implemented / not live

No Apps Script project or deployment has been created, and no tenant database or Drive folder has been provisioned yet. The provisioning workflow exists in source and runs during school approval after the Apps Script project is configured. No live activation, login, CRUD operation, backup or governance mutation has been run. Runtime, security, concurrency, quota, browser and end-to-end tests have not been run. The existing Platform Admin `index.html` remains a prototype and is not yet connected to these APIs. The School Admin page is API-wired in source but cannot be considered operational until an Apps Script deployment and browser CORS/network test succeed. Generic tenant CRUD currently supports the SCHOOL_ADMIN role only; separate staff, teacher, parent and student authentication/permissions remain to be implemented. Domain-specific workflows such as result calculations/approval policy, payment reconciliation, parent/student self-service, file upload, backup restoration and report generation remain future work. Do not use with real school data yet.

## Local policy unit test

Run `node --test tests/feature-policy.test.js` from the repository root to exercise feature entitlement, explicit disable/grant, trial expiry, payment grace and invalid-principal cases. These Node tests do not replace execution in the Apps Script runtime.

## Security cautions

Login throttling is per email, not per IP. Add edge-level abuse controls before public exposure. Apps Script ContentService returns intended HTTP status in the JSON envelope. Sheets writes across tabs are not transactional. Test LockService contention, PBKDF2 performance, partial-write recovery, session revocation, tenant isolation and backup/restore before production.
