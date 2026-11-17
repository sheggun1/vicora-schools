(()=> {
"use strict";
const $=id=>document.getElementById(id);
let token="",endpoint="";
async function api(action,payload={}) {
 const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify({action,sessionToken:token,...payload})});
 const data=await response.json();
 if(!data.ok)throw new Error(data.message||data.error||"The request failed.");
 return data.data;
}
function message(target,text,isError=false){const el=$(target);el.className=isError?"error":"success";el.textContent=text;}
async function loadDashboard(){
 const [school,access]=await Promise.all([api("school.context"),api("school.features.list")]);
 $("schoolName").textContent=school.display_name||school.legal_name||"School dashboard";
 $("schoolMeta").textContent=[school.school_type,school.region,school.timezone].filter(Boolean).join(" · ");
 $("schoolStatus").textContent=school.status||"—";
 $("subscriptionStatus").textContent=access.subscription?.status||"Not assigned";
 $("planName").textContent=access.plan?.name||"No active plan";
 const features=access.features||[];
 $("featureCount").textContent=features.filter(f=>f.allowed).length+" / "+features.length;
 const list=$("featureList");list.replaceChildren();
 features.forEach(f=>{
  const card=document.createElement("article");card.className="feature";
  const title=document.createElement("h3");title.textContent=f.name;
  const desc=document.createElement("p");desc.textContent=f.description||"";
  const pill=document.createElement("span");pill.className="pill "+(f.allowed?"yes":"no");pill.textContent=f.allowed?"Enabled":"Unavailable";
  const reason=document.createElement("div");reason.className="muted";reason.style.marginTop="8px";reason.textContent=f.allowed?"Included in your current access":String(f.reason||"Not granted").replaceAll("_"," ").toLowerCase();
  card.append(title,desc,pill,reason);list.append(card);
 });
}
$("loginButton").addEventListener("click",async()=>{
 const button=$("loginButton");endpoint=$("apiUrl").value.trim();
 if(!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(endpoint)){message("loginMessage","Enter the HTTPS VICORA Apps Script web-app endpoint.",true);return;}
 button.disabled=true;$("loginMessage").textContent="";
 try{
  const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify({action:"auth.login",email:$("email").value.trim(),password:$("password").value})});
  const result=await response.json();if(!result.ok)throw new Error(result.message||result.error||"Sign in failed.");
  if(result.data.role!=="SCHOOL_ADMIN")throw new Error("This page is for school administrator accounts.");
  token=result.data.token;$("password").value="";
  await loadDashboard();$("loginPanel").classList.add("hidden");$("dashboard").classList.remove("hidden");
 }catch(e){if(token){try{await api("auth.logout");}catch(_){}}token="";message("loginMessage",e.message+" If the browser reports a network/CORS error, the deployed API needs a verified same-origin proxy or supported hosting arrangement.",true);}
 finally{button.disabled=false;}
});
$("logoutButton").addEventListener("click",async()=>{
 try{await api("auth.logout");}catch(_){}
 token="";$("dashboard").classList.add("hidden");$("loginPanel").classList.remove("hidden");$("loginMessage").textContent="You have signed out.";
});
})();