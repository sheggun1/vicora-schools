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
 if(['MONTHLY','QUARTERLY','ANNUAL','CUSTOM','FREE'].indexOf(period)<0)throw appError_('VALIDATION_ERROR','Invalid billing period.',422);
 const limits=input.limits&&typeof input.limits==='object'?JSON.stringify(input.limits):'{}';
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


function getSchoolManagementDetail_(schoolId) {
 const ss=getRegistrySpreadsheet_(),school=readSchool_(ss,schoolId);
 if(!school)throw appError_('NOT_FOUND','School was not found.',404);
 const values=ss.getSheetByName('Subscriptions').getDataRange().getValues(),h=values[0].map(String);
 const row=values.slice(1).filter(r=>String(r[h.indexOf('school_id')])===schoolId).sort((a,b)=>new Date(b[h.indexOf('created_at')]).getTime()-new Date(a[h.indexOf('created_at')]).getTime())[0];
 const sub=row?rowObject_(h,row):null;
 const plans=listPlans_(),plan=sub?plans.find(p=>String(p.plan_id)===String(sub.plan_id)):null;
 const safeSchool={};['school_id','legal_name','display_name','school_type','contact_email','contact_phone','status','created_at','updated_at','region','timezone'].forEach(k=>{if(school[k]!==undefined)safeSchool[k]=school[k];});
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
