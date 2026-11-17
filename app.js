const navItems=[...document.querySelectorAll(".nav-item")];
const views=[...document.querySelectorAll(".page-content[id^='view-']")];
const crumbCurrent=document.getElementById("crumbCurrent");
const sidebar=document.getElementById("sidebar");
const menuButton=document.getElementById("menuButton");
const schools=[
{id:"VCS-DEMO-001",name:"Ado Model School",type:"Primary",status:"Active",plan:"Starter",sample:true},
{id:"VCS-DEMO-002",name:"Northfield Academy",type:"Secondary",status:"Pending",plan:"Not assigned",sample:true}
];
const catalogue=[
{id:"student_records",name:"Student records",group:"School administration",state:"ready",description:"Student profiles and enrolment records."},
{id:"staff_records",name:"Staff management",group:"School administration",state:"ready",description:"Staff profiles, roles and school assignments."},
{id:"academic_setup",name:"Academic setup",group:"Academics",state:"ready",description:"Academic years, terms, classes, arms and subjects."},
{id:"assessment_results",name:"Assessments & results",group:"Academics",state:"ready",description:"Assessment setup, score entry and result processing."},
{id:"report_cards",name:"Report cards & PDFs",group:"Academics",state:"ready",description:"School-branded reports and printable documents."},
{id:"fees_finance",name:"Fees & finance",group:"Finance",state:"ready",description:"Fee structures, charges, payments and receipts."},
{id:"parent_portal",name:"Parent portal",group:"Communication",state:"planned",description:"Parent accounts and authorized access to learner information."},
{id:"notifications",name:"Announcements & notifications",group:"Communication",state:"planned",description:"School announcements and parent notifications."}
];
const grants={"gt-demo":new Set(["student_records","staff_records","academic_setup","assessment_results","report_cards"]),"north-demo":new Set(["student_records","academic_setup"])};
let selectedSchool="gt-demo";
function showView(name){
 views.forEach(v=>v.hidden=v.id!==`view-${name}`);
 navItems.forEach(n=>{const active=n.dataset.view===name;n.classList.toggle("active",active);n.setAttribute("aria-current",active?"page":"false");});
 const active=navItems.find(n=>n.dataset.view===name);if(active&&crumbCurrent)crumbCurrent.textContent=active.textContent.trim();
 sidebar?.classList.remove("open");
 if(name==="schools")renderSchools();if(name==="features")renderFeatures();
}
navItems.forEach(n=>n.addEventListener("click",()=>showView(n.dataset.view)));
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.go)));
menuButton?.addEventListener("click",()=>sidebar?.classList.toggle("open"));
document.addEventListener("click",e=>{if(innerWidth<=760&&sidebar?.classList.contains("open")&&!sidebar.contains(e.target)&&!menuButton?.contains(e.target))sidebar.classList.remove("open");});
const year=document.getElementById("year");if(year)year.textContent=new Date().getFullYear();
function renderSchools(){
 const q=(document.getElementById("schoolSearch")?.value||"").toLowerCase();
 const status=document.getElementById("schoolStatus")?.value||"all";
 const rows=schools.filter(s=>(status==="all"||s.status===status)&&`${s.name} ${s.id}`.toLowerCase().includes(q));
 const body=document.getElementById("schoolRows");if(!body)return;
 body.replaceChildren();
 rows.forEach(s=>{
  const tr=document.createElement("tr");
  const cells=[["school-cell",s.name,s.sample?"Prototype entry":"Prototype entry"],["mono",s.id,""],["",s.type,""],["",s.status,"status"],["",s.plan,""]];
  cells.forEach(([cls,value,sub])=>{const td=document.createElement("td");if(cls)td.className=cls;if(sub==="status"){const pill=document.createElement("span");pill.className="status-pill "+s.status.toLowerCase();pill.textContent=value;td.append(pill);}else{td.textContent=value;if(sub){const small=document.createElement("small");small.textContent=sub;td.append(small);}}tr.append(td);});
  const action=document.createElement("td");const button=document.createElement("button");button.className="row-action";button.textContent="Manage features";button.addEventListener("click",()=>{document.getElementById("featureSchool").value=s.id==="VCS-DEMO-002"?"north-demo":"gt-demo";selectedSchool=document.getElementById("featureSchool").value;showView("features");});action.append(button);tr.append(action);body.append(tr);
 });
}
document.getElementById("schoolSearch")?.addEventListener("input",renderSchools);
document.getElementById("schoolStatus")?.addEventListener("change",renderSchools);
function renderFeatures(){
 const list=document.getElementById("featureList");if(!list)return;list.replaceChildren();
 catalogue.forEach(feature=>{
  const enabled=grants[selectedSchool].has(feature.id);
  const row=document.createElement("article");row.className="feature-row";
  const info=document.createElement("div");info.className="feature-info";
  const group=document.createElement("small");group.textContent=feature.group;
  const title=document.createElement("strong");title.textContent=feature.name;
  const desc=document.createElement("p");desc.textContent=feature.description;
  const state=document.createElement("span");state.className="capability-state "+feature.state;state.textContent=feature.state==="ready"?"Available capability":"Planned — unavailable";
  info.append(group,title,desc,state);
  const control=document.createElement("label");control.className="switch";
  const input=document.createElement("input");input.type="checkbox";input.checked=enabled;input.disabled=feature.state!=="ready";input.setAttribute("aria-label",`Enable ${feature.name} for selected sample school`);
  const slider=document.createElement("span");slider.className="switch-slider";control.append(input,slider);
  input.addEventListener("change",()=>{if(input.checked)grants[selectedSchool].add(feature.id);else grants[selectedSchool].delete(feature.id);renderFeatures();});
  row.append(info,control);list.append(row);
 });
 const count=grants[selectedSchool].size;document.getElementById("accessSummary").textContent=`${count} of ${catalogue.filter(f=>f.state==="ready").length} currently available example features enabled for this sample school. Changes are temporary and not saved.`;
}
document.getElementById("featureSchool")?.addEventListener("change",e=>{selectedSchool=e.target.value;renderFeatures();});
const dialog=document.getElementById("schoolDialog");
document.getElementById("newSchoolButton")?.addEventListener("click",()=>dialog?.showModal());
document.getElementById("createSampleSchool")?.addEventListener("click",e=>{
 const form=document.getElementById("schoolForm");const name=document.getElementById("newSchoolName").value.trim();if(!name){e.preventDefault();return;}
 e.preventDefault();const newSchool={id:`VCS-DEMO-${String(schools.length+1).padStart(3,"0")}`,name,type:document.getElementById("newSchoolType").value,status:"Pending",plan:"Not assigned",sample:true};schools.push(newSchool);
 grants[newSchool.id]=new Set();const option=document.createElement("option");option.value=newSchool.id;option.textContent=`${newSchool.name} (sample)`;document.getElementById("featureSchool").append(option);form.reset();dialog.close();renderSchools();
});
renderSchools();