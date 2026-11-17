# VICORA School — Product Scope

## Product identity

- Product: VICORA School
- Publisher: Veehicee Telecommunications and Services
- Audience: Nursery, Primary, Secondary and combined schools
- Initial operating model: multi-tenant SaaS with a distinct data boundary for every school

## Explicit exclusions

Attendance is out of scope for the initial product. Do not add student attendance, staff attendance, attendance endpoints, attendance permissions or attendance-specific configuration unless the product owner authorizes a later scope change.

The existing GTMC Portal is a read-only reference for selected reusable workflows. It is not a dependency, tenant, data source or connected service. Do not copy its school identity, data, IDs, credentials, endpoints, deployment settings or attendance code.

## Reusable functional areas to evaluate and implement selectively

- Student and staff records
- School structure: academic years, terms, classes, arms and subjects
- Assessment setup and score entry
- Existing grading and ranking rules, only after their behavior is separately documented and regression-tested
- Report cards and PDF reports
- Fee structures, student charges, payments and receipts
- Parent accounts and school-authorized parent access
- Announcements, notifications and school calendar
- Audit trails, backups and operational reporting

These are product candidates, not a claim that they are already implemented.

## Feature governance — three separate layers

1. **Platform capability catalogue:** functionality that has actually been built, tested and made available by the platform.
2. **Plan entitlement:** features included in a school's subscription plan.
3. **School feature assignment:** explicit enable/disable and optional override for a particular school, controlled by Platform Super Admin.

The effective feature state must be computed and enforced by the backend. A hidden menu item is not authorization.

The Platform Super Admin must be able to:
- Enable or disable a supported feature for one school.
- Make a newly implemented capability available to selected schools.
- Assign features through plans and grant documented exceptions.
- Set trial access and expiry dates where applicable.
- Inspect feature assignments and audit changes.
- Disable a capability platform-wide when necessary.

School administrators may configure only features that are both available to the platform and granted to their school.

A feature must not appear as enabled merely because it has been added to the catalogue. It must be implemented, tested, and explicitly assigned.

## Tenant isolation requirements

- Resolve school tenancy from a validated server-side session.
- Never authorize access based only on a school ID supplied by the browser.
- Keep each school's academic and financial records in its own data boundary.
- Keep each school's uploaded files in its own storage boundary.
- Keep platform registry data separate from school operational data.
- Audit privileged cross-tenant administration.

## Lifecycle

School application → pending review → approval and plan assignment → secure activation → tenant provisioning → school administrator setup → active operations.

Subscription states should include Pending, Trial, Active, Payment Due/grace, Expired, Suspended and Cancelled. Expiry or suspension must never silently delete school records.

## Delivery guardrails

- No paid hosting, paid database or migration without explicit owner approval.
- Validate platform quotas and concurrency before making scale promises.
- Test isolation, backup/restore, security and performance before production use.
