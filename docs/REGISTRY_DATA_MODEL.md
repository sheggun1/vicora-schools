# VICORA School — Platform Registry & Tenant Data Model

Status: implementation specification for the independent VICORA School platform. This document does not provision a database or connect to any existing school system.

## Design boundary

The platform registry is separate from every school's operational data. It stores identity, lifecycle, plan, provisioning references and feature governance. Each school receives its own operational data store and file-storage root. The registry must not contain student result sheets or financial ledgers.

Tenant resolution is derived from a validated server-side session. A browser-provided school ID is never sufficient to authorize a request.

## Registry entities

### Schools
- school_id (immutable opaque ID; primary key)
- legal_name, display_name, school_type
- contact_email, contact_phone
- status (APPLICATION_PENDING, PROVISIONING, ACTIVE, PAYMENT_DUE, EXPIRED, SUSPENDED, CANCELLED)
- created_at, updated_at
- operational_database_ref (opaque reference, never client supplied)
- storage_root_ref (opaque reference)
- region, timezone, deleted_at (nullable lifecycle marker)

### SchoolApplications
- application_id, requested_name, school_type
- applicant_name, applicant_email, applicant_phone
- review_status, reviewed_by, reviewed_at, review_notes
- resulting_school_id (nullable), created_at

### SchoolAdministrators
- administrator_id, school_id, user_id, role, status, created_at
- Unique constraint: (school_id, user_id). Reusing an email does not grant cross-school access.

### Plans and Subscriptions
- Plans: plan_id, name, description, status, billing_period, limits_json, created_at, updated_at.
- Subscriptions: subscription_id, school_id, plan_id, status, starts_at, trial_ends_at, current_period_ends_at, grace_ends_at, suspended_at, cancelled_at, created_at, updated_at.
- Expiry or suspension never deletes tenant data.

### FeatureCatalogue
- feature_id (stable machine key), name, description, category
- implementation_status (PLANNED, AVAILABLE, DEPRECATED)
- platform_enabled, minimum_schema_version, created_at, updated_at
- Only AVAILABLE and platform_enabled capabilities can be granted.

### PlanFeatureEntitlements
- plan_id, feature_id, included, limits_json
- Unique constraint: (plan_id, feature_id)

### SchoolFeatureAssignments
- school_id, feature_id, enabled
- source (PLAN, SUPER_ADMIN_GRANT, SUPER_ADMIN_OVERRIDE)
- starts_at, ends_at, reason, changed_by, changed_at
- Unique constraint: (school_id, feature_id)
- Explicit school-level disable overrides a plan grant. Exceptional grants require an explicit reason and audit record.

### ActivationKeys
- key_id, school_id, key_hash, expires_at, used_at, revoked_at, created_by
- Store only a cryptographic hash of the activation secret, never the raw key.
- Single use, short expiry, rate limited and revocable.

### PlatformAudit
- audit_id, actor_user_id, action, target_type, target_id, school_id
- occurred_at, outcome, request_id, safe_metadata
- Append-only. Never store passwords, activation secrets or session tokens.

### PlatformSettings
- setting_key, setting_value, updated_by, updated_at
- Non-secret settings only. Secrets belong in a protected secret store and never in client code.

## Effective feature access

For a request to use feature F for authenticated tenant T, the backend must evaluate:
1. The user's session is valid, unexpired and not revoked.
2. The user is authorized for tenant T and the required role.
3. Feature F exists, is AVAILABLE and platform_enabled.
4. The tenant subscription is in an allowed lifecycle state.
5. The tenant plan grants F OR an explicit Super Admin exception grants F.
6. No explicit school-level disable applies.
7. Any feature-specific quota or limit is satisfied.

The same policy protects API routes, data operations and background jobs. UI hiding is supplementary only.

## Provisioning workflow

1. Accept a validated school application with abuse controls and idempotency.
2. Super Admin reviews and approves/rejects it.
3. Approval assigns a plan and creates a pending school record.
4. Provision a fresh operational database and storage root for that school.
5. Verify both resources belong to the new tenant; store opaque references in registry.
6. Create a single-use, hashed activation credential with expiry.
7. Invite school administrator; require secure password setup.
8. Mark tenant ACTIVE only after provisioning checks pass.
9. Record every privileged action in PlatformAudit.

Provisioning must be idempotent. Compensating cleanup must never touch another tenant's resources.

## Initial capability catalogue

Candidate keys: student_records, staff_records, academic_setup, assessment_results, report_cards, fees_finance, parent_portal, notifications, school_calendar, library_resources.

Catalogue entries begin as PLANNED. Promote to AVAILABLE only after implementation, authorization tests and regression tests pass. Attendance is explicitly excluded from initial scope.

## Technology and rollout

The low-cost pilot may use an independent VICORA Apps Script project and Google Sheets/Drive, subject to measured quotas and concurrency tests. No spreadsheet, Drive folder, Apps Script project, deployment, credential or endpoint from GTMC may be reused. Keep every school's operational records in a separate school data store.

## Production gates

- Tenant A cannot read/write Tenant B by changing IDs or request payloads.
- Revoked sessions and activation keys are rejected.
- Feature denial is enforced at every API route and background operation.
- Plan expiry/suspension preserves data while blocking disallowed actions.
- Duplicate provisioning requests do not create duplicate resources.
- Backup restore is tested per tenant.
- Quota, concurrency and recovery tests reflect target school load.
