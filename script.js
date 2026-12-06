(() => {
 const release = new Date(2026, 11, 26, 0, 0, 0, 0);
 const start = new Date(2026, 11, 6, 0, 0, 0, 0);
 const ids = ["days","hours","minutes","seconds"];
 const nodes = ids.map(id => document.getElementById(id));
 const progress = document.getElementById("progress");
 const status = document.getElementById("status");
 const pad = n => String(n).padStart(2,"0");
 function tick(){
  const now = new Date(), remaining = Math.max(0,release-now), s = Math.floor(remaining/1000);
  [Math.floor(s/86400),Math.floor(s%86400/3600),Math.floor(s%3600/60),s%60].forEach((v,i)=>nodes[i].textContent=pad(v));
  progress.style.width=(Math.min(1,Math.max(0,(now-start)/(release-start)))*100).toFixed(2)+"%";
  status.textContent=remaining<=0?"RELEASE DAY":remaining<86400000?"FINAL HOURS":"RELEASE SEQUENCE ACTIVE";
 }
 tick();setInterval(tick,1000);
 const modal=document.getElementById("accessModal"),input=document.getElementById("accessCode"),error=document.getElementById("error");
 const locked=document.getElementById("lockedView"),unlocked=document.getElementById("unlockedView");
 function open(){modal.classList.add("open");modal.setAttribute("aria-hidden","false");document.body.style.overflow="hidden";if(!unlocked.hidden)showTab("overview");else setTimeout(()=>input.focus(),100)}
 function close(){modal.classList.remove("open");modal.setAttribute("aria-hidden","true");document.body.style.overflow="";error.textContent=""}
 document.getElementById("openAccess").addEventListener("click",open);
 document.getElementById("heroAccess").addEventListener("click",open);
 document.getElementById("closeAccess").addEventListener("click",close);
 modal.querySelector("[data-close]").addEventListener("click",close);
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&modal.classList.contains("open"))close()});
 document.getElementById("accessForm").addEventListener("submit",e=>{
  e.preventDefault();
  if(input.value==="0011"){locked.hidden=true;unlocked.hidden=false;error.textContent="";showTab("overview")}
  else{error.textContent="THAT CODE DIDN'T MATCH. TRY AGAIN.";input.value="";input.focus()}
 });
 document.getElementById("lockAgain").addEventListener("click",()=>{unlocked.hidden=true;locked.hidden=false;input.value=""});
 const content=document.getElementById("previewContent");
 const tabs={
  overview:{tag:"PRODUCT DIRECTION",title:"GLOBAL MARKET LEARNING.",body:"Chromedisk is an educational workspace for exploring international market structure with simulated examples. No live trading or execution.",stats:[["03","CORE MODULES"],["01","GLOBAL VIEW"],["26.12","TARGET RELEASE"]]},
  features:{tag:"WHAT IS IN DEVELOPMENT",title:"TOOLS TO UNDERSTAND.",body:"Market structure walkthroughs, liquidity visualisations, global session context and interactive chart examples. All initial market examples are simulated and clearly labelled.",stats:[["STRUCTURE","CONCEPTS"],["LIQUIDITY","VISUALS"],["GLOBAL","SESSIONS"]]},
  roadmap:{tag:"BUILD STATUS",title:"BUILT IN STAGES.",body:"The current public milestone is the pre-launch experience. The next milestone is the interactive learning preview, followed by the wider Chromedisk release target on December 26, 2026.",stats:[["01","PRE-LAUNCH"],["02","EARLY PREVIEW"],["03","PUBLIC RELEASE"]]}
 };
 function showTab(key){
  const data=tabs[key];if(!data)return;
  document.querySelectorAll("[data-tab]").forEach(b=>b.classList.toggle("selected",b.dataset.tab===key));
  content.innerHTML='<span class="preview-tag">'+data.tag+'</span><h3>'+data.title+'</h3><p>'+data.body+'</p><div class="preview-stat-grid">'+data.stats.map(s=>'<div><strong>'+s[0]+'</strong><small>'+s[1]+'</small></div>').join("")+'</div>';
 }
 document.querySelectorAll("[data-tab]").forEach(b=>b.addEventListener("click",()=>showTab(b.dataset.tab)));
 // This is a client-side preview gate, not production authentication.
})();