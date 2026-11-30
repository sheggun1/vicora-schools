/* VICORA School frontend — live Apps Script API client.
 * Keep the deployment URL public; never place administrator secrets here.
 */
const VICORA_API_URL = "https://script.google.com/macros/s/AKfycbzq7ZRam-CV8o2b5B1fOJjUQmCjug37SZ9yp95YuvCwAwf5MaGYbq0fB_PpHdJSAKoy/exec";
const TOKEN_KEY = "vicora_school_session";
let sessionToken = sessionStorage.getItem(TOKEN_KEY) || "";
let currentPrincipal = null;
let liveSchools = [];
let liveFeatures = [];
let livePlans = [];
let liveApplications = [];
let selectedSchoolId = "";

const $ = (id) => document.getElementById(id);
const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

async function api(action, payload = {}, authenticated = true) {
  const body = { action, ...payload };
  if (authenticated) {
    if (!sessionToken) throw new Error("Your session has ended. Please sign in again.");
    body.sessionToken = sessionToken;
  }
  let response;
  try {
    response = await fetch(VICORA_API_URL, {
      method: "POST",
      mode: "cors",
      redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(body)
    });
  } catch (e) {
    throw new Error("Could not reach the VICORA backend. Check the deployment access setting and internet connection.");
  }
  const raw = await response.text();
  let result;
  try { result = JSON.parse(raw); }
  catch (_) { throw new Error("The backend did not return JSON. Confirm that the Apps Script Web App is deployed for the intended users and that the URL is correct."); }
  if (!result || result.ok !== true) {
    const err = new Error(result?.message || result?.error || "The request failed.");
    err.code = result?.error || "API_ERROR";
    if (err.code === "UNAUTHENTICATED" || err.code === "SESSION_EXPIRED") signOut(false);
    throw err;
  }
  return result.data;
}

function ensureLoginScreen() {
  if ($("vicoraLogin")) return;
  const screen = document.createElement("section");
  screen.id = "vicoraLogin";
  screen.innerHTML = `
    <div class="login-card">
      <div class="login-brand"><span class="brand-mark">V</span><span><strong>VICORA</strong><small>SCHOOL PLATFORM</small></span></div>
      <p class="eyebrow">SECURE PLATFORM ACCESS</p>
      <h1>Welcome back.</h1>
      <p class="login-intro">Sign in with your VICORA Platform Super Admin account.</p>
      <form id="vicoraLoginForm">
        <label>Email address<input id="loginEmail" type="email" autocomplete="username" required placeholder="admin@example.com"></label>
        <label>Password<input id="loginPassword" type="password" autocomplete="current-password" required placeholder="Your password"></label>
        <button class="primary-button" id="loginButton" type="submit">Sign in securely <span>→</span></button>
        <p id="loginError" class="login-error" role="alert"></p>
      </form>
      <small class="login-foot">Veehicee Telecommunications and Services · VICORA School</small>
    </div>`;
  document.body.prepend(screen);
  $("vicoraLoginForm").addEventListener("submit", login);
}

function showLogin(message = "") {
  ensureLoginScreen();
  $("vicoraLogin").style.display = "grid";
  const shell = document.querySelector(".app-shell");
  if (shell) shell.style.display = "none";
  $("loginError").textContent = message;
}
function hideLogin() {
  $("vicoraLogin")?.remove();
  const shell = document.querySelector(".app-shell");
  if (shell) shell.style.display = "";
}
async function login(event) {
  event.preventDefault();
  const button = $("loginButton"), error = $("loginError");
  button.disabled = true; button.textContent = "Signing in…"; error.textContent = "";
  try {
    const result = await api("auth.login", { email: $("loginEmail").value.trim(), password: $("loginPassword").value }, false);
    if (result.role !== "SUPER_ADMIN") {
      sessionToken = result.token;
      await api("auth.logout");
      sessionToken = "";
      throw new Error("This console is for the Platform Super Admin. Use the school administrator portal for school accounts.");
    }
    sessionToken = result.token;
    sessionStorage.setItem(TOKEN_KEY, sessionToken);
    currentPrincipal = await api("auth.me");
    if (currentPrincipal.role !== "SUPER_ADMIN") throw new Error("This account does not have Platform Super Admin access.");
    hideLogin();
    await loadPlatform();
  } catch (e) {
    sessionToken = "";
    sessionStorage.removeItem(TOKEN_KEY);
    error.textContent = e.message;
  } finally {
    button.disabled = false; button.innerHTML = 'Sign in securely <span>→</span>';
  }
}

async function signOut(callServer = true) {
  const token = sessionToken;
  sessionToken = ""; currentPrincipal = null;
  sessionStorage.removeItem(TOKEN_KEY);
  if (callServer && token) {
    try {
      await fetch(VICORA_API_URL, { method:"POST", mode:"cors", redirect:"follow",
        headers:{"Content-Type":"text/plain;charset=utf-8"},
        body:JSON.stringify({action:"auth.logout",sessionToken:token}) });
    } catch (_) {}
  }
  showLogin("You have been signed out.");
}

function setStatus(message, isError = false) {
  let el = $("connectionStatus");
  if (!el) {
    el = document.createElement("div");
    el.id = "connectionStatus";
    el.className = "connection-status";
    document.querySelector(".topbar")?.append(el);
  }
  el.textContent = message;
  el.classList.toggle("error", isError);
}

async function loadPlatform() {
  setStatus("Connecting to live registry…");
  try {
    const [schools, features, plans, applications, audit] = await Promise.all([
      api("platform.schools"),
      api("platform.features.list"),
      api("platform.plans.list"),
      api("platform.applications.list"),
      api("platform.audit.list", { limit: 30 })
    ]);
    liveSchools = Array.isArray(schools) ? schools : [];
    liveFeatures = Array.isArray(features) ? features : [];
    livePlans = Array.isArray(plans) ? plans : [];
    liveApplications = Array.isArray(applications) ? applications : [];
    renderOverview(audit);
    renderSchools();
    renderApplications();
    renderFeatures();
    renderPlans();
    renderAudit(audit);
    setStatus("Connected to VICORA registry");
    const banner = document.querySelector(".demo-banner");
    if (banner) banner.innerHTML = "<strong>Live backend connected</strong><span>Records shown here are retrieved from the VICORA Apps Script registry. School operations remain subject to backend permissions and feature availability.</span>";
    document.querySelectorAll(".profile small").forEach(x => x.textContent = "Authenticated · Super Admin");
    const profile = document.querySelector(".profile");
    if (profile && !$("logoutButton")) {
      const b = document.createElement("button"); b.id="logoutButton"; b.className="logout-button"; b.textContent="Sign out"; b.onclick=()=>signOut(true); profile.append(b);
    }
  } catch (e) {
    setStatus(e.message, true);
    if (e.code === "UNAUTHENTICATED" || e.code === "SESSION_EXPIRED") showLogin(e.message);
  }
}

function renderOverview(audit = []) {
  if ($("statSchools")) $("statSchools").textContent = liveSchools.length;
  if ($("statActive")) $("statActive").textContent = liveSchools.filter(s => String(s.status).toUpperCase() === "ACTIVE").length;
  if ($("statFeatures")) $("statFeatures").textContent = liveFeatures.length;
  const pending = liveApplications.filter(a => ["PENDING","SUBMITTED","UNDER_REVIEW"].includes(String(a.review_status).toUpperCase())).length;
  const pendingNode = document.querySelector(".stat-card:nth-child(4) > strong");
  if (pendingNode) pendingNode.textContent = pending;
  document.querySelectorAll(".stat-card small").forEach((el,i)=>{if(i===0)el.textContent="Live registry";if(i===1)el.textContent="Registry status";if(i===2)el.textContent="Backend feature catalogue";if(i===3)el.textContent="Awaiting review";});
  const intro = document.querySelector(".welcome-row .intro");
  if (intro) intro.textContent = "Live platform registry, school onboarding and access governance.";
}

function renderSchools() {
  const body = $("schoolRows"); if (!body) return;
  const q = ($("schoolSearch")?.value || "").toLowerCase();
  const status = $("schoolStatus")?.value || "all";
  const rows = liveSchools.filter(s => (status === "all" || String(s.status).toLowerCase() === status.toLowerCase()) &&
    `${s.display_name||s.legal_name||""} ${s.school_id||""}`.toLowerCase().includes(q));
  body.replaceChildren();
  rows.forEach(s => {
    const tr=document.createElement("tr");
    const name=s.display_name||s.legal_name||"Unnamed school";
    const values=[name,s.school_id||"—",s.school_type||"—",s.status||"UNKNOWN",s.frontend_url||""];
    values.forEach((v,i)=>{
      const td=document.createElement("td");
      if(i===0){td.className="school-cell";td.textContent=v;}
      else if(i===1){td.className="mono";td.textContent=v;}
      else if(i===3){const p=document.createElement("span");p.className="status-pill "+String(v).toLowerCase();p.textContent=v;td.append(p);}
      else if(i===4){if(v){const a=document.createElement("a");a.href=String(v);a.target="_blank";a.rel="noopener";a.textContent="Open portal";td.append(a);}else td.textContent="Portal URL not configured";}
      else td.textContent=v;
      tr.append(td);
    });
    const action=document.createElement("td");
    const b=document.createElement("button");b.className="row-action";b.textContent="Manage school";
    b.onclick=()=>openSchoolManager(String(s.school_id||""));
    action.append(b);tr.append(action);body.append(tr);
  });
  if(!rows.length){const tr=document.createElement("tr"),td=document.createElement("td");td.colSpan=6;td.textContent="No matching schools found in the live registry.";tr.append(td);body.append(tr);}
}

function renderApplications(){
 const body=$("applicationRows");if(!body)return;body.replaceChildren();
 liveApplications.forEach(a=>{
  const tr=document.createElement("tr");
  const school=document.createElement("td");school.textContent=a.requested_name||"School application";if(a.school_levels_json){try{const lev=JSON.parse(a.school_levels_json);if(Array.isArray(lev)&&lev.length){const small=document.createElement("small");small.textContent=lev.join(" + ");small.style.display="block";small.style.color="#64748b";school.append(small);}}catch(_){}}
  const applicant=document.createElement("td");applicant.textContent=a.applicant_name||"—";
  const contact=document.createElement("td");contact.textContent=(a.applicant_email||"")+" · "+(a.applicant_phone||"");
  const status=document.createElement("td");status.textContent=a.review_status||"UNKNOWN";
  const review=document.createElement("td");
  if(["PENDING","PROCESSING_APPROVAL"].includes(String(a.review_status).toUpperCase())){
   const box=document.createElement("div");box.className="application-review";
   const plan=document.createElement("select");plan.setAttribute("aria-label","Approval plan");plan.hidden=String(a.review_status).toUpperCase()==="PROCESSING_APPROVAL";
   livePlans.filter(p=>String(p.status).toUpperCase()==="ACTIVE").forEach(p=>{const o=document.createElement("option");o.value=p.plan_id;o.textContent=(p.name||p.plan_id)+" · "+(p.billing_period||"");plan.append(o);});
   const reason=document.createElement("input");reason.placeholder="Review note (required)";reason.maxLength=500;reason.setAttribute("aria-label","Review note");
   const feedback=document.createElement("span");feedback.className="application-feedback";feedback.setAttribute("role","status");
   const approve=document.createElement("button");approve.className="row-action";approve.textContent="Approve & provision";approve.hidden=String(a.review_status).toUpperCase()==="PROCESSING_APPROVAL";approve.disabled=!plan.options.length;
   approve.onclick=async()=>{
    if(!reason.value.trim()){feedback.textContent="Enter a review note before approving.";reason.focus();return;}
    if(!plan.value){feedback.textContent="Create/activate a plan first.";return;}
    approve.disabled=true;reject.disabled=true;feedback.textContent="Approving and provisioning school…";
    try{const result=await api("platform.applications.review",{applicationId:a.application_id,decision:"APPROVE",planId:plan.value,reason:reason.value.trim()});const out=$("approvalResult");if(out){out.hidden=false;out.innerHTML="<strong>School approved and provisioned.</strong><p>Activation key (share securely with the school):</p><code>"+escapeHtml(result.activationKey||"No activation key returned")+"</code><p>Activation key expires: "+escapeHtml(result.activationKeyExpiresAt||"")+"</p><p>School portal:</p><code>"+escapeHtml(result.portalUrl||"Portal URL not configured. Set VICORA_SCHOOL_FRONTEND_BASE_URL in Apps Script Script Properties.")+"</code>";}feedback.textContent="Approved successfully.";await loadPlatform();}
    catch(e){feedback.textContent="Approval failed: "+e.message;approve.disabled=false;reject.disabled=false;}
   };
   const recover=document.createElement("button");recover.className="row-action";recover.textContent="Recover approval & provision";recover.hidden=String(a.review_status).toUpperCase()!=="PROCESSING_APPROVAL";recover.onclick=async()=>{if(!reason.value.trim())reason.value="Recover interrupted approval and provision tenant.";recover.disabled=true;feedback.textContent="Recovering interrupted approval…";try{const result=await api("platform.applications.recover",{applicationId:a.application_id,reason:reason.value.trim()});const out=$("approvalResult");if(out){out.hidden=false;out.innerHTML="<strong>Approval recovered successfully.</strong><p>Activation key (share securely):</p><code>"+escapeHtml(result.activationKey||"No activation key returned")+"</code><p>Portal:</p><code>"+escapeHtml(result.portalUrl||"Portal URL not configured")+"</code>";}feedback.textContent="Recovered and provisioned.";await loadPlatform();}catch(err){feedback.textContent="Recovery failed: "+err.message;recover.disabled=false;}};
   const reject=document.createElement("button");reject.className="row-action";reject.textContent="Reject";reject.hidden=String(a.review_status).toUpperCase()==="PROCESSING_APPROVAL";
   reject.onclick=async()=>{
    if(!reason.value.trim()){feedback.textContent="Enter a review note before rejecting.";reason.focus();return;}
    approve.disabled=true;reject.disabled=true;feedback.textContent="Rejecting application…";
    try{await api("platform.applications.review",{applicationId:a.application_id,decision:"REJECT",reason:reason.value.trim()});feedback.textContent="Application rejected.";await loadPlatform();}
    catch(e){feedback.textContent="Rejection failed: "+e.message;approve.disabled=false;reject.disabled=false;}
   };
   box.append(plan,reason,approve,reject,recover,feedback);review.append(box);
  }else review.textContent="Reviewed";
  tr.append(school,applicant,contact,status,review);body.append(tr);
 });
 if(!liveApplications.length){const tr=document.createElement("tr"),td=document.createElement("td");td.colSpan=5;td.textContent="No school applications yet.";tr.append(td);body.append(tr);}
 const form=$("schoolApplicationForm");if(form&&!form.dataset.bound){form.dataset.bound="1";form.onsubmit=async e=>{
  e.preventDefault();const btn=$("submitApplication"),status=$("applicationStatus");btn.disabled=true;status.textContent="Submitting application…";
  try{const data=Object.fromEntries(new FormData(form));data.schoolLevels=Array.from(form.querySelectorAll('input[name="schoolLevels"]:checked')).map(c=>c.value);if(!data.schoolLevels.length){status.textContent="Select at least one school level (Nursery, Primary or Secondary).";btn.disabled=false;return;}data.schoolType=data.schoolLevels.join("_");data.idempotencyKey=crypto.randomUUID().replace(/-/g,"");const result=await api("applications.submit",data,false);status.textContent="Application submitted: "+result.applicationId+" · "+result.reviewStatus;form.reset();await loadPlatform();}
  catch(err){status.textContent=err.message;}
  finally{btn.disabled=false;}
 };}
}
async function loadSchoolFeatures() {
  const list=$("featureList"); if(!list)return;
  if(!selectedSchoolId){list.textContent="Select a school from the registry to inspect its feature access.";return;}
  list.textContent="Loading live feature access…";
  try {
    const data=await api("platform.school.features.list",{schoolId:selectedSchoolId});
    const selector=$("featureSchool");
    if(selector){selector.replaceChildren();const o=document.createElement("option");o.value=selectedSchoolId;o.textContent=data.school?.name||selectedSchoolId;selector.append(o);}
    list.replaceChildren();
    (data.features||[]).forEach(f=>{
      const row=document.createElement("article");row.className="feature-row";
      const info=document.createElement("div");info.className="feature-info";
      const group=document.createElement("small");group.textContent=f.category||"Platform feature";
      const title=document.createElement("strong");title.textContent=f.name||f.featureId;
      const desc=document.createElement("p");desc.textContent=f.description||"";
      const state=document.createElement("span");state.className="capability-state "+(f.allowed?"ready":"planned");
      state.textContent=f.allowed?"Enabled for this school":(f.reason||f.implementationStatus||"Not enabled");
      info.append(group,title,desc,state);row.append(info);list.append(row);
    });
    $("accessSummary").textContent=`Live access evaluation for ${data.school?.name||selectedSchoolId}. Access is determined by platform status, subscription, plan entitlement and school assignment.`;
  } catch(e){list.textContent=e.message;}
}
function renderFeatures() {
  const list=$("featureList");if(!list)return;
  list.replaceChildren();
  const hint=document.createElement("p");hint.className="table-note";hint.textContent="Choose “View access” beside a school in the registry to load its actual server-evaluated feature access.";
  list.append(hint);
}
function renderPlans(){
 const section=$("view-plans");if(!section)return;const list=$("livePlanList");
 if(list){list.replaceChildren();if(!livePlans.length){const p=document.createElement("p");p.className="table-note";p.textContent="No plans configured yet.";list.append(p);}
  livePlans.forEach(p=>{const card=document.createElement("article");card.className="live-plan-card";const info=document.createElement("div");const title=document.createElement("strong");title.textContent=p.name||p.plan_id;const details=document.createElement("small");let limits={};try{limits=JSON.parse(p.limits_json||"{}");}catch(_){}
   const currency=limits.currency||"NGN",price=Number(limits.price||0),symbol=currency==="NGN"?"₦":currency+" ";details.textContent=(p.billing_period||"CUSTOM")+" · "+(p.status||"")+" · "+(limits.students||"—")+" students · "+(limits.durationDays?limits.durationDays+" days · ":"")+((p.features||[]).filter(f=>f.included).length)+" included features";
   const priceEl=document.createElement("span");priceEl.className="plan-price";priceEl.textContent=price===0?"Free":symbol+price.toLocaleString();info.append(title,details);card.append(info,priceEl);
   const edit=document.createElement("button");edit.className="row-action";edit.textContent="Edit plan";edit.onclick=()=>{const form=$("planForm");form.elements.planId.value=p.plan_id;form.elements.name.value=p.name||"";form.elements.billingPeriod.value=p.billing_period||"MONTHLY";form.elements.status.value=p.status||"ACTIVE";form.elements.description.value=p.description||"";form.elements.price.value=limits.price||0;form.elements.currency.value=limits.currency||"NGN";form.elements.students.value=limits.students||500;form.elements.durationDays.value=limits.durationDays||14;const included=new Set((p.features||[]).filter(x=>x.included).map(x=>String(x.featureId)));form.querySelectorAll("input[name=includedFeatures]").forEach(cb=>cb.checked=included.has(cb.value));form.scrollIntoView({behavior:"smooth",block:"start"});};card.append(edit);list.append(card);
  });
 }
 const form=$("planForm");const picker=$("planFeatureOptions");if(picker){picker.replaceChildren();liveFeatures.forEach(f=>{const label=document.createElement("label");const cb=document.createElement("input");cb.type="checkbox";cb.name="includedFeatures";cb.value=f.feature_id||f.featureId;cb.disabled=String(f.implementation_status||f.implementationStatus).toUpperCase()!=="AVAILABLE"||!(f.platform_enabled===true||f.platformEnabled===true||String(f.platform_enabled||f.platformEnabled).toUpperCase()==="TRUE");const title=document.createElement("span");title.textContent=(f.name||f.feature_id||f.featureId)+" · "+(f.category||"");label.append(cb,title);picker.append(label);});}if(form&&!form.dataset.bound){form.dataset.bound="1";form.elements.planId.value="";form.onsubmit=async e=>{e.preventDefault();const button=$("savePlanButton"),status=$("planSaveStatus");button.disabled=true;status.textContent="Saving plan…";
  try{const d=Object.fromEntries(new FormData(form));const selected=Array.from(form.querySelectorAll("input[name=includedFeatures]:checked")).map(cb=>cb.value);const limits={students:Number(d.students),price:Number(d.price),currency:d.currency};if(d.billingPeriod==="DEMO")limits.durationDays=Math.max(1,Math.min(365,Number(d.durationDays)||14));const saved=await api("platform.plans.save",{planId:d.planId||undefined,name:d.name.trim(),description:d.description||"",billingPeriod:d.billingPeriod,status:d.status,limits});if(d.status==="ACTIVE")for(const featureId of liveFeatures.map(f=>String(f.feature_id||f.featureId)).filter(Boolean)){const f=liveFeatures.find(x=>String(x.feature_id||x.featureId)===featureId);if(String(f.implementation_status||f.implementationStatus).toUpperCase()!=="AVAILABLE"||!(f.platform_enabled===true||f.platformEnabled===true||String(f.platform_enabled||f.platformEnabled).toUpperCase()==="TRUE"))continue;await api("platform.plans.feature.set",{planId:saved.plan_id||saved.planId,featureId,included:selected.includes(featureId)});}status.textContent="Saved plan "+saved.name+" and feature entitlements successfully.";form.reset();form.elements.planId.value="";form.elements.students.value="500";form.elements.price.value="0";form.elements.durationDays.value="14";await loadPlatform();}
  catch(err){status.textContent="Plan save failed: "+err.message;}finally{button.disabled=false;}
 };}
}
function renderAudit(audit) {
  const section=$("view-audit");if(!section)return;
  const empty=section.querySelector(".empty-state");if(empty)empty.hidden=Array.isArray(audit)&&audit.length>0;
  let table=section.querySelector(".audit-table-wrap");if(table)table.remove();
  if(!Array.isArray(audit)||!audit.length)return;
  table=document.createElement("div");table.className="table-wrap audit-table-wrap";
  const t=document.createElement("table");t.innerHTML="<thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Target</th><th>Outcome</th></tr></thead>";
  const tb=document.createElement("tbody");
  audit.forEach(a=>{const tr=document.createElement("tr");[a.occurred_at,a.actor_user_id,a.action,a.target_type+" · "+a.target_id,a.outcome].forEach(v=>{const td=document.createElement("td");td.textContent=v||"—";tr.append(td);});tb.append(tr);});
  t.append(tb);table.append(t);section.append(table);
}


// Platform-admin school manager: profile, tenant provisioning, portal URL, and quick links.
function ensureSchoolManager(){if($("schoolManagerModal"))return;const css=document.createElement("style");css.textContent=".school-manager-overlay[hidden]{display:none!important}.school-manager-overlay{position:fixed;inset:0;background:#071126b8;z-index:10000;display:grid;place-items:center;padding:18px}.school-manager-card{background:#fff;border-radius:18px;max-width:850px;width:100%;max-height:92vh;overflow:auto;padding:22px;color:#12213c}.school-manager-card h2{margin:0 0 8px}.school-manager-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.school-manager-grid label{display:grid;gap:5px;font-weight:600}.school-manager-grid input,.school-manager-grid select{padding:10px;border:1px solid #cbd5e1;border-radius:8px;font:inherit}.school-manager-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}.school-manager-actions button{padding:10px 13px;border:1px solid #cbd5e1;border-radius:8px;background:#f8fafc;cursor:pointer}.school-manager-status{margin:12px 0;color:#475569;overflow-wrap:anywhere}.school-manager-links{display:flex;gap:12px;flex-wrap:wrap}.school-manager-links a{font-weight:700}.school-manager-full{grid-column:1/-1}@media(max-width:600px){.school-manager-grid{grid-template-columns:1fr}}";document.head.append(css);const overlay=document.createElement("div");overlay.id="schoolManagerModal";overlay.className="school-manager-overlay";overlay.hidden=true;overlay.innerHTML='<div class="school-manager-card" role="dialog" aria-modal="true" aria-labelledby="schoolManagerTitle"><button id="schoolManagerClose" style="float:right">✕</button><h2 id="schoolManagerTitle">Manage school</h2><div id="schoolManagerStatus" class="school-manager-status">Loading school details…</div><form id="schoolManagerForm"><div class="school-manager-grid"><label>School name<input name="display_name" maxlength="120" required></label><label>Legal name<input name="legal_name" maxlength="180"></label><label>Contact email<input name="contact_email" type="email"></label><label>Contact phone<input name="contact_phone"></label><label>Region<input name="region"></label><label>Timezone<input name="timezone"></label><label class="school-manager-full">Portal slug<input name="portalSlug" maxlength="80" placeholder="school-name"></label></div><div class="school-manager-actions"><button type="submit">Save school profile</button><button type="button" id="schoolManagerSaveSlug">Save portal slug</button><button type="button" id="schoolManagerProvision">Create / repair school spreadsheet</button><button type="button" id="schoolManagerActivate">Activate subscription</button><button type="button" id="schoolManagerSuspend">Suspend school</button></div></form><hr><div id="schoolManagerLinks" class="school-manager-links"></div><div id="schoolManagerMessage" class="school-manager-status" role="status"></div></div>';document.body.append(overlay);$("schoolManagerClose").onclick=()=>overlay.hidden=true;overlay.onclick=e=>{if(e.target===overlay)overlay.hidden=true;};$("schoolManagerForm").onsubmit=async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.currentTarget));$("schoolManagerMessage").textContent="Saving profile…";try{await api("platform.school.update",{schoolId:managedSchoolId,display_name:d.display_name,legal_name:d.legal_name,contact_email:d.contact_email,contact_phone:d.contact_phone,region:d.region,timezone:d.timezone});$("schoolManagerMessage").textContent="School profile saved.";await openSchoolManager(managedSchoolId);}catch(err){$("schoolManagerMessage").textContent="Save failed: "+err.message;}};$("schoolManagerSaveSlug").onclick=async()=>{const slug=$("schoolManagerForm").elements.portalSlug.value.trim();if(!slug){$("schoolManagerMessage").textContent="Enter a portal slug.";return;}try{const res=await api("platform.school.portal.update",{schoolId:managedSchoolId,slug});$("schoolManagerMessage").textContent="Portal slug saved: "+(res.frontendUrl||"");await openSchoolManager(managedSchoolId);}catch(err){$("schoolManagerMessage").textContent="Portal update failed: "+err.message;}};$("schoolManagerProvision").onclick=async()=>{const b=$("schoolManagerProvision");b.disabled=true;$("schoolManagerMessage").textContent="Provisioning tenant spreadsheet and Drive folder…";try{const res=await api("platform.school.provision",{schoolId:managedSchoolId});$("schoolManagerMessage").textContent="Provisioning completed. Database ready: "+res.databaseReady+"; Drive folder ready: "+res.storageReady+".";await openSchoolManager(managedSchoolId);}catch(err){$("schoolManagerMessage").textContent="Provision failed: "+err.message;}finally{b.disabled=false;}};$("schoolManagerActivate").onclick=()=>changeSchoolSubscription("ACTIVE");$("schoolManagerSuspend").onclick=()=>changeSchoolSubscription("SUSPENDED");}
let managedSchoolId="";
async function changeSchoolSubscription(status){const reason=prompt("Reason for subscription "+status.toLowerCase()+":");if(!reason)return;const button=status==="ACTIVE"?$("schoolManagerActivate"):$("schoolManagerSuspend");button.disabled=true;$("schoolManagerMessage").textContent="Updating subscription…";try{await api("platform.school.subscription.set",{schoolId:managedSchoolId,status,reason});$("schoolManagerMessage").textContent="Subscription updated to "+status+".";await openSchoolManager(managedSchoolId);}catch(e){$("schoolManagerMessage").textContent="Subscription update failed: "+e.message;}finally{button.disabled=false;}}
async function openSchoolManager(id){managedSchoolId=id;ensureSchoolManager();const modal=$("schoolManagerModal");modal.hidden=false;$("schoolManagerStatus").textContent="Loading school details…";$("schoolManagerLinks").replaceChildren();try{const data=await api("platform.school.get",{schoolId:id}),s=data.school||{},sub=data.subscription||{};const form=$("schoolManagerForm");["display_name","legal_name","contact_email","contact_phone","region","timezone"].forEach(k=>form.elements[k].value=s[k]||"");form.elements.portalSlug.value=s.frontend_slug||"";const state=[s.status||"Status unknown",sub.status||"No subscription",data.plan?.name||"Plan not assigned"].join(" · ");$("schoolManagerStatus").textContent=state+" | "+id;const linkDefs=[["Open public school website",String(s.frontend_url||"").replace("school.html","site.html")],["Open school portal",s.frontend_url],["Open Google Sheet",s.operational_database_ref?"https://docs.google.com/spreadsheets/d/"+s.operational_database_ref+"/edit":""],["Open Drive folder",s.storage_root_ref?"https://drive.google.com/drive/folders/"+s.storage_root_ref:""]];linkDefs.forEach(([label,url])=>{if(!url)return;const a=document.createElement("a");a.href=url;a.target="_blank";a.rel="noopener noreferrer";a.textContent=label;$("schoolManagerLinks").append(a);});if(!s.operational_database_ref)$("schoolManagerLinks").append(document.createTextNode("Spreadsheet not provisioned yet."));$("schoolManagerMessage").textContent="";}catch(e){$("schoolManagerStatus").textContent="Unable to load school: "+e.message;}}

function showView(name) {
  document.querySelectorAll(".page-content[id^='view-']").forEach(v=>v.hidden=v.id!==`view-${name}`);
  document.querySelectorAll(".nav-item").forEach(n=>{const active=n.dataset.view===name;n.classList.toggle("active",active);n.setAttribute("aria-current",active?"page":"false");});
  const active=document.querySelector(`.nav-item[data-view="${name}"]`);
  if(active&&$("crumbCurrent"))$("crumbCurrent").textContent=active.textContent.trim();
  $("sidebar")?.classList.remove("open");
  if(name==="schools"){renderSchools();renderApplications();}
  if(name==="features")renderFeatures();
  if(name==="plans")renderPlans();
}
document.querySelectorAll(".nav-item").forEach(n=>n.addEventListener("click",()=>showView(n.dataset.view)));
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.go)));
$("menuButton")?.addEventListener("click",()=>$("sidebar")?.classList.toggle("open"));
document.addEventListener("click",e=>{if(innerWidth<=760&&$("sidebar")?.classList.contains("open")&&!$("sidebar").contains(e.target)&&!$("menuButton")?.contains(e.target))$("sidebar").classList.remove("open");});
$("schoolSearch")?.addEventListener("input",renderSchools);
$("schoolStatus")?.addEventListener("change",renderSchools);
$("featureSchool")?.addEventListener("change",e=>{selectedSchoolId=e.target.value;loadSchoolFeatures();});
$("newSchoolButton")?.addEventListener("click",()=>loadPlatform());
$("year") && ($("year").textContent=new Date().getFullYear());

async function start() {
  ensureLoginScreen();
  if (!sessionToken) { showLogin(); return; }
  try {
    currentPrincipal=await api("auth.me");
    if(currentPrincipal.role!=="SUPER_ADMIN"){await signOut(true);return;}
    hideLogin();await loadPlatform();
  } catch(e) {
    sessionToken="";sessionStorage.removeItem(TOKEN_KEY);showLogin("Please sign in again. "+e.message);
  }
}
start();
