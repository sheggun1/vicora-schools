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

Phase 1 foundation: product identity, responsive interface shell and architecture guardrails.

The current interface remains a front-end prototype. An independent Apps Script scaffold now exists under backend/apps-script with registry schema, PBKDF2 password verification, Super Admin bootstrap, login throttling, hashed revocable sessions, audit logging and authenticated read routes. It has not been run in Google's Apps Script environment or deployed. Tenant provisioning, school-admin authentication and feature-assignment mutations remain incomplete. Do not use it with real school data.

## Local preview

Open `index.html` in a modern browser. The interface uses local static assets only and does not require a build step or paid service.

## Planned platform boundaries

1. Platform registry: school applications, school metadata, plans, subscriptions and feature catalogue.
2. Tenant data boundary: separate data store and file storage for each school.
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
