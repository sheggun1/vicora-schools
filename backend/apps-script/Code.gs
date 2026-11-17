const VICORA_API_VERSION='0.4.0';
function doGet(e){
 const action=String((e&&e.parameter&&e.parameter.action)||'health');
 if(action!=='health')return jsonResponse_(404,{ok:false,error:'NOT_FOUND'});
 return jsonResponse_(200,{ok:true,service:'VICORA School Platform Registry API',version:VICORA_API_VERSION,status:'scaffold',timestamp:new Date().toISOString()});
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
  if(action==='platform.schools'){requirePlatformRole_(principal);return jsonResponse_(200,{ok:true,data:listSchools_()});}
  if(action==='platform.applications.list'){requirePlatformRole_(principal);return jsonResponse_(200,{ok:true,data:listSchoolApplications_()});}
  if(action==='platform.applications.review'){requirePlatformRole_(principal);return jsonResponse_(200,{ok:true,data:reviewSchoolApplication_(principal,body)});}
  if(action==='school.features.list'){requireSchoolAdmin_(principal);return jsonResponse_(200,{ok:true,data:listSchoolFeatureAccess_(principal.schoolId)});}
  if(action==='platform.features.list'){requirePlatformRole_(principal);return jsonResponse_(200,{ok:true,data:listFeatureCatalogue_()});}
  if(action==='platform.features.save'){requirePlatformRole_(principal);return jsonResponse_(200,{ok:true,data:saveFeatureCatalogueItem_(principal,body)});}
  if(action==='platform.plans.list'){requirePlatformRole_(principal);return jsonResponse_(200,{ok:true,data:listPlans_()});}
  if(action==='platform.plans.save'){requirePlatformRole_(principal);return jsonResponse_(200,{ok:true,data:savePlan_(principal,body)});}
  if(action==='platform.plans.feature.set'){requirePlatformRole_(principal);return jsonResponse_(200,{ok:true,data:setPlanFeature_(principal,body)});}
  if(action==='platform.school.features.list'){requirePlatformRole_(principal);return jsonResponse_(200,{ok:true,data:listSchoolFeatureAccess_(requireText_(body.schoolId,'school ID',100))});}
  if(action==='platform.school.features.set'){requirePlatformRole_(principal);return jsonResponse_(200,{ok:true,data:setSchoolFeatureAssignment_(principal,body)});}
  if(action==='platform.school.get'){requirePlatformRole_(principal);return jsonResponse_(200,{ok:true,data:getSchoolManagementDetail_(requireText_(body.schoolId,'school ID',100))});}
  if(action==='platform.school.update'){requirePlatformRole_(principal);return jsonResponse_(200,{ok:true,data:updateSchoolProfile_(principal,body)});}
  if(action==='platform.school.subscription.set'){requirePlatformRole_(principal);return jsonResponse_(200,{ok:true,data:setSchoolSubscriptionStatus_(principal,body)});}
  return jsonResponse_(404,{ok:false,error:'NOT_FOUND'});
 }catch(err){return jsonResponse_(err.status||500,{ok:false,error:err.code||'INTERNAL_ERROR',message:err.message||'Request failed.'});}
}
function requirePlatformRole_(principal){
 if(!principal||!principal.sessionValidated||principal.role!=='SUPER_ADMIN'||principal.schoolId)throw authError_('FORBIDDEN','Platform Super Admin permission is required.',403);
}
function listSchools_(){
 const sheet=getRegistrySpreadsheet_().getSheetByName('Schools'),values=sheet.getDataRange().getValues();if(values.length<2)return [];
 const headers=values[0].map(String),fields=['school_id','legal_name','display_name','school_type','contact_email','contact_phone','status','created_at','updated_at','region','timezone'];
 return values.slice(1).filter(r=>r[0]).map(row=>{const item={};fields.forEach(h=>{const i=headers.indexOf(h);if(i>=0)item[h]=row[i];});return item;});
}
function jsonResponse_(status,body){return ContentService.createTextOutput(JSON.stringify({httpStatus:status,...body})).setMimeType(ContentService.MimeType.JSON);}
