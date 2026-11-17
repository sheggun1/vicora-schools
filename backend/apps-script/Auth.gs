/** Password and session security for the initial platform Super Admin. */
const AUTH_ITERATIONS = 120000;
const AUTH_SESSION_HOURS = 8;
const AUTH_MAX_FAILURES = 8;
const AUTH_WINDOW_MINUTES = 15;

function bootstrapSuperAdmin() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('VICORA_SUPER_ADMIN_PASSWORD_HASH')) throw new Error('Super Admin is already bootstrapped.');
  const email = String(props.getProperty('VICORA_BOOTSTRAP_EMAIL') || '').trim().toLowerCase();
  const password = String(props.getProperty('VICORA_BOOTSTRAP_PASSWORD') || '');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Set a valid VICORA_BOOTSTRAP_EMAIL first.');
  if (password.length < 14 || password.length > 256) throw new Error('Bootstrap password must be 14–256 characters.');
  const salt = randomToken_();
  const hash = pbkdf2_(password, salt, AUTH_ITERATIONS);
  props.setProperties({
    VICORA_SUPER_ADMIN_EMAIL:email,
    VICORA_SUPER_ADMIN_PASSWORD_HASH:hash,
    VICORA_SUPER_ADMIN_PASSWORD_SALT:salt,
    VICORA_SUPER_ADMIN_PASSWORD_ITERATIONS:String(AUTH_ITERATIONS)
  });
  props.deleteProperty('VICORA_BOOTSTRAP_PASSWORD');
  props.deleteProperty('VICORA_BOOTSTRAP_EMAIL');
  appendAudit_('SYSTEM_BOOTSTRAP','PLATFORM','super_admin','SUCCESS',{email:email});
  return {ok:true,message:'Initial Super Admin created. Temporary bootstrap properties were removed.'};
}

function authenticateSuperAdmin_(email, password) {
  const normalized = String(email || '').trim().toLowerCase();
  enforceLoginRateLimit_(normalized);
  const props = PropertiesService.getScriptProperties();
  const expectedEmail = props.getProperty('VICORA_SUPER_ADMIN_EMAIL') || '';
  const salt = props.getProperty('VICORA_SUPER_ADMIN_PASSWORD_SALT') || '';
  const expectedHash = props.getProperty('VICORA_SUPER_ADMIN_PASSWORD_HASH') || '';
  const iterations = Number(props.getProperty('VICORA_SUPER_ADMIN_PASSWORD_ITERATIONS') || AUTH_ITERATIONS);
  const suppliedHash = salt ? pbkdf2_(String(password || ''),salt,iterations) : pbkdf2_(String(password || ''),randomToken_(),AUTH_ITERATIONS);
  const valid = normalized === expectedEmail && constantTimeEqual_(suppliedHash,expectedHash) && !!expectedHash;
  recordLoginAttempt_(normalized,valid);
  if (!valid) {
    appendAudit_('SUPER_ADMIN_LOGIN','PLATFORM','super_admin','DENIED',{email:normalized});
    throw authError_('INVALID_CREDENTIALS','Email or password is incorrect.',401);
  }
  const rawToken = randomToken_() + randomToken_();
  const now = new Date();
  const expires = new Date(now.getTime() + AUTH_SESSION_HOURS*60*60*1000);
  const ss = getRegistrySpreadsheet_();
  const sheet = ss.getSheetByName('Sessions');
  sheet.appendRow([sha256_(rawToken), 'SUPER_ADMIN', 'PLATFORM', now.toISOString(), expires.toISOString(), '', 'ACTIVE']);
  appendAudit_('SUPER_ADMIN_LOGIN','PLATFORM','super_admin','SUCCESS',{});
  return {token:rawToken,expiresAt:expires.toISOString(),role:'SUPER_ADMIN'};
}

function requireSession_(rawToken) {
  if (!rawToken || String(rawToken).length < 40) throw authError_('UNAUTHENTICATED','A valid session is required.',401);
  const sheet = getRegistrySpreadsheet_().getSheetByName('Sessions');
  const values = sheet.getDataRange().getValues();
  const tokenHash = sha256_(String(rawToken));
  for (let i=1;i<values.length;i++) {
    if (constantTimeEqual_(String(values[i][0]),tokenHash)) {
      const expires = new Date(values[i][4]).getTime();
      if (values[i][6] !== 'ACTIVE' || values[i][5] || !expires || expires <= Date.now())
        throw authError_('SESSION_EXPIRED','Session is expired or revoked.',401);
      return {userId:'platform-super-admin',role:'SUPER_ADMIN',schoolId:null,sessionValidated:true,row:i+1};
    }
  }
  throw authError_('UNAUTHENTICATED','A valid session is required.',401);
}

function revokeSession_(principal, rawToken) {
  const sheet = getRegistrySpreadsheet_().getSheetByName('Sessions');
  const row = principal.row;
  sheet.getRange(row,6).setValue(new Date().toISOString());
  sheet.getRange(row,7).setValue('REVOKED');
  appendAudit_('SUPER_ADMIN_LOGOUT','PLATFORM','super_admin','SUCCESS',{});
  return {ok:true};
}

function pbkdf2_(password,salt,iterations) {
  const key = Utilities.newBlob(String(password)).getBytes();
  const saltBytes = Utilities.newBlob(String(salt)).getBytes().concat([0,0,0,1]);
  let u = Utilities.computeHmacSha256Signature(saltBytes,key);
  let t = u.slice();
  for (let i=1;i<iterations;i++) {
    u = Utilities.computeHmacSha256Signature(u,key);
    for (let j=0;j<t.length;j++) t[j] = t[j] ^ u[j];
  }
  return Utilities.base64EncodeWebSafe(t);
}

function randomToken_() {
  return [Utilities.getUuid(),Utilities.getUuid(),Utilities.getUuid(),Utilities.getUuid()].join('').replace(/-/g,'');
}
function sha256_(value) {
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,String(value)));
}
function constantTimeEqual_(a,b) {
  a=String(a || ''); b=String(b || '');
  let diff=a.length ^ b.length;
  const n=Math.max(a.length,b.length);
  for(let i=0;i<n;i++) diff |= (a.charCodeAt(i)||0) ^ (b.charCodeAt(i)||0);
  return diff===0;
}
function enforceLoginRateLimit_(email) {
  const sheet=getRegistrySpreadsheet_().getSheetByName('LoginAttempts');
  const values=sheet.getDataRange().getValues();
  const cutoff=Date.now()-AUTH_WINDOW_MINUTES*60*1000;
  let failures=0;
  for(let i=1;i<values.length;i++) {
    if(String(values[i][0])===email && values[i][2]===false && new Date(values[i][1]).getTime()>cutoff) failures++;
  }
  if(failures>=AUTH_MAX_FAILURES) throw authError_('RATE_LIMITED','Too many failed attempts. Try again later.',429);
}
function recordLoginAttempt_(email,success) {
  const lock=LockService.getScriptLock(); lock.waitLock(10000);
  try { getRegistrySpreadsheet_().getSheetByName('LoginAttempts').appendRow([email,new Date().toISOString(),success]); }
  finally { lock.releaseLock(); }
}
function authError_(code,message,status) {
  const e=new Error(message); e.code=code; e.status=status; return e;
}
