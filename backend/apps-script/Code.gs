const VICORA_API_VERSION = '0.2.0';

function doGet(e) {
  const action=String((e && e.parameter && e.parameter.action) || 'health');
  if(action!=='health') return jsonResponse_(404,{ok:false,error:'NOT_FOUND'});
  return jsonResponse_(200,{ok:true,service:'VICORA School Platform Registry API',version:VICORA_API_VERSION,status:'scaffold',timestamp:new Date().toISOString()});
}

function doPost(e) {
  let body;
  try { body=JSON.parse((e && e.postData && e.postData.contents) || '{}'); }
  catch (_) { return jsonResponse_(400,{ok:false,error:'INVALID_JSON'}); }
  try {
    const action=String(body.action || '');
    if(action==='auth.login') {
      const result=authenticateSuperAdmin_(body.email,body.password);
      return jsonResponse_(200,{ok:true,data:result});
    }
    const principal=requireSession_(body.sessionToken);
    if(action==='auth.me') return jsonResponse_(200,{ok:true,data:{role:principal.role,userId:principal.userId}});
    if(action==='auth.logout') return jsonResponse_(200,{ok:true,data:revokeSession_(principal,body.sessionToken)});
    if(action==='platform.schools') {
      requirePlatformRole_(principal);
      return jsonResponse_(200,{ok:true,data:listSchools_()});
    }
    return jsonResponse_(404,{ok:false,error:'NOT_FOUND'});
  } catch(err) {
    return jsonResponse_(err.status || 500,{ok:false,error:err.code || 'INTERNAL_ERROR',message:err.message || 'Request failed.'});
  }
}

function requirePlatformRole_(principal) {
  if(!principal || principal.role!=='SUPER_ADMIN') {
    const e=new Error('Platform Super Admin permission is required.'); e.code='FORBIDDEN'; e.status=403; throw e;
  }
}
function listSchools_() {
  const sheet=getRegistrySpreadsheet_().getSheetByName('Schools');
  const values=sheet.getDataRange().getValues();
  if(values.length<2) return [];
  const headers=values[0].map(String);
  const publicFields=['school_id','legal_name','display_name','school_type','contact_email','contact_phone','status','created_at','updated_at','region','timezone'];
  return values.slice(1).filter(r=>r[0]).map(function(row){
    const item={}; publicFields.forEach(function(h){const i=headers.indexOf(h); if(i>=0)item[h]=row[i];}); return item;
  });
}
function jsonResponse_(status,body) {
  return ContentService.createTextOutput(JSON.stringify({httpStatus:status,...body}))
    .setMimeType(ContentService.MimeType.JSON);
}
