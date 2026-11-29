# VICORA School

**VICORA School** is an independent, multi-school school-management platform by Veehicee Telecommunications and Services.

This repository is the dedicated source of truth for VICORA School. It is not connected to any existing school portal or school-specific deployment.

## Product principles

- Independent platform, backend, data stores, credentials and deployments.
- Tenant isolation: each school has its own records and storage boundary.
- Configurable Nursery, Primary, Secondary and combined-school structures.
- Platform Super Admin controls platform capabilities, plan entitlements and per-school feature access.
- No attendance module in the initial product scope.
- No school data, credentials, spreadsheet IDs, API endpoints or deployment settings are copied from reference systems.

## Current status

Phase 1 backend foundation is now substantially expanded in `backend/apps-script/Code.gs`. The source includes platform registry and governance, Super Admin and School Admin authentication, school application/approval/activation, automatic per-school spreadsheet and Drive-folder provisioning on approval, tenant-scoped operational tables, feature-gated school record APIs, score approval, backup creation, and platform audit retrieval. The frontend remains a prototype and is intentionally being deferred. The Apps Script code has not yet been run or deployed in Google's environment; do not use it with real school data.

## Local preview

Open `index.html` in a modern browser. The interface uses local static assets only and does not require a build step or paid service.

## Planned platform boundaries

1. Platform registry: school applications, school metadata, plans, subscriptions and feature catalogue.
2. Tenant data boundary: separate operational spreadsheet and Drive folder provisioned for each approved school.
3. Platform administration: school approval, provisioning, subscription administration and feature assignment.
4. School administration: configure only the features granted to that school.
5. Academic operations: students, staff, classes, subjects, assessments, results and reports.
6. Finance and communication: fees, receipts, parent access, announcements and notifications.

## Security requirements before production

- Server-side tenant resolution and authorization; never trust a client-supplied school ID.
- Password-specific slow hashing, login throttling and revocable server-side sessions.
- Backend enforcement of feature entitlements and school-level feature settings.
- Auditable privileged actions and controlled secrets.
- Verified backup, restore, isolation and load tests.

## Scope exclusions

- No attendance features in the initial scope.
- No connection to the GTMC Portal repository, backend, spreadsheet, Drive, Apps Script project, credentials or deployment.
- No paid hosting or database migration without explicit approval.


## Frontend ↔ Apps Script connection

The static frontend now calls the standalone VICORA School Apps Script web app directly.

- API base URL is configured in the first lines of `app.js` as `VICORA_API_URL`.
- Platform Admin sign-in calls `auth.login`; the frontend then validates the session with `auth.me`.
- The session token is kept in browser `sessionStorage` and sent with protected requests. Signing out calls `auth.logout`.
- The console loads live schools, feature catalogue, school feature access, plans, applications and audit events from the platform API. It no longer seeds fictional school records or local feature grants.
- API calls use a text/plain JSON request body so the browser can make a CORS-simple POST to Apps Script. The Apps Script `doPost(e)` handler parses `e.postData.contents`.
- Do not put Script Properties, passwords, bootstrap keys, registry IDs or tenant spreadsheet IDs in frontend files.

### First connection check

1. Deploy the latest `backend/apps-script/Code.gs` as a Google Apps Script Web App. The deployment must execute as the script owner and allow the intended frontend users to access it. Use the deployed `/exec` URL, not the editor-only `/dev` URL.
2. Confirm the endpoint's GET health response reports `ok: true`.
3. Open the static frontend and sign in using the one-time bootstrapped Platform Super Admin account.
4. Confirm that the header reports a live registry connection and that school/feature/plan/audit data load.
5. If the browser reports a network/CORS or non-JSON response, check the Web App access setting and redeploy the latest saved Apps Script version. Do not disable browser security or expose credentials to work around it.

The API endpoint configured for the current frontend is the deployment URL supplied for this connection. If that deployment does not yet contain the latest backend source, create a new version under Apps Script > Deploy > Manage deployments > Edit > New version, then update `VICORA_API_URL` in `app.js` only if the deployment URL itself changes.

This is an initial live connection of the Platform Super Admin console, not a completed school-user frontend. Teacher, student and parent portals, school-specific screens, registration form completion, and specialized academic/finance workflows remain separate frontend milestones.

## School onboarding and tenant portal

The Platform Admin's **School registry** view includes an application form and application-review table. A Super Admin can submit a school application, choose the Free Pilot plan, approve/reject it, and view the activation key plus generated portal URL after approval. Approval provisions a separate tenant spreadsheet and Drive folder.

The shared school portal is available from `school.html` and uses the school slug in the query string. Portal data access is bound to the authenticated School Admin session; the browser does not choose a tenant spreadsheet ID.

Before provisioning/portal onboarding, run `setupRegistrySchema` in the standalone Apps Script project. It additively extends the registry schema and seeds a Free Pilot plan and supported feature entitlements. Configure Script Property `VICORA_SCHOOL_FRONTEND_BASE_URL` to the full static-host URL for `school.html` (for example, the GitHub Pages URL ending in `/school.html`). This property is used to generate each school-specific portal link.

**Deployment caution:** this integration branch has not yet been live-tested in Apps Script. Use a separate test registry and test school first. Confirm the portal URL setting, approval/provisioning, activation redemption, tenant isolation, backups and restore before merging/deploying to production.

### Free static portal hosting

Use Cloudflare Pages Free with Git integration for this private repository. Cloudflare Pages supports private GitHub repositories and automatic deployments from branches. In the Pages build settings:

- Build command: `bash scripts/build-static-site.sh`
- Build output directory: `site`
- Root directory: `/`

The build script copies only the six frontend files to `site/`, so backend source, registry IDs, tests and docs are not published. After deployment, set Apps Script Script Property `VICORA_SCHOOL_FRONTEND_BASE_URL` to the deployed portal URL ending in `/school.html`, and verify that page is reachable before provisioning schools.

### Recovering Platform Super Admin password (manual, one-time)

If the existing Super Admin email is correct but the password is unavailable, use the Apps Script editor only (never the public frontend):

1. In Script Properties, add `VICORA_SUPER_ADMIN_RESET_KEY` with a unique random secret of at least 32 characters and `VICORA_SUPER_ADMIN_RESET_PASSWORD` with the new password (14–256 characters). Do not send either value to anyone or commit them.
2. Save the project and run `resetSuperAdminPassword` manually from the Apps Script editor. Authorize if prompted.
3. The function keeps the existing Super Admin email, replaces the PBKDF2 hash and salt using the configured iteration count, records an audit event, and deletes both temporary reset properties after success.
4. Deploy the updated Apps Script as a new Web App version (Manage deployments → Edit → New version). Then sign in with the existing email and the new password.

The recovery function is not exposed through the API or frontend. If it errors, read the error message in the Apps Script execution log; do not paste secrets into chat.
