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
