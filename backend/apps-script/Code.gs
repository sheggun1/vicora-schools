const VICORA_API_VERSION = '0.1.0';

function doGet(e) {
  const action = String((e && e.parameter && e.parameter.action) || 'health');
  if (action !== 'health') return jsonResponse_(501, {ok:false,error:'NOT_IMPLEMENTED'});
  return jsonResponse_(200, {
    ok:true, service:'VICORA School Platform Registry API',
    version:VICORA_API_VERSION, status:'scaffold',
    authentication:'not_configured', timestamp:new Date().toISOString()
  });
}

function doPost(e) {
  try {
    JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (_) {
    return jsonResponse_(400, {ok:false,error:'INVALID_JSON'});
  }
  try {
    requirePrincipal_();
    return jsonResponse_(501, {ok:false,error:'NOT_IMPLEMENTED'});
  } catch (err) {
    return jsonResponse_(err.status || 503, {
      ok:false,error:err.code || 'SERVICE_UNAVAILABLE',
      message:err.message || 'Authentication is not configured.'
    });
  }
}

function jsonResponse_(status, body) {
  // Apps Script ContentService cannot set arbitrary HTTP status codes.
  return ContentService.createTextOutput(JSON.stringify({httpStatus:status,...body}))
    .setMimeType(ContentService.MimeType.JSON);
}

function requirePrincipal_() {
  const err = new Error('Secure server-side authentication/session validation is not configured. Mutations are disabled.');
  err.code = 'AUTH_NOT_CONFIGURED';
  err.status = 503;
  throw err;
}
