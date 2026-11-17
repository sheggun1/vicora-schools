/** Append-only platform audit writer. Never pass secrets or tokens in metadata. */
function appendAudit_(action,targetType,targetId,outcome,metadata,principal) {
 const safe=metadata||{};
 if(!safe||typeof safe!=='object'||Array.isArray(safe)||containsSensitiveAuditKey_(safe))
  throw new Error('Audit metadata contains a prohibited secret-like field.');
 const encoded=JSON.stringify(safe),actor=principal&&principal.userId?String(principal.userId):'system';
 const schoolId=principal&&principal.schoolId?String(principal.schoolId):'';
 const sheet=getRegistrySpreadsheet_().getSheetByName('PlatformAudit');
 sheet.appendRow([Utilities.getUuid(),actor,action,targetType,targetId,schoolId,new Date().toISOString(),outcome,Utilities.getUuid(),encoded]);
}
function containsSensitiveAuditKey_(value) {
 if(!value||typeof value!=='object')return false;
 return Object.keys(value).some(key=>/password|token|secret|credential|hash|activationkey/i.test(key)||containsSensitiveAuditKey_(value[key]));
}
