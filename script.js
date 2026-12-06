(() => {
  "use strict";
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));
  const RELEASE_AT = Date.UTC(2026, 11, 27, 0, 0, 0);
  const COUNTDOWN_START = Date.UTC(2026, 11, 6, 0, 0, 0);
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
    const now = Date.now();
    const remaining = Math.max(0, RELEASE_AT - now);
    const totalSeconds = Math.ceil(remaining / 1000);
    const values = [Math.floor(totalSeconds / 86400), Math.floor((totalSeconds % 86400) / 3600), Math.floor((totalSeconds % 3600) / 60), totalSeconds % 60];
    ["days","hours","minutes","seconds"].forEach((id, i) => {
      const node = document.getElementById(id);
      if (node) node.textContent = String(values[i]).padStart(2, "0");
    });
    const progress = document.getElementById("progress");
    if (progress) {
      const elapsed = Math.min(1, Math.max(0, (now - COUNTDOWN_START) / (RELEASE_AT - COUNTDOWN_START)));
      progress.style.width = (elapsed * 100).toFixed(2) + "%";
    }
    const status = document.getElementById("status");
    if (status) status.textContent = remaining <= 0 ? "RELEASE DAY" : remaining < 86400000 ? "FINAL HOURS" : "RELEASE SEQUENCE ACTIVE";
  }
  tickCountdown();
  setInterval(tickCountdown, 250);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) tickCountdown(); });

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
  let activeInstrument = "AAPL";
  let activeExchange = "NASDAQ";
  let activeInterval = "1day";
  let marketRequestId = 0;

  async function marketApi(path) {
    const response = await fetch(path, { headers: { Accept: "application/json" } });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(payload.error && payload.error.message || "Market data request failed.");
      error.code = payload.error && payload.error.code || "REQUEST_FAILED";
      throw error;
    }
    return payload;
  }
  function marketErrorText(error) {
    if (error.code === "PROVIDER_NOT_CONFIGURED") return "Connect a Twelve Data API key in Vercel Environment Variables to activate real market data.";
    if (error.code === "PROVIDER_RATE_LIMIT") return "The provider rate limit has been reached. Wait before requesting more data.";
    return error.message || "Market data is temporarily unavailable.";
  }
  async function refreshMarketStatus() {
    const statusNode = $("#marketFeedStatus");
    if (!statusNode) return;
    try {
      const status = await marketApi("/api/market/status");
      statusNode.innerHTML = '<span class="feed-indicator '+(status.configured?"connected":"pending")+'"></span><b>'+(status.configured?"PROVIDER CONFIGURED":"API KEY REQUIRED")+'</b><small>'+escapeHtml(status.message)+'</small>';
    } catch (error) {
      statusNode.innerHTML = '<span class="feed-indicator pending"></span><b>STATUS UNAVAILABLE</b><small>'+escapeHtml(marketErrorText(error))+'</small>';
    }
  }
  async function searchInstruments(query, targetId) {
    const target = $("#"+targetId);
    if (!target) return;
    if (!query.trim()) { target.innerHTML = ""; return; }
    target.innerHTML = '<div class="market-message">SEARCHING PROVIDER CATALOGUE…</div>';
    try {
      const data = await marketApi("/api/market/search?q="+encodeURIComponent(query.trim()));
      if (!$("#"+targetId)) return;
      target.innerHTML = data.results.length ? data.results.map(item =>
        '<button class="instrument-result" data-instrument="'+escapeHtml(item.symbol)+'" data-instrument-name="'+escapeHtml(item.name)+'" data-exchange="'+escapeHtml(item.exchange)+'"><span><b>'+escapeHtml(item.symbol)+'</b><small>'+escapeHtml(item.name)+'</small></span><em>'+escapeHtml([item.exchange,item.country,item.access&&item.access.global?"ACCESS "+item.access.global.toUpperCase():""].filter(Boolean).join(" · "))+'</em></button>'
      ).join("") : '<div class="market-message">NO MATCHING INSTRUMENTS FOUND.</div>';
      $$(".instrument-result",target).forEach(button=>button.addEventListener("click",()=>{
        activeInstrument=button.dataset.instrument;
        activeExchange=button.dataset.exchange||"";
        const search=$("#instrumentSearch"); if(search) search.value=activeInstrument;
        const structureSearch=$("#structureSearch"); if(structureSearch) structureSearch.value=activeInstrument;
        target.innerHTML="";
        loadInstrument(activeInstrument,activeExchange);
      }));
    } catch (error) {
      target.innerHTML = '<div class="market-message error-message">'+escapeHtml(marketErrorText(error))+'</div>';
    }
  }
  function formatMarketNumber(value, digits=4) {
    if (value === null || value === undefined || !Number.isFinite(Number(value))) return "—";
    return Number(value).toLocaleString(undefined,{maximumFractionDigits:digits});
  }
  async function loadInstrument(symbol,exchange=activeExchange) {
    activeInstrument=symbol;activeExchange=exchange||"";
    const requestId=++marketRequestId;
    const quoteNode=$("#selectedQuote"), candleNode=$("#marketRecentCandles");
    if(quoteNode) quoteNode.innerHTML='<div class="market-message">LOADING VERIFIED PROVIDER RESPONSE…</div>';
    if(candleNode) candleNode.innerHTML='<div class="market-message">FETCHING HISTORICAL OHLCV…</div>';
    try {
      const [quote,candles]=await Promise.all([
        marketApi("/api/market/quote?symbol="+encodeURIComponent(symbol)+(exchange?"&exchange="+encodeURIComponent(exchange):"")),
        marketApi("/api/market/candles?symbol="+encodeURIComponent(symbol)+(exchange?"&exchange="+encodeURIComponent(exchange):"")+"&interval="+encodeURIComponent(activeInterval)+"&outputsize=12")
      ]);
      if(requestId!==marketRequestId)return;
      const change=quote.percentChange;
      if(quoteNode) quoteNode.innerHTML='<div class="quote-heading"><div><span class="panel-index">SELECTED INSTRUMENT</span><h2>'+escapeHtml(quote.symbol)+'</h2><small>'+escapeHtml([quote.name,quote.exchange,quote.currency].filter(Boolean).join(" · "))+'</small></div><span class="provider-stamp">TWELVE DATA</span></div><div class="quote-price">'+formatMarketNumber(quote.price)+'</div><div class="quote-meta"><span>CHANGE <b class="'+(change>0?"up":change<0?"down":"")+'">'+(change===null?"—":(change>0?"+":"")+formatMarketNumber(change,2)+"%")+'</b></span><span>MARKET <b>'+escapeHtml(String(quote.marketState||"NOT REPORTED").toUpperCase())+'</b></span><span>AS OF <b>'+escapeHtml(quote.datetime||"NOT PROVIDED")+'</b></span></div><button class="plain-link" id="saveInstrument" type="button">☆ SAVE TO WATCHLIST</button><div class="quote-meta"><span>OPEN <b>'+formatMarketNumber(quote.open)+'</b></span><span>HIGH <b>'+formatMarketNumber(quote.high)+'</b></span><span>LOW <b>'+formatMarketNumber(quote.low)+'</b></span><span>VOLUME <b>'+formatMarketNumber(quote.volume,0)+'</b></span></div>';
      if(candleNode) candleNode.innerHTML=renderCandleRows(candles.candles,candles.interval,candles.cache);
      const saveButton=$("#saveInstrument");if(saveButton){saveButton.textContent=getWatchlist().includes(symbol)?"★ SAVED TO WATCHLIST":"☆ SAVE TO WATCHLIST";saveButton.dataset.symbol=symbol;}
      const stamp=$("#marketDataStamp");if(stamp)stamp.textContent="FETCHED "+new Date(quote.fetchedAt).toLocaleTimeString()+" · "+quote.provider;
      const status=$("#marketFeedStatus");if(status)status.innerHTML='<span class="feed-indicator connected"></span><b>PROVIDER RESPONSE RECEIVED</b><small>Feed timing and exchange entitlements depend on your provider plan. Last response: '+escapeHtml(quote.fetchedAt)+'</small>';
    } catch(error) {
      if(requestId!==marketRequestId)return;
      const message=marketErrorText(error);
      if(quoteNode)quoteNode.innerHTML='<div class="market-message error-message">'+escapeHtml(message)+'</div>';
      if(candleNode)candleNode.innerHTML='<div class="market-message error-message">No candle data loaded. '+escapeHtml(message)+'</div>';
    }
  }
  function renderCandleRows(rows,interval,cache) {
    if(!rows||!rows.length)return '<div class="market-message">THE PROVIDER RETURNED NO CANDLES FOR THIS SYMBOL AND INTERVAL.</div>';
    return '<div class="candle-table-wrap"><table class="candle-table"><thead><tr><th>TIME (UTC)</th><th>OPEN</th><th>HIGH</th><th>LOW</th><th>CLOSE</th><th>VOLUME</th></tr></thead><tbody>'+rows.slice().reverse().map(row=>'<tr><td>'+escapeHtml(row.time)+'</td><td>'+formatMarketNumber(row.open)+'</td><td>'+formatMarketNumber(row.high)+'</td><td>'+formatMarketNumber(row.low)+'</td><td>'+formatMarketNumber(row.close)+'</td><td>'+formatMarketNumber(row.volume,0)+'</td></tr>').join("")+'</tbody></table></div><div class="data-footnote">'+rows.length+' OHLCV records · '+escapeHtml(interval)+' · UTC · CACHE '+escapeHtml(cache||"UNKNOWN")+'</div>';
  }
  function renderOverview(){
    const root=$("#viewRoot");
    root.innerHTML=pageHead("01 / REAL DATA FOUNDATION","The bigger picture.","Search global instruments and inspect provider-returned quotes and historical OHLCV. Data appears only when a provider key and instrument entitlement are available.",'<span class="data-badge"><i></i> PROVIDER DATA</span>')+
    '<section class="panel market-feed-panel"><div class="panel-heading"><div><span class="panel-index">A / DATA CONNECTION</span><h2>Market data feed</h2></div><span class="panel-meta">SERVER-SIDE PROVIDER ADAPTER</span></div><div id="marketFeedStatus" class="feed-status"><span class="feed-indicator pending"></span><b>CHECKING CONFIGURATION</b><small>Checking provider credentials…</small></div><div class="provider-setup-note">Provider: Twelve Data · Credentials are read only by the server and are never sent to the browser. Configure <code>TWELVE_DATA_API_KEY</code> in Vercel.</div></section>'+
    '<section class="panel instrument-panel"><div class="panel-heading"><div><span class="panel-index">B / INSTRUMENT DISCOVERY</span><h2>Find an instrument</h2></div><span class="panel-meta">GLOBAL SYMBOL SEARCH</span></div><form id="instrumentSearchForm" class="instrument-search-form"><input id="instrumentSearch" type="search" maxlength="64" placeholder="Search ticker or company name (e.g. AAPL, EUR/USD)" autocomplete="off"><button class="solid-button" type="submit">SEARCH ↗</button></form><div id="instrumentResults" class="instrument-results"></div></section>'+
    '<section class="panel quote-panel"><div class="panel-heading"><div><span class="panel-index">C / MARKET SNAPSHOT</span><h2>Instrument quote</h2></div><span class="panel-meta" id="marketDataStamp">WAITING FOR REQUEST</span></div><div id="selectedQuote" class="selected-quote"><div class="market-message">Select an instrument or configure the provider to begin.</div></div></section>'+
    '<section class="panel candles-panel"><div class="panel-heading"><div><span class="panel-index">D / HISTORICAL PRICE SERIES</span><h2>OHLCV records</h2></div><span class="panel-meta">REAL PROVIDER RESPONSE · NOT SYNTHETIC</span></div><div id="marketRecentCandles"><div class="market-message">Historical records will appear after an instrument is loaded.</div></div></section>'+
    '<div class="content-grid lower-grid"><section class="panel"><div class="panel-heading"><div><span class="panel-index">E / YOUR RESEARCH</span><h2>Local watchlist</h2></div></div><div id="watchlistSummary"></div></section><section class="panel notice-panel"><span class="panel-index">DATA INTEGRITY</span><h2>Real data, explicit limitations.</h2><p>Every quote and candle is labelled with its provider and retrieval time. Coverage, delay, history and real-time access vary by instrument and subscription. Chromedisk does not infer missing prices or substitute generated values.</p></section></div>';
    $("#instrumentSearchForm").addEventListener("submit",e=>{e.preventDefault();searchInstruments($("#instrumentSearch").value,"instrumentResults")});
    $("#instrumentSearch").addEventListener("input",e=>{if(e.target.value.trim().length>=2)searchInstruments(e.target.value,"instrumentResults")});
    renderWatchlist();refreshMarketStatus();loadInstrument(activeInstrument);
    root.onclick=event=>{const save=event.target.closest("#saveInstrument");if(save){const list=getWatchlist(),symbol=save.dataset.symbol;if(symbol&&!list.includes(symbol))list.push(symbol);localStorage.setItem(watchKey,JSON.stringify(list));renderWatchlist();save.textContent="★ SAVED TO WATCHLIST";return;}const button=event.target.closest("[data-remove-watch]");if(!button)return;localStorage.setItem(watchKey,JSON.stringify(getWatchlist().filter(x=>x!==button.dataset.removeWatch)));renderWatchlist()};
  }
  function getWatchlist(){try{return JSON.parse(localStorage.getItem(watchKey)||"[]")}catch(e){return []}}
  function renderWatchlist(){
    const box=$("#watchlistSummary");if(!box)return;
    const list=getWatchlist();
    box.innerHTML='<div class="watchlist-head"><span>YOUR WATCHLIST</span><b>'+String(list.length).padStart(2,"0")+' SAVED</b></div>'+(list.length?list.map(name=>'<span class="watch-chip">'+escapeHtml(name)+' <button data-remove-watch="'+escapeHtml(name)+'" aria-label="Remove item">×</button></span>').join(""):'<p class="watchlist-empty">No saved instruments yet. Use “SAVE TO WATCHLIST” on a quote to add one.</p>');
    Array.from(document.querySelectorAll("[data-watch]")).forEach(b=>{const saved=list.includes(b.dataset.watch);b.textContent=saved?"★":"☆";b.classList.toggle("saved",saved)});
  }
  function renderStructure(){
    $("#viewRoot").innerHTML=pageHead("02 / HISTORICAL DATA","Structure Lab.","Phase 1 data validation: request real OHLCV history for a selected instrument. Interactive chart rendering and technical overlays are scheduled for Phase 2.")+
    '<div class="panel instrument-panel"><div class="panel-heading"><div><span class="panel-index">INSTRUMENT / HISTORY QUERY</span><h2>Historical series</h2></div><span class="panel-meta">TWELVE DATA API</span></div><form id="structureSearchForm" class="instrument-search-form"><input id="structureSearch" type="search" maxlength="32" value="'+escapeHtml(activeInstrument)+'" placeholder="Ticker or provider symbol"><button class="solid-button" type="submit">LOAD SERIES ↗</button></form><div class="timeframes" role="group" aria-label="Historical interval"><button class="'+(activeInterval==="1min"?"selected":"")+'" data-frame="1min">1M</button><button class="'+(activeInterval==="5min"?"selected":"")+'" data-frame="5min">5M</button><button class="'+(activeInterval==="15min"?"selected":"")+'" data-frame="15min">15M</button><button class="'+(activeInterval==="1h"?"selected":"")+'" data-frame="1h">1H</button><button class="'+(activeInterval==="4h"?"selected":"")+'" data-frame="4h">4H</button><button class="'+(activeInterval==="1day"?"selected":"")+'" data-frame="1day">1D</button><button class="'+(activeInterval==="1week"?"selected":"")+'" data-frame="1week">1W</button></div></section>'+
    '<section class="panel candles-panel"><div class="panel-heading"><div><span class="panel-index">RAW MARKET DATA / '+escapeHtml(activeInstrument)+'</span><h2 id="structureSeriesTitle">OHLCV history</h2></div><span class="panel-meta">UTC NORMALIZED</span></div><div id="structureCandles"><div class="market-message">Loading historical records…</div></div></section>'+
    '<div class="annotation-layout"><section class="panel concept-note"><span class="panel-index">NORMALIZATION</span><h2>Consistent data contract.</h2><p>Every record is normalized to timestamp, open, high, low, close and volume. Missing volume remains null; invalid OHLC rows are excluded. Raw provider values are not fabricated.</p></section><section class="panel concept-note"><span class="panel-index">NEXT PHASE</span><h2>Chart rendering comes next.</h2><p>Phase 2 will render this normalized series with an interactive chart engine, crosshair, zoom, timeframe navigation and overlays calculated from the same source candles.</p></section></div>';
    $("#structureSearchForm").addEventListener("submit",e=>{e.preventDefault();activeInstrument=$("#structureSearch").value.trim().toUpperCase();loadStructureCandles()});
    $$("[data-frame]").forEach(button=>button.addEventListener("click",()=>{activeInterval=button.dataset.frame;$$("[data-frame]").forEach(x=>x.classList.toggle("selected",x===button));loadStructureCandles()}));
    loadStructureCandles();
    bindGo();
  }
  async function loadStructureCandles(){
    const node=$("#structureCandles");if(!node)return;
    $("#structureSeriesTitle").textContent=activeInstrument+(activeExchange?" · "+activeExchange:"")+" · "+activeInterval;
    node.innerHTML='<div class="market-message">FETCHING PROVIDER OHLCV…</div>';
    try{
      const data=await marketApi("/api/market/candles?symbol="+encodeURIComponent(activeInstrument)+(activeExchange?"&exchange="+encodeURIComponent(activeExchange):"")+"&interval="+encodeURIComponent(activeInterval)+"&outputsize=100");
      if(!$("#structureCandles"))return;
      node.innerHTML=renderCandleRows(data.candles,data.interval,data.cache);
    }catch(error){node.innerHTML='<div class="market-message error-message">'+escapeHtml(marketErrorText(error))+'</div>'}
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

  const searchItems=[["Market X-Ray","overview","Provider-sourced instrument quotes and historical OHLCV"],["Structure Lab","structure","Candles, BOS, CHoCH and order blocks"],["Liquidity Board","liquidity","Liquidity concepts and visual references"],["Global Sessions","sessions","World clocks and reference windows"],["Study Journal","journal","Personal research notes"],["Learning Centre","academy","Market structure glossary and lessons"],["Replay Lab","replay","Step through simulated chart examples"],...concepts.map(c=>[c.title,"academy",c.desc])];
  function openSearch(){const m=$("#searchModal");m.classList.add("open");m.setAttribute("aria-hidden","false");$("#globalSearch").value="";renderSearch("");setTimeout(()=>$("#globalSearch").focus(),80)}
  function closeSearch(){const m=$("#searchModal");m.classList.remove("open");m.setAttribute("aria-hidden","true")}
  $("#searchOpen").addEventListener("click",openSearch);$("[data-close-search]").addEventListener("click",closeSearch);
  $("#globalSearch").addEventListener("input",e=>renderSearch(e.target.value));
  function renderSearch(query){const q=query.toLowerCase();const matches=searchItems.filter(x=>(x[0]+" "+x[2]).toLowerCase().includes(q)).slice(0,9);$("#searchResults").innerHTML=matches.length?matches.map((x,i)=>'<button class="search-result" data-result="'+i+'"><span>↗</span><div><b>'+x[0]+'</b><small>'+x[2]+'</small></div><kbd>ENTER</kbd></button>').join(""):'<div class="empty-search">NO MATCHES FOUND</div>';$$("[data-result]").forEach(b=>b.addEventListener("click",()=>{const item=matches[Number(b.dataset.result)];closeSearch();render(item[1]);if(item[1]==="academy"&&concepts.some(c=>c.title===item[0]))openConcept(concepts.find(c=>c.title===item[0]).id)}))}
  document.addEventListener("keydown",e=>{if(e.key==="Escape"){closeSearch();if(accessModal.classList.contains("open"))closeAccess()}if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==="k"&&!app.hidden){e.preventDefault();openSearch()}});
  $("#globalSearch").addEventListener("keydown",e=>{if(e.key==="Enter"){const first=$(".search-result");if(first)first.click()}});
})();