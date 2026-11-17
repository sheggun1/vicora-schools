/** Public school applications and Super Admin review/approval.
 * Approval creates registry metadata only; it does not provision external resources.
 */
const APPLICATION_WINDOW_MINUTES = 60;
const APPLICATION_MAX_PER_EMAIL = 3;
const ACTIVATION_KEY_HOURS = 72;

function submitSchoolApplication_(input) {
  input = input || {};
  const name = requireText_(input.schoolName,'school name',180);
  const type = requireText_(input.schoolType,'school type',40);
  const applicant = requireText_(input.applicantName,'applicant name',120);
  const email = requireText_(input.applicantEmail,'applicant email',180).toLowerCase();
  const phone = requireText_(input.applicantPhone,'applicant phone',40);
  const region = requireText_(input.region || 'Nigeria','region',100);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw appError_('VALIDATION_ERROR','A valid applicant email is required.',422);
  if (!/^[0-9+() .-]{7,40}$/.test(phone)) throw appError_('VALIDATION_ERROR','A valid contact phone is required.',422);
  if (['PRIMARY','SECONDARY','NURSERY_PRIMARY','COMBINED','OTHER'].indexOf(type) < 0)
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
      application_id:appId,requested_name:name,school_type:type,applicant_name:applicant,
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
  const allowed=['application_id','requested_name','school_type','applicant_name','applicant_email','applicant_phone','region','review_status','reviewed_at','review_notes','resulting_school_id','created_at'];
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
        school_type:row[ah.indexOf('school_type')],contact_email:row[ah.indexOf('applicant_email')],
        contact_phone:row[ah.indexOf('applicant_phone')],status:'ACTIVATION_PENDING',
        created_at:now,updated_at:now,region:row[ah.indexOf('region')] || 'Nigeria',timezone:'Africa/Lagos'
      };
      schoolSheet.appendRow(sh.map(k=>school[k]===undefined?'':school[k]));
      const subscriptionId='sub_'+Utilities.getUuid().replace(/-/g,'');
      const subSheet=ss.getSheetByName('Subscriptions');
      const suh=subSheet.getRange(1,1,1,subSheet.getLastColumn()).getValues()[0].map(String);
      const sub={subscription_id:subscriptionId,school_id:schoolId,plan_id:planId,status:'PENDING_ACTIVATION',starts_at:'',trial_ends_at:'',current_period_ends_at:'',grace_ends_at:'',suspended_at:'',cancelled_at:'',created_at:now,updated_at:now};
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
      ? {applicationId:applicationId,schoolId:schoolId,status:'ACTIVATION_PENDING',activationKey:rawActivationKey,activationKeyExpiresAt:new Date(Date.now()+ACTIVATION_KEY_HOURS*3600000).toISOString(),provisioning:'NOT_STARTED'}
      : {applicationId:applicationId,status:'REJECTED'};
  } finally { lock.releaseLock(); }
}

function createActivationKey_() {
  const bytes=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,randomToken_()+randomToken_());
  return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/,'').toUpperCase();
}
function appError_(code,message,status) {
  const e=new Error(message);e.code=code;e.status=status;return e;
}
