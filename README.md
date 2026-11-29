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

This repository is private, and GitHub Pages on GitHub Free requires a public repository. Do not make this repository public merely to host the portal. Use a free static deployment on Vercel Hobby or another free host that supports private-repository deployment. Publish only the static frontend files: `index.html`, `styles.css`, `app.js`, `school.html`, `school-portal.css`, and `school-portal.js`. Never deploy the Apps Script source, registry IDs, tests, or documentation as website assets.

After the static site is deployed, set Apps Script Script Property `VICORA_SCHOOL_FRONTEND_BASE_URL` to the exact deployed URL ending in `/school.html`, then verify that the page is reachable before provisioning schools.
