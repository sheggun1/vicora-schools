const REGISTRY_SCHEMA_VERSION = '1';
const REGISTRY_TABLES = {
  Schools:['school_id','legal_name','display_name','school_type','contact_email','contact_phone','status','created_at','updated_at','operational_database_ref','storage_root_ref','region','timezone','deleted_at'],
  SchoolApplications:['application_id','requested_name','school_type','applicant_name','applicant_email','applicant_phone','review_status','reviewed_by','reviewed_at','review_notes','resulting_school_id','created_at'],
  SchoolAdministrators:['administrator_id','school_id','user_id','role','status','created_at'],
  Plans:['plan_id','name','description','status','billing_period','limits_json','created_at','updated_at'],
  Subscriptions:['subscription_id','school_id','plan_id','status','starts_at','trial_ends_at','current_period_ends_at','grace_ends_at','suspended_at','cancelled_at','created_at','updated_at'],
  FeatureCatalogue:['feature_id','name','description','category','implementation_status','platform_enabled','minimum_schema_version','created_at','updated_at'],
  PlanFeatureEntitlements:['plan_id','feature_id','included','limits_json'],
  SchoolFeatureAssignments:['school_id','feature_id','enabled','source','starts_at','ends_at','reason','changed_by','changed_at'],
  ActivationKeys:['key_id','school_id','key_hash','expires_at','used_at','revoked_at','created_by'],
  PlatformAudit:['audit_id','actor_user_id','action','target_type','target_id','school_id','occurred_at','outcome','request_id','safe_metadata'],
  PlatformSettings:['setting_key','setting_value','updated_by','updated_at'],
  Sessions:['token_hash','user_id','role','created_at','expires_at','revoked_at','status'],
  LoginAttempts:['email','attempted_at','success']
};

/** Run manually only after configuring a NEW VICORA-owned registry spreadsheet ID. */
function setupRegistrySchema() {
  const id = PropertiesService.getScriptProperties().getProperty('VICORA_REGISTRY_SPREADSHEET_ID');
  if (!id) throw new Error('Set VICORA_REGISTRY_SPREADSHEET_ID in this project Script Properties first.');
  const ss = SpreadsheetApp.openById(id);
  Object.keys(REGISTRY_TABLES).forEach(function(name) {
    let sheet = ss.getSheetByName(name);
    if (!sheet) sheet = ss.insertSheet(name);
    const headers = REGISTRY_TABLES[name];
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1,1,1,headers.length).setValues([headers]);
      sheet.setFrozenRows(1);
    } else {
      const existing = sheet.getRange(1,1,1,Math.max(sheet.getLastColumn(),1)).getValues()[0]
        .map(function(v){return String(v || '').trim();});
      const missing = headers.filter(function(h){return existing.indexOf(h) === -1;});
      if (missing.length) sheet.getRange(1,existing.length+1,1,missing.length).setValues([missing]);
    }
  });
  PropertiesService.getScriptProperties().setProperty('VICORA_REGISTRY_SCHEMA_VERSION',REGISTRY_SCHEMA_VERSION);
  return {ok:true,schemaVersion:REGISTRY_SCHEMA_VERSION,tables:Object.keys(REGISTRY_TABLES)};
}

function getRegistrySpreadsheet_() {
  const id = PropertiesService.getScriptProperties().getProperty('VICORA_REGISTRY_SPREADSHEET_ID');
  if (!id) throw new Error('VICORA registry spreadsheet is not configured.');
  return SpreadsheetApp.openById(id);
}
