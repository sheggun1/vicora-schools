/** Append-only platform audit writer. Never pass secrets or tokens in metadata. */
function appendAudit_(action,targetType,targetId,outcome,metadata,principal) {
 const safe=metadata||{},encoded=JSON.stringify(safe);
 if(/password|token|secret|credential|hash|activationkey/i.test(encoded))throw new Error('Audit metadata contains a prohibited secret-like field.');
 const actor=principal&&principal.userId?String(principal.userId):'system';
 const schoolId=principal&&principal.schoolId?String(principal.schoolId):'';
 const sheet=getRegistrySpreadsheet_().getSheetByName('PlatformAudit');
 sheet.appendRow([Utilities.getUuid(),actor,action,targetType,targetId,schoolId,new Date().toISOString(),outcome,Utilities.getUuid(),encoded]);
}
