/**
 * VICORA School — complete Google Apps Script backend.
 * Deployment: paste this entire file into the standalone Apps Script project's Code.gs.
 * Keep appsscript.json as the project's separate manifest.
 * Source modules are combined in dependency order; do not split when deploying.
 */

/* ==================== EDITABLE CONFIGURATION ====================
 * Change ordinary project settings here before deployment.
 * NEVER put passwords, API secrets, or private keys in this file.
 * Keep those values in Apps Script > Project Settings > Script Properties.
 */
const VICORA_CONFIG = Object.freeze({
  projectName: 'VICORA School',
  registrySpreadsheetId: '1muSofoVEsEjyK4pZAaJjeYSObaNrZPYTwXbbMosGlUw'
});

/* ==================== Registry.gs ==================== */
const REGISTRY_SCHEMA_VERSION='7';
const REGISTRY_TABLES={
 Schools:['school_id','legal_name','display_name','school_type','school_levels_json','contact_email','contact_phone','status','created_at','updated_at','operational_database_ref','storage_root_ref','region','timezone','deleted_at','frontend_slug','frontend_url','frontend_config_json'],
 SchoolApplications:['application_id','requested_name','school_type','school_levels_json','applicant_name','applicant_email','applicant_phone','review_status','reviewed_by','reviewed_at','review_notes','resulting_school_id','approved_plan_id','created_at','region','idempotency_key'],
 SchoolAdministrators:['administrator_id','school_id','user_id','role','status','created_at','name','email','password_salt','password_hash','password_iterations','updated_at','last_login_at'],
 Plans:['plan_id','name','description','status','billing_period','limits_json','created_at','updated_at'],
 Subscriptions:['subscription_id','school_id','plan_id','status','starts_at','trial_ends_at','current_period_ends_at','grace_ends_at','suspended_at','cancelled_at','created_at','updated_at'],
 FeatureCatalogue:['feature_id','name','description','category','implementation_status','platform_enabled','minimum_schema_version','created_at','updated_at'],
 PlanFeatureEntitlements:['plan_id','feature_id','included','limits_json'],
 SchoolFeatureAssignments:['school_id','feature_id','enabled','source','starts_at','ends_at','reason','changed_by','changed_at'],
 ActivationKeys:['key_id','school_id','key_hash','expires_at','used_at','revoked_at','created_by','created_at','application_id'],
 PlatformAudit:['audit_id','actor_user_id','action','target_type','target_id','school_id','occurred_at','outcome','request_id','safe_metadata'],
 PlatformSettings:['setting_key','setting_value','updated_by','updated_at'],
 Sessions:['token_hash','user_id','role','created_at','expires_at','revoked_at','status','school_id'],
 LoginAttempts:['email','attempted_at','success'],
 ApplicationAttempts:['email','attempted_at'],
 ActivationAttempts:['email','attempted_at']
};
function seedDefaultFeatureCatalogue_(){
 const defaults=[
  ['student_records','Student records','Student admission, profiles and enrolment.','School administration'],
  ['staff_records','Staff management','Staff profiles and employment records.','School administration'],
  ['academic_setup','Academic setup','Academic years, terms, classes and subjects.','Academics'],
  ['assessment_results','Assessments and results','Assessments, score entry and score approval.','Academics'],
  ['fees_finance','Fees and finance','Fee schedules, payment records and receipts.','Finance'],
  ['timetable','Timetable','Class and teacher timetable records.','Academics'],
  ['homework','Homework','Assignments and student submissions.','Learning'],
  ['elearning','E-learning','Courses and lessons.','Learning'],
  ['notifications','Announcements and notifications','School announcements and notification records.','Communication'],
  ['parent_portal','Parent portal','Parent accounts and student relationship links.','Communication'],
  ['document_management','Document management','School document metadata and Drive file references.','Administration'],
  ['school_settings','School settings','School-specific configuration.','Administration']
 ];
 const sh=getRegistrySpreadsheet_().getSheetByName('FeatureCatalogue'),v=sh.getDataRange().getValues(),h=v[0].map(String),known=new Set(v.slice(1).map(r=>String(r[h.indexOf('feature_id')])));
 defaults.forEach(d=>{if(known.has(d[0]))return;const x={feature_id:d[0],name:d[1],description:d[2],category:d[3],implementation_status:'PLANNED',platform_enabled:false,minimum_schema_version:TENANT_SCHEMA_VERSION||'1',created_at:new Date().toISOString(),updated_at:new Date().toISOString()};sh.appendRow(h.map(k=>x[k]===undefined?'':x[k]));});
}
function setupRegistrySchema(){
 const id=getRegistrySpreadsheetId_();
 const ss=SpreadsheetApp.openById(id);
 Object.keys(REGISTRY_TABLES).forEach(name=>{
  let sheet=ss.getSheetByName(name);if(!sheet)sheet=ss.insertSheet(name);const headers=REGISTRY_TABLES[name];
  if(sheet.getLastRow()===0){sheet.getRange(1,1,1,headers.length).setValues([headers]);sheet.setFrozenRows(1);}
  else{const existing=sheet.getRange(1,1,1,Math.max(sheet.getLastColumn(),1)).getValues()[0].map(v=>String(v||'').trim()),missing=headers.filter(h=>existing.indexOf(h)===-1);
   if(missing.length)sheet.getRange(1,existing.length+1,1,missing.length).setValues([missing]);}
 });
 PropertiesService.getScriptProperties().setProperty('VICORA_REGISTRY_SCHEMA_VERSION',REGISTRY_SCHEMA_VERSION);
 seedDefaultFeatureCatalogue_();
 seedFreePilotPlan_();
 return {ok:true,schemaVersion:REGISTRY_SCHEMA_VERSION,tables:Object.keys(REGISTRY_TABLES)};
}
function seedFreePilotPlan_(){
 const ss=getRegistrySpreadsheet_(),plans=ss.getSheetByName('Plans'),pv=plans.getDataRange().getValues(),ph=pv[0].map(String),planId='plan_free_pilot',now=new Date().toISOString();
 const record={plan_id:planId,name:'Free Pilot',description:'Free starter plan for VICORA school onboarding.',status:'ACTIVE',billing_period:'FREE',limits_json:JSON.stringify({students:500,price:0,currency:'NGN'}),created_at:now,updated_at:now};
 if(!pv.slice(1).some(r=>String(r[ph.indexOf('plan_id')])===planId))plans.appendRow(ph.map(k=>record[k]===undefined?'':record[k]));
 const starter=[{id:'plan_demo',name:'Demo',period:'DEMO',days:14,students:100,description:'14-day demo access'},{id:'plan_monthly',name:'Monthly',period:'MONTHLY',days:30,students:1000,description:'Monthly subscription plan'},{id:'plan_termly',name:'Termly',period:'TERMLY',days:90,students:1000,description:'Term-based subscription plan'},{id:'plan_yearly',name:'Yearly',period:'YEARLY',days:365,students:1000,description:'Annual subscription plan'}];
 starter.forEach(p=>{if(!pv.slice(1).some(r=>String(r[ph.indexOf('plan_id')])===p.id)){const x={plan_id:p.id,name:p.name,description:p.description,status:'ACTIVE',billing_period:p.period,limits_json:JSON.stringify({students:p.students,price:0,currency:'NGN',durationDays:p.days}),created_at:now,updated_at:now};plans.appendRow(ph.map(k=>x[k]===undefined?'':x[k]));}});
 const catalogue=ss.getSheetByName('FeatureCatalogue'),cv=catalogue.getDataRange().getValues(),ch=cv[0].map(String),ent=ss.getSheetByName('PlanFeatureEntitlements'),ev=ent.getDataRange().getValues(),eh=ev[0].map(String);
 for(let i=1;i<cv.length;i++){const id=String(cv[i][ch.indexOf('feature_id')]||'');if(!id)continue;const status=String(cv[i][ch.indexOf('implementation_status')]||'');
  if(status==='PLANNED'){catalogue.getRange(i+1,ch.indexOf('implementation_status')+1).setValue('AVAILABLE');catalogue.getRange(i+1,ch.indexOf('platform_enabled')+1).setValue(true);}
  const entitlementPlanIds=[planId,'plan_demo','plan_monthly','plan_termly','plan_yearly'];entitlementPlanIds.forEach(pid=>{if(!ev.slice(1).some(r=>String(r[eh.indexOf('plan_id')])===pid&&String(r[eh.indexOf('feature_id')])===id)){const entRecord={plan_id:pid,feature_id:id,included:true,limits_json:'{}'};ent.appendRow(eh.map(k=>entRecord[k]===undefined?'':entRecord[k]));}});
 }
}
function getRegistrySpreadsheetId_(){const configured=PropertiesService.getScriptProperties().getProperty('VICORA_REGISTRY_SPREADSHEET_ID');return configured||VICORA_CONFIG.registrySpreadsheetId;}
function getRegistrySpreadsheet_(){return SpreadsheetApp.openById(getRegistrySpreadsheetId_());}

/* ==================== Validation.gs ==================== */

function requireText_(value, field, maxLength) {
  const text = String(value == null ? '' : value).trim();
  if (!text || text.length > (maxLength || 200)) {
    const err = new Error('Invalid ' + field + '.');
    err.code = 'VALIDATION_ERROR'; err.status = 422; throw err;
  }
  return text;
}

function requireFeatureKey_(value) {
  const key = requireText_(value,'feature key',80);
  if (!/^[a-z][a-z0-9_]*$/.test(key)) {
    const err = new Error('Feature keys must use lowercase letters, numbers and underscores.');
    err.code = 'VALIDATION_ERROR'; err.status = 422; throw err;
  }
  return key;
}

function parseBoolean_(value, field) {
  if (value !== true && value !== false) {
    const err = new Error(field + ' must be a boolean.');
    err.code = 'VALIDATION_ERROR'; err.status = 422; throw err;
  }
  return value;
}

/* ==================== Audit.gs ==================== */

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

/* ==================== Auth.gs ==================== */

/** Password and session security for platform and school administrators. */
const AUTH_ITERATIONS=120000,AUTH_SESSION_HOURS=8,AUTH_MAX_FAILURES=8,AUTH_WINDOW_MINUTES=15;
function bootstrapSuperAdmin() {
 const props=PropertiesService.getScriptProperties();
 if(props.getProperty('VICORA_SUPER_ADMIN_PASSWORD_HASH'))throw new Error('Super Admin is already bootstrapped.');
 // One-time setup gate: this secret is never sent to the browser or used as a login token.
 const platformKey=String(props.getProperty('VICORA_PLATFORM_ADMIN_KEY')||'');
 if(platformKey.length<32)throw new Error('Set VICORA_PLATFORM_ADMIN_KEY in Script Properties to a unique secret of at least 32 characters before bootstrapping.');
 const email=String(props.getProperty('VICORA_BOOTSTRAP_EMAIL')||'').trim().toLowerCase(),password=String(props.getProperty('VICORA_BOOTSTRAP_PASSWORD')||'');
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw new Error('Set a valid VICORA_BOOTSTRAP_EMAIL first.');
 if(password.length<14||password.length>256)throw new Error('Bootstrap password must be 14–256 characters.');
 const salt=randomToken_(),hash=pbkdf2_(password,salt,AUTH_ITERATIONS);
 props.setProperties({VICORA_SUPER_ADMIN_EMAIL:email,VICORA_SUPER_ADMIN_PASSWORD_HASH:hash,VICORA_SUPER_ADMIN_PASSWORD_SALT:salt,VICORA_SUPER_ADMIN_PASSWORD_ITERATIONS:String(AUTH_ITERATIONS)});
 props.deleteProperty('VICORA_BOOTSTRAP_PASSWORD');props.deleteProperty('VICORA_BOOTSTRAP_EMAIL');
 // Consume the one-time platform setup key after the first administrator is created.
 props.deleteProperty('VICORA_PLATFORM_ADMIN_KEY');
 appendAudit_('SYSTEM_BOOTSTRAP','PLATFORM','super_admin','SUCCESS',{email:email});
 return {ok:true,message:'Initial Super Admin created. Temporary bootstrap properties were removed.'};
}

/** One-time, editor-only Super Admin password recovery.
 * Set VICORA_SUPER_ADMIN_RESET_KEY (32+ chars) and
 * VICORA_SUPER_ADMIN_RESET_PASSWORD (14+ chars) in Script Properties,
 * then run this function manually from the Apps Script editor.
 * The key and new password properties are deleted after successful reset.
 */
function resetSuperAdminPassword() {
 const props=PropertiesService.getScriptProperties();
 const resetKey=String(props.getProperty('VICORA_SUPER_ADMIN_RESET_KEY')||'');
 const newPassword=String(props.getProperty('VICORA_SUPER_ADMIN_RESET_PASSWORD')||'');
 if(resetKey.length<32)throw new Error('Set VICORA_SUPER_ADMIN_RESET_KEY to a unique secret of at least 32 characters.');
 if(newPassword.length<14||newPassword.length>256)throw new Error('VICORA_SUPER_ADMIN_RESET_PASSWORD must be 14–256 characters.');
 const email=String(props.getProperty('VICORA_SUPER_ADMIN_EMAIL')||'').trim().toLowerCase();
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw new Error('Existing Super Admin email is missing or invalid; recovery will not alter it.');
 const salt=randomToken_(),hash=pbkdf2_(newPassword,salt,AUTH_ITERATIONS);
 props.setProperties({VICORA_SUPER_ADMIN_PASSWORD_HASH:hash,VICORA_SUPER_ADMIN_PASSWORD_SALT:salt,VICORA_SUPER_ADMIN_PASSWORD_ITERATIONS:String(AUTH_ITERATIONS)});
 props.deleteProperty('VICORA_SUPER_ADMIN_RESET_KEY');
 props.deleteProperty('VICORA_SUPER_ADMIN_RESET_PASSWORD');
 appendAudit_('SUPER_ADMIN_PASSWORD_RESET','PLATFORM','super_admin','SUCCESS',{email:email});
 return {ok:true,message:'Super Admin password reset. Temporary reset properties were deleted.'};
}

function authenticateSuperAdmin_(email,password) {
 const normalized=String(email||'').trim().toLowerCase(),attemptRow=enforceLoginRateLimit_(normalized);
 const props=PropertiesService.getScriptProperties(),expectedEmail=props.getProperty('VICORA_SUPER_ADMIN_EMAIL')||'';
 const salt=props.getProperty('VICORA_SUPER_ADMIN_PASSWORD_SALT')||'',expectedHash=props.getProperty('VICORA_SUPER_ADMIN_PASSWORD_HASH')||'';
 const iterations=Number(props.getProperty('VICORA_SUPER_ADMIN_PASSWORD_ITERATIONS')||AUTH_ITERATIONS);
 const supplied=pbkdf2_(String(password||''),salt||randomToken_(),salt?iterations:AUTH_ITERATIONS);
 const valid=normalized===expectedEmail&&constantTimeEqual_(supplied,expectedHash)&&!!expectedHash;
 recordLoginAttempt_(normalized,valid,attemptRow);
 if(!valid){appendAudit_('SUPER_ADMIN_LOGIN','PLATFORM','super_admin','DENIED',{email:normalized});throw authError_('INVALID_CREDENTIALS','Email or password is incorrect.',401);}
 const now=new Date(),expires=new Date(now.getTime()+AUTH_SESSION_HOURS*3600000),rawToken=randomToken_()+randomToken_();
 createSession_(rawToken,'platform-super-admin','SUPER_ADMIN','',now,expires);
 appendAudit_('SUPER_ADMIN_LOGIN','PLATFORM','super_admin','SUCCESS',{});
 return {token:rawToken,expiresAt:expires.toISOString(),role:'SUPER_ADMIN'};
}
function createSession_(rawToken,userId,role,schoolId,now,expires) {
 const sheet=getRegistrySpreadsheet_().getSheetByName('Sessions'),headers=sheet.getRange(1,1,1,sheet.getLastColumn()).getValues()[0].map(String);
 const record={token_hash:sha256_(rawToken),user_id:userId,role:role,created_at:now.toISOString(),expires_at:expires.toISOString(),revoked_at:'',status:'ACTIVE',school_id:schoolId||''};
 sheet.appendRow(headers.map(h=>record[h]===undefined?'':record[h]));
}
function requireSession_(rawToken) {
 if(!rawToken||String(rawToken).length<40)throw authError_('UNAUTHENTICATED','A valid session is required.',401);
 const sheet=getRegistrySpreadsheet_().getSheetByName('Sessions'),values=sheet.getDataRange().getValues(),headers=values[0].map(String),hash=sha256_(String(rawToken));
 for(let i=1;i<values.length;i++)if(constantTimeEqual_(String(values[i][headers.indexOf('token_hash')]),hash)){
  const row=values[i],expires=new Date(row[headers.indexOf('expires_at')]).getTime();
  if(row[headers.indexOf('status')]!=='ACTIVE'||row[headers.indexOf('revoked_at')]||!expires||expires<=Date.now())throw authError_('SESSION_EXPIRED','Session is expired or revoked.',401);
  return {userId:String(row[headers.indexOf('user_id')]),role:String(row[headers.indexOf('role')]),schoolId:String(row[headers.indexOf('school_id')]||''),sessionValidated:true,row:i+1};
 }
 throw authError_('UNAUTHENTICATED','A valid session is required.',401);
}
function revokeSession_(principal,rawToken) {
 const sheet=getRegistrySpreadsheet_().getSheetByName('Sessions'),headers=sheet.getRange(1,1,1,sheet.getLastColumn()).getValues()[0].map(String),row=principal.row;
 sheet.getRange(row,headers.indexOf('revoked_at')+1).setValue(new Date().toISOString());sheet.getRange(row,headers.indexOf('status')+1).setValue('REVOKED');
 appendAudit_(principal.role+'_LOGOUT',principal.role,principal.userId,'SUCCESS',{});
 return {ok:true};
}
function pbkdf2_(password,salt,iterations) {
 const key=Utilities.newBlob(String(password)).getBytes(),saltBytes=Utilities.newBlob(String(salt)).getBytes().concat([0,0,0,1]);
 let u=Utilities.computeHmacSha256Signature(saltBytes,key),t=u.slice();
 for(let i=1;i<iterations;i++){u=Utilities.computeHmacSha256Signature(u,key);for(let j=0;j<t.length;j++)t[j]=t[j]^u[j];}
 return Utilities.base64EncodeWebSafe(t);
}
function randomToken_(){return [Utilities.getUuid(),Utilities.getUuid(),Utilities.getUuid(),Utilities.getUuid()].join('').replace(/-/g,'');}
function sha256_(value){return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,String(value)));}
function constantTimeEqual_(a,b){a=String(a||'');b=String(b||'');let d=a.length^b.length;for(let i=0,n=Math.max(a.length,b.length);i<n;i++)d|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return d===0;}
function enforceLoginRateLimit_(email) {
 // Reserve an attempt while holding the lock. This closes the race where many
 // concurrent requests all passed the limit check before any failure was saved.
 const lock=LockService.getScriptLock();lock.waitLock(10000);
 try {
  const sheet=getRegistrySpreadsheet_().getSheetByName('LoginAttempts');
  const values=sheet.getDataRange().getValues(),cutoff=Date.now()-AUTH_WINDOW_MINUTES*60000;
  let failures=0;
  for(let i=1;i<values.length;i++)
   if(String(values[i][0])===email&&values[i][2]===false&&new Date(values[i][1]).getTime()>cutoff)failures++;
  if(failures>=AUTH_MAX_FAILURES)throw authError_('RATE_LIMITED','Too many failed attempts. Try again later.',429);
  sheet.appendRow([email,new Date().toISOString(),false]);
  return sheet.getLastRow();
 } finally {lock.releaseLock();}
}
function recordLoginAttempt_(email,success,rowNumber) {
 const lock=LockService.getScriptLock();lock.waitLock(10000);
 try {
  const sheet=getRegistrySpreadsheet_().getSheetByName('LoginAttempts');
  if(!rowNumber||rowNumber<2||rowNumber>sheet.getLastRow())throw new Error('Login attempt reservation was not found.');
  const storedEmail=String(sheet.getRange(rowNumber,1).getValue());
  if(storedEmail!==email)throw new Error('Login attempt reservation mismatch.');
  sheet.getRange(rowNumber,3).setValue(success===true);
 } finally {lock.releaseLock();}
}
function authError_(code,message,status){const e=new Error(message);e.code=code;e.status=status;return e;}

/* ==================== Applications.gs ==================== */

/** Public school applications and Super Admin review/approval.
 * Approval creates registry metadata only; it does not provision external resources.
 */
const APPLICATION_WINDOW_MINUTES = 60;
const APPLICATION_MAX_PER_EMAIL = 3;
const ACTIVATION_KEY_HOURS = 72;

function submitSchoolApplication_(input) {
  input = input || {};
  const name = requireText_(input.schoolName,'school name',180);
  const levels=Array.isArray(input.schoolLevels)?Array.from(new Set(input.schoolLevels.map(x=>String(x).toUpperCase()))):[];
  if(levels.length&&levels.some(x=>['NURSERY','PRIMARY','SECONDARY'].indexOf(x)<0))throw appError_('VALIDATION_ERROR','Invalid school levels.',422);
  const type = levels.length?levels.join('_'):requireText_(input.schoolType,'school type',40);
  const applicant = requireText_(input.applicantName,'applicant name',120);
  const email = requireText_(input.applicantEmail,'applicant email',180).toLowerCase();
  const phone = requireText_(input.applicantPhone,'applicant phone',40);
  const region = requireText_(input.region || 'Nigeria','region',100);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw appError_('VALIDATION_ERROR','A valid applicant email is required.',422);
  if (!/^[0-9+() .-]{7,40}$/.test(phone)) throw appError_('VALIDATION_ERROR','A valid contact phone is required.',422);
  if (!levels.length && ['PRIMARY','SECONDARY','NURSERY_PRIMARY','COMBINED','OTHER'].indexOf(type) < 0)
    throw appError_('VALIDATION_ERROR','Unsupported school type.',422);

  const lock=LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss=getRegistrySpreadsheet_();
    const attempts=ss.getSheetByName('ApplicationAttempts');
    const idempotencyKey=String(input.idempotencyKey || '').trim();
    if(idempotencyKey && !/^[A-Za-z0-9_-]{16,100}$/.test(idempotencyKey))
      throw appError_('VALIDATION_ERROR','Invalid application request reference.',422);
    const sheet=ss.getSheetByName('SchoolApplications');
    const headers=sheet.getRange(1,1,1,sheet.getLastColumn()).getValues()[0].map(String);
    const all=sheet.getDataRange().getValues();
    if(idempotencyKey) {
      const idx=headers.indexOf('idempotency_key');
      if(idx>=0) for(let i=1;i<all.length;i++) if(String(all[i][idx])===idempotencyKey)
        return {applicationId:all[i][headers.indexOf('application_id')],reviewStatus:String(all[i][headers.indexOf('review_status')])};
    }
    const cutoff=Date.now()-APPLICATION_WINDOW_MINUTES*60*1000;
    const rows=attempts.getDataRange().getValues();
    let count=0;
    for(let i=1;i<rows.length;i++) {
      if(String(rows[i][0])===email && new Date(rows[i][1]).getTime()>cutoff) count++;
    }
    if(count>=APPLICATION_MAX_PER_EMAIL) throw appError_('RATE_LIMITED','Too many applications from this email. Try again later.',429);
    const appId='app_'+Utilities.getUuid().replace(/-/g,'');
    const now=new Date().toISOString();
    const record={
      application_id:appId,requested_name:name,school_type:type,school_levels_json:JSON.stringify(levels),applicant_name:applicant,
      applicant_email:email,applicant_phone:phone,region:region,review_status:'PENDING',
      reviewed_by:'',reviewed_at:'',review_notes:'',resulting_school_id:'',created_at:now,
      idempotency_key:idempotencyKey
    };
    sheet.appendRow(headers.map(h=>record[h]===undefined?'':record[h]));
    attempts.appendRow([email,now]);
    appendAudit_('SCHOOL_APPLICATION_SUBMITTED','APPLICATION',appId,'SUCCESS',{schoolName:name});
    return {applicationId:appId,reviewStatus:'PENDING'};
  } finally { lock.releaseLock(); }
}

function listSchoolApplications_() {
  const sheet=getRegistrySpreadsheet_().getSheetByName('SchoolApplications');
  const values=sheet.getDataRange().getValues();
  if(values.length<2) return [];
  const headers=values[0].map(String);
  const allowed=['application_id','requested_name','school_type','school_levels_json','applicant_name','applicant_email','applicant_phone','region','review_status','reviewed_at','review_notes','resulting_school_id','created_at'];
  return values.slice(1).filter(r=>r[0]).map(r=>{
    const item={}; allowed.forEach(k=>{const i=headers.indexOf(k);if(i>=0)item[k]=r[i];});return item;
  });
}

function reviewSchoolApplication_(principal,input) {
  requirePlatformRole_(principal);
  const applicationId=requireText_(input.applicationId,'application ID',100);
  const decision=requireText_(input.decision,'decision',20).toUpperCase();
  const reason=requireText_(input.reason,'review reason',500);
  if(['APPROVE','REJECT'].indexOf(decision)<0) throw appError_('VALIDATION_ERROR','Decision must be APPROVE or REJECT.',422);
  const lock=LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss=getRegistrySpreadsheet_();
    const appSheet=ss.getSheetByName('SchoolApplications');
    const appValues=appSheet.getDataRange().getValues();
    const ah=appValues[0].map(String);
    const rowIndex=appValues.findIndex((r,i)=>i>0 && String(r[ah.indexOf('application_id')])===applicationId);
    if(rowIndex<1) throw appError_('NOT_FOUND','Application was not found.',404);
    const row=appValues[rowIndex];
    const statusIndex=ah.indexOf('review_status');
    if(String(row[statusIndex])!=='PENDING') throw appError_('CONFLICT','This application has already been reviewed.',409);
    const now=new Date().toISOString();
    let schoolId='';
    let rawActivationKey='';
    let provisioningStatus='NOT_STARTED';
    let provisioningResult={};
    if(decision==='APPROVE') {
      const planId=requireText_(input.planId,'plan ID',100);
      const planSheet=ss.getSheetByName('Plans');
      const plans=planSheet.getDataRange().getValues();
      const ph=plans[0].map(String);
      const plan=plans.slice(1).find(r=>String(r[ph.indexOf('plan_id')])===planId && String(r[ph.indexOf('status')])==='ACTIVE');
      if(!plan) throw appError_('VALIDATION_ERROR','Select an existing ACTIVE plan.',422);
      // Claim the application before multi-sheet writes. Sheets are not transactional;
      // a PROCESSING_APPROVAL row requires manual reconciliation rather than unsafe retry.
      appSheet.getRange(rowIndex+1,statusIndex+1).setValue('PROCESSING_APPROVAL');
      schoolId='sch_'+Utilities.getUuid().replace(/-/g,'');
      const schoolSheet=ss.getSheetByName('Schools');
      const sh=schoolSheet.getRange(1,1,1,schoolSheet.getLastColumn()).getValues()[0].map(String);
      const school={
        school_id:schoolId,legal_name:row[ah.indexOf('requested_name')],display_name:row[ah.indexOf('requested_name')],
        school_type:row[ah.indexOf('school_type')],school_levels_json:row[ah.indexOf('school_levels_json')]||JSON.stringify(String(row[ah.indexOf('school_type')])==='NURSERY_PRIMARY'?['NURSERY','PRIMARY']:String(row[ah.indexOf('school_type')])==='PRIMARY'?['PRIMARY']:String(row[ah.indexOf('school_type')])==='SECONDARY'?['SECONDARY']:String(row[ah.indexOf('school_type')])==='COMBINED'?['NURSERY','PRIMARY','SECONDARY']:[]),contact_email:row[ah.indexOf('applicant_email')],
        contact_phone:row[ah.indexOf('applicant_phone')],status:'ACTIVATION_PENDING',
        created_at:now,updated_at:now,region:row[ah.indexOf('region')] || 'Nigeria',timezone:'Africa/Lagos'
      };
      schoolSheet.appendRow(sh.map(k=>school[k]===undefined?'':school[k]));
      const resultSchoolCol=ah.indexOf('resulting_school_id'),approvedPlanCol=ah.indexOf('approved_plan_id');
      if(resultSchoolCol>=0)appSheet.getRange(rowIndex+1,resultSchoolCol+1).setValue(schoolId);
      if(approvedPlanCol>=0)appSheet.getRange(rowIndex+1,approvedPlanCol+1).setValue(planId);
      provisioningResult=provisionSchoolTenant_(schoolId,String(school.display_name));
      provisioningStatus=provisioningResult.status;
      const subscriptionId='sub_'+Utilities.getUuid().replace(/-/g,'');
      const subSheet=ss.getSheetByName('Subscriptions');
      const suh=subSheet.getRange(1,1,1,subSheet.getLastColumn()).getValues()[0].map(String);
      const planLimits=(()=>{try{return JSON.parse(String(plan[ph.indexOf('limits_json')]||'{}'));}catch(_){return {};}})();
      const isDemo=String(plan[ph.indexOf('billing_period')]).toUpperCase()==='DEMO';
      const demoEnd=isDemo?new Date(Date.now()+Math.max(1,Math.min(365,Number(planLimits.durationDays)||14))*86400000).toISOString():'';
      const sub={subscription_id:subscriptionId,school_id:schoolId,plan_id:planId,status:isDemo?'TRIAL':'PENDING_ACTIVATION',starts_at:isDemo?now:'',trial_ends_at:demoEnd,current_period_ends_at:'',grace_ends_at:'',suspended_at:'',cancelled_at:'',created_at:now,updated_at:now};
      subSheet.appendRow(suh.map(k=>sub[k]===undefined?'':sub[k]));
      rawActivationKey=createActivationKey_();
      const keySheet=ss.getSheetByName('ActivationKeys');
      const kh=keySheet.getRange(1,1,1,keySheet.getLastColumn()).getValues()[0].map(String);
      const keyRecord={key_id:'key_'+Utilities.getUuid().replace(/-/g,''),school_id:schoolId,key_hash:sha256_(rawActivationKey),
        expires_at:new Date(Date.now()+ACTIVATION_KEY_HOURS*3600000).toISOString(),used_at:'',revoked_at:'',
        created_by:principal.userId,created_at:now,application_id:applicationId};
      keySheet.appendRow(kh.map(k=>keyRecord[k]===undefined?'':keyRecord[k]));
    }
    appSheet.getRange(rowIndex+1,statusIndex+1).setValue(decision==='APPROVE'?'APPROVED':'REJECTED');
    const set=(field,value)=>{const i=ah.indexOf(field);if(i>=0)appSheet.getRange(rowIndex+1,i+1).setValue(value);};
    set('reviewed_by',principal.userId);set('reviewed_at',now);set('review_notes',reason);set('resulting_school_id',schoolId);
    appendAudit_(decision==='APPROVE'?'SCHOOL_APPLICATION_APPROVED':'SCHOOL_APPLICATION_REJECTED','APPLICATION',applicationId,'SUCCESS',
      {schoolId:schoolId,planId:decision==='APPROVE'?String(input.planId):'',reason:reason});
    return decision==='APPROVE'
      ? {applicationId:applicationId,schoolId:schoolId,status:'ACTIVATION_PENDING',activationKey:rawActivationKey,activationKeyExpiresAt:new Date(Date.now()+ACTIVATION_KEY_HOURS*3600000).toISOString(),provisioning:provisioningStatus,portalUrl:provisioningResult.frontendUrl||'',portalSlug:provisioningResult.frontendSlug||''}
      : {applicationId:applicationId,status:'REJECTED'};
  } finally { lock.releaseLock(); }
}

function recoverSchoolApplication_(principal,input){
 requirePlatformRole_(principal);
 const applicationId=requireText_(input.applicationId,'application ID',100),reason=requireText_(input.reason||'Resume interrupted school approval.','recovery reason',500);
 const lock=LockService.getScriptLock();lock.waitLock(15000);
 try{
  const ss=getRegistrySpreadsheet_(),apps=ss.getSheetByName('SchoolApplications'),av=apps.getDataRange().getValues(),ah=av[0].map(String);
  const pos=av.findIndex((r,i)=>i>0&&String(r[ah.indexOf('application_id')])===applicationId);
  if(pos<1)throw appError_('NOT_FOUND','Application was not found.',404);
  if(String(av[pos][ah.indexOf('review_status')])!=='PROCESSING_APPROVAL')throw appError_('CONFLICT','Only an interrupted approval can be recovered.',409);
  const schoolId=String(av[pos][ah.indexOf('resulting_school_id')]||''),planId=String(av[pos][ah.indexOf('approved_plan_id')]||'');
  if(!schoolId||!planId)throw appError_('CONFLICT','The approval record is missing its school or plan reference and needs manual review.',409);
  const school=readSchool_(ss,schoolId);if(!school)throw appError_('NOT_FOUND','The school record was not created.',404);
  const plans=ss.getSheetByName('Plans').getDataRange().getValues(),ph=plans[0].map(String);
  if(!plans.slice(1).some(r=>String(r[ph.indexOf('plan_id')])===planId&&String(r[ph.indexOf('status')])==='ACTIVE'))throw appError_('CONFLICT','The original plan is no longer active.',409);
  const provisioning=provisionSchoolTenant_(schoolId,String(school.display_name||school.legal_name));
  const subs=ss.getSheetByName('Subscriptions'),sv=subs.getDataRange().getValues(),sh=sv[0].map(String);
  const existing=sv.findIndex((r,i)=>i>0&&String(r[sh.indexOf('school_id')])===schoolId&&String(r[sh.indexOf('plan_id')])===planId&&['PENDING_ACTIVATION','ACTIVE'].indexOf(String(r[sh.indexOf('status')]))>=0);
  if(existing<1){const record={subscription_id:'sub_'+Utilities.getUuid().replace(/-/g,''),school_id:schoolId,plan_id:planId,status:'PENDING_ACTIVATION',created_at:new Date().toISOString(),updated_at:new Date().toISOString()};subs.appendRow(sh.map(k=>record[k]===undefined?'':record[k]));}
  const keys=ss.getSheetByName('ActivationKeys'),kv=keys.getDataRange().getValues(),kh=kv[0].map(String);
  kv.slice(1).forEach((r,i)=>{if(String(r[kh.indexOf('school_id')])===schoolId&&!r[kh.indexOf('used_at')])keys.getRange(i+2,kh.indexOf('revoked_at')+1).setValue(new Date().toISOString());});
  const rawKey=createActivationKey_(),now=new Date().toISOString(),expires=new Date(Date.now()+ACTIVATION_KEY_HOURS*3600000).toISOString();
  const keyRecord={key_id:'key_'+Utilities.getUuid().replace(/-/g,''),school_id:schoolId,key_hash:sha256_(rawKey),expires_at:expires,used_at:'',revoked_at:'',created_by:principal.userId,created_at:now,application_id:applicationId};
  keys.appendRow(kh.map(k=>keyRecord[k]===undefined?'':keyRecord[k]));
  const set=(field,value)=>{const ix=ah.indexOf(field);if(ix>=0)apps.getRange(pos+1,ix+1).setValue(value);};
  set('review_status','APPROVED');set('reviewed_by',principal.userId);set('reviewed_at',now);set('review_notes',reason);
  appendAudit_('SCHOOL_APPLICATION_RECOVERED','APPLICATION',applicationId,'SUCCESS',{schoolId:schoolId,planId:planId,provisioning:provisioning.status},principal);
  return {applicationId:applicationId,schoolId:schoolId,status:'ACTIVATION_PENDING',activationKey:rawKey,activationKeyExpiresAt:expires,provisioning:provisioning.status,portalUrl:provisioning.frontendUrl};
 }finally{lock.releaseLock();}
}
function createActivationKey_() {
  const bytes=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,randomToken_()+randomToken_());
  return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/,'').toUpperCase();
}
function appError_(code,message,status) {
  const e=new Error(message);e.code=code;e.status=status;return e;
}

/* ==================== Activation.gs ==================== */

/** One-time school activation and first school administrator access. */
const SCHOOL_SESSION_HOURS=8;
function redeemActivationKey_(input) {
  input=input||{};
  const key=requireText_(input.activationKey,'activation key',200).trim().toUpperCase();
  const email=requireText_(input.email,'administrator email',180).toLowerCase();
  const name=requireText_(input.administratorName,'administrator name',120);
  const password=String(input.password||'');
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw appError_('VALIDATION_ERROR','A valid administrator email is required.',422);
  const platformEmail=String(PropertiesService.getScriptProperties().getProperty('VICORA_SUPER_ADMIN_EMAIL')||'').toLowerCase();
  if(email===platformEmail) throw appError_('CONFLICT','Use a separate email for the school administrator account.',409);
  enforceActivationRateLimit_(email);
  if(password.length<14||password.length>256) throw appError_('VALIDATION_ERROR','Password must be 14–256 characters.',422);
  const lock=LockService.getScriptLock();lock.waitLock(10000);
  try {
    const ss=getRegistrySpreadsheet_();
    const keySheet=ss.getSheetByName('ActivationKeys'), kv=keySheet.getDataRange().getValues(), kh=kv[0].map(String);
    const hash=sha256_(key);
    let keyRow=-1;
    for(let i=1;i<kv.length;i++) if(constantTimeEqual_(String(kv[i][kh.indexOf('key_hash')]),hash)){keyRow=i+1;break;}
    if(keyRow<2) throw appError_('INVALID_ACTIVATION','Activation key is invalid or unavailable.',400);
    const record=kv[keyRow-1], schoolId=String(record[kh.indexOf('school_id')]);
    const expires=new Date(record[kh.indexOf('expires_at')]).getTime();
    if(record[kh.indexOf('revoked_at')]||!expires||expires<=Date.now())
      throw appError_('INVALID_ACTIVATION','Activation key is invalid or unavailable.',400);

    const schoolSheet=ss.getSheetByName('Schools'), sv=schoolSheet.getDataRange().getValues(), sh=sv[0].map(String);
    const schoolIndex=sv.findIndex((r,i)=>i>0&&String(r[sh.indexOf('school_id')])===schoolId);
    if(schoolIndex<1) throw appError_('NOT_FOUND','The school linked to this key was not found.',404);
    const school=sv[schoolIndex];
    if(String(school[sh.indexOf('contact_email')]).toLowerCase()!==email)
      throw appError_('FORBIDDEN','Use the contact email registered for this school.',403);

    const admins=ss.getSheetByName('SchoolAdministrators'), av=admins.getDataRange().getValues(), ah=av[0].map(String);
    const emailIndex=ah.indexOf('email'), schoolAdminIndex=ah.indexOf('school_id');
    const existingIndex=av.findIndex((r,i)=>i>0&&String(r[emailIndex]).toLowerCase()===email);
    const subs=ss.getSheetByName('Subscriptions'), subValues=subs.getDataRange().getValues(), subHeaders=subValues[0].map(String);
    const subIndex=subValues.findIndex((r,i)=>i>0&&String(r[subHeaders.indexOf('school_id')])===schoolId&&
      ['PENDING_ACTIVATION','TRIAL','ACTIVE'].indexOf(String(r[subHeaders.indexOf('status')]))>=0);
    if(subIndex<1) throw appError_('CONFLICT','A pending or active school subscription was not found.',409);
    const subRow=subIndex+1, subStatus=String(subValues[subIndex][subHeaders.indexOf('status')]);
    const now=new Date().toISOString();
    let userId='';

    // A retry after a timed-out response, or after a partial Sheets write, may
    // complete only the same school's existing administrator account.
    if(existingIndex>0) {
      const existing=av[existingIndex];
      if(String(existing[schoolAdminIndex])!==schoolId)
        throw appError_('CONFLICT','An administrator account already exists for this email.',409);
      const active=String(existing[ah.indexOf('status')])==='ACTIVE';
      const verifier=pbkdf2_(password,String(existing[ah.indexOf('password_salt')]),Number(existing[ah.indexOf('password_iterations')])||AUTH_ITERATIONS);
      if(!active||!constantTimeEqual_(verifier,String(existing[ah.indexOf('password_hash')])))
        throw appError_('CONFLICT','An activation attempt already created this administrator. Use the same password to safely finish activation.',409);
      userId=String(existing[ah.indexOf('user_id')]);
    } else {
      if(String(school[sh.indexOf('status')])!=='ACTIVATION_PENDING'||record[kh.indexOf('used_at')])
        throw appError_('CONFLICT','This school is not awaiting activation.',409);
      const salt=randomToken_(), verifier=pbkdf2_(password,salt,AUTH_ITERATIONS);
      userId='usr_'+Utilities.getUuid().replace(/-/g,'');
      const admin={administrator_id:'adm_'+Utilities.getUuid().replace(/-/g,''),school_id:schoolId,user_id:userId,
        role:'SCHOOL_ADMIN',status:'ACTIVE',created_at:now,name:name,email:email,password_salt:salt,
        password_hash:verifier,password_iterations:AUTH_ITERATIONS,updated_at:now,last_login_at:''};
      admins.appendRow(ah.map(h=>admin[h]===undefined?'':admin[h]));
    }

    // If the key was already consumed, return success only when all activation
    // records agree. This makes a lost HTTP response safe to retry.
    if(record[kh.indexOf('used_at')]) {
      const trialExpiry=new Date(subValues[subIndex][subHeaders.indexOf('trial_ends_at')]||'').getTime();
      const trialActive=subStatus==='TRIAL'&&Number.isFinite(trialExpiry)&&trialExpiry>Date.now();
      if(String(school[sh.indexOf('status')])!=='ACTIVE'||(subStatus!=='ACTIVE'&&!trialActive))
        throw appError_('CONFLICT','Activation is partially complete and requires administrator reconciliation.',409);
      return {schoolId:schoolId,schoolName:String(school[sh.indexOf('display_name')]),administratorUserId:userId,status:'ACTIVE',alreadyActivated:true};
    }

    if(String(school[sh.indexOf('status')])!=='ACTIVATION_PENDING'&&String(school[sh.indexOf('status')])!=='ACTIVE')
      throw appError_('CONFLICT','This school is not eligible for activation.',409);
    // Complete the remaining writes idempotently. Sheets has no multi-tab
    // transaction, so the same key + same admin password is required to retry.
    if(subStatus==='PENDING_ACTIVATION') {
      subs.getRange(subRow,subHeaders.indexOf('status')+1).setValue('ACTIVE');
      if(!subValues[subIndex][subHeaders.indexOf('starts_at')])subs.getRange(subRow,subHeaders.indexOf('starts_at')+1).setValue(now);
      const planRows=ss.getSheetByName('Plans').getDataRange().getValues(),planHeaders=planRows[0].map(String),planRow=planRows.slice(1).find(r=>String(r[planHeaders.indexOf('plan_id')])===String(subValues[subIndex][subHeaders.indexOf('plan_id')]));
      if(planRow){const period=String(planRow[planHeaders.indexOf('billing_period')]).toUpperCase(),days=period==='MONTHLY'?30:period==='TERMLY'?90:period==='YEARLY'||period==='ANNUAL'?365:0;if(days)subs.getRange(subRow,subHeaders.indexOf('current_period_ends_at')+1).setValue(new Date(Date.now()+days*86400000).toISOString());}
      subs.getRange(subRow,subHeaders.indexOf('updated_at')+1).setValue(now);
    }
    if(String(school[sh.indexOf('status')])!=='ACTIVE') {
      schoolSheet.getRange(schoolIndex+1,sh.indexOf('status')+1).setValue('ACTIVE');
      schoolSheet.getRange(schoolIndex+1,sh.indexOf('updated_at')+1).setValue(now);
    }
    keySheet.getRange(keyRow,kh.indexOf('used_at')+1).setValue(now);
    appendAudit_('SCHOOL_ACTIVATED','SCHOOL',schoolId,'SUCCESS',{administratorUserId:userId});
    return {schoolId:schoolId,schoolName:String(school[sh.indexOf('display_name')]),administratorUserId:userId,status:'ACTIVE',alreadyActivated:false};
  } finally {lock.releaseLock();}
}

function authenticateSchoolAdmin_(email,password) {
  const normalized=String(email||'').trim().toLowerCase();
  const attemptRow=enforceLoginRateLimit_(normalized);
  const ss=getRegistrySpreadsheet_(),sheet=ss.getSheetByName('SchoolAdministrators');
  const values=sheet.getDataRange().getValues(),headers=values[0].map(String);
  const emailIndex=headers.indexOf('email');
  let match=null,rowNumber=-1;
  for(let i=1;i<values.length;i++) if(String(values[i][emailIndex]).toLowerCase()===normalized){match=values[i];rowNumber=i+1;break;}
  const active=!!match&&String(match[headers.indexOf('status')])==='ACTIVE';
  const salt=active?String(match[headers.indexOf('password_salt')]):'';
  const iterations=active?Number(match[headers.indexOf('password_iterations')]):AUTH_ITERATIONS;
  const supplied=pbkdf2_(String(password||''),salt||randomToken_(),iterations||AUTH_ITERATIONS);
  const valid=active&&constantTimeEqual_(supplied,String(match[headers.indexOf('password_hash')]));
  recordLoginAttempt_(normalized,valid,attemptRow);
  if(!valid) {
    appendAudit_('SCHOOL_ADMIN_LOGIN','SCHOOL_ADMIN','email','DENIED',{email:normalized});
    throw authError_('INVALID_CREDENTIALS','Email or password is incorrect.',401);
  }
  const now=new Date(),expires=new Date(now.getTime()+SCHOOL_SESSION_HOURS*3600000);
  const rawToken=randomToken_()+randomToken_();
  const userId=String(match[headers.indexOf('user_id')]),schoolId=String(match[headers.indexOf('school_id')]);
  createSession_(rawToken,userId,'SCHOOL_ADMIN',schoolId,now,expires);
  sheet.getRange(rowNumber,headers.indexOf('last_login_at')+1).setValue(now.toISOString());
  appendAudit_('SCHOOL_ADMIN_LOGIN','SCHOOL',schoolId,'SUCCESS',{administratorUserId:userId});
  return {token:rawToken,expiresAt:expires.toISOString(),role:'SCHOOL_ADMIN',schoolId:schoolId};
}

function getSchoolContext_(principal) {
  requireSchoolAdmin_(principal);
  const ss=getRegistrySpreadsheet_(),sheet=ss.getSheetByName('Schools'),values=sheet.getDataRange().getValues(),headers=values[0].map(String);
  const row=values.find((r,i)=>i>0&&String(r[headers.indexOf('school_id')])===principal.schoolId);
  if(!row||String(row[headers.indexOf('status')])!=='ACTIVE') throw authError_('SCHOOL_INACTIVE','School access is not active.',403);
  const fields=['school_id','legal_name','display_name','school_type','school_levels_json','status','region','timezone'];
  const result={};fields.forEach(k=>{const i=headers.indexOf(k);if(i>=0)result[k]=row[i];});
  return result;
}
function requireSchoolAdmin_(principal) {
  if(!principal||!principal.sessionValidated||principal.role!=='SCHOOL_ADMIN'||!principal.schoolId)
    throw authError_('FORBIDDEN','School administrator permission is required.',403);
}

function enforceActivationRateLimit_(email) {
 const lock=LockService.getScriptLock();lock.waitLock(10000);
 try {
  const sheet=getRegistrySpreadsheet_().getSheetByName('ActivationAttempts'),values=sheet.getDataRange().getValues(),cutoff=Date.now()-15*60*1000;
  let attempts=0;
  for(let i=1;i<values.length;i++)if(String(values[i][0])===email&&new Date(values[i][1]).getTime()>cutoff)attempts++;
  if(attempts>=8)throw appError_('RATE_LIMITED','Too many activation attempts. Try again later.',429);
  sheet.appendRow([email,new Date().toISOString()]);
 } finally {lock.releaseLock();}
}

/* ==================== FeaturePolicy.gs ==================== */

const FEATURE_STATES = {PLANNED:'PLANNED',AVAILABLE:'AVAILABLE',DEPRECATED:'DEPRECATED'};
const SUBSCRIPTION_ALLOWED_STATES = ['TRIAL','ACTIVE','PAYMENT_DUE'];

function evaluateFeatureAccess_(principal, feature, subscription, planEntitled, assignment, now) {
  if (!principal || !principal.userId || !principal.schoolId || principal.sessionValidated !== true)
    return {allowed:false,reason:'INVALID_PRINCIPAL'};
  if (!feature || feature.implementation_status !== FEATURE_STATES.AVAILABLE || feature.platform_enabled !== true)
    return {allowed:false,reason:'FEATURE_UNAVAILABLE'};
  if (!subscription || SUBSCRIPTION_ALLOWED_STATES.indexOf(subscription.status) === -1)
    return {allowed:false,reason:'SUBSCRIPTION_NOT_ACTIVE'};
  const current = now || new Date();
  if (subscription.status === 'TRIAL') {
    const trialEnd = new Date(subscription.trial_ends_at || '').getTime();
    if (!Number.isFinite(trialEnd) || trialEnd <= current.getTime()) return {allowed:false,reason:'TRIAL_EXPIRED'};
  }
  if (subscription.status === 'PAYMENT_DUE') {
    const graceEnd = new Date(subscription.grace_ends_at || '').getTime();
    if (!Number.isFinite(graceEnd) || graceEnd <= current.getTime()) return {allowed:false,reason:'PAYMENT_GRACE_EXPIRED'};
  }
  if (assignment && assignment.enabled === false)
    return {allowed:false,reason:'SCHOOL_DISABLED'};
  const explicitGrant = !!(assignment && assignment.enabled === true &&
    (assignment.source === 'SUPER_ADMIN_GRANT' || assignment.source === 'SUPER_ADMIN_OVERRIDE'));
  if (!planEntitled && !explicitGrant) return {allowed:false,reason:'NOT_ENTITLED'};
  if (assignment && assignment.ends_at) {
    const assignmentEnd = new Date(assignment.ends_at).getTime();
    if (!Number.isFinite(assignmentEnd) || assignmentEnd <= current.getTime()) return {allowed:false,reason:'ASSIGNMENT_EXPIRED'};
  }
  if (assignment && assignment.starts_at) {
    const assignmentStart = new Date(assignment.starts_at).getTime();
    if (!Number.isFinite(assignmentStart)) return {allowed:false,reason:'ASSIGNMENT_NOT_STARTED'};
    if (assignmentStart > current.getTime()) return {allowed:false,reason:'ASSIGNMENT_NOT_STARTED'};
  }
  return {allowed:true,reason:explicitGrant?'SUPER_ADMIN_GRANT':'PLAN_ENTITLEMENT'};
}

function requireTenantMatch_(principal, requestedSchoolId) {
  if (!principal || principal.sessionValidated !== true || !principal.schoolId)
    throw new Error('A validated server-side principal is required.');
  if (requestedSchoolId && requestedSchoolId !== principal.schoolId) {
    const err = new Error('Tenant boundary violation.');
    err.code = 'TENANT_FORBIDDEN'; err.status = 403; throw err;
  }
  return principal.schoolId;
}

/* ==================== Governance.gs ==================== */

/** Platform-controlled feature catalogue, plan entitlements and tenant grants. */
function listFeatureCatalogue_() {
 const sheet=getRegistrySpreadsheet_().getSheetByName('FeatureCatalogue'),values=sheet.getDataRange().getValues();
 if(values.length<2)return [];
 const h=values[0].map(String);
 return values.slice(1).filter(r=>r[0]).map(r=>rowObject_(h,r));
}
function saveFeatureCatalogueItem_(principal,input) {
 requirePlatformRole_(principal);
 const id=requireFeatureKey_(input.featureId),name=requireText_(input.name,'feature name',120);
 const description=requireText_(input.description,'feature description',500);
 const category=requireText_(input.category,'feature category',60);
 const status=String(input.implementationStatus||'PLANNED').toUpperCase();
 if(['PLANNED','AVAILABLE','DEPRECATED'].indexOf(status)<0)throw appError_('VALIDATION_ERROR','Invalid implementation status.',422);
 const enabled=parseBoolean_(input.platformEnabled,'platformEnabled');
 if(status==='AVAILABLE'&&enabled&&!requireText_(input.verificationEvidence,'verification evidence',300))
   throw appError_('VALIDATION_ERROR','Evidence is required before enabling an available capability.',422);
 if(status!=='AVAILABLE'&&enabled)throw appError_('VALIDATION_ERROR','Only AVAILABLE capabilities can be platform-enabled.',422);
 const lock=LockService.getScriptLock();lock.waitLock(10000);
 try{
  const sheet=getRegistrySpreadsheet_().getSheetByName('FeatureCatalogue'),values=sheet.getDataRange().getValues(),h=values[0].map(String);
  const idx=values.findIndex((r,i)=>i>0&&String(r[h.indexOf('feature_id')])===id),now=new Date().toISOString();
  const record={feature_id:id,name:name,description:description,category:category,implementation_status:status,platform_enabled:enabled,
   minimum_schema_version:String(input.minimumSchemaVersion||'1'),created_at:idx>0?values[idx][h.indexOf('created_at')]:now,updated_at:now};
  if(idx>0)sheet.getRange(idx+1,1,1,h.length).setValues([h.map(k=>record[k]===undefined?values[idx][h.indexOf(k)]:record[k])]);
  else sheet.appendRow(h.map(k=>record[k]===undefined?'':record[k]));
  appendAudit_('FEATURE_CATALOGUE_SAVED','FEATURE',id,'SUCCESS',{status:status,platformEnabled:enabled,evidence:status==='AVAILABLE'?String(input.verificationEvidence):''},principal);
  return record;
 }finally{lock.releaseLock();}
}
function listPlans_() {
 const ss=getRegistrySpreadsheet_(),sheet=ss.getSheetByName('Plans'),values=sheet.getDataRange().getValues();
 if(values.length<2)return [];
 const h=values[0].map(String),ent=ss.getSheetByName('PlanFeatureEntitlements'),ev=ent.getDataRange().getValues(),eh=ev[0].map(String);
 return values.slice(1).filter(r=>r[0]).map(r=>{
  const p=rowObject_(h,r);p.features=ev.slice(1).filter(x=>String(x[eh.indexOf('plan_id')])===String(p.plan_id)).map(x=>({featureId:x[eh.indexOf('feature_id')],included:x[eh.indexOf('included')]===true||String(x[eh.indexOf('included')]).toUpperCase()==='TRUE',limitsJson:x[eh.indexOf('limits_json')]}));return p;
 });
}
function savePlan_(principal,input) {
 requirePlatformRole_(principal);
 const id=String(input.planId||'').trim()||('plan_'+Utilities.getUuid().replace(/-/g,''));
 const name=requireText_(input.name,'plan name',100),description=String(input.description||'').trim().slice(0,500);
 const status=String(input.status||'ACTIVE').toUpperCase();
 if(['ACTIVE','INACTIVE','ARCHIVED'].indexOf(status)<0)throw appError_('VALIDATION_ERROR','Invalid plan status.',422);
 const period=String(input.billingPeriod||'CUSTOM').toUpperCase();
 if(['DEMO','MONTHLY','TERMLY','YEARLY','QUARTERLY','ANNUAL','CUSTOM','FREE'].indexOf(period)<0)throw appError_('VALIDATION_ERROR','Invalid billing period.',422);
 const limits=input.limits&&typeof input.limits==='object'?JSON.stringify(input.limits):'{}';
 if(input.limits&&input.limits.durationDays!==undefined&&(!Number.isFinite(Number(input.limits.durationDays))||Number(input.limits.durationDays)<1||Number(input.limits.durationDays)>365))throw appError_('VALIDATION_ERROR','Plan duration must be between 1 and 365 days.',422);
 if(input.limits&&input.limits.students!==undefined&&(!Number.isFinite(Number(input.limits.students))||Number(input.limits.students)<1))throw appError_('VALIDATION_ERROR','Student limit must be a positive number.',422);
 if(input.limits&&input.limits.price!==undefined&&(!Number.isFinite(Number(input.limits.price))||Number(input.limits.price)<0))throw appError_('VALIDATION_ERROR','Price cannot be negative.',422);
 const lock=LockService.getScriptLock();lock.waitLock(10000);
 try{
  const sheet=getRegistrySpreadsheet_().getSheetByName('Plans'),values=sheet.getDataRange().getValues(),h=values[0].map(String);
  const idx=values.findIndex((r,i)=>i>0&&String(r[h.indexOf('plan_id')])===id),now=new Date().toISOString();
  const record={plan_id:id,name:name,description:description,status:status,billing_period:period,limits_json:limits,
   created_at:idx>0?values[idx][h.indexOf('created_at')]:now,updated_at:now};
  if(idx>0)sheet.getRange(idx+1,1,1,h.length).setValues([h.map(k=>record[k]===undefined?values[idx][h.indexOf(k)]:record[k])]);
  else sheet.appendRow(h.map(k=>record[k]===undefined?'':record[k]));
  appendAudit_('PLAN_SAVED','PLAN',id,'SUCCESS',{status:status,billingPeriod:period},principal);
  return record;
 }finally{lock.releaseLock();}
}
function setPlanFeature_(principal,input) {
 requirePlatformRole_(principal);
 const planId=requireText_(input.planId,'plan ID',100),featureId=requireFeatureKey_(input.featureId);
 const included=parseBoolean_(input.included,'included');
 const catalogue=listFeatureCatalogue_().find(f=>String(f.feature_id)===featureId);
 if(!catalogue||catalogue.implementation_status!=='AVAILABLE'||catalogue.platform_enabled!==true)
   throw appError_('CONFLICT','Only platform-enabled AVAILABLE features can be added to a plan.',409);
 const sheet=getRegistrySpreadsheet_().getSheetByName('Plans'),pv=sheet.getDataRange().getValues(),ph=pv[0].map(String);
 if(!pv.slice(1).some(r=>String(r[ph.indexOf('plan_id')])===planId&&String(r[ph.indexOf('status')])==='ACTIVE'))
   throw appError_('NOT_FOUND','An ACTIVE plan was not found.',404);
 const ent=getRegistrySpreadsheet_().getSheetByName('PlanFeatureEntitlements'),values=ent.getDataRange().getValues(),h=values[0].map(String);
 const idx=values.findIndex((r,i)=>i>0&&String(r[h.indexOf('plan_id')])===planId&&String(r[h.indexOf('feature_id')])===featureId);
 const record={plan_id:planId,feature_id:featureId,included:included,limits_json:JSON.stringify(input.limits||{})};
 if(idx>0)ent.getRange(idx+1,1,1,h.length).setValues([h.map(k=>record[k]===undefined?values[idx][h.indexOf(k)]:record[k])]);
 else ent.appendRow(h.map(k=>record[k]===undefined?'':record[k]));
 appendAudit_('PLAN_FEATURE_CHANGED','PLAN',planId,'SUCCESS',{featureId:featureId,included:included},principal);
 return record;
}
function listSchoolFeatureAccess_(schoolId) {
 const ss=getRegistrySpreadsheet_(),school=readSchool_(ss,schoolId);
 if(!school)throw appError_('NOT_FOUND','School was not found.',404);
 const subs=ss.getSheetByName('Subscriptions'),sv=subs.getDataRange().getValues(),sh=sv[0].map(String);
 const subRow=sv.slice(1).find(r=>String(r[sh.indexOf('school_id')])===schoolId);
 const subscription=subRow?rowObject_(sh,subRow):null;
 const plans=listPlans_(),plan=subscription?plans.find(p=>String(p.plan_id)===String(subscription.plan_id)&&String(p.status)==='ACTIVE'):null;
 const schoolEligible=school.status==='ACTIVE'||(school.status==='PAYMENT_DUE'&&subscription&&subscription.grace_ends_at&&new Date(subscription.grace_ends_at).getTime()>Date.now());
 const accessSubscription=schoolEligible?subscription:null;
 const entitlements=new Set((plan&&schoolEligible?(plan.features||[]):[]).filter(x=>x.included).map(x=>String(x.featureId)));
 const assignments=ss.getSheetByName('SchoolFeatureAssignments'),av=assignments.getDataRange().getValues(),ah=av[0].map(String);
 const amap={};av.slice(1).filter(r=>String(r[ah.indexOf('school_id')])===schoolId).forEach(r=>amap[String(r[ah.indexOf('feature_id')])]=rowObject_(ah,r));
 const now=new Date(),features=listFeatureCatalogue_().map(f=>{
  const rawAssignment=amap[String(f.feature_id)]||null;
  const a=rawAssignment?Object.assign({},rawAssignment,{enabled:rawAssignment.enabled===true||String(rawAssignment.enabled).toUpperCase()==='TRUE'}):null;
  const policyFeature=Object.assign({},f,{platform_enabled:f.platform_enabled===true||String(f.platform_enabled).toUpperCase()==='TRUE'});
  const result=evaluateFeatureAccess_({userId:'platform-view',schoolId:schoolId,sessionValidated:true},policyFeature,
   accessSubscription,entitlements.has(String(f.feature_id)),a,now);
  return {featureId:f.feature_id,name:f.name,description:f.description,category:f.category,
   implementationStatus:f.implementation_status,platformEnabled:f.platform_enabled===true||String(f.platform_enabled).toUpperCase()==='TRUE',
   planIncluded:entitlements.has(String(f.feature_id)),assignment:a?{enabled:a.enabled===true||String(a.enabled).toUpperCase()==='TRUE',source:a.source,startsAt:a.starts_at,endsAt:a.ends_at,reason:a.reason}:null,
   allowed:result.allowed,reason:result.reason};
 });
 return {school:{schoolId:schoolId,name:school.display_name||school.legal_name,status:school.status},subscription:subscription,plan:plan?{planId:plan.plan_id,name:plan.name}:null,features:features};
}
function setSchoolFeatureAssignment_(principal,input) {
 requirePlatformRole_(principal);
 const schoolId=requireText_(input.schoolId,'school ID',100),featureId=requireFeatureKey_(input.featureId);
 const enabled=parseBoolean_(input.enabled,'enabled'),reason=requireText_(input.reason,'reason',500);
 const school=readSchool_(getRegistrySpreadsheet_(),schoolId);
 if(!school)throw appError_('NOT_FOUND','School was not found.',404);
 const feature=listFeatureCatalogue_().find(f=>String(f.feature_id)===featureId);
 if(!feature)throw appError_('NOT_FOUND','Feature was not found.',404);
 if(enabled&&(feature.implementation_status!=='AVAILABLE'||!(feature.platform_enabled===true||String(feature.platform_enabled).toUpperCase()==='TRUE')))
   throw appError_('CONFLICT','This capability is not available platform-wide.',409);
 const source=String(input.source||'SUPER_ADMIN_OVERRIDE').toUpperCase();
 if(['SUPER_ADMIN_GRANT','SUPER_ADMIN_OVERRIDE'].indexOf(source)<0)throw appError_('VALIDATION_ERROR','Invalid assignment source.',422);
 const startDate=input.startsAt?new Date(input.startsAt):null,endDate=input.endsAt?new Date(input.endsAt):null;
 if((startDate&&isNaN(startDate.getTime()))||(endDate&&isNaN(endDate.getTime())))throw appError_('VALIDATION_ERROR','Assignment dates must be valid dates.',422);
 const startsAt=startDate?startDate.toISOString():'',endsAt=endDate?endDate.toISOString():'';
 if(startsAt&&endsAt&&new Date(endsAt).getTime()<=new Date(startsAt).getTime())throw appError_('VALIDATION_ERROR','End date must be later than start date.',422);
 const lock=LockService.getScriptLock();lock.waitLock(10000);
 try{
  const sheet=getRegistrySpreadsheet_().getSheetByName('SchoolFeatureAssignments'),values=sheet.getDataRange().getValues(),h=values[0].map(String);
  const idx=values.findIndex((r,i)=>i>0&&String(r[h.indexOf('school_id')])===schoolId&&String(r[h.indexOf('feature_id')])===featureId);
  const now=new Date().toISOString(),record={school_id:schoolId,feature_id:featureId,enabled:enabled,source:source,
   starts_at:startsAt,ends_at:endsAt,reason:reason,changed_by:principal.userId,changed_at:now};
  if(idx>0)sheet.getRange(idx+1,1,1,h.length).setValues([h.map(k=>record[k]===undefined?values[idx][h.indexOf(k)]:record[k])]);
  else sheet.appendRow(h.map(k=>record[k]===undefined?'':record[k]));
  appendAudit_('SCHOOL_FEATURE_ASSIGNMENT_CHANGED','SCHOOL',schoolId,'SUCCESS',{featureId:featureId,enabled:enabled,source:source,reason:reason,startsAt:startsAt,endsAt:endsAt},principal);
  return record;
 }finally{lock.releaseLock();}
}
function readSchool_(ss,schoolId) {
 const values=ss.getSheetByName('Schools').getDataRange().getValues(),h=values[0].map(String);
 const row=values.slice(1).find(r=>String(r[h.indexOf('school_id')])===schoolId);
 return row?rowObject_(h,row):null;
}
function rowObject_(headers,row) {const o={};headers.forEach((k,i)=>o[k]=row[i]);return o;}



function updateSchoolPortalSlug_(principal,input){
 requirePlatformRole_(principal);const schoolId=requireText_(input.schoolId,'school ID',100),slug=requireText_(input.slug,'portal slug',80).toLowerCase();
 if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))throw appError_('VALIDATION_ERROR','Slug may contain lowercase letters, numbers, and hyphens only.',422);
 const ss=getRegistrySpreadsheet_(),sh=ss.getSheetByName('Schools'),v=sh.getDataRange().getValues(),h=v[0].map(String),pos=v.findIndex((r,i)=>i>0&&String(r[h.indexOf('school_id')])===schoolId);
 if(pos<1)throw appError_('NOT_FOUND','School not found.',404);
 const slugCol=h.indexOf('frontend_slug'),urlCol=h.indexOf('frontend_url');if(slugCol<0||urlCol<0)throw appError_('SCHEMA_NOT_READY','Portal URL columns are missing; run schema setup.',409);
 if(v.slice(1).some((r,i)=>i+1!==pos&&String(r[slugCol]).toLowerCase()===slug))throw appError_('CONFLICT','This portal slug is already in use by another school.',409);
 const url=buildSchoolFrontendUrl_(slug);if(!url)throw appError_('CONFIG_REQUIRED','Set VICORA_SCHOOL_FRONTEND_BASE_URL in Script Properties before configuring portal URLs.',409);
 sh.getRange(pos+1,slugCol+1).setValue(slug);sh.getRange(pos+1,urlCol+1).setValue(url);appendAudit_('SCHOOL_PORTAL_URL_UPDATED','SCHOOL',schoolId,'SUCCESS',{slug:slug},principal);return {schoolId:schoolId,slug:slug,frontendUrl:url};
}

function getSchoolManagementDetail_(schoolId) {
 const ss=getRegistrySpreadsheet_(),school=readSchool_(ss,schoolId);
 if(!school)throw appError_('NOT_FOUND','School was not found.',404);
 const values=ss.getSheetByName('Subscriptions').getDataRange().getValues(),h=values[0].map(String);
 const row=values.slice(1).filter(r=>String(r[h.indexOf('school_id')])===schoolId).sort((a,b)=>new Date(b[h.indexOf('created_at')]).getTime()-new Date(a[h.indexOf('created_at')]).getTime())[0];
 const sub=row?rowObject_(h,row):null;
 const plans=listPlans_(),plan=sub?plans.find(p=>String(p.plan_id)===String(sub.plan_id)):null;
 const safeSchool={};['school_id','legal_name','display_name','school_type','contact_email','contact_phone','status','created_at','updated_at','region','timezone','frontend_slug','frontend_url','operational_database_ref','storage_root_ref'].forEach(k=>{if(school[k]!==undefined)safeSchool[k]=school[k];});
 const safeSub=sub?{}:null;if(safeSub) ['subscription_id','school_id','plan_id','status','starts_at','trial_ends_at','current_period_ends_at','grace_ends_at','suspended_at','cancelled_at','created_at','updated_at'].forEach(k=>{if(sub[k]!==undefined)safeSub[k]=sub[k];});
 return {school:safeSchool,subscription:safeSub,plan:plan?{planId:plan.plan_id,name:plan.name,status:plan.status}:null,
   featureAccess:listSchoolFeatureAccess_(schoolId)};
}
function updateSchoolProfile_(principal,input) {
 requirePlatformRole_(principal);
 const schoolId=requireText_(input.schoolId,'school ID',100);
 const lock=LockService.getScriptLock();lock.waitLock(10000);
 try {
  const ss=getRegistrySpreadsheet_(),sheet=ss.getSheetByName('Schools'),values=sheet.getDataRange().getValues(),h=values[0].map(String);
  const idx=values.findIndex((r,i)=>i>0&&String(r[h.indexOf('school_id')])===schoolId);
  if(idx<1)throw appError_('NOT_FOUND','School was not found.',404);
  const allowed={display_name:120,legal_name:180,contact_email:180,contact_phone:40,region:100,timezone:80};
  const changes={};
  Object.keys(allowed).forEach(k=>{if(input[k]!==undefined){const v=requireText_(input[k],k,allowed[k]);if(k==='contact_email'&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))throw appError_('VALIDATION_ERROR','A valid contact email is required.',422);changes[k]=v;}});
  if(!Object.keys(changes).length)throw appError_('VALIDATION_ERROR','No editable school profile fields were supplied.',422);
  Object.keys(changes).forEach(k=>sheet.getRange(idx+1,h.indexOf(k)+1).setValue(changes[k]));
  const now=new Date().toISOString();sheet.getRange(idx+1,h.indexOf('updated_at')+1).setValue(now);
  appendAudit_('SCHOOL_PROFILE_UPDATED','SCHOOL',schoolId,'SUCCESS',{fields:Object.keys(changes)},principal);
  return readSchool_(ss,schoolId);
 } finally {lock.releaseLock();}
}
function setSchoolSubscriptionStatus_(principal,input) {
 requirePlatformRole_(principal);
 const schoolId=requireText_(input.schoolId,'school ID',100),status=requireText_(input.status,'subscription status',30).toUpperCase();
 const reason=requireText_(input.reason,'subscription change reason',500);
 const allowed=['TRIAL','ACTIVE','PAYMENT_DUE','EXPIRED','SUSPENDED','CANCELLED'];
 if(allowed.indexOf(status)<0)throw appError_('VALIDATION_ERROR','Unsupported subscription status.',422);
 const trialDate=input.trialEndsAt?new Date(input.trialEndsAt):null,graceDate=input.graceEndsAt?new Date(input.graceEndsAt):null;
 if(trialDate&&isNaN(trialDate.getTime()))throw appError_('VALIDATION_ERROR','Trial end date is invalid.',422);
 if(graceDate&&isNaN(graceDate.getTime()))throw appError_('VALIDATION_ERROR','Grace end date is invalid.',422);
 if(status==='TRIAL'&&!trialDate)throw appError_('VALIDATION_ERROR','A trial end date is required for TRIAL status.',422);
 if(status==='PAYMENT_DUE'&&!graceDate)throw appError_('VALIDATION_ERROR','A grace end date is required for PAYMENT_DUE status.',422);
 const lock=LockService.getScriptLock();lock.waitLock(10000);
 try {
  const ss=getRegistrySpreadsheet_(),school=readSchool_(ss,schoolId);
  if(!school)throw appError_('NOT_FOUND','School was not found.',404);
  const sheet=ss.getSheetByName('Subscriptions'),values=sheet.getDataRange().getValues(),h=values[0].map(String);
  const idx=values.findIndex((r,i)=>i>0&&String(r[h.indexOf('school_id')])===schoolId&&['PENDING_ACTIVATION','TRIAL','ACTIVE','PAYMENT_DUE','EXPIRED','SUSPENDED'].indexOf(String(r[h.indexOf('status')]))>=0);
  if(idx<1)throw appError_('NOT_FOUND','An updatable subscription was not found.',404);
  const row=idx+1,now=new Date().toISOString();
  sheet.getRange(row,h.indexOf('status')+1).setValue(status);
  sheet.getRange(row,h.indexOf('updated_at')+1).setValue(now);
  if(status==='TRIAL'){
   sheet.getRange(row,h.indexOf('trial_ends_at')+1).setValue(trialDate.toISOString());
   if(!values[idx][h.indexOf('starts_at')])sheet.getRange(row,h.indexOf('starts_at')+1).setValue(now);
  }
  if(status==='PAYMENT_DUE')sheet.getRange(row,h.indexOf('grace_ends_at')+1).setValue(graceDate.toISOString());
  const schoolSheet=ss.getSheetByName('Schools'),sv=schoolSheet.getDataRange().getValues(),sh=sv[0].map(String);
  const sidx=sv.findIndex((r,i)=>i>0&&String(r[sh.indexOf('school_id')])===schoolId);
  const schoolState={TRIAL:'ACTIVE',ACTIVE:'ACTIVE',PAYMENT_DUE:'PAYMENT_DUE',EXPIRED:'EXPIRED',SUSPENDED:'SUSPENDED',CANCELLED:'CANCELLED'}[status];
  schoolSheet.getRange(sidx+1,sh.indexOf('status')+1).setValue(schoolState);
  schoolSheet.getRange(sidx+1,sh.indexOf('updated_at')+1).setValue(now);
  appendAudit_('SCHOOL_SUBSCRIPTION_STATUS_CHANGED','SCHOOL',schoolId,'SUCCESS',{status:status,reason:reason,trialEndsAt:trialDate?trialDate.toISOString():'',graceEndsAt:graceDate?graceDate.toISOString():''},principal);
  return {schoolId:schoolId,subscriptionStatus:status,schoolStatus:schoolState,updatedAt:now};
 } finally {lock.releaseLock();}
}

/* ==================== Code.gs ==================== */

const VICORA_API_VERSION='0.4.0';

/* ==================== TenantOperations.gs ==================== */
/**
 * Each approved school receives a separate operational spreadsheet and Drive folder.
 * The central registry stores only opaque resource IDs. School users never choose tenant IDs.
 */
const TENANT_SCHEMA_VERSION='2';
const TENANT_TABLES={
 Students:['record_id','admission_number','first_name','middle_name','last_name','gender','date_of_birth','class_id','arm','admission_date','status','parent_name','parent_email','parent_phone','address','notes','created_at','updated_at','deleted_at'],
 Staff:['record_id','staff_number','first_name','middle_name','last_name','email','phone','department','job_title','employment_type','qualification','date_employed','status','address','created_at','updated_at','deleted_at'],
 AcademicYears:['record_id','name','start_date','end_date','status','created_at','updated_at','deleted_at'],
 Terms:['record_id','academic_year_id','name','start_date','end_date','status','created_at','updated_at','deleted_at'],
 Classes:['record_id','name','level','description','status','created_at','updated_at','deleted_at'],
 Subjects:['record_id','name','subject_code','class_id','description','status','created_at','updated_at','deleted_at'],
 Assessments:['record_id','name','assessment_type','academic_year_id','term_id','class_id','subject_id','maximum_score','weight','start_date','end_date','status','created_at','updated_at','deleted_at'],
 Scores:['record_id','assessment_id','student_id','score','remark','entered_by','approved_by','approval_status','created_at','updated_at','deleted_at'],
 Fees:['record_id','name','academic_year_id','term_id','class_id','amount','due_date','description','status','created_at','updated_at','deleted_at'],
 Payments:['record_id','student_id','fee_id','amount','payment_date','payment_method','reference','receipt_number','recorded_by','status','notes','created_at','updated_at','deleted_at'],
 Timetables:['record_id','class_id','subject_id','staff_id','day_of_week','start_time','end_time','room','academic_year_id','term_id','created_at','updated_at','deleted_at'],
 Homework:['record_id','title','description','class_id','subject_id','staff_id','due_date','attachment_ref','status','created_at','updated_at','deleted_at'],
 HomeworkSubmissions:['record_id','homework_id','student_id','submission_text','attachment_ref','submitted_at','score','feedback','marked_by','status','created_at','updated_at','deleted_at'],
 Courses:['record_id','title','description','class_id','subject_id','status','created_by','created_at','updated_at','deleted_at'],
 Lessons:['record_id','course_id','title','content','video_url','resource_ref','sequence','status','created_at','updated_at','deleted_at'],
 Announcements:['record_id','title','message','audience','publish_at','expires_at','status','created_by','created_at','updated_at','deleted_at'],
 ParentAccounts:['record_id','name','email','phone','status','created_at','updated_at','deleted_at'],
 ParentStudentLinks:['record_id','parent_id','student_id','relationship','is_primary','created_at','updated_at','deleted_at'],
 Notifications:['record_id','recipient_type','recipient_id','title','message','channel','status','sent_at','created_at','deleted_at'],
 Documents:['record_id','owner_type','owner_id','file_name','mime_type','drive_file_id','category','uploaded_by','created_at','deleted_at'],
 SchoolSettings:['record_id','setting_key','setting_value','updated_by','created_at','updated_at','deleted_at'],
 Backups:['record_id','file_id','file_name','created_by','created_at','status']
};
const TENANT_FEATURE_BY_TABLE={
 Students:'student_records',Staff:'staff_records',AcademicYears:'academic_setup',Terms:'academic_setup',Classes:'academic_setup',Subjects:'academic_setup',
 Assessments:'assessment_results',Scores:'assessment_results',Fees:'fees_finance',Payments:'fees_finance',Timetables:'timetable',
 Homework:'homework',HomeworkSubmissions:'homework',Courses:'elearning',Lessons:'elearning',Announcements:'notifications',
 ParentAccounts:'parent_portal',ParentStudentLinks:'parent_portal',Notifications:'notifications',Documents:'document_management',SchoolSettings:'school_settings'
};
const TENANT_FIELDS={
 Students:['admission_number','first_name','middle_name','last_name','gender','date_of_birth','class_id','arm','admission_date','status','parent_name','parent_email','parent_phone','address','notes'],
 Staff:['staff_number','first_name','middle_name','last_name','email','phone','department','job_title','employment_type','qualification','date_employed','status','address'],
 AcademicYears:['name','start_date','end_date','status'],Terms:['academic_year_id','name','start_date','end_date','status'],
 Classes:['name','level','description','status'],Subjects:['name','subject_code','class_id','description','status'],
 Assessments:['name','assessment_type','academic_year_id','term_id','class_id','subject_id','maximum_score','weight','start_date','end_date','status'],
 Scores:['assessment_id','student_id','score','remark'],
 Fees:['name','academic_year_id','term_id','class_id','amount','due_date','description','status'],
 Payments:['student_id','fee_id','amount','payment_date','payment_method','reference','receipt_number','status','notes'],
 Timetables:['class_id','subject_id','staff_id','day_of_week','start_time','end_time','room','academic_year_id','term_id'],
 Homework:['title','description','class_id','subject_id','staff_id','due_date','attachment_ref','status'],
 HomeworkSubmissions:['homework_id','student_id','submission_text','attachment_ref','score','feedback','status'],
 Courses:['title','description','class_id','subject_id','status'],Lessons:['course_id','title','content','video_url','resource_ref','sequence','status'],
 Announcements:['title','message','audience','publish_at','expires_at','status'],
 ParentAccounts:['name','email','phone','status'],ParentStudentLinks:['parent_id','student_id','relationship','is_primary'],
 Notifications:['recipient_type','recipient_id','title','message','channel','status'],
 Documents:['owner_type','owner_id','file_name','mime_type','drive_file_id','category'],
 SchoolSettings:['setting_key','setting_value']
};
function provisionSchoolTenant_(schoolId,schoolName){
 const registry=getRegistrySpreadsheet_(),school=readSchool_(registry,schoolId);
 if(!school)throw appError_('NOT_FOUND','School not found for provisioning.',404);
 const safeName=String(schoolName||school.display_name||school.legal_name||'School').replace(/[\\\\\\/:*?"<>|]/g,' ').slice(0,70);
 const registrySheet=registry.getSheetByName('Schools'),values=registrySheet.getDataRange().getValues(),headers=values[0].map(String);
 const rowIndex=values.findIndex((r,i)=>i>0&&String(r[headers.indexOf('school_id')])===schoolId);
 if(rowIndex<1)throw appError_('NOT_FOUND','School registry row not found.',404);
 let folderId=String(school.storage_root_ref||''),databaseId=String(school.operational_database_ref||'');
 const folderWasExisting=!!folderId,databaseWasExisting=!!databaseId;
 if(!folderId){
  const folder=DriveApp.createFolder('VICORA - '+safeName+' ('+schoolId+')');folderId=folder.getId();
  registrySheet.getRange(rowIndex+1,headers.indexOf('storage_root_ref')+1).setValue(folderId);
 }
 let db;
 if(databaseId){db=SpreadsheetApp.openById(databaseId);}
 else{
  db=SpreadsheetApp.create('VICORA Data - '+safeName+' ('+schoolId+')');databaseId=db.getId();
  registrySheet.getRange(rowIndex+1,headers.indexOf('operational_database_ref')+1).setValue(databaseId);
 }
 // Tenant identity is verified before moving an existing spreadsheet into the school folder.
 /* Continue tenant schema initialization. */
 let first=db.getSheetByName('TenantInfo');
 if(!first){first=db.getSheets()[0];first.setName('TenantInfo');}
 if(first.getLastRow()===0)first.getRange(1,1,4,2).setValues([['school_id',schoolId],['schema_version',TENANT_SCHEMA_VERSION],['created_at',new Date().toISOString()],['product','VICORA School']]);
 const tenantInfo=first.getDataRange().getValues(),identity={};tenantInfo.forEach(r=>{if(r.length>=2)identity[String(r[0])]=String(r[1]);});
 if(identity.school_id&&identity.school_id!==schoolId)throw appError_('TENANT_IDENTITY_MISMATCH','Tenant spreadsheet is registered to a different school.',409);
 DriveApp.getFileById(databaseId).moveTo(DriveApp.getFolderById(folderId));
 if(!identity.school_id)first.appendRow(['school_id',schoolId]);
 if(!identity.schema_version)first.appendRow(['schema_version',TENANT_SCHEMA_VERSION]);else{const vi=tenantInfo.findIndex(r=>String(r[0])==='schema_version');if(vi>=0)first.getRange(vi+1,2).setValue(TENANT_SCHEMA_VERSION);}
 Object.keys(TENANT_TABLES).forEach(name=>{
  let sh=db.getSheetByName(name);if(!sh)sh=db.insertSheet(name);
  if(sh.getLastRow()===0){sh.getRange(1,1,1,TENANT_TABLES[name].length).setValues([TENANT_TABLES[name]]);sh.setFrozenRows(1);}
  else{const current=sh.getRange(1,1,1,Math.max(1,sh.getLastColumn())).getValues()[0].map(x=>String(x||'').trim()),missing=TENANT_TABLES[name].filter(k=>current.indexOf(k)<0);if(missing.length)sh.getRange(1,current.length+1,1,missing.length).setValues([missing]);}
 });
 registrySheet.getRange(rowIndex+1,headers.indexOf('updated_at')+1).setValue(new Date().toISOString());
 const frontend=ensureSchoolFrontendConfig_(schoolId,safeName);
 appendAudit_('SCHOOL_TENANT_PROVISIONED','SCHOOL',schoolId,'SUCCESS',{databaseCreated:!databaseWasExisting,storageCreated:!folderWasExisting});
 return {status:'PROVISIONED',databaseReady:true,storageReady:true,frontendUrl:frontend.frontendUrl,frontendSlug:frontend.slug,databaseCreated:!databaseWasExisting,storageCreated:!folderWasExisting};
}
function provisionSchoolTenantForAdmin_(schoolId){
 const id=requireText_(schoolId,'school ID',100),school=readSchool_(getRegistrySpreadsheet_(),id);
 if(!school)throw appError_('NOT_FOUND','School was not found.',404);
 if(['ACTIVATION_PENDING','ACTIVE','PROVISIONING'].indexOf(String(school.status))<0)throw appError_('CONFLICT','School status does not permit provisioning.',409);
 return provisionSchoolTenant_(id,String(school.display_name||school.legal_name));
}
function readSchool_(registry,schoolId){
 const sh=registry.getSheetByName('Schools'),v=sh.getDataRange().getValues(),h=v[0].map(String);
 const row=v.slice(1).find(r=>String(r[h.indexOf('school_id')])===String(schoolId));
 if(!row)return null;const o={};h.forEach((k,i)=>o[k]=row[i]);return o;
}
function getTenantSpreadsheet_(principal){
 requireSchoolAdmin_(principal);
 const school=readSchool_(getRegistrySpreadsheet_(),principal.schoolId);
 if(!school||school.status!=='ACTIVE')throw authError_('SCHOOL_INACTIVE','School is not active.',403);
 const id=String(school.operational_database_ref||'');
 if(!id)throw appError_('TENANT_NOT_PROVISIONED','This school workspace has not been provisioned.',409);
 return SpreadsheetApp.openById(id);
}
function requireSchoolFeature_(principal,featureId){
 const items=listSchoolFeatureAccess_(principal.schoolId),item=items.features&&items.features.find(x=>x.featureId===featureId);
 if(!item||item.allowed!==true)throw appError_('FEATURE_NOT_AVAILABLE','This feature is not enabled for this school.',403);
}
function tenantTableName_(value){
 const name=String(value||'');if(!Object.prototype.hasOwnProperty.call(TENANT_TABLES,name))throw appError_('VALIDATION_ERROR','Unknown school data module.',422);return name;
}
function tenantSafeValue_(value,max){
 if(value===null||value===undefined)return '';
 if(typeof value==='object')throw appError_('VALIDATION_ERROR','Record fields must be simple values.',422);
 const v=String(value);if(v.length>(max||2000))throw appError_('VALIDATION_ERROR','A record field is too long.',422);
 return /^\s*[=+\-@]/.test(v)?("'"+v):v;
}
function tenantRecord_(table,input,existing){
 const allowed=TENANT_FIELDS[table],out={};
 if(!input||typeof input!=='object'||Array.isArray(input))throw appError_('VALIDATION_ERROR','Record data must be an object.',422);
 Object.keys(input).forEach(k=>{if(allowed.indexOf(k)<0)throw appError_('VALIDATION_ERROR','Field is not allowed: '+k,422);});
 allowed.forEach(k=>{if(Object.prototype.hasOwnProperty.call(input,k))out[k]=tenantSafeValue_(input[k],k==='notes'||k==='description'||k==='message'||k==='content'?10000:2000);else if(existing)out[k]=existing[k]===undefined?'':existing[k];});
 return out;
}
function validateTenantRecord_(table,record,db,ignoreId){
 const numeric=['maximum_score','weight','score','amount','sequence'];
 numeric.forEach(k=>{if(record[k]!==undefined&&record[k]!==''&&(!Number.isFinite(Number(record[k]))||Number(record[k])<0))throw appError_('VALIDATION_ERROR',k+' must be a non-negative number.',422);});
 const dates=['date_of_birth','admission_date','date_employed','start_date','end_date','due_date','payment_date','publish_at','expires_at'];
 dates.forEach(k=>{if(record[k]!==undefined&&record[k]!==''&&!Number.isFinite(new Date(record[k]).getTime()))throw appError_('VALIDATION_ERROR',k+' must be a valid date.',422);});
 ['email','parent_email'].forEach(k=>{if(record[k]&&record[k].indexOf('@')<1)throw appError_('VALIDATION_ERROR',k+' must be a valid email address.',422);});
 if(record.start_date&&record.end_date&&new Date(record.start_date).getTime()>new Date(record.end_date).getTime())throw appError_('VALIDATION_ERROR','Start date must not be after end date.',422);
 if(table==='Students'&&(!record.first_name||!record.last_name))throw appError_('VALIDATION_ERROR','Student first and last names are required.',422);
 if(table==='Staff'&&(!record.first_name||!record.last_name))throw appError_('VALIDATION_ERROR','Staff first and last names are required.',422);
 if(table==='Assessments'&&(!(Number(record.maximum_score)>0)||!record.subject_id||!record.class_id))throw appError_('VALIDATION_ERROR','Assessment requires a positive maximum score, class and subject.',422);
 if(table==='Scores'){
  if(!record.assessment_id||!record.student_id||record.score==='')throw appError_('VALIDATION_ERROR','Score requires an assessment, student and score.',422);
  const sh=db.getSheetByName('Assessments'),sv=sh.getDataRange().getValues(),hh=sv[0].map(String);
  const assessment=sv.slice(1).find(r=>String(r[hh.indexOf('record_id')])===String(record.assessment_id)&&!r[hh.indexOf('deleted_at')]);
  if(!assessment)throw appError_('VALIDATION_ERROR','The selected assessment does not exist.',422);
  if(Number(record.score)>Number(assessment[hh.indexOf('maximum_score')]))throw appError_('VALIDATION_ERROR','Score cannot exceed the assessment maximum.',422);
 }
 if(table==='Payments'&&(!(Number(record.amount)>0)||!record.student_id))throw appError_('VALIDATION_ERROR','Payment requires a student and a positive amount.',422);
 if(table==='Fees'&&!(Number(record.amount)>0))throw appError_('VALIDATION_ERROR','Fee amount must be greater than zero.',422);
 const uniqueField=table==='Students'?'admission_number':table==='Staff'?'staff_number':'';
 if(uniqueField&&record[uniqueField]){
  const sh=db.getSheetByName(table),v=sh.getDataRange().getValues(),h=v[0].map(String);
  const duplicate=v.slice(1).some(r=>String(r[h.indexOf(uniqueField)]).toLowerCase()===String(record[uniqueField]).toLowerCase()&&String(r[h.indexOf('record_id')])!==String(ignoreId||'')&&!r[h.indexOf('deleted_at')]);
  if(duplicate)throw appError_('CONFLICT',uniqueField+' already exists.',409);
 }
}
function listTenantRecords_(principal,table,query){
 table=tenantTableName_(table);requireSchoolFeature_(principal,TENANT_FEATURE_BY_TABLE[table]);
 const db=getTenantSpreadsheet_(principal),sh=db.getSheetByName(table),v=sh.getDataRange().getValues(),h=v[0].map(String);
 const limit=Math.max(1,Math.min(200,Math.floor(Number(query&&query.limit)||100))),needle=String(query&&query.search||'').toLowerCase();
 const rows=v.slice(1).filter(r=>!r[h.indexOf('deleted_at')]).filter(r=>!needle||r.some(x=>String(x).toLowerCase().includes(needle))).slice(-limit).reverse();
 return rows.map(r=>rowObject_(h,r));
}
function getTenantRecord_(principal,table,id){
 table=tenantTableName_(table);requireSchoolFeature_(principal,TENANT_FEATURE_BY_TABLE[table]);
 const db=getTenantSpreadsheet_(principal),sh=db.getSheetByName(table),v=sh.getDataRange().getValues(),h=v[0].map(String);
 const row=v.slice(1).find(r=>String(r[h.indexOf('record_id')])===String(id)&&!r[h.indexOf('deleted_at')]);
 if(!row)throw appError_('NOT_FOUND','Record not found.',404);return rowObject_(h,row);
}
function createTenantRecord_(principal,table,input){
 table=tenantTableName_(table);requireSchoolFeature_(principal,TENANT_FEATURE_BY_TABLE[table]);
 const db=getTenantSpreadsheet_(principal),sh=db.getSheetByName(table),h=sh.getRange(1,1,1,sh.getLastColumn()).getValues()[0].map(String);
 const data=tenantRecord_(table,input);validateTenantRecord_(table,data,db);const now=new Date().toISOString(),id=table.toLowerCase()+'_'+Utilities.getUuid().replace(/-/g,'');
 const record=Object.assign({record_id:id,created_at:now,updated_at:now,deleted_at:''},data);
 if(table==='Scores'){record.entered_by=principal.userId;record.approval_status='PENDING';record.approved_by='';}
 if(table==='Payments'){record.recorded_by=principal.userId;record.receipt_number=record.receipt_number||('VIC-'+Utilities.getUuid().slice(0,8).toUpperCase());}
 sh.appendRow(h.map(k=>record[k]===undefined?'':record[k]));
 appendAudit_('TENANT_RECORD_CREATED',table,id,'SUCCESS',{schoolId:principal.schoolId},principal);
 return record;
}
function updateTenantRecord_(principal,table,id,input){
 table=tenantTableName_(table);requireSchoolFeature_(principal,TENANT_FEATURE_BY_TABLE[table]);
 const db=getTenantSpreadsheet_(principal),sh=db.getSheetByName(table),v=sh.getDataRange().getValues(),h=v[0].map(String),ix=h.indexOf('record_id');
 const pos=v.findIndex((r,i)=>i>0&&String(r[ix])===String(id)&&!r[h.indexOf('deleted_at')]);
 if(pos<1)throw appError_('NOT_FOUND','Record not found.',404);
 const current=rowObject_(h,v[pos]),data=tenantRecord_(table,input,current);validateTenantRecord_(table,Object.assign({},current,data),db,id);data.updated_at=new Date().toISOString();
 if(table==='Scores'&&current.approval_status==='APPROVED')throw appError_('CONFLICT','Approved scores cannot be edited.',409);
 const updated=Object.assign({},current,data);
 sh.getRange(pos+1,1,1,h.length).setValues([h.map(k=>updated[k]===undefined?'':updated[k])]);
 appendAudit_('TENANT_RECORD_UPDATED',table,id,'SUCCESS',{schoolId:principal.schoolId},principal);return updated;
}
function archiveTenantRecord_(principal,table,id){
 table=tenantTableName_(table);requireSchoolFeature_(principal,TENANT_FEATURE_BY_TABLE[table]);
 const db=getTenantSpreadsheet_(principal),sh=db.getSheetByName(table),v=sh.getDataRange().getValues(),h=v[0].map(String),ix=h.indexOf('record_id');
 const pos=v.findIndex((r,i)=>i>0&&String(r[ix])===String(id)&&!r[h.indexOf('deleted_at')]);
 if(pos<1)throw appError_('NOT_FOUND','Record not found.',404);
 if(table==='Scores'&&String(v[pos][h.indexOf('approval_status')])==='APPROVED')throw appError_('CONFLICT','Approved scores cannot be archived.',409);
 const now=new Date().toISOString();sh.getRange(pos+1,h.indexOf('deleted_at')+1).setValue(now);sh.getRange(pos+1,h.indexOf('updated_at')+1).setValue(now);
 appendAudit_('TENANT_RECORD_ARCHIVED',table,id,'SUCCESS',{schoolId:principal.schoolId},principal);return {recordId:id,archived:true};
}
function approveTenantScore_(principal,id){
 requireSchoolFeature_(principal,'assessment_results');
 const db=getTenantSpreadsheet_(principal),sh=db.getSheetByName('Scores'),v=sh.getDataRange().getValues(),h=v[0].map(String),pos=v.findIndex((r,i)=>i>0&&String(r[h.indexOf('record_id')])===String(id)&&!r[h.indexOf('deleted_at')]);
 if(pos<1)throw appError_('NOT_FOUND','Score record not found.',404);
 if(String(v[pos][h.indexOf('approval_status')])==='APPROVED')throw appError_('CONFLICT','Score is already approved.',409);
 sh.getRange(pos+1,h.indexOf('approval_status')+1).setValue('APPROVED');
 sh.getRange(pos+1,h.indexOf('approved_by')+1).setValue(principal.userId);
 sh.getRange(pos+1,h.indexOf('updated_at')+1).setValue(new Date().toISOString());
 appendAudit_('SCORE_APPROVED','Scores',id,'SUCCESS',{schoolId:principal.schoolId},principal);
 return {recordId:id,approvalStatus:'APPROVED'};
}
function getTenantReportSummary_(principal){
 requireSchoolAdmin_(principal);
 ['student_records','staff_records','academic_setup','assessment_results','fees_finance'].forEach(id=>requireSchoolFeature_(principal,id));
 const db=getTenantSpreadsheet_(principal),summary={schoolId:principal.schoolId,generatedAt:new Date().toISOString(),students:0,staff:0,classes:0,subjects:0,assessments:0,scoresPending:0,scoresApproved:0,feesScheduled:0,paymentsRecorded:0,feesAmount:0,paymentsAmount:0};
 const count=(table)=>{const sh=db.getSheetByName(table),v=sh.getDataRange().getValues(),h=v[0].map(String),del=h.indexOf('deleted_at');return v.slice(1).filter(r=>del<0||!r[del]).length;};
 summary.students=count('Students');summary.staff=count('Staff');summary.classes=count('Classes');summary.subjects=count('Subjects');summary.assessments=count('Assessments');
 const scores=db.getSheetByName('Scores'),sv=scores.getDataRange().getValues(),sh=sv[0].map(String);
 sv.slice(1).filter(r=>!r[sh.indexOf('deleted_at')]).forEach(r=>{if(String(r[sh.indexOf('approval_status')])==='APPROVED')summary.scoresApproved++;else summary.scoresPending++;});
 const fees=db.getSheetByName('Fees'),fv=fees.getDataRange().getValues(),fh=fv[0].map(String);
 fv.slice(1).filter(r=>!r[fh.indexOf('deleted_at')]).forEach(r=>{summary.feesScheduled++;summary.feesAmount+=Number(r[fh.indexOf('amount')])||0;});
 const payments=db.getSheetByName('Payments'),pv=payments.getDataRange().getValues(),ph=pv[0].map(String);
 pv.slice(1).filter(r=>!r[ph.indexOf('deleted_at')]).forEach(r=>{summary.paymentsRecorded++;if(String(r[ph.indexOf('status')]).toUpperCase()!=='VOID')summary.paymentsAmount+=Number(r[ph.indexOf('amount')])||0;});
 return summary;
}
function createTenantBackup_(principal){
 requireSchoolAdmin_(principal);
 const registry=getRegistrySpreadsheet_(),school=readSchool_(registry,principal.schoolId);
 if(!school||!school.storage_root_ref)throw appError_('TENANT_NOT_PROVISIONED','School storage is not provisioned.',409);
 const db=getTenantSpreadsheet_(principal),folder=DriveApp.getFolderById(String(school.storage_root_ref));
 const stamp=new Date().toISOString().replace(/[:.]/g,'-'),name='VICORA-Backup-'+principal.schoolId+'-'+stamp;
 const copy=DriveApp.getFileById(db.getId()).makeCopy(name,folder);
 const sh=db.getSheetByName('Backups'),headers=sh.getRange(1,1,1,sh.getLastColumn()).getValues()[0].map(String);
 const item={record_id:'backup_'+Utilities.getUuid().replace(/-/g,''),file_id:copy.getId(),file_name:name,created_by:principal.userId,created_at:new Date().toISOString(),status:'CREATED'};
 sh.appendRow(headers.map(k=>item[k]===undefined?'':item[k]));
 appendAudit_('TENANT_BACKUP_CREATED','SCHOOL',principal.schoolId,'SUCCESS',{backupId:item.record_id},principal);
 return {backupId:item.record_id,fileName:name,createdAt:item.created_at,status:'CREATED'};
}
function listTenantBackups_(principal){
 requireSchoolAdmin_(principal);const db=getTenantSpreadsheet_(principal),sh=db.getSheetByName('Backups'),v=sh.getDataRange().getValues(),h=v[0].map(String);
 return v.slice(1).reverse().slice(0,50).map(r=>{const o=rowObject_(h,r);delete o.file_id;return o;});
}
function getTenantOverview_(principal){
 requireSchoolAdmin_(principal);const db=getTenantSpreadsheet_(principal),out={schoolId:principal.schoolId,counts:{}};
 Object.keys(TENANT_TABLES).forEach(t=>{const sh=db.getSheetByName(t);out.counts[t]=Math.max(0,sh.getLastRow()-1);});
 return out;
}

/* School-specific static portal configuration helpers. */
function schoolFrontendSlug_(name,schoolId){const base=String(name||'school').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,48)||'school';return base+'-'+String(schoolId||'').replace(/^sch_/,'').slice(0,8).toLowerCase();}
function buildSchoolFrontendUrl_(slug){let base=String(PropertiesService.getScriptProperties().getProperty('VICORA_SCHOOL_FRONTEND_BASE_URL')||'https://sheggun1.github.io/vicora-schools/school.html').trim();if(base.endsWith('/'))base=base.slice(0,-1);return base&&slug?base+'?school='+encodeURIComponent(slug):'';}
function ensureSchoolFrontendConfig_(schoolId,schoolName){
 const ss=getRegistrySpreadsheet_(),sh=ss.getSheetByName('Schools'),v=sh.getDataRange().getValues(),h=v[0].map(String),pos=v.findIndex((r,i)=>i>0&&String(r[h.indexOf('school_id')])===String(schoolId));if(pos<1)throw appError_('NOT_FOUND','School not found for portal config.',404);
 const si=h.indexOf('frontend_slug'),ui=h.indexOf('frontend_url'),ci=h.indexOf('frontend_config_json');if([si,ui,ci].some(i=>i<0))throw appError_('SCHEMA_NOT_READY','Run setupRegistrySchema to add portal fields.',409);
 const row=v[pos],slug=String(row[si]||schoolFrontendSlug_(schoolName||row[h.indexOf('display_name')],schoolId));let cfg={};try{cfg=JSON.parse(String(row[ci]||'{}'));}catch(_){}
 cfg=Object.assign({schoolId:String(schoolId),slug:slug,schoolName:String(schoolName||row[h.indexOf('display_name')]||row[h.indexOf('legal_name')]||''),logoUrl:'',primaryColor:'#1E3A8A',accentColor:'#F59E0B',portalTitle:'School Portal'},cfg);
 const url=buildSchoolFrontendUrl_(slug)||String(row[ui]||cfg.frontendUrl||'');cfg.frontendUrl=url;
 sh.getRange(pos+1,si+1).setValue(slug);sh.getRange(pos+1,ui+1).setValue(url);sh.getRange(pos+1,ci+1).setValue(JSON.stringify(cfg));return {slug:slug,frontendUrl:url,config:cfg};
}
function getPublicSchoolFrontendConfig_(slug){
 const safe=requireText_(slug,'school portal slug',100),ss=getRegistrySpreadsheet_(),sh=ss.getSheetByName('Schools'),v=sh.getDataRange().getValues(),h=v[0].map(String),pos=v.findIndex((r,i)=>i>0&&String(r[h.indexOf('frontend_slug')])===safe);
 if(pos<1)throw appError_('NOT_FOUND','School portal link not found.',404);const row=v[pos];const schoolStatus=String(row[h.indexOf('status')]);if(['ACTIVE','ACTIVATION_PENDING'].indexOf(schoolStatus)<0)throw appError_('SCHOOL_INACTIVE','School portal is not active.',403);
 let cfg={};try{cfg=JSON.parse(String(row[h.indexOf('frontend_config_json')]||'{}'));}catch(_){}
 const schoolName=String(row[h.indexOf('display_name')]||row[h.indexOf('legal_name')]||'');const website=cfg.website&&typeof cfg.website==='object'?cfg.website:{};return {schoolId:String(row[h.indexOf('school_id')]),slug:safe,schoolName:schoolName,schoolType:String(row[h.indexOf('school_type')]||''),schoolLevels:(()=>{try{return JSON.parse(String(row[h.indexOf('school_levels_json')]||'[]'));}catch(_){return [];}})(),status:schoolStatus,logoUrl:String(cfg.logoUrl||''),primaryColor:String(cfg.primaryColor||'#1E3A8A'),accentColor:String(cfg.accentColor||'#F59E0B'),portalTitle:String(cfg.portalTitle||'School Portal'),frontendUrl:String(row[h.indexOf('frontend_url')]||''),website:(website.published===true?website:{published:false})};
}
function updateSchoolFrontendConfig_(principal,input){
 requireSchoolAdmin_(principal);const ss=getRegistrySpreadsheet_(),sh=ss.getSheetByName('Schools'),v=sh.getDataRange().getValues(),h=v[0].map(String),pos=v.findIndex((r,i)=>i>0&&String(r[h.indexOf('school_id')])===String(principal.schoolId));if(pos<1)throw appError_('NOT_FOUND','School not found.',404);
 const current=ensureSchoolFrontendConfig_(principal.schoolId,String(v[pos][h.indexOf('display_name')]||v[pos][h.indexOf('legal_name')]||'')),cfg=current.config;
 const title=String(input.portalTitle||cfg.portalTitle||'School Portal').trim().slice(0,80),logo=String(input.logoUrl||'').trim();if(logo&&(logo.indexOf('https://')!==0||logo.length>1000))throw appError_('VALIDATION_ERROR','Logo URL must be HTTPS and under 1000 characters.',422);
 const color=(x,f)=>/^#[0-9A-Fa-f]{6}$/.test(String(x||''))?String(x):f;cfg.portalTitle=title;cfg.logoUrl=logo;cfg.primaryColor=color(input.primaryColor,cfg.primaryColor);cfg.accentColor=color(input.accentColor,cfg.accentColor);
 if(input.website&&typeof input.website==='object'&&!Array.isArray(input.website)){
  const w=input.website,clean=(x,max)=>String(x||'').trim().slice(0,max);
  const url=(x)=>{const v=clean(x,1000);if(v&&!/^https:\/\//i.test(v))throw appError_('VALIDATION_ERROR','Website image and social links must use HTTPS.',422);return v;};
  const list=(x,maxItems,maxLen)=>Array.isArray(x)?x.slice(0,maxItems).map(v=>clean(v,maxLen)).filter(Boolean):[];
  cfg.website={published:w.published===true,tagline:clean(w.tagline,180),heroTitle:clean(w.heroTitle,180),heroText:clean(w.heroText,1200),heroImage:url(w.heroImage),about:clean(w.about,4000),mission:clean(w.mission,1000),vision:clean(w.vision,1000),programmes:list(w.programmes,20,120),admission:clean(w.admission,2000),news:list(w.news,8,500),gallery:list((w.gallery||[]).map(url),12,1000),address:clean(w.address,300),phone:clean(w.phone,80),email:clean(w.email,160),facebook:url(w.facebook),instagram:url(w.instagram),updatedAt:new Date().toISOString()};
 }
 cfg.updatedAt=new Date().toISOString();
 sh.getRange(pos+1,h.indexOf('frontend_config_json')+1).setValue(JSON.stringify(cfg));appendAudit_('SCHOOL_PORTAL_BRANDING_UPDATED','SCHOOL',principal.schoolId,'SUCCESS',{portalTitle:title},principal);return {portalTitle:title,logoUrl:logo,primaryColor:cfg.primaryColor,accentColor:cfg.accentColor,website:cfg.website||{},frontendUrl:current.frontendUrl,updatedAt:cfg.updatedAt};
}

function doGet(e){
 const p=(e&&e.parameter)||{},action=String(p.action||'health');
 try{
  if(action==='school.frontend.config')return jsonResponse_(200,{ok:true,data:getPublicSchoolFrontendConfig_(p.school||p.slug||'')});
  if(action!=='health')return jsonResponse_(404,{ok:false,error:'NOT_FOUND'});
  const ss=getRegistrySpreadsheet_(),missing=Object.keys(REGISTRY_TABLES).filter(n=>!ss.getSheetByName(n)),version=PropertiesService.getScriptProperties().getProperty('VICORA_REGISTRY_SCHEMA_VERSION')||'';
  const status=missing.length?'needs_setup':version===REGISTRY_SCHEMA_VERSION?'ready':'needs_setup';
  return jsonResponse_(200,{ok:status==='ready',service:'VICORA School Platform Registry API',version:VICORA_API_VERSION,status:status,missingSheets:missing,timestamp:new Date().toISOString()});
 }catch(err){return jsonResponse_(200,{ok:false,service:'VICORA School Platform Registry API',version:VICORA_API_VERSION,status:'unavailable',message:err.message,timestamp:new Date().toISOString()});}
}
function doPost(e){
 let body;try{body=JSON.parse((e&&e.postData&&e.postData.contents)||'{}');}
 catch(_){return jsonResponse_(400,{ok:false,error:'INVALID_JSON'});}
 try{
  const action=String(body.action||'');
  if(action==='applications.submit')return jsonResponse_(202,{ok:true,data:submitSchoolApplication_(body)});
  if(action==='activation.redeem')return jsonResponse_(200,{ok:true,data:redeemActivationKey_(body)});
  if(action==='auth.login'){
   const email=String(body.email||'').trim().toLowerCase();
   const platformEmail=String(PropertiesService.getScriptProperties().getProperty('VICORA_SUPER_ADMIN_EMAIL')||'').toLowerCase();
   const result=email&&email===platformEmail?authenticateSuperAdmin_(email,body.password):authenticateSchoolAdmin_(email,body.password);
   return jsonResponse_(200,{ok:true,data:result});
  }
  const principal=requireSession_(body.sessionToken);
  if(action==='auth.me')return jsonResponse_(200,{ok:true,data:{role:principal.role,userId:principal.userId,schoolId:principal.schoolId||null}});
  if(action==='auth.logout')return jsonResponse_(200,{ok:true,data:revokeSession_(principal,body.sessionToken)});
  if(action==='school.context'){requireSchoolAdmin_(principal);return jsonResponse_(200,{ok:true,data:getSchoolContext_(principal)});}
  if(action==='school.frontend.settings.update'){requireSchoolAdmin_(principal);return jsonResponse_(200,{ok:true,data:updateSchoolFrontendConfig_(principal,body)});}
  if(action==='school.overview'){requireSchoolAdmin_(principal);return jsonResponse_(200,{ok:true,data:getTenantOverview_(principal)});}
  if(action==='school.reports.summary'){requireSchoolAdmin_(principal);return jsonResponse_(200,{ok:true,data:getTenantReportSummary_(principal)});}
  if(action==='school.backups.create'){requireSchoolAdmin_(principal);return jsonResponse_(201,{ok:true,data:createTenantBackup_(principal)});}
  if(action==='school.backups.list'){requireSchoolAdmin_(principal);return jsonResponse_(200,{ok:true,data:listTenantBackups_(principal)});}
  if(action==='school.records.list'){requireSchoolAdmin_(principal);return jsonResponse_(200,{ok:true,data:listTenantRecords_(principal,body.table,body.query||{})});}
  if(action==='school.records.get'){requireSchoolAdmin_(principal);return jsonResponse_(200,{ok:true,data:getTenantRecord_(principal,body.table,body.recordId)});}
  if(action==='school.records.create'){requireSchoolAdmin_(principal);return jsonResponse_(201,{ok:true,data:createTenantRecord_(principal,body.table,body.record||{})});}
  if(action==='school.records.update'){requireSchoolAdmin_(principal);return jsonResponse_(200,{ok:true,data:updateTenantRecord_(principal,body.table,body.recordId,body.record||{})});}
  if(action==='school.records.archive'){requireSchoolAdmin_(principal);return jsonResponse_(200,{ok:true,data:archiveTenantRecord_(principal,body.table,body.recordId)});}
  if(action==='school.scores.approve'){requireSchoolAdmin_(principal);return jsonResponse_(200,{ok:true,data:approveTenantScore_(principal,body.recordId)});}
  if(action==='platform.schools'){requirePlatformRole_(principal);return jsonResponse_(200,{ok:true,data:listSchools_()});}
  if(action==='platform.audit.list'){requirePlatformRole_(principal);return jsonResponse_(200,{ok:true,data:listPlatformAudit_(body.limit)});}
  if(action==='platform.applications.list'){requirePlatformRole_(principal);return jsonResponse_(200,{ok:true,data:listSchoolApplications_()});}
  if(action==='platform.applications.review'){requirePlatformRole_(principal);return jsonResponse_(200,{ok:true,data:reviewSchoolApplication_(principal,body)});}
  if(action==='platform.applications.recover'){requirePlatformRole_(principal);return jsonResponse_(200,{ok:true,data:recoverSchoolApplication_(principal,body)});}
  if(action==='school.features.list'){requireSchoolAdmin_(principal);return jsonResponse_(200,{ok:true,data:listSchoolFeatureAccess_(principal.schoolId)});}
  if(action==='platform.features.list'){requirePlatformRole_(principal);return jsonResponse_(200,{ok:true,data:listFeatureCatalogue_()});}
  if(action==='platform.features.save'){requirePlatformRole_(principal);return jsonResponse_(200,{ok:true,data:saveFeatureCatalogueItem_(principal,body)});}
  if(action==='platform.plans.list'){requirePlatformRole_(principal);return jsonResponse_(200,{ok:true,data:listPlans_()});}
  if(action==='platform.plans.save'){requirePlatformRole_(principal);return jsonResponse_(200,{ok:true,data:savePlan_(principal,body)});}
  if(action==='platform.plans.feature.set'){requirePlatformRole_(principal);return jsonResponse_(200,{ok:true,data:setPlanFeature_(principal,body)});}
  if(action==='platform.school.features.list'){requirePlatformRole_(principal);return jsonResponse_(200,{ok:true,data:listSchoolFeatureAccess_(requireText_(body.schoolId,'school ID',100))});}
  if(action==='platform.school.features.set'){requirePlatformRole_(principal);return jsonResponse_(200,{ok:true,data:setSchoolFeatureAssignment_(principal,body)});}
  if(action==='platform.school.get'){requirePlatformRole_(principal);return jsonResponse_(200,{ok:true,data:getSchoolManagementDetail_(requireText_(body.schoolId,'school ID',100))});}
  if(action==='platform.school.portal.update'){requirePlatformRole_(principal);return jsonResponse_(200,{ok:true,data:updateSchoolPortalSlug_(principal,body)});}
  if(action==='platform.school.provision'){requirePlatformRole_(principal);return jsonResponse_(200,{ok:true,data:provisionSchoolTenantForAdmin_(body.schoolId)});}
  if(action==='platform.school.update'){requirePlatformRole_(principal);return jsonResponse_(200,{ok:true,data:updateSchoolProfile_(principal,body)});}
  if(action==='platform.school.subscription.set'){requirePlatformRole_(principal);return jsonResponse_(200,{ok:true,data:setSchoolSubscriptionStatus_(principal,body)});}
  return jsonResponse_(404,{ok:false,error:'NOT_FOUND'});
 }catch(err){return jsonResponse_(err.status||500,{ok:false,error:err.code||'INTERNAL_ERROR',message:err.message||'Request failed.'});}
}
function requirePlatformRole_(principal){
 if(!principal||!principal.sessionValidated||principal.role!=='SUPER_ADMIN'||principal.schoolId)throw authError_('FORBIDDEN','Platform Super Admin permission is required.',403);
}
function listPlatformAudit_(requestedLimit){
 const parsed=Number(requestedLimit||100),limit=Math.max(1,Math.min(250,Number.isFinite(parsed)?Math.floor(parsed):100));
 const sheet=getRegistrySpreadsheet_().getSheetByName('PlatformAudit');
 if(!sheet)return [];
 const lastRow=sheet.getLastRow();if(lastRow<2)return [];
 const headers=sheet.getRange(1,1,1,sheet.getLastColumn()).getValues()[0].map(String);
 const start=Math.max(2,lastRow-limit+1),rows=sheet.getRange(start,1,lastRow-start+1,sheet.getLastColumn()).getValues();
 return rows.reverse().map(row=>{
  const item={};headers.forEach((key,index)=>{if(index<row.length)item[key]=row[index];});
  try{item.safe_metadata=JSON.parse(String(item.safe_metadata||'{}'));}catch(_){item.safe_metadata={unavailable:true};}
  return item;
 });
}
function listSchools_(){
 const sheet=getRegistrySpreadsheet_().getSheetByName('Schools'),values=sheet.getDataRange().getValues();if(values.length<2)return [];
 const headers=values[0].map(String),fields=['school_id','legal_name','display_name','school_type','school_levels_json','contact_email','contact_phone','status','created_at','updated_at','region','timezone'];
 return values.slice(1).filter(r=>r[0]).map(row=>{const item={};fields.forEach(h=>{const i=headers.indexOf(h);if(i>=0)item[h]=row[i];});return item;});
}
function jsonResponse_(status,body){return ContentService.createTextOutput(JSON.stringify({httpStatus:status,...body})).setMimeType(ContentService.MimeType.JSON);}

/** Run once from the Apps Script editor to authorize Drive folder creation. */
function authorizeVICORADrive() {
  const folder = DriveApp.createFolder('VICORA Temporary Authorization Test');
  folder.setTrashed(true);
  Logger.log('Google Drive authorization successful.');
}
