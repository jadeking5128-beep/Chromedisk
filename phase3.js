(() => {
  "use strict";
  const $=(s,r=document)=>r.querySelector(s);
  const $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
  const root=$("#viewRoot"),nav=$(".side-nav");
  if(!root||!nav||$("#globalMarketsNav"))return;
  const categories=["ALL","EQUITY INDICES","FOREX","DIGITAL ASSETS","COMMODITIES"];
  const button=document.createElement("button");
  button.className="nav-item";button.id="globalMarketsNav";button.type="button";
  button.innerHTML='<span class="nav-icon">◎</span><span>Global Markets</span><kbd>08</kbd>';
  const divider=$(".nav-divider",nav);
  if(divider)divider.insertAdjacentElement("beforebegin",button);else nav.appendChild(button);
  let category="ALL",request=0,timer=null,latest=null,filter="";
  const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const fmt=(v,d=2)=>v==null||!Number.isFinite(Number(v))?"—":Number(v).toLocaleString(undefined,{maximumFractionDigits:d});
  const signed=v=>v==null?"—":(Number(v)>0?"+":"")+fmt(v,2)+"%";
  function setActive(active){
    $$(".nav-item").forEach(x=>x.classList.toggle("active",x===active));
    const name=$("#pageName");if(name)name.textContent=active===button?"GLOBAL MARKETS":($(".nav-item.active span:nth-child(2)")?.textContent||"MARKET X-RAY").toUpperCase();
  }
  function heading(){
    return '<div class="page-heading"><div><div class="eyebrow">08 / CROSS-ASSET COVERAGE</div><h1>Global Markets.</h1><p>One view across major equity benchmarks, currency pairs, digital assets and commodity futures. Source coverage and timing vary by instrument.</p></div><span class="data-badge"><i></i> PUBLIC PROVIDER DATA</span></div>';
  }
  function shell(){
    root.innerHTML=heading()+
      '<section class="panel gm-overview"><div class="gm-overview-copy"><span class="panel-index">GLOBAL MARKET MONITOR</span><h2>Track the broader picture.</h2><p>Provider-sourced quote snapshots. No generated prices, broker connection or order execution.</p></div><div class="gm-stats"><div><span>AVAILABLE</span><b id="gmAvailable">—</b></div><div><span>UNAVAILABLE</span><b id="gmUnavailable">—</b></div><div><span>LAST UPDATED</span><b id="gmUpdated">—</b></div></div></section>'+
      '<section class="gm-toolbar"><div class="gm-filters" role="group" aria-label="Market category">'+categories.map(x=>'<button type="button" data-gm-category="'+esc(x)+'" class="'+(x===category?"selected":"")+'">'+esc(x)+'</button>').join("")+'</div><div class="gm-tools"><input id="gmFilter" type="search" placeholder="Filter markets…" autocomplete="off" aria-label="Filter markets"><button id="gmRefresh" class="outline-button" type="button">↻ REFRESH</button></div></section>'+
      '<section class="panel gm-table-panel"><div class="gm-table-head"><div><span class="panel-index">PROVIDER SNAPSHOT</span><h2 id="gmTitle">All tracked markets</h2></div><span class="gm-source" id="gmSource">YAHOO FINANCE / PUBLIC ENDPOINT</span></div><div id="gmState" class="gm-state">CONNECTING TO PUBLIC DATA SOURCE…</div><div class="gm-table-wrap"><table class="gm-table"><thead><tr><th>INSTRUMENT</th><th>REGION</th><th>LAST</th><th>CHANGE</th><th>AS OF</th><th>STATUS</th></tr></thead><tbody id="gmRows"></tbody></table></div></section>'+
      '<div class="gm-disclaimer"><b>DATA QUALITY /</b> Public endpoints are unofficial and may be delayed, rate-limited, incomplete or unavailable. A successful response does not establish exchange real-time entitlement. Values are informational snapshots, not executable prices.</div>';
    $("#gmRefresh").addEventListener("click",()=>load(true));
    $("#gmFilter").addEventListener("input",e=>{filter=e.target.value.trim().toLowerCase();renderRows()});
    $$("[data-gm-category]").forEach(b=>b.addEventListener("click",()=>{category=b.dataset.gmCategory;$$("[data-gm-category]").forEach(x=>x.classList.toggle("selected",x===b));load(false)}));
  }
  function renderRows(){
    const body=$("#gmRows");if(!body)return;
    const rows=(latest?.markets||[]).filter(x=>(x.symbol+" "+x.name+" "+x.region).toLowerCase().includes(filter));
    body.innerHTML=rows.map(x=>{
      const failed=!!x.error,positive=Number(x.percentChange)>0,negative=Number(x.percentChange)<0;
      const digits=x.category==="FOREX"?5:(x.category==="DIGITAL ASSETS"?2:2);
      return '<tr><td><b>'+esc(x.name)+'</b><small>'+esc(x.symbol)+' · '+esc(x.category)+'</small></td><td>'+esc(x.region)+'</td><td class="gm-price">'+(failed?"—":fmt(x.price,digits))+' '+esc(x.currency||"")+'</td><td class="'+(positive?"up":negative?"down":"")+'">'+(failed?"—":signed(x.percentChange))+'</td><td>'+esc(x.datetime?new Date(x.datetime).toLocaleString():"—")+'</td><td><span class="gm-status '+(failed?"failed":"ok")+'">'+(failed?"UNAVAILABLE":"RESPONSE")+'</span></td></tr>';
    }).join("")||'<tr><td colspan="6" class="gm-empty">No instruments match this filter.</td></tr>';
  }
  async function load(force){
    const id=++request,state=$("#gmState"),refresh=$("#gmRefresh");
    if(state)state.textContent=force?"REFRESHING PROVIDER SNAPSHOT…":"LOADING PROVIDER SNAPSHOT…";
    if(refresh){refresh.disabled=true;refresh.textContent="LOADING…"}
    try{
      const response=await fetch("/api/market/global?category="+encodeURIComponent(category),{headers:{Accept:"application/json",...(force?{"Cache-Control":"no-cache"}:{})}});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.error?.message||"Global market snapshot unavailable.");
      if(id!==request)return;
      latest=data;
      $("#gmAvailable").textContent=String(data.available??"—").padStart(2,"0");
      $("#gmUnavailable").textContent=String(data.unavailable??"—").padStart(2,"0");
      $("#gmUpdated").textContent=new Date(data.fetchedAt).toLocaleTimeString();
      $("#gmTitle").textContent=category==="ALL"?"All tracked markets":category.toLowerCase().replace(/\b\w/g,c=>c.toUpperCase());
      $("#gmSource").textContent=esc(data.provider||"PUBLIC PROVIDER");
      $("#gmState").textContent=data.unavailable?"PARTIAL RESPONSE · SOME INSTRUMENTS UNAVAILABLE":"PROVIDER RESPONSES RECEIVED · TIMING IS SOURCE-DEPENDENT";
      renderRows();
    }catch(error){if(id===request&&state)state.textContent=error.message||"Market data is temporarily unavailable."}
    finally{if(id===request&&refresh){refresh.disabled=false;refresh.textContent="↻ REFRESH"}}
  }
  function open(){
    clearInterval(timer);setActive(button);shell();load(false);
    timer=setInterval(()=>{if(!document.hidden&&button.classList.contains("active"))load(false)},120000);
    if(innerWidth<900)$("#sidebar")?.classList.remove("mobile-open");
  }
  button.addEventListener("click",open);
  $$(".nav-item").forEach(item=>{if(item!==button)item.addEventListener("click",()=>{clearInterval(timer);timer=null})});
  document.addEventListener("visibilitychange",()=>{if(!document.hidden&&button.classList.contains("active"))load(false)});
})();