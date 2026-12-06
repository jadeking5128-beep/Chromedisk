(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const STORAGE = "chromedisk-advanced-v1";
  const views = new Map();
  const drawingTools = new Map();
  const pendingTrend = new Map();
  const lastPrices = new Map();
  const replays = new Map();
  let toastTimer = null;
  let resizeFrame = 0;
  const safeRead = (key, fallback) => { try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch (_) { return fallback; } };
  const safeWrite = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {} };
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
  const fmt = (value, digits = 2) => Number.isFinite(Number(value)) ? Number(value).toLocaleString(undefined, { maximumFractionDigits: digits }) : "—";
  function active() {
    const api = window.ChromediskChartAPI;
    return api && typeof api.active === "function" ? api.active() : null;
  }
  function get(key) {
    const api = window.ChromediskChartAPI;
    return api && typeof api.get === "function" ? api.get(key) : null;
  }
  function storageKey(kind, key, interval) { return STORAGE + ":" + kind + ":" + key + ":" + interval; }
  function ensure(card) {
    if (!card || card.querySelector(".cd-advanced")) return;
    const key = decodeURIComponent(card.dataset.card || "");
    const details = document.createElement("details");
    details.className = "cd-advanced";
    details.innerHTML =
      '<summary><span>ADVANCED CHART TOOLS</span><small>INDICATORS · DRAWINGS · ALERTS · RESEARCH</small></summary>' +
      '<div class="cd-advanced-body">' +
        '<div class="cd-advanced-row"><label>CHART TYPE <select data-chart-type><option value="candles">Candles</option><option value="heikin">Heikin-Ashi</option><option value="line">Line</option></select></label>' +
        '<div class="cd-tool-buttons"><button type="button" data-draw="horizontal">＋ HORIZONTAL LEVEL</button><button type="button" data-draw="trend">／ TRENDLINE</button><button type="button" data-draw="clear">CLEAR DRAWINGS</button></div></div>' +
        '<div class="cd-indicator-grid">' +
          '<label><input type="checkbox" data-overlay="ema9"> EMA 9</label><label><input type="checkbox" data-overlay="ema21"> EMA 21</label><label><input type="checkbox" data-overlay="ema200"> EMA 200</label><label><input type="checkbox" data-overlay="bb"> Bollinger Bands</label><label><input type="checkbox" data-overlay="vwap"> VWAP</label>' +
          '<label><input type="checkbox" data-osc="rsi"> RSI 14</label><label><input type="checkbox" data-osc="macd"> MACD 12/26/9</label><label><input type="checkbox" data-osc="atr"> ATR 14</label>' +
        '</div>' +
        '<div class="cd-osc-grid"><canvas data-panel="rsi" height="112" hidden></canvas><canvas data-panel="macd" height="112" hidden></canvas><canvas data-panel="atr" height="112" hidden></canvas></div>' +
        '<div class="cd-research-grid"><section class="cd-tool-panel"><div class="cd-tool-panel-head"><b>PRICE ALERTS</b><small>LOCAL TO THIS BROWSER</small></div><div class="cd-alert-form"><select data-alert-direction aria-label="Alert direction"><option value="above">Crosses above</option><option value="below">Crosses below</option></select><input type="number" step="any" data-alert-price placeholder="Target price" aria-label="Target price"><button type="button" data-add-alert>ADD ALERT</button></div><div class="cd-alert-list" data-alert-list></div></section>' +
        '<section class="cd-tool-panel"><div class="cd-tool-panel-head"><b>EMA CROSSOVER TEST</b><small>LONG-ONLY / HISTORICAL</small></div><p class="cd-tool-note">EMA 9 / EMA 21 crossover, next-candle execution, 0.05% fee per side. Educational backtest; excludes slippage and market impact.</p><button type="button" class="cd-run-backtest" data-backtest>RUN BACKTEST</button><div class="cd-backtest-result" data-backtest-result>Run against the currently loaded candle history.</div></section></div>' +
        '<section class="cd-tool-panel cd-scanner-panel"><div class="cd-tool-panel-head"><b>GLOBAL MARKET SCAN</b><small>PROVIDER SNAPSHOT · NOT TICK DATA</small></div><button type="button" data-scan>LOAD GLOBAL SCAN</button><div class="cd-scan-grid" data-scan-results></div></section>' +
        '<section class="cd-tool-panel cd-replay-panel"><div class="cd-tool-panel-head"><b>HISTORICAL CANDLE REPLAY</b><small>BAR-BY-BAR / NO FUTURE BARS</small></div><div class="cd-replay-controls"><button type="button" data-replay-reset>RESET</button><button type="button" data-replay-play>PLAY</button><button type="button" data-replay-step>STEP +1</button><button type="button" data-replay-end>LIVE END</button></div><input type="range" min="1" max="1" value="1" data-replay-range aria-label="Historical replay candle position"><div class="cd-replay-status" data-replay-status>WAITING FOR CANDLE HISTORY</div></section>' +
        '<p class="cd-tool-disclaimer">Indicators are calculated from the loaded provider candles. Alerts run only while this workspace is open. Historical tests do not predict future performance. Provider coverage, timestamps and delays vary.</p>' +
      '</div>';
    const wrap = card.querySelector(".cd-chart-wrap");
    if (wrap) wrap.insertAdjacentElement("afterend", details);
    else card.appendChild(details);
    details.addEventListener("change", event => {
      if (event.target.matches("[data-chart-type]")) applyChartType(key, event.target.value);
      if (event.target.matches("[data-replay-range]")) { pauseReplay(key, details); const replay = replays.get(key); if (replay) { replay.cursor = Number(event.target.value); renderReplay(key, details); } }
      if (event.target.matches("[data-overlay]")) updateOverlays(key);
      if (event.target.matches("[data-osc]")) updateOscillators(key);
    });
    details.addEventListener("click", event => {
      const draw = event.target.closest("[data-draw]");
      if (draw) setDrawingTool(key, draw.dataset.draw, details);
      if (event.target.closest("[data-add-alert]")) addAlert(key, details);
      if (event.target.closest("[data-backtest]")) runBacktest(key, details);
      if (event.target.closest("[data-scan]")) loadScanner(details);
      if (event.target.closest("[data-replay-reset]")) resetReplay(key, details);
      if (event.target.closest("[data-replay-play]")) toggleReplay(key, details);
      if (event.target.closest("[data-replay-step]")) stepReplay(key, details);
      if (event.target.closest("[data-replay-end]")) endReplay(key, details);
      const remove = event.target.closest("[data-remove-alert]");
      if (remove) removeAlert(key, remove.dataset.removeAlert, details);
    });
    renderAlerts(key, details);
    const host = card.querySelector(".cd-tv-chart");
    if (host) host.addEventListener("click", event => handleDrawingClick(key, event));
  }
  function lineSeries(view, name, options) {
    const lib = window.LightweightCharts;
    if (!lib || !view || !view.chart) return null;
    let bucket = views.get(view.key);
    if (!bucket || bucket.chart !== view.chart) bucket = { chart: view.chart, priceLines: [], trendLines: [] };
    if (!bucket[name]) bucket[name] = view.chart.addSeries(lib.LineSeries, options);
    views.set(view.key, bucket);
    return bucket[name];
  }
  function rowsFor(key) {
    const data = get(key);
    return data && data.state ? data.state.candles.filter(x => Number.isFinite(Number(x.timestamp)) && [x.open,x.high,x.low,x.close].every(Number.isFinite)).slice().sort((a,b)=>a.timestamp-b.timestamp) : [];
  }
  function chartRowsFor(key) {
    const rows=rowsFor(key), replay=replays.get(key);
    return replay && replay.cursor < rows.length ? rows.slice(0,Math.max(1,replay.cursor)) : rows;
  }
  function ema(values, period) {
    const out = new Array(values.length).fill(null);
    if (values.length < period) return out;
    const k = 2 / (period + 1);
    let seed = 0;
    for (let i = 0; i < period; i++) seed += values[i];
    let value = seed / period;
    out[period - 1] = value;
    for (let i = period; i < values.length; i++) { value = values[i] * k + value * (1 - k); out[i] = value; }
    return out;
  }
  function points(rows, values) {
    return values.map((value, i) => value == null || !Number.isFinite(value) ? null : ({ time: Math.floor(Number(rows[i].timestamp)), value })).filter(Boolean);
  }
  function bollinger(rows, period = 20) {
    const mid=[], upper=[], lower=[];
    for (let i=0;i<rows.length;i++) {
      if (i<period-1) { mid.push(null); upper.push(null); lower.push(null); continue; }
      const sample=rows.slice(i-period+1,i+1).map(x=>x.close), mean=sample.reduce((a,b)=>a+b,0)/period;
      const sd=Math.sqrt(sample.reduce((a,b)=>a+(b-mean)*(b-mean),0)/period);
      mid.push(mean); upper.push(mean+2*sd); lower.push(mean-2*sd);
    }
    return {mid,upper,lower};
  }
  function vwap(rows) {
    let day="", pv=0, volume=0;
    return rows.map(row=>{
      const nextDay=new Date(Number(row.timestamp)*1000).toISOString().slice(0,10);
      if(nextDay!==day){day=nextDay;pv=0;volume=0;}
      const vol=Number(row.volume)||0, typical=(row.high+row.low+row.close)/3;
      pv+=typical*vol;volume+=vol;
      return volume?pv/volume:null;
    });
  }
  function rsi(rows, period=14) {
    const out=new Array(rows.length).fill(null);
    if(rows.length<=period)return out;
    let gain=0,loss=0;
    for(let i=1;i<=period;i++){const d=rows[i].close-rows[i-1].close;if(d>0)gain+=d;else loss-=d;}
    let avgGain=gain/period,avgLoss=loss/period;
    out[period]=avgLoss===0?100:100-(100/(1+avgGain/avgLoss));
    for(let i=period+1;i<rows.length;i++){const d=rows[i].close-rows[i-1].close;avgGain=(avgGain*(period-1)+Math.max(0,d))/period;avgLoss=(avgLoss*(period-1)+Math.max(0,-d))/period;out[i]=avgLoss===0?100:100-(100/(1+avgGain/avgLoss));}
    return out;
  }
  function macd(rows) {
    const close=rows.map(x=>x.close), fast=ema(close,12), slow=ema(close,26);
    const line=close.map((_,i)=>fast[i]!=null&&slow[i]!=null?fast[i]-slow[i]:null);
    const valid=line.map(x=>x==null?0:x);
    const signal=ema(valid,9).map((x,i)=>line[i]==null?null:x);
    const hist=line.map((x,i)=>x==null||signal[i]==null?null:x-signal[i]);
    return {line,signal,hist};
  }
  function atr(rows, period=14) {
    const tr=rows.map((x,i)=>i===0?x.high-x.low:Math.max(x.high-x.low,Math.abs(x.high-rows[i-1].close),Math.abs(x.low-rows[i-1].close)));
    const out=new Array(rows.length).fill(null);
    if(rows.length<period)return out;
    let value=tr.slice(0,period).reduce((a,b)=>a+b,0)/period;out[period-1]=value;
    for(let i=period;i<tr.length;i++){value=(value*(period-1)+tr[i])/period;out[i]=value;}
    return out;
  }
  function updateOverlays(key) {
    const data=get(key);if(!data)return;
    const card=data.state.node, view=data.view, rows=chartRowsFor(key);if(!rows.length)return;
    const checks={
      ema9:$('[data-overlay="ema9"]',card)?.checked,
      ema21:$('[data-overlay="ema21"]',card)?.checked,
      ema200:$('[data-overlay="ema200"]',card)?.checked,
      bb:$('[data-overlay="bb"]',card)?.checked,
      vwap:$('[data-overlay="vwap"]',card)?.checked
    };
    const closes=rows.map(x=>x.close), times=rows.map(x=>Math.floor(Number(x.timestamp)));
    [["ema9",9,"#cfcfcf",2],["ema21",21,"#999999",1],["ema200",200,"#666666",1]].forEach(([name,period,color,width])=>{
      const series=lineSeries({...view,key},name,{color,lineWidth:width,priceLineVisible:false,lastValueVisible:false,crosshairMarkerVisible:false});
      if(series)series.setData(checks[name]?points(rows,ema(closes,period)):[]);
    });
    const bands=bollinger(rows);
    [["bbUpper",bands.upper],["bbLower",bands.lower],["bbMid",bands.mid]].forEach(([name,values],i)=>{
      const series=lineSeries({...view,key},name,{color:i===2?"#555":"#777",lineWidth:1,lineStyle:i===2?0:2,priceLineVisible:false,lastValueVisible:false,crosshairMarkerVisible:false});
      if(series)series.setData(checks.bb?points(rows,values):[]);
    });
    const vw=lineSeries({...view,key},"vwap",{color:"#eeeeee",lineWidth:2,priceLineVisible:false,lastValueVisible:false,crosshairMarkerVisible:false});
    if(vw)vw.setData(checks.vwap?points(rows,vwap(rows)):[]);
  }
  function drawCanvas(canvas, series, options={}) {
    if(!canvas||canvas.hidden)return;
    const width=Math.max(260,canvas.clientWidth||canvas.parentElement.clientWidth||600),height=112,dpr=Math.min(window.devicePixelRatio||1,2);
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);canvas.style.height=height+"px";
    const ctx=canvas.getContext("2d");ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
    ctx.fillStyle="#070707";ctx.fillRect(0,0,width,height);ctx.strokeStyle="#242424";ctx.lineWidth=1;
    for(let i=0;i<3;i++){const y=12+i*42;ctx.beginPath();ctx.moveTo(34,y);ctx.lineTo(width-8,y);ctx.stroke();}
    const all=series.filter(Number.isFinite);if(!all.length)return;
    let min=options.min??Math.min(...all),max=options.max??Math.max(...all);
    if(max===min){max+=1;min-=1;}
    const left=34,right=width-8,top=9,bottom=92;
    const y=v=>bottom-(v-min)/(max-min)*(bottom-top);
    if(options.zero!==undefined){ctx.strokeStyle="#555";ctx.setLineDash([3,3]);ctx.beginPath();ctx.moveTo(left,y(options.zero));ctx.lineTo(right,y(options.zero));ctx.stroke();ctx.setLineDash([]);}
    ctx.strokeStyle="#ddd";ctx.lineWidth=1.5;ctx.beginPath();let started=false;
    series.forEach((v,i)=>{if(!Number.isFinite(v))return;const x=left+i/Math.max(1,series.length-1)*(right-left);if(!started){ctx.moveTo(x,y(v));started=true;}else ctx.lineTo(x,y(v));});
    if(started)ctx.stroke();
    ctx.fillStyle="#888";ctx.font="8px monospace";ctx.fillText(options.label||"",8,10);
    ctx.textAlign="right";ctx.fillText(fmt(max,2),width-8,10);ctx.fillText(fmt(min,2),width-8,105);
  }
  function updateOscillators(key) {
    const data=get(key);if(!data)return;const card=data.state.node,rows=chartRowsFor(key);if(!rows.length)return;
    const show={rsi:$('[data-osc="rsi"]',card)?.checked,macd:$('[data-osc="macd"]',card)?.checked,atr:$('[data-osc="atr"]',card)?.checked};
    const rsiCanvas=$('[data-panel="rsi"]',card),macdCanvas=$('[data-panel="macd"]',card),atrCanvas=$('[data-panel="atr"]',card);
    [[rsiCanvas,show.rsi],[macdCanvas,show.macd],[atrCanvas,show.atr]].forEach(([c,on])=>{if(c)c.hidden=!on;});
    if(show.rsi)drawCanvas(rsiCanvas,rsi(rows),{min:0,max:100,label:"RSI 14"});
    if(show.macd){const m=macd(rows);drawCanvas(macdCanvas,m.line,{zero:0,label:"MACD 12 / 26 / 9"});}
    if(show.atr)drawCanvas(atrCanvas,atr(rows),{min:0,label:"ATR 14"});
  }
  function applyChartType(key, mode) {
    const data=get(key);if(!data)return;const rows=chartRowsFor(key),view=data.view,lib=window.LightweightCharts;
    if(!rows.length||!view||!lib)return;
    const candleData=rows.map(x=>({time:Math.floor(Number(x.timestamp)),open:x.open,high:x.high,low:x.low,close:x.close}));
    if(mode==="heikin"){
      let previousOpen=null,previousClose=null;
      const ha=rows.map((x,i)=>{const close=(x.open+x.high+x.low+x.close)/4,open=i===0?(x.open+x.close)/2:(previousOpen+previousClose)/2,high=Math.max(x.high,open,close),low=Math.min(x.low,open,close);previousOpen=open;previousClose=close;return {time:Math.floor(Number(x.timestamp)),open,high,low,close};});
      view.candle.setData(ha);view.candle.applyOptions({visible:true});
    }else if(mode==="line"){
      const series=lineSeries({...view,key},"priceLine",{color:"#e8e8e8",lineWidth:2,priceLineVisible:true,lastValueVisible:true,crosshairMarkerVisible:false});
      if(series)series.setData(rows.map(x=>({time:Math.floor(Number(x.timestamp)),value:x.close})));
      view.candle.applyOptions({visible:false});
    }else{
      view.candle.setData(candleData);view.candle.applyOptions({visible:true});
    }
    const line=views.get(key)?.priceLine;if(line&&mode!=="line")line.setData([]);
    updateOverlays(key);
  }
  function drawingStorage(key, interval){return storageKey("drawings",key,interval);}
  function clearRenderedDrawings(key) {
    const data=get(key);if(!data)return;let bucket=views.get(key)||{};
    if(bucket.chart!==data.view.chart)bucket={chart:data.view.chart,priceLines:[],trendLines:[]};
    (bucket.priceLines||[]).forEach(x=>{try{data.view.candle.removePriceLine(x)}catch(_){}});
    (bucket.trendLines||[]).forEach(x=>{try{data.view.chart.removeSeries(x)}catch(_){}});
    bucket.priceLines=[];bucket.trendLines=[];views.set(key,bucket);
  }
  function renderDrawings(key) {
    const data=get(key);if(!data)return;const interval=data.state.item.interval||"1day";
    clearRenderedDrawings(key);
    const saved=safeRead(drawingStorage(key,interval),[]);
    const bucket=views.get(key)||{};
    const visibleRows=chartRowsFor(key),lastVisible=visibleRows.length?Number(visibleRows[visibleRows.length-1].timestamp):Infinity;
    saved.forEach(item=>{
      if(item.type==="horizontal"){
        const line=data.view.candle.createPriceLine({price:item.price,color:"#ddd",lineWidth:1,lineStyle:2,axisLabelVisible:true,title:"LEVEL"});
        bucket.priceLines.push(line);
      }else if(item.type==="trend"&&Array.isArray(item.points)&&item.points.length===2&&item.points.every(p=>Number(p.time)<=lastVisible)){
        const series=data.view.chart.addSeries(window.LightweightCharts.LineSeries,{color:"#cfcfcf",lineWidth:2,priceLineVisible:false,lastValueVisible:false,crosshairMarkerVisible:false});
        series.setData(item.points.slice().sort((a,b)=>Number(a.time)-Number(b.time)));
        bucket.trendLines.push(series);
      }
    });
    views.set(key,bucket);
  }
  function setDrawingTool(key, tool, details) {
    if(tool==="clear"){
      const data=get(key);if(!data)return;
      safeWrite(drawingStorage(key,data.state.item.interval||"1day"),[]);
      clearRenderedDrawings(key);pendingTrend.delete(key);
      details.querySelectorAll("[data-draw]").forEach(b=>b.classList.remove("active"));
      details.querySelector('[data-draw="clear"]')?.classList.add("active");
      return;
    }
    drawingTools.set(key,drawingTools.get(key)===tool?null:tool);
    pendingTrend.delete(key);
    details.querySelectorAll("[data-draw]").forEach(b=>b.classList.toggle("active",b.dataset.draw===drawingTools.get(key)));
  }
  function handleDrawingClick(key,event) {
    const tool=drawingTools.get(key);if(!tool)return;
    const data=get(key);if(!data)return;
    const host=event.currentTarget,rect=host.getBoundingClientRect(),x=event.clientX-rect.left,y=event.clientY-rect.top;
    const time=data.view.chart.timeScale().coordinateToTime(x);
    const price=data.view.chart.priceScale("right").coordinateToPrice(y);
    if(time==null||!Number.isFinite(Number(price)))return;
    const interval=data.state.item.interval||"1day",store=drawingStorage(key,interval),saved=safeRead(store,[]);
    if(tool==="horizontal"){
      saved.push({type:"horizontal",price:Number(price)});safeWrite(store,saved);renderDrawings(key);drawingTools.set(key,null);
    }else{
      const first=pendingTrend.get(key);
      if(!first){pendingTrend.set(key,{time,price:Number(price)});return;}
      saved.push({type:"trend",points:[first,{time,price:Number(price)}]});safeWrite(store,saved);pendingTrend.delete(key);renderDrawings(key);drawingTools.set(key,null);
    }
    const card=data.state.node;card.querySelectorAll("[data-draw]").forEach(b=>b.classList.remove("active"));
  }
  function syncReplay(key) {
    const data=get(key);if(!data)return;
    const rows=rowsFor(key),interval=data.state.item.interval||"1day";
    let replay=replays.get(key);
    if(!replay||replay.interval!==interval){
      if(replay?.timer)clearInterval(replay.timer);
      replay={cursor:rows.length,total:rows.length,interval,timer:null};replays.set(key,replay);
    }else{
      const wasAtEnd=replay.cursor>=(replay.total??rows.length);
      replay.cursor=wasAtEnd?rows.length:Math.max(1,Math.min(rows.length,replay.cursor));
      replay.total=rows.length;
    }
    const details=data.state.node.querySelector(".cd-advanced");
    if(details)updateReplayUI(key,details);
  }
  function pauseReplay(key,details) {
    const replay=replays.get(key);if(replay?.timer){clearInterval(replay.timer);replay.timer=null;}
    const button=details?.querySelector("[data-replay-play]");if(button)button.textContent="PLAY";
  }
  function updateReplayUI(key,details) {
    const rows=rowsFor(key),replay=replays.get(key);if(!replay||!details)return;
    const range=details.querySelector("[data-replay-range]"),status=details.querySelector("[data-replay-status]");
    if(range){range.max=String(Math.max(1,rows.length));range.value=String(Math.max(1,Math.min(rows.length,replay.cursor||1)));}
    if(status)status.textContent=(replay.cursor>=rows.length?"LIVE END":"REPLAY") + " · BAR " + Math.max(1,replay.cursor) + " / " + rows.length + " · " + replay.interval.toUpperCase();
  }
  function renderReplay(key,details) {
    const data=get(key),replay=replays.get(key);if(!data||!replay)return;
    const rows=rowsFor(key);replay.cursor=Math.max(1,Math.min(rows.length,replay.cursor||1));
    applyChartType(key,data.state.node.querySelector("[data-chart-type]")?.value||"candles");
    const visible=chartRowsFor(key);
    data.view.volume.setData(visible.map(x=>({time:Math.floor(Number(x.timestamp)),value:Number(x.volume)||0,color:x.close>=x.open?"rgba(235,235,235,.28)":"rgba(110,110,110,.35)"})));
    data.view.chart.timeScale().fitContent();
    updateOverlays(key);updateOscillators(key);renderDrawings(key);updateReplayUI(key,details);
  }
  function resetReplay(key,details) {
    pauseReplay(key,details);const replay=replays.get(key);if(!replay)return;
    replay.cursor=1;renderReplay(key,details);
  }
  function toggleReplay(key,details) {
    const replay=replays.get(key),rows=rowsFor(key);if(!replay||!rows.length)return;
    if(replay.timer){pauseReplay(key,details);return;}
    if(replay.cursor>=rows.length)replay.cursor=1;
    const button=details.querySelector("[data-replay-play]");if(button)button.textContent="PAUSE";
    renderReplay(key,details);
    replay.timer=setInterval(()=>{
      const current=get(key);if(!current||!current.state.node.isConnected){pauseReplay(key,details);return;}
      if(replay.cursor>=rowsFor(key).length){pauseReplay(key,details);return;}
      replay.cursor++;renderReplay(key,details);
    },420);
  }
  function stepReplay(key,details) {
    pauseReplay(key,details);const replay=replays.get(key);if(!replay)return;
    replay.cursor=Math.min(rowsFor(key).length,Math.max(1,replay.cursor)+1);renderReplay(key,details);
  }
  function endReplay(key,details) {
    pauseReplay(key,details);const replay=replays.get(key);if(!replay)return;
    replay.cursor=rowsFor(key).length;renderReplay(key,details);
  }
  function alertStorage(key){return storageKey("alerts",key,"all");}
  function renderAlerts(key,details) {
    const list=details.querySelector("[data-alert-list]");if(!list)return;
    const alerts=safeRead(alertStorage(key),[]);
    list.innerHTML=alerts.length?alerts.map(a=>'<div class="cd-alert-item"><span>'+esc(a.direction.toUpperCase())+' '+esc(fmt(a.price,6))+(a.triggered?' · TRIGGERED':' · ARMED')+'</span><button type="button" data-remove-alert="'+esc(a.id)+'" aria-label="Remove alert">×</button></div>').join(""):'<small class="cd-tool-note">No price alerts for this instrument.</small>';
  }
  function addAlert(key,details) {
    const input=details.querySelector("[data-alert-price]"),direction=details.querySelector("[data-alert-direction]")?.value||"above",price=Number(input?.value);
    if(!Number.isFinite(price)||price<=0){input?.focus();return;}
    const alerts=safeRead(alertStorage(key),[]);
    alerts.push({id:String(Date.now())+"-"+Math.random().toString(36).slice(2,7),direction,price,triggered:false,createdAt:new Date().toISOString()});
    safeWrite(alertStorage(key),alerts);if(input)input.value="";renderAlerts(key,details);
    if("Notification" in window&&Notification.permission==="default")Notification.requestPermission().catch(()=>{});
  }
  function removeAlert(key,id,details) {
    const alerts=safeRead(alertStorage(key),[]).filter(a=>a.id!==id);safeWrite(alertStorage(key),alerts);renderAlerts(key,details);
  }
  function notify(message) {
    const toast=$("#toast");if(toast){toast.textContent=message;toast.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove("show"),2600);}
    if("Notification" in window&&Notification.permission==="granted")new Notification("Chromedisk price alert",{body:message});
  }
  function checkAlerts(key) {
    const data=get(key);if(!data||!data.state.quote)return;
    const price=Number(data.state.quote.price);if(!Number.isFinite(price))return;
    const previous=lastPrices.get(key);lastPrices.set(key,price);
    if(previous==null||previous===price)return;
    const alerts=safeRead(alertStorage(key),[]);let changed=false;
    alerts.forEach(a=>{
      if(a.triggered)return;
      const hit=a.direction==="above"?(previous<a.price&&price>=a.price):(previous>a.price&&price<=a.price);
      if(hit){a.triggered=true;changed=true;notify(key.split("|")[0]+" crossed "+fmt(a.price,6));}
    });
    if(changed)safeWrite(alertStorage(key),alerts);
    const card=data.state.node,details=card.querySelector(".cd-advanced");if(details)renderAlerts(key,details);
  }
  function runBacktest(key,details) {
    const rows=rowsFor(key),target=details.querySelector("[data-backtest-result]");
    if(rows.length<40){target.textContent="Not enough historical candles. At least 40 bars are required.";return;}
    const close=rows.map(x=>x.close),fast=ema(close,9),slow=ema(close,21);
    let inTrade=false,entry=0,entryTime=null,equity=1,peak=1,maxDD=0,grossWin=0,grossLoss=0,wins=0,closed=0;
    const returns=[];
    for(let i=1;i<rows.length-1;i++){
      const crossUp=fast[i-1]!=null&&slow[i-1]!=null&&fast[i-1]<=slow[i-1]&&fast[i]>slow[i];
      const crossDown=fast[i-1]!=null&&slow[i-1]!=null&&fast[i-1]>=slow[i-1]&&fast[i]<slow[i];
      if(!inTrade&&crossUp){entry=rows[i+1].open;entryTime=rows[i+1].time;inTrade=true;}
      else if(inTrade&&crossDown){
        const exit=rows[i+1].open,ret=(exit/entry-1)-0.001;returns.push(ret);equity*=1+ret;peak=Math.max(peak,equity);maxDD=Math.max(maxDD,(peak-equity)/peak);if(ret>0){wins++;grossWin+=ret;}else grossLoss+=Math.abs(ret);closed++;inTrade=false;
      }
    }
    if(inTrade){const ret=(rows[rows.length-1].close/entry-1)-0.001;returns.push(ret);equity*=1+ret;peak=Math.max(peak,equity);maxDD=Math.max(maxDD,(peak-equity)/peak);if(ret>0){wins++;grossWin+=ret;}else grossLoss+=Math.abs(ret);closed++;}
    const net=(equity-1)*100,winRate=closed?wins/closed*100:0,pf=grossLoss?grossWin/grossLoss:(grossWin?Infinity:0);
    target.innerHTML=closed?'<div class="cd-metric-grid"><div><small>NET RETURN</small><b class="'+(net>=0?'positive':'negative')+'">'+fmt(net,2)+'%</b></div><div><small>WIN RATE</small><b>'+fmt(winRate,1)+'%</b></div><div><small>TRADES</small><b>'+closed+'</b></div><div><small>PROFIT FACTOR</small><b>'+(Number.isFinite(pf)?fmt(pf,2):'∞')+'</b></div><div><small>MAX DRAWDOWN</small><b>'+fmt(maxDD*100,2)+'%</b></div><div><small>HISTORY</small><b>'+rows.length+' BARS</b></div></div><small class="cd-tool-note">EMA 9/21 long-only · 0.05% fee per side · next-bar open execution · '+esc(rows[0].time)+' to '+esc(rows[rows.length-1].time)+'</small>':'No completed EMA crossover trades in the loaded history.';
  }
  async function loadScanner(details) {
    const target=details.querySelector("[data-scan-results]");target.innerHTML='<small class="cd-tool-note">FETCHING GLOBAL PROVIDER SNAPSHOT…</small>';
    try{
      const response=await fetch("/api/market/global?category=ALL",{headers:{Accept:"application/json"}});
      const data=await response.json();if(!response.ok)throw new Error(data.error?.message||"Market scan unavailable.");
      const rows=(data.markets||[]).filter(x=>!x.error&&Number.isFinite(Number(x.percentChange))).sort((a,b)=>Math.abs(b.percentChange)-Math.abs(a.percentChange)).slice(0,12);
      target.innerHTML=rows.length?rows.map(x=>'<div class="cd-scan-tile"><span>'+esc(x.symbol)+'</span><b class="'+(x.percentChange>0?'positive':x.percentChange<0?'negative':'')+'">'+(x.percentChange>0?'+':'')+fmt(x.percentChange,2)+'%</b><small>'+esc(x.category||x.region||"GLOBAL")+'</small></div>').join(""):'<small class="cd-tool-note">No valid percentage-change data returned.</small>';
    }catch(error){target.textContent=error.message||"Global market scan unavailable.";}
  }
  function refreshAll() {
    $$(".cd-market-card").forEach(ensure);
    const item=active();if(!item)return;
    const key=item.key;
    updateOverlays(key);updateOscillators(key);renderDrawings(key);checkAlerts(key);
    const details=item.state.node.querySelector(".cd-advanced");
    if(details)renderAlerts(key,details);
  }
  function cleanupCard(node) {
    if(!node||node.isConnected)return;
    const cardsToClean=[];
    if(node.matches?.(".cd-market-card"))cardsToClean.push(node);
    node.querySelectorAll?.(".cd-market-card").forEach(card=>cardsToClean.push(card));
    cardsToClean.forEach(card=>{
      let key;try{key=decodeURIComponent(card.dataset.card||"");}catch(_){return;}
      const replay=replays.get(key);if(replay?.timer)clearInterval(replay.timer);
      replays.delete(key);views.delete(key);drawingTools.delete(key);pendingTrend.delete(key);lastPrices.delete(key);
    });
  }
  const observer=new MutationObserver(records=>{
    records.forEach(record=>{
      record.removedNodes.forEach(cleanupCard);
      record.addedNodes.forEach(node=>{
        if(node.nodeType!==1)return;
        if(node.matches?.(".cd-market-card"))ensure(node);
        node.querySelectorAll?.(".cd-market-card").forEach(ensure);
      });
    });
  });
  function boot(){
    const root=$("#viewRoot");if(!root)return;
    observer.observe(root,{childList:true,subtree:true});
    $$(".cd-market-card").forEach(ensure);
    window.addEventListener("chromedisk:chart-updated",event=>{
      const key=event.detail?.key;if(!key)return;
      const data=get(key);if(!data)return;
      const card=data.state.node;ensure(card);syncReplay(key);
      const details=card.querySelector(".cd-advanced");
      const replay=replays.get(key);
      if(replay&&replay.cursor<rowsFor(key).length)renderReplay(key,details);
      else{
        const type=card.querySelector("[data-chart-type]")?.value||"candles";
        applyChartType(key,type);updateOverlays(key);updateOscillators(key);renderDrawings(key);updateReplayUI(key,details);
      }
      checkAlerts(key);
    });
    window.addEventListener("resize",()=>{if(resizeFrame)return;resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;const item=active();if(item)updateOscillators(item.key);});},{passive:true});
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
})();