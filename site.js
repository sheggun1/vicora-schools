/* Public school website. Public data only; tenant identity is resolved by its unique slug. */
const API="https://script.google.com/macros/s/AKfycbzq7ZRam-CV8o2b5B1fOJjUQmCjug37SZ9yp95YuvCwAwf5MaGYbq0fB_PpHdJSAKoy/exec";
const slug=new URLSearchParams(location.search).get("school")||"",root=document.getElementById("site");
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const safeUrl=v=>/^https:\/\//i.test(String(v||""))?String(v):"";
const list=(a)=>Array.isArray(a)?a.filter(Boolean):[];
function unavailable(message){root.innerHTML='<main class="notice"><div class="mark">V</div><h1>Website unavailable</h1><p>'+esc(message)+'</p><a href="index.html">VICORA School Platform</a></main>';}
async function start(){
 if(!slug){unavailable("This school website link is incomplete.");return;}
 try{
  const r=await fetch(API+"?action=school.frontend.config&school="+encodeURIComponent(slug)),j=await r.json();
  if(!j.ok)throw Error(j.message||j.error||"School website could not be found.");
  const s=j.data,w=s.website||{};
  if(w.published!==true){unavailable("This school has not published its public website yet. Please contact the school administrator.");return;}
  const primary=/^#[0-9a-f]{6}$/i.test(s.primaryColor||"")?s.primaryColor:"#1e3a8a";
  document.documentElement.style.setProperty("--primary",primary);
  document.documentElement.style.setProperty("--accent",/^#[0-9a-f]{6}$/i.test(s.accentColor||"")?s.accentColor:"#f59e0b");
  document.title=(s.schoolName||"School")+" | Official Website";
  const logo=s.logoUrl?safeUrl(s.logoUrl):"";
  const image=safeUrl(w.heroImage);
  const programmes=list(w.programmes),news=list(w.news),gallery=list(w.gallery).map(safeUrl).filter(Boolean);
  const portal="school.html?school="+encodeURIComponent(slug);
  root.innerHTML=`
   <header class="top"><a class="identity" href="#home">${logo?'<img src="'+esc(logo)+'" alt="">':'<span class="monogram">V</span>'}<span><b>${esc(s.schoolName)}</b><small>OFFICIAL SCHOOL WEBSITE</small></span></a><nav><a href="#about">About</a><a href="#programmes">Programmes</a><a href="#admissions">Admissions</a><a class="login" href="${portal}">Portal Login</a></nav></header>
   <main id="home">
    <section class="hero">${image?'<div class="hero-photo" style="background-image:url(\''+esc(image)+'\')"></div>':''}<div class="hero-copy"><span class="eyebrow">${esc(w.tagline||"Learning • Character • Excellence")}</span><h1>${esc(w.heroTitle||("Welcome to "+s.schoolName))}</h1><p>${esc(w.heroText||"Building knowledge, confidence and character for a brighter future.")}</p><div class="hero-actions"><a class="cta" href="${portal}">Enter School Portal</a><a class="secondary" href="#admissions">Explore Admissions</a></div></div></section>
    <section class="section" id="about"><div class="section-head"><span class="eyebrow">GET TO KNOW US</span><h2>About our school</h2></div><p class="prose">${esc(w.about||s.schoolName+" is committed to providing a supportive environment where every learner can grow.")}</p><div class="beliefs"><article><h3>Our Mission</h3><p>${esc(w.mission||"To provide quality education and nurture responsible, confident learners.")}</p></article><article><h3>Our Vision</h3><p>${esc(w.vision||"To inspire excellence, creativity and lifelong learning.")}</p></article></div></section>
    <section class="section tinted" id="programmes"><div class="section-head"><span class="eyebrow">LEARNING PATHWAYS</span><h2>Our programmes</h2></div><div class="programme-grid">${(programmes.length?programmes:(s.schoolLevels||[])).map(x=>'<article class="programme"><span>✦</span><h3>'+esc(x)+'</h3><p>Discover learning opportunities and support for every stage.</p></article>').join("")||'<p class="prose">Contact the school to learn about available programmes.</p>'}</div></section>
    <section class="section" id="admissions"><div class="admission"><div><span class="eyebrow">JOIN OUR COMMUNITY</span><h2>Admissions</h2><p>${esc(w.admission||"Contact our school office for admission enquiries, requirements and application guidance.")}</p></div><a class="cta" href="mailto:${encodeURIComponent(w.email||"")}?subject=Admission%20Enquiry">Make an enquiry</a></div></section>
    ${news.length?'<section class="section tinted"><div class="section-head"><span class="eyebrow">SCHOOL UPDATES</span><h2>News & announcements</h2></div><div class="news-grid">'+news.map(x=>'<article class="news">'+esc(x)+'</article>').join("")+'</div></section>':''}
    ${gallery.length?'<section class="section"><div class="section-head"><span class="eyebrow">LIFE AT OUR SCHOOL</span><h2>Gallery</h2></div><div class="gallery">'+gallery.map(x=>'<img loading="lazy" src="'+esc(x)+'" alt="School gallery photo">').join("")+'</div></section>':''}
    <section class="contact"><div><span class="eyebrow">WE WOULD LOVE TO HEAR FROM YOU</span><h2>Contact the school</h2><p>${esc(w.address||"Contact the school office for directions and enquiries.")}</p></div><div class="contact-details">${w.phone?'<a href="tel:'+esc(w.phone)+'">'+esc(w.phone)+'</a>':''}${w.email?'<a href="mailto:'+esc(w.email)+'">'+esc(w.email)+'</a>':''}${w.facebook?'<a target="_blank" rel="noopener" href="'+esc(safeUrl(w.facebook))+'">Facebook</a>':''}${w.instagram?'<a target="_blank" rel="noopener" href="'+esc(safeUrl(w.instagram))+'">Instagram</a>':''}</div></section>
   </main><footer><span>© ${new Date().getFullYear()} ${esc(s.schoolName)}</span><a href="${portal}">School Portal Login</a><small>Powered by VICORA School</small></footer>`;
 }catch(e){unavailable(e.message);}
}
start();