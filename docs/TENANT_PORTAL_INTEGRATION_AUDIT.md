# VICORA Schools Tenant Portal Integration Audit

## Objective

When the Platform Super Admin enters and approves a school's details, VICORA should provision a school-isolated workspace automatically:

- one operational Google Spreadsheet per school
- one Google Drive folder per school
- tenant-scoped records and server-side authorization
- school-specific branding/configuration and a unique portal URL
- School Admin access limited to the school assigned to the authenticated session

## Repository baseline verified

Repository: `sheggun1/vicora-schools`, default branch `main`.

Existing files verified:
- `backend/apps-script/Code.gs`
- `backend/apps-script/appsscript.json`
- `app.js`
- `index.html`
- `styles.css`

The backend currently contains school applications/approval, tenant provisioning, school-admin authentication, feature access, tenant CRUD, score approval, reports and backups. The README explicitly describes the school-user frontend as a future milestone.

## Important integration gap

The tenant portal and backend integration changes are now on branch `integrate-school-tenant-portal` and in PR #1. The branch changes the backend readiness health response, adds frontend configuration and public config lookup, tenant schema migration, school branding, a Free Pilot plan, application review UI, activation screen and static portal. It is not merged to `main` or deployed to the live Apps Script yet.

Do not deploy the release-preparation package to the live Apps Script until the code is merged, reviewed and tested against a separate test registry.

## Integration sequence

1. Apply the audited backend patch to the existing `backend/apps-script/Code.gs`, preserving the existing router and APIs.
2. Deploy the static frontend to a free private-repository host (Cloudflare Pages Free is documented in README).
3. Set the Apps Script Script Property `VICORA_SCHOOL_FRONTEND_BASE_URL` to the deployed portal page.
4. Ensure the backend, not the browser, resolves the tenant from the authenticated school-admin session.
5. Verify schema migration and provisioning recovery for partial failures.
6. Test on a disposable registry and test school: apply, approve, provision, redeem activation, sign in, read/write tenant records, check branding, cross-tenant denial, backup and restore.
7. Only after tests pass, open/merge a production PR and deploy a new Apps Script version.

## Static test evidence

The release-preparation smoke test suite previously run in the working container reports 31/31 passing. These are static/pure-function checks; they are not Google Apps Script runtime or live Drive/Sheets tests.
