/** Append-only platform audit writer. Never pass secrets or tokens in metadata. */
function appendAudit_(action,targetType,targetId,outcome,metadata) {
  const safe = metadata || {};
  const encoded = JSON.stringify(safe);
  if (/password|token|secret|credential|hash/i.test(encoded)) {
    throw new Error('Audit metadata contains a prohibited secret-like field.');
  }
  const sheet=getRegistrySpreadsheet_().getSheetByName('PlatformAudit');
  sheet.appendRow([
    Utilities.getUuid(), 'platform-super-admin', action, targetType, targetId,
    '', new Date().toISOString(), outcome, Utilities.getUuid(), encoded
  ]);
}
