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
      ['PENDING_ACTIVATION','ACTIVE'].indexOf(String(r[subHeaders.indexOf('status')]))>=0);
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
      if(String(school[sh.indexOf('status')])!=='ACTIVE'||subStatus!=='ACTIVE')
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
  const fields=['school_id','legal_name','display_name','school_type','status','region','timezone'];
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
