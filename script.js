(() => {
  "use strict";
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));
  const releaseDate = new Date(2026, 11, 26, 0, 0, 0, 0);
  const countdownStart = new Date(2026, 11, 6, 0, 0, 0, 0);
  const accessCode = "0011";
  const storeKey = "chromedisk-study-journal-v1";
  const watchKey = "chromedisk-watchlist-v1";
  const app = $("#app"), landing = $("#landing"), accessModal = $("#accessModal");
  let currentView = "overview", replayIndex = 0, replayTimer = null, toastTimer = null, selectedLiquidity = "ALL";
  const pageTitles = {overview:"MARKET X-RAY",structure:"STRUCTURE LAB",liquidity:"LIQUIDITY BOARD",sessions:"GLOBAL SESSIONS",journal:"STUDY JOURNAL",academy:"LEARNING CENTRE",replay:"REPLAY LAB"};
  const markets = [
    {symbol:"NORTH 100",region:"NORTH AMERICA",type:"INDEX STUDY",value:"18,420.6",change:"+0.84%",tone:"up",note:"Synthetic index series"},
    {symbol:"EURO 40",region:"EUROPE",type:"INDEX STUDY",value:"7,842.2",change:"−0.22%",tone:"down",note:"Synthetic index series"},
    {symbol:"PACIFIC 50",region:"ASIA PACIFIC",type:"INDEX STUDY",value:"4,218.9",change:"+0.41%",tone:"up",note:"Synthetic index series"},
    {symbol:"AURUM / USD",region:"GLOBAL COMMODITY",type:"COMMODITY STUDY",value:"2,184.3",change:"+0.16%",tone:"up",note:"Illustrative unit scale"},
    {symbol:"DIGITAL 01",region:"DIGITAL ASSETS",type:"DIGITAL ASSET STUDY",value:"64,280.0",change:"−1.08%",tone:"down",note:"Synthetic index series"}
  ];
  const concepts = [
    {id:"structure",tag:"FOUNDATIONS",title:"Market structure",desc:"How swing highs, swing lows, trends and ranges describe the visible shape of price.",level:"BEGINNER",time:"6 MIN",detail:"Market structure is a descriptive framework. A sequence of higher highs and higher lows is commonly used to describe an upward structure; lower highs and lower lows describe a downward structure. A range forms when price repeatedly rotates between boundaries. These labels describe past behaviour, not what must happen next."},
    {id:"bos",tag:"STRUCTURE",title:"Break of Structure (BOS)",desc:"A close beyond a prior swing level, studied as a possible continuation event.",level:"INTERMEDIATE",time:"5 MIN",detail:"A Break of Structure is a label used when price moves beyond a previously identified swing point. Definitions vary between analysts, especially around wick breaks versus candle closes. Always state the rule being used before comparing examples."},
    {id:"choch",tag:"STRUCTURE",title:"Change of Character",desc:"A possible change in the rhythm of a previously established swing sequence.",level:"INTERMEDIATE",time:"5 MIN",detail:"Change of Character (CHoCH) is a discretionary label for a shift in the sequence of swings. It can help describe a change in observed behaviour, but it does not confirm that a new trend will persist."},
    {id:"liquidity",tag:"LIQUIDITY",title:"Liquidity pools",desc:"Why clustered orders and obvious reference levels matter to market mechanics.",level:"BEGINNER",time:"7 MIN",detail:"Liquidity describes how readily an asset can be bought or sold without causing a large price change. Chart-based liquidity concepts often refer to areas near repeated highs or lows. A chart does not reveal every resting order or every participant's intent."},
    {id:"sweep",tag:"LIQUIDITY",title:"Liquidity sweep",desc:"A move beyond a visible reference point followed by a return inside the prior range.",level:"INTERMEDIATE",time:"6 MIN",detail:"A sweep is a chart-reading term for price moving beyond a visible high or low and then returning. The label describes a pattern on the chart; it cannot prove which orders were triggered or why the move occurred."},
    {id:"imbalance",tag:"PRICE DELIVERY",title:"Fair value gap",desc:"A three-candle visual model used to study areas of fast price movement.",level:"INTERMEDIATE",time:"6 MIN",detail:"A Fair Value Gap (FVG) is commonly marked when the wick of the first candle does not overlap the wick of the third candle in a three-candle sequence. It is a chart annotation, not proof of unfilled institutional orders."},
    {id:"orderblock",tag:"PRICE DELIVERY",title:"Order blocks",desc:"A framework for annotating the final opposing candle before a displacement move.",level:"ADVANCED",time:"8 MIN",detail:"An order block is a discretionary chart concept. A common definition highlights the final opposing candle before a strong move away. There is no universal standard for its boundaries, and the chart alone cannot establish that a large institution placed orders there."},
    {id:"risk",tag:"PROCESS",title:"Uncertainty & risk",desc:"Understand probability, sample size, drawdown and why a single example proves little.",level:"FOUNDATIONS",time:"8 MIN",detail:"A historical pattern can look convincing in a small sample and fail in a larger one. Good research records definitions, assumptions, costs, sample size and limitations. Simulated outcomes do not predict real-world results."}
  ];
  const scenarios = [
    {title:"The compressed range",desc:"Price rotates inside a narrow band. Identify the sequence before the expansion.",bars:24,lesson:"A range is a period of overlapping movement. Mark its visible boundaries before interpreting any break."},
    {title:"The swing break",desc:"A candle closes beyond a prior swing. Classify the event using the stated close-based rule.",bars:32,lesson:"A close beyond a prior swing can be labelled a BOS in this exercise. The label describes the event; it is not a forecast."},
    {title:"The failed extension",desc:"Price moves outside a prior high and returns. Separate the observation from the explanation.",bars:38,lesson:"A failed extension can be described as a sweep-like pattern. A chart does not reveal the full order book or participant intent."},
    {title:"The displacement leg",desc:"A wide candle sequence leaves a visible gap between candle ranges.",bars:44,lesson:"A three-candle gap can be annotated as an FVG under the displayed definition. It may later fill, remain open or become irrelevant."}
  ];
  let activeScenario = 0;
  const fmtTime = zone => new Intl.DateTimeFormat("en-GB",{timeZone:zone,hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false}).format(new Date());
  function showToast(message){const t=$("#toast");t.textContent=message;t.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove("show"),2400)}
  function tickCountdown(){
    const now=new Date(),remaining=Math.max(0,releaseDate-now),s=Math.floor(remaining/1000);
    const values=[Math.floor(s/86400),Math.floor(s%86400/3600),Math.floor(s%3600/60),s%60];
    ["days","hours","minutes","seconds"].forEach((id,i)=>{const n=$("#"+id);if(n)n.textContent=String(values[i]).padStart(2,"0")});
    const progress=$("#progress");if(progress)progress.style.width=(Math.min(1,Math.max(0,(now-countdownStart)/(releaseDate-countdownStart)))*100).toFixed(2)+"%";
    const status=$("#status");if(status)status.textContent=remaining<=0?"RELEASE DAY":remaining<86400000?"FINAL HOURS":"RELEASE SEQUENCE ACTIVE";
  }
  tickCountdown();setInterval(tickCountdown,1000);

  function openAccess(){accessModal.classList.add("open");accessModal.setAttribute("aria-hidden","false");document.body.classList.add("modal-open");setTimeout(()=>$("#accessCode").focus(),100)}
  function closeAccess(){accessModal.classList.remove("open");accessModal.setAttribute("aria-hidden","true");document.body.classList.remove("modal-open")}
  $$("[data-open-access]").forEach(b=>b.addEventListener("click",openAccess));
  $("#closeAccess").addEventListener("click",closeAccess);
  $("[data-close-access]").addEventListener("click",closeAccess);
  $("#accessForm").addEventListener("submit",e=>{
    e.preventDefault();
    if($("#accessCode").value.trim()===accessCode){closeAccess();landing.hidden=true;app.hidden=false;document.body.classList.add("inside-app");render("overview");showToast("PREVIEW UNLOCKED · SIMULATION MODE")}
    else{$("#accessError").textContent="ACCESS CODE NOT RECOGNISED. TRY AGAIN." ;$("#accessCode").value="";$("#accessCode").focus()}
  });
  $("#lockApp").addEventListener("click",()=>{stopReplay();app.hidden=true;landing.hidden=false;document.body.classList.remove("inside-app");$("#accessCode").value="";openAccess()});

  function chartSvg(seed=1,count=54,overlays=true){
    const opts=typeof overlays==="object"?overlays:{ob:overlays,levels:overlays,fvg:false,labels:false};
    let x=20,y=145,parts=[],candles=[];
    for(let i=0;i<count;i++){
      const drift=Math.sin((i+seed)*.43)*5+Math.cos((i+seed)*.17)*3+(i%9===0?-4:1.3);
      const open=y,close=Math.max(38,Math.min(210,y+drift+(Math.sin(i*1.71+seed)*4)));
      const high=Math.min(220,Math.max(open,close)+4+Math.abs(Math.sin(i*2.1)*6));
      const low=Math.max(28,Math.min(open,close)-4-Math.abs(Math.cos(i*1.8)*6));
      candles.push({x,open,close,high,low});
      y=close;x+=10;
    }
    const minX=20,maxX=x+4;
    candles.forEach((c,i)=>{
      const rising=c.close<c.open;
      const color=rising?"#f4f4f4":"#777";
      parts.push('<line x1="'+c.x+'" y1="'+c.high+'" x2="'+c.x+'" y2="'+c.low+'" stroke="'+color+'" stroke-width="1"/>');
      parts.push('<rect x="'+(c.x-2.7)+'" y="'+Math.min(c.open,c.close)+'" width="5.4" height="'+Math.max(2,Math.abs(c.close-c.open))+'" fill="'+color+'" opacity="'+(rising?".95":".72")+'"/>');
    });
    if(opts.ob){
      parts.push('<rect x="'+(minX+235)+'" y="82" width="112" height="31" fill="#f5f5f5" opacity=".10" stroke="#fff" stroke-dasharray="3 3"/>');
      parts.push('<text x="'+(minX+240)+'" y="77" fill="#aaa" font-size="8" font-family="monospace">ORDER BLOCK STUDY</text>');
    }
    if(opts.levels){
      parts.push('<line x1="'+(minX+80)+'" y1="90" x2="'+(maxX-10)+'" y2="90" stroke="#aaa" stroke-dasharray="4 5" opacity=".5"/>');
      parts.push('<text x="'+(maxX-5)+'" y="85" fill="#888" font-size="8" text-anchor="end" font-family="monospace">REFERENCE HIGH</text>');
    }
    if(opts.fvg){
      parts.push('<rect x="'+(minX+375)+'" y="145" width="92" height="22" fill="#fff" opacity=".07" stroke="#aaa" stroke-dasharray="2 3"/>');
      parts.push('<text x="'+(minX+380)+'" y="140" fill="#aaa" font-size="8" font-family="monospace">FVG STUDY</text>');
    }
    if(opts.labels){
      parts.push('<text x="'+(minX+150)+'" y="58" fill="#eee" font-size="9" font-family="monospace">BOS</text>');
      parts.push('<text x="'+(minX+420)+'" y="128" fill="#aaa" font-size="9" font-family="monospace">CHoCH</text>');
    }
    [50,100,150,200].forEach(v=>parts.push('<line x1="12" y1="'+v+'" x2="'+(maxX+8)+'" y2="'+v+'" stroke="#292929" stroke-width="1"/>'));
    return '<svg class="price-chart" viewBox="0 0 '+(maxX+20)+' 238" role="img" aria-label="Synthetic candlestick chart for educational study">'+parts.join("")+'</svg>';
  }
  function sparkline(seed=1){
    let d="",y=16;
    for(let i=0;i<24;i++){y+=Math.sin((i+seed)*.7)*2.4+Math.cos((i+seed)*.19)*1.2;d+=(i?"L":"M")+(i*5)+","+Math.max(3,Math.min(29,y));}
    return '<svg class="sparkline" viewBox="0 0 115 34" preserveAspectRatio="none" aria-hidden="true"><path d="'+d+'" fill="none" stroke="#eee" stroke-width="1.4"/></svg>';
  }
  function render(view){
    currentView=view;$$(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.view===view));
    $("#pageName").textContent=pageTitles[view]||"MARKET X-RAY";
    const root=$("#viewRoot");root.innerHTML="";
    const renderer={overview:renderOverview,structure:renderStructure,liquidity:renderLiquidity,sessions:renderSessions,journal:renderJournal,academy:renderAcademy,replay:renderReplay}[view]||renderOverview;
    renderer();root.focus({preventScroll:true});if(window.innerWidth<900)$("#sidebar").classList.remove("mobile-open");
  }
  $$(".nav-item").forEach(b=>b.addEventListener("click",()=>render(b.dataset.view)));
  $("#menuButton").addEventListener("click",()=>$("#sidebar").classList.toggle("mobile-open"));
  $("#sidebarClose").addEventListener("click",()=>$("#sidebar").classList.remove("mobile-open"));
  $$("[data-home]").forEach(b=>b.addEventListener("click",e=>{e.preventDefault();render("overview")}));
  $("#profileButton").addEventListener("click",()=>showToast("LOCAL PREVIEW PROFILE · NO ACCOUNT CONNECTED"));

  function pageHead(kicker,title,desc,extra=""){return '<div class="page-heading"><div><div class="eyebrow">'+kicker+'</div><h1>'+title+'</h1><p>'+desc+'</p></div>'+extra+'</div>'}
  function renderOverview(){
    const root=$("#viewRoot");
    root.innerHTML=pageHead("01 / GLOBAL OVERVIEW","The bigger picture.","A simulated snapshot for exploring market behaviour across regions. No live market feed is connected.",'<span class="data-badge"><i></i> SYNTHETIC DATASET</span>')+
    '<div class="metric-grid"><article class="metric-card"><div class="metric-label">GLOBAL STUDY INDEX <span>01</span></div><strong>12,482.36</strong><div class="metric-bottom"><span class="change up">+0.62%</span><span>ILLUSTRATIVE</span></div>'+sparkline(2)+'</article><article class="metric-card"><div class="metric-label">REGIONAL BREADTH <span>02</span></div><strong>62 / 38</strong><div class="metric-bottom"><span>UP / DOWN SERIES</span><span>SIMULATED</span></div><div class="breadth-bar"><i></i><b></b></div></article><article class="metric-card"><div class="metric-label">STRUCTURE OBSERVATIONS <span>03</span></div><strong>08 <small>patterns</small></strong><div class="metric-bottom"><span>IN THIS SAMPLE</span><span>NOT SIGNALS</span></div>'+sparkline(6)+'</article><article class="metric-card"><div class="metric-label">SESSION STATUS <span>04</span></div><strong class="session-status">3 <small>regions</small></strong><div class="metric-bottom"><span>ROTATING SESSION WINDOWS</span><span>UTC</span></div><div class="session-mini"><i></i><i></i><i></i><i></i></div></article></div>'+
    '<div class="content-grid overview-grid"><section class="panel market-panel"><div class="panel-heading"><div><span class="panel-index">A / GLOBAL UNIVERSE</span><h2>Market overview</h2></div><span class="panel-meta">SYNTHETIC SERIES · 5 ASSETS</span></div><div class="market-table-wrap"><table class="market-table"><thead><tr><th>INSTRUMENT</th><th>REGION</th><th>STUDY VALUE</th><th>CHANGE</th><th>TRACE</th><th>SAVE</th></tr></thead><tbody>'+markets.map(m=>'<tr><td><b>'+m.symbol+'</b><small>'+m.type+'</small></td><td>'+m.region+'</td><td class="numeric">'+m.value+'</td><td class="'+m.tone+'">'+m.change+'</td><td>'+sparkline(m.symbol.length)+'</td></tr>').join("")+'</tbody></table></div><div class="panel-note">All instruments and values shown here are fictional teaching examples.</div></section>'+
    '<section class="panel context-panel"><div class="panel-heading"><div><span class="panel-index">B / MARKET CONTEXT</span><h2>Structure map</h2></div><span class="panel-meta">CONCEPTUAL</span></div><div class="structure-map"><div class="map-row"><span>UPWARD SEQUENCE</span><b class="up">HH / HL</b><i class="map-line"></i><small>DESCRIPTIVE</small></div><div class="map-row"><span>ROTATING RANGE</span><b>EQ / RANGE</b><i class="map-line"></i><small>DESCRIPTIVE</small></div><div class="map-row"><span>DOWNWARD SEQUENCE</span><b class="down">LH / LL</b><i class="map-line"></i><small>DESCRIPTIVE</small></div></div><button class="panel-link" data-go="structure">OPEN STRUCTURE LAB <span>↗</span></button></section></div>'+
    '<div class="content-grid lower-grid"><section class="panel"><div class="panel-heading"><div><span class="panel-index">C / STUDY PATH</span><h2>Continue learning</h2></div><button class="plain-link" data-go="academy">VIEW ALL ↗</button></div><div class="learning-row"><span class="lesson-number">01</span><div><b>Market structure foundations</b><small>Understand swings, trends and ranges</small></div><span class="lesson-time">6 MIN</span><button class="arrow-button" data-go="academy">↗</button></div><div class="learning-row"><span class="lesson-number">02</span><div><b>Liquidity, without the myths</b><small>Separate observable behaviour from assumptions</small></div><span class="lesson-time">7 MIN</span><button class="arrow-button" data-go="academy">↗</button></div></section><section class="panel notice-panel"><span class="panel-index">IMPORTANT / DATA NOTE</span><h2>Study the model.<br>Question the model.</h2><p>Chromedisk examples are simulated. They are not live prices, predictions, trade recommendations or evidence of institutional activity.</p></section></div>';
    renderWatchlist();root.onclick=event=>{const button=event.target.closest("[data-watch]");if(!button)return;const next=getWatchlist();const at=next.indexOf(button.dataset.watch);if(at>=0)next.splice(at,1);else next.push(button.dataset.watch);localStorage.setItem(watchKey,JSON.stringify(next));renderWatchlist()};bindGo();
  }
  function getWatchlist(){try{return JSON.parse(localStorage.getItem(watchKey)||"[]")}catch(e){return []}}
  function renderWatchlist(){
    const box=$("#watchlistSummary");if(!box)return;
    const list=getWatchlist();
    box.innerHTML='<div class="watchlist-head"><span>YOUR WATCHLIST</span><b>'+String(list.length).padStart(2,"0")+' SAVED</b></div>'+(list.length?list.map(name=>'<span class="watch-chip">'+escapeHtml(name)+' <button data-remove-watch="'+escapeHtml(name)+'" aria-label="Remove item">×</button></span>').join(""):'<p class="watchlist-empty">No saved series yet. Use the star controls in the table to build a local watchlist.</p>');
    Array.from(document.querySelectorAll("[data-watch]")).forEach(b=>{const saved=list.includes(b.dataset.watch);b.textContent=saved?"★":"☆";b.classList.toggle("saved",saved)});
    Array.from(document.querySelectorAll("[data-remove-watch]")).forEach(b=>b.addEventListener("click",()=>{localStorage.setItem(watchKey,JSON.stringify(getWatchlist().filter(x=>x!==b.dataset.removeWatch)));renderWatchlist()}));
  }
  function renderStructure(){
    $("#viewRoot").innerHTML=pageHead("02 / CHART STUDY","Structure Lab.","Explore synthetic candle sequences and toggle educational annotations. Every chart is generated locally for demonstration.")+
    '<div class="chart-toolbar"><div class="field-group"><label for="chartAsset">SERIES</label><select id="chartAsset"><option>North 100</option><option>Euro 40</option><option>Pacific 50</option><option>Aurum / USD</option><option>Digital 01</option></select></div><div class="timeframes" role="group" aria-label="Synthetic timeframe"><button class="selected" data-frame="1H">1H</button><button data-frame="4H">4H</button><button data-frame="1D">1D</button><button data-frame="1W">1W</button></div><span class="data-badge"><i></i> SIMULATED</span></div>'+
    '<div class="panel chart-panel"><div class="panel-heading"><div><span class="panel-index">PRICE STRUCTURE / EXAMPLE SERIES</span><h2 id="chartTitle">North 100 <small>· 1H</small></h2></div><div class="chart-value"><b>124.82</b><span class="up">+0.62% <small>ILLUSTRATIVE</small></span><button class="plain-link" id="saveChartStudy">SAVE STUDY ↗</button></div></div><div class="chart-legend"><span><i class="legend-white"></i> SYNTHETIC CANDLES</span><span><i class="legend-zone"></i> ORDER BLOCK STUDY</span><span><i class="legend-dash"></i> REFERENCE LEVEL</span></div><div id="chartMount">'+chartSvg(2,54,true)+'</div><div class="chart-axis"><span>01:00</span><span>05:00</span><span>09:00</span><span>13:00</span><span>17:00</span><span>21:00</span></div></div>'+
    '<div class="annotation-layout"><section class="panel annotation-panel"><div class="panel-heading"><div><span class="panel-index">ANNOTATION LAYERS</span><h2>Chart overlays</h2></div></div><div class="toggle-list"><label><span><b>Order block zones</b><small>Discretionary candle-origin annotation</small></span><input type="checkbox" checked data-overlay="ob"><i></i></label><label><span><b>Reference highs / lows</b><small>Prior visible swing points</small></span><input type="checkbox" checked data-overlay="levels"><i></i></label><label><span><b>Fair value gap</b><small>Three-candle range gap example</small></span><input type="checkbox" data-overlay="fvg"><i></i></label><label><span><b>Structure labels</b><small>BOS / CHoCH concept markers</small></span><input type="checkbox" data-overlay="labels"><i></i></label></div></section><section class="panel concept-note"><span class="panel-index">READ THE CHART</span><h2>Annotations are interpretations.</h2><p>Order blocks, BOS and CHoCH have discretionary definitions. Chromedisk uses simplified rules in its study examples so the visual language can be explored consistently.</p><button class="panel-link" data-go="academy">OPEN CONCEPT LIBRARY ↗</button></section></div>';
    let seed=2,frame="1H",asset="North 100";const draw=()=>{$("#chartTitle").innerHTML=asset+' <small>· '+frame+'</small>';$("#chartMount").innerHTML=chartSvg(seed,54,{ob:$('[data-overlay="ob"]').checked,levels:$('[data-overlay="levels"]').checked,fvg:$('[data-overlay="fvg"]').checked,labels:$('[data-overlay="labels"]').checked})};
    $("#chartAsset").addEventListener("change",e=>{asset=e.target.value;seed=e.target.selectedIndex+2;draw()});
    $$("[data-frame]").forEach(b=>b.addEventListener("click",()=>{$$("[data-frame]").forEach(x=>x.classList.remove("selected"));b.classList.add("selected");frame=b.dataset.frame;seed+=1;draw()}));
    Array.from(document.querySelectorAll("[data-overlay]")).forEach(c=>c.addEventListener("change",()=>{draw();showToast("CHART LAYERS UPDATED")}));
    $("#saveChartStudy").addEventListener("click",()=>{const all=getJournal();all.push({id:Date.now(),title:"Saved chart study — "+asset,concept:"Chart study",confidence:"Exploring",body:"Saved synthetic "+frame+" chart view for "+asset+". This is a visual study record, not a signal or prediction.",date:new Date().toISOString()});saveJournal(all);showToast("CHART STUDY SAVED TO JOURNAL")});
    bindGo();
  }
  function renderLiquidity(){
    const items=[
      {name:"Equal highs",region:"NORTH AMERICA",kind:"BUY-SIDE REFERENCE",state:"FORMING",desc:"Two nearby swing highs in the synthetic sequence.",type:"STRUCTURE"},
      {name:"Prior session low",region:"EUROPE",kind:"SELL-SIDE REFERENCE",state:"OBSERVED",desc:"A prior session boundary used as a chart reference.",type:"SESSION"},
      {name:"Three-candle gap",region:"ASIA PACIFIC",kind:"IMBALANCE STUDY",state:"VISIBLE",desc:"A non-overlapping candle range in the sample.",type:"IMBALANCE"},
      {name:"Repeated swing lows",region:"GLOBAL SAMPLE",kind:"SELL-SIDE REFERENCE",state:"FORMING",desc:"A cluster of similar lows in the generated sequence.",type:"STRUCTURE"},
      {name:"Range boundary",region:"NORTH AMERICA",kind:"RANGE REFERENCE",state:"OBSERVED",desc:"A repeatedly tested edge of a synthetic range.",type:"SESSION"},
      {name:"Displacement gap",region:"GLOBAL SAMPLE",kind:"IMBALANCE STUDY",state:"VISIBLE",desc:"A visual gap left by a fast synthetic candle sequence.",type:"IMBALANCE"}
    ];
    $("#viewRoot").innerHTML=pageHead("03 / LIQUIDITY STUDY","Liquidity Board.","A catalogue of chart-defined reference areas. These labels are educational observations, not verified order-book liquidity.")+
    '<div class="board-summary"><div><span>VISIBLE EXAMPLES</span><b>06</b></div><div><span>REFERENCE TYPES</span><b>03</b></div><div><span>DATA SOURCE</span><b>LOCAL</b></div><div><span>LIVE FEED</span><b>NONE</b></div></div>'+
    '<div class="filter-row"><span>FILTER BY CONCEPT</span><div class="filter-chips"><button class="selected" data-filter="ALL">ALL</button><button data-filter="STRUCTURE">STRUCTURE</button><button data-filter="SESSION">SESSION</button><button data-filter="IMBALANCE">IMBALANCE</button></div></div><div class="liquidity-grid" id="liquidityGrid">'+items.map((it,i)=>liquidityCard(it,i)).join("")+'</div><div class="disclaimer-line">NOTE / CHART-BASED LIQUIDITY LABELS DO NOT SHOW ALL RESTING ORDERS OR PROVE MARKET INTENT.</div>';
    $$("[data-filter]").forEach(b=>b.addEventListener("click",()=>{selectedLiquidity=b.dataset.filter;$$("[data-filter]").forEach(x=>x.classList.toggle("selected",x===b));$("#liquidityGrid").innerHTML=items.filter(x=>selectedLiquidity==="ALL"||x.type===selectedLiquidity).map((it,i)=>liquidityCard(it,i)).join("")}));
  }
  function liquidityCard(it,i){return '<article class="liquidity-card"><div class="liquidity-card-top"><span>REF / 0'+(i+1)+'</span><span class="state-label">'+it.state+'</span></div><div class="liquidity-glyph">'+(it.type==="IMBALANCE"?"▥":it.type==="SESSION"?"⌖":"⌁")+'</div><h3>'+it.name+'</h3><p>'+it.desc+'</p><div class="liquidity-card-foot"><span>'+it.region+'</span><b>'+it.kind+'</b></div></article>'}
  function renderSessions(){
    const zones=[{name:"NEW YORK",zone:"America/New_York",region:"NORTH AMERICA",window:"09:30 — 16:00",hours:[9,30,16]},{name:"LONDON",zone:"Europe/London",region:"EUROPE",window:"08:00 — 16:30",hours:[8,0,16.5]},{name:"TOKYO",zone:"Asia/Tokyo",region:"ASIA PACIFIC",window:"09:00 — 15:00",hours:[9,0,15]},{name:"SYDNEY",zone:"Australia/Sydney",region:"ASIA PACIFIC",window:"10:00 — 16:00",hours:[10,0,16]}];
    $("#viewRoot").innerHTML=pageHead("04 / TIME & CONTEXT","Global Sessions.","Compare local clocks across major financial centres. Published session windows vary by venue and daylight-saving rules; these are simplified reference windows.")+
    '<div class="session-clock-grid">'+zones.map((z,i)=>'<article class="session-clock"><div class="session-card-top"><span>0'+(i+1)+' / '+z.region+'</span><span class="clock-dot"></span></div><h2>'+z.name+'</h2><strong class="clock-time" data-zone="'+z.zone+'">'+fmtTime(z.zone)+'</strong><div class="session-hours"><span>REFERENCE WINDOW</span><b>'+z.window+'</b></div><div class="session-status-text" data-session="'+z.zone+'">LOCAL TIME</div></article>').join("")+'</div>'+
    '<div class="panel session-note"><span class="panel-index">TIMEZONE NOTE</span><h2>Local time, not a fixed UTC offset.</h2><p>Each clock uses the browser’s time-zone database, which adjusts for daylight saving where applicable. The session windows above are illustrative and should not be treated as official exchange schedules.</p></div>';
    updateClocks();clearInterval(window.cdClock);window.cdClock=setInterval(updateClocks,1000);
  }
  function updateClocks(){
    $$("[data-zone]").forEach(el=>{const zone=el.dataset.zone;el.textContent=fmtTime(zone);const date=new Date(),parts=new Intl.DateTimeFormat("en-US",{timeZone:zone,hour:"2-digit",minute:"2-digit",hour12:false}).format(date).split(":");const h=Number(parts[0])+Number(parts[1])/60;const map={"America/New_York":[9.5,16],"Europe/London":[8,16.5],"Asia/Tokyo":[9,15],"Australia/Sydney":[10,16]};const w=map[zone];const label=$('[data-session="'+zone+'"]');if(label)label.textContent=h>=w[0]&&h<w[1]?"REFERENCE WINDOW / ACTIVE":"REFERENCE WINDOW / OUTSIDE HOURS"});
  }
  function getJournal(){try{return JSON.parse(localStorage.getItem(storeKey)||"[]")}catch(e){return []}}
  function saveJournal(entries){localStorage.setItem(storeKey,JSON.stringify(entries))}
  function renderJournal(){
    const entries=getJournal();
    $("#viewRoot").innerHTML=pageHead("05 / PERSONAL RESEARCH","Study Journal.","Record what you observed, which definition you used and what remains uncertain. Entries stay in this browser.")+
    '<div class="journal-layout"><section class="panel journal-form-panel"><div class="panel-heading"><div><span class="panel-index">NEW ENTRY / LOCAL ONLY</span><h2>Capture an observation.</h2></div></div><form id="journalForm"><label>STUDY TITLE<input name="title" maxlength="90" required placeholder="e.g. Range structure on the sample chart"></label><div class="form-two"><label>CONCEPT<select name="concept"><option>Market structure</option><option>Liquidity</option><option>Order blocks</option><option>Fair value gaps</option><option>Global sessions</option><option>Other</option></select></label><label>CONFIDENCE<select name="confidence"><option>Exploring</option><option>Unsure</option><option>Moderate</option><option>Needs review</option></select></label></div><label>OBSERVATION<textarea name="body" rows="5" maxlength="1200" required placeholder="What did you notice? What evidence supports the label? What could invalidate your interpretation?"></textarea></label><button class="solid-button" type="submit">SAVE STUDY NOTE ↗</button><p class="form-hint">Saved locally in this browser. No cloud account or sync is configured.</p></form></section><section class="journal-list"><div class="panel-heading"><div><span class="panel-index">ARCHIVE / '+String(entries.length).padStart(2,"0")+'</span><h2>Your notes</h2></div></div><div id="journalEntries">'+(entries.length?entries.slice().reverse().map((entry,i)=>journalEntry(entry,entries.length-i-1)).join(""):'<div class="empty-state"><span>▤</span><b>No study notes yet.</b><p>Your saved observations will appear here.</p></div>')+'</div></section></div>';
    $("#journalForm").addEventListener("submit",e=>{e.preventDefault();const f=new FormData(e.currentTarget);const all=getJournal();all.push({id:Date.now(),title:f.get("title"),concept:f.get("concept"),confidence:f.get("confidence"),body:f.get("body"),date:new Date().toISOString()});saveJournal(all);renderJournal();showToast("STUDY NOTE SAVED LOCALLY")});
    $$("[data-delete-note]").forEach(b=>b.addEventListener("click",()=>{saveJournal(getJournal().filter(x=>x.id!==Number(b.dataset.deleteNote)));renderJournal();showToast("NOTE REMOVED")}));
  }
  function journalEntry(entry){return '<article class="journal-entry"><div class="entry-top"><span>'+new Date(entry.date).toLocaleDateString("en-GB")+'</span><button data-delete-note="'+entry.id+'" aria-label="Delete note">×</button></div><h3>'+escapeHtml(entry.title)+'</h3><div class="entry-tags"><span>'+escapeHtml(entry.concept)+'</span><span>'+escapeHtml(entry.confidence)+'</span></div><p>'+escapeHtml(entry.body)+'</p></article>'}
  function escapeHtml(str){return String(str).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
  function renderAcademy(){
    $("#viewRoot").innerHTML=pageHead("06 / KNOWLEDGE BASE","Learning Centre.","A structured introduction to market language. Learn definitions first, then test how consistently you can identify them.")+
    '<div class="academy-intro"><div><span class="panel-index">THE CHROMEDISK STUDY PATH</span><h2>Learn the language.<br><em>Question the pattern.</em></h2></div><div class="academy-progress"><strong>'+getJournal().length+'</strong><span>PERSONAL STUDY NOTES SAVED<br>IN THIS BROWSER</span></div></div>'+
    '<div class="concept-grid">'+concepts.map((c,i)=>'<article class="concept-card"><div class="concept-top"><span>0'+(i+1)+' / '+c.tag+'</span><span>'+c.time+'</span></div><h3>'+c.title+'</h3><p>'+c.desc+'</p><div class="concept-foot"><span>'+c.level+'</span><button data-concept="'+c.id+'">READ CONCEPT ↗</button></div></article>').join("")+'</div><div class="panel learning-principle"><span class="panel-index">RESEARCH PRINCIPLE</span><h2>A label is not an explanation.</h2><p>Write down the rule, identify the evidence, record exceptions and review more than one example. Popular chart concepts are hypotheses to examine, not universal laws.</p></div>';
    $$("[data-concept]").forEach(b=>b.addEventListener("click",()=>openConcept(b.dataset.concept)));
  }
  function openConcept(id){
    const c=concepts.find(x=>x.id===id);if(!c)return;
    const modal=document.createElement("div");modal.className="modal open concept-modal";modal.innerHTML='<div class="modal-backdrop"></div><section class="concept-dialog" role="dialog" aria-modal="true"><button class="close-button" aria-label="Close">×</button><span class="panel-index">'+c.tag+' / '+c.level+'</span><h2>'+c.title+'</h2><p>'+c.detail+'</p><div class="concept-check"><b>QUICK CHECK</b><p>Does this chart label prove what will happen next?</p><button data-answer="no">NO — IT DESCRIBES AN OBSERVATION</button><button data-answer="yes">YES — IT GUARANTEES A RESULT</button><small class="quiz-feedback"></small></div></section>';
    document.body.appendChild(modal);const close=()=>modal.remove();$(".close-button",modal).addEventListener("click",close);$(".modal-backdrop",modal).addEventListener("click",close);$$("[data-answer]",modal).forEach(b=>b.addEventListener("click",()=>{$(".quiz-feedback",modal).textContent=b.dataset.answer==="no"?"CORRECT. A chart label is descriptive, not a guarantee.":"NOT QUITE. A chart label cannot guarantee a future result.";$$("[data-answer]",modal).forEach(x=>x.disabled=true)}));
  }
  function renderReplay(){
    stopReplay();replayIndex=0;
    $("#viewRoot").innerHTML=pageHead("07 / HISTORICAL PRACTICE","Replay Lab.","Step through generated chart scenarios and practise describing what is visible. This is a pattern-recognition exercise, not a trading simulator.")+
    '<div class="replay-layout"><section class="panel replay-stage"><div class="panel-heading"><div><span class="panel-index">SCENARIO / '+String(activeScenario+1).padStart(2,"0")+'</span><h2 id="scenarioTitle">'+scenarios[activeScenario].title+'</h2></div><span class="data-badge"><i></i> GENERATED</span></div><p class="replay-desc" id="scenarioDesc">'+scenarios[activeScenario].desc+'</p><div id="replayChart">'+chartSvg(5,scenarios[activeScenario].bars,false)+'</div><div class="replay-controls"><button class="outline-button" id="replayPrev">← PREVIOUS</button><button class="solid-button" id="replayNext">NEXT STEP ↗</button><button class="outline-button" id="replayReset">RESET</button></div><div class="replay-progress"><span id="replayProgress"></span></div><div class="replay-step-label"><span id="replayStep">STEP 01 / 04</span><span>OBSERVATION ONLY</span></div></section><section class="panel replay-aside"><span class="panel-index">SCENARIO LIBRARY</span><h2>Choose a study.</h2><div class="scenario-list">'+scenarios.map((s,i)=>'<button class="scenario-option '+(i===activeScenario?"selected":"")+'" data-scenario="'+i+'"><span>0'+(i+1)+'</span><b>'+s.title+'</b><i>↗</i></button>').join("")+'</div><div class="replay-feedback" id="replayFeedback"><span class="panel-index">STUDY NOTE</span><p>Advance the scenario to reveal the next observation.</p></div></section></div>';
    $$("[data-scenario]").forEach(b=>b.addEventListener("click",()=>{activeScenario=Number(b.dataset.scenario);renderReplay()}));
    $("#replayNext").addEventListener("click",()=>stepReplay(1));$("#replayPrev").addEventListener("click",()=>stepReplay(-1));$("#replayReset").addEventListener("click",()=>{replayIndex=0;updateReplay()});
    updateReplay();
  }
  function stepReplay(dir){replayIndex=Math.max(0,Math.min(4,replayIndex+dir));updateReplay()}
  function updateReplay(){
    const sc=scenarios[activeScenario];$("#replayStep").textContent="STEP "+String(replayIndex+1).padStart(2,"0")+" / 05";$("#replayProgress").style.width=(replayIndex/4*100)+"%";$("#replayChart").innerHTML=chartSvg(5+replayIndex*3,Math.max(16,sc.bars-4+replayIndex*4),replayIndex>=2);
    $("#replayFeedback").innerHTML='<span class="panel-index">STUDY NOTE / STEP '+String(replayIndex+1).padStart(2,"0")+'</span><p>'+(replayIndex===0?"Start by observing the full sequence. Avoid assigning a label before identifying the visible swings.":replayIndex<4?"New candles have been revealed. Describe the change relative to the previous visible structure.":sc.lesson)+'</p>';
    $("#replayNext").disabled=replayIndex===4;$("#replayPrev").disabled=replayIndex===0;
  }
  function stopReplay(){if(replayTimer){clearInterval(replayTimer);replayTimer=null}}
  function bindGo(){$$("[data-go]").forEach(b=>b.addEventListener("click",()=>render(b.dataset.go)))}

  const searchItems=[["Market X-Ray","overview","Overview of the synthetic global market"],["Structure Lab","structure","Candles, BOS, CHoCH and order blocks"],["Liquidity Board","liquidity","Liquidity concepts and visual references"],["Global Sessions","sessions","World clocks and reference windows"],["Study Journal","journal","Personal research notes"],["Learning Centre","academy","Market structure glossary and lessons"],["Replay Lab","replay","Step through simulated chart examples"],...concepts.map(c=>[c.title,"academy",c.desc])];
  function openSearch(){const m=$("#searchModal");m.classList.add("open");m.setAttribute("aria-hidden","false");$("#globalSearch").value="";renderSearch("");setTimeout(()=>$("#globalSearch").focus(),80)}
  function closeSearch(){const m=$("#searchModal");m.classList.remove("open");m.setAttribute("aria-hidden","true")}
  $("#searchOpen").addEventListener("click",openSearch);$("[data-close-search]").addEventListener("click",closeSearch);
  $("#globalSearch").addEventListener("input",e=>renderSearch(e.target.value));
  function renderSearch(query){const q=query.toLowerCase();const matches=searchItems.filter(x=>(x[0]+" "+x[2]).toLowerCase().includes(q)).slice(0,9);$("#searchResults").innerHTML=matches.length?matches.map((x,i)=>'<button class="search-result" data-result="'+i+'"><span>↗</span><div><b>'+x[0]+'</b><small>'+x[2]+'</small></div><kbd>ENTER</kbd></button>').join(""):'<div class="empty-search">NO MATCHES FOUND</div>';$$("[data-result]").forEach(b=>b.addEventListener("click",()=>{const item=matches[Number(b.dataset.result)];closeSearch();render(item[1]);if(item[1]==="academy"&&concepts.some(c=>c.title===item[0]))openConcept(concepts.find(c=>c.title===item[0]).id)}))}
  document.addEventListener("keydown",e=>{if(e.key==="Escape"){closeSearch();if(accessModal.classList.contains("open"))closeAccess()}if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==="k"&&!app.hidden){e.preventDefault();openSearch()}});
  $("#globalSearch").addEventListener("keydown",e=>{if(e.key==="Enter"){const first=$(".search-result");if(first)first.click()}});
})();