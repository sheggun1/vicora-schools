# VICORA School — Apps Script registry scaffold

This is a new, independent Apps Script source tree. It has no dependency on GTMC Portal.

## Current state

- Platform registry schema definition.
- Non-destructive, manually invoked schema setup.
- Feature entitlement policy and tenant-boundary guard.
- Basic input validators.
- API health response; mutating requests fail closed because authentication is not configured.

This is not deployed or production-ready. Do not enter real school data.

## Setup when authorized

1. Create a NEW Google Apps Script project owned by VICORA. Do not copy or link a GTMC project.
2. Create a NEW, empty Google spreadsheet for the VICORA platform registry.
3. In this Apps Script project's Project Settings → Script Properties, set VICORA_REGISTRY_SPREADSHEET_ID to that new spreadsheet ID.
4. Copy the .gs source files into the Apps Script project and retain the appsscript.json manifest.
5. Run setupRegistrySchema manually and inspect the created tabs.

The setup function adds missing tabs and headers. It does not clear existing rows. Use only a new empty VICORA-owned spreadsheet for first setup.

## Security status

Authentication/session validation, Super Admin bootstrap, activation-key issuance, audit-writing service, provisioning, tenant data stores and API mutations are not implemented. The authentication guard always rejects requests. Do not deploy this as an operational API.

The next gate is a reviewed authentication design with password-specific slow hashing, rate limiting, revocable server-side sessions, CSRF protections appropriate to the client, and a secure first-Super-Admin bootstrap. No default password or secret is included in source.

## Tenant boundary

The registry stores school metadata and opaque references only. Operational school data and file storage must be provisioned separately per school. A browser-supplied tenant ID cannot establish authorization.

## Exclusions

No attendance schema, feature, endpoint or permission is included. No GTMC spreadsheet, Drive folder, Apps Script project, secret, endpoint or deployment is used.
