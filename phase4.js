(() => {
  "use strict";
  const root = document.getElementById("viewRoot");
  if (!root) return;
  const LIB = window.LightweightCharts;
  const charts = new Map();
  const pending = new Map();
  const $ = (s, r=document) => r.querySelector(s);
  const $$ = (s, r=document) => Array.from(r.querySelectorAll(s));
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const fmt = (v, d=4) => Number.isFinite(Number(v)) ? Number(v).toLocaleString(undefined,{maximumFractionDigits:d}) : "—";
  const intervalOf = card => $(".cd-frames button.selected", card)?.dataset.cardFrame || "1day";
  const instrumentOf = card => {
    try {
      const [symbol, exchange=""] = decodeURIComponent(card.dataset.card || "").split("|");
      return {symbol, exchange};
    } catch (_) { return null; }
  };
  function status(card, text, bad=false) {
    const node = $(".cd-chart-foot [data-chart-info]", card);
    if (node) node.textContent = text;
    card.classList.toggle("cd-chart-failed", bad);
  }
  function addLine(chart, color, width) {
    return chart.addSeries(LIB.LineSeries, {color, lineWidth:width, priceLineVisible:false, lastValueVisible:false, crosshairMarkerVisible:false});
  }
  function sma(rows, period) {
    let sum=0;
    return rows.map((row,i) => {
      sum += row.close;
      if (i >= period) sum -= rows[i-period].close;
      return i >= period-1 ? {time:row.time,value:sum/period} : null;
    }).filter(Boolean);
  }
  function normalized(rows) {
    return rows.map(row => {
      const raw = Number(row.timestamp);
      const time = Number.isFinite(raw) && raw > 0 ? raw : Math.floor(Date.parse(row.time)/1000);
      return {time,open:Number(row.open),high:Number(row.high),low:Number(row.low),close:Number(row.close),volume:Number(row.volume)||0};
    }).filter(x => Number.isFinite(x.time) && [x.open,x.high,x.low,x.close].every(Number.isFinite))
      .sort((a,b)=>a.time-b.time).filter((x,i,a)=>i===0||x.time!==a[i-1].time);
  }
  function build(card) {
    if (!LIB || !LIB.CandlestickSeries || !LIB.HistogramSeries) {
      status(card,"CHART ENGINE UNAVAILABLE · RELOAD TO RETRY",true);
      return null;
    }
    const wrap=$(".cd-chart-wrap",card), canvas=$(".cd-chart",card);
    if (!wrap || !canvas) return null;
    canvas.style.display="none";
    let host=$(".cd-lwc-host",wrap);
    if (!host) {
      host=document.createElement("div");
      host.className="cd-lwc-host";
      host.setAttribute("role","img");
      host.setAttribute("aria-label","Interactive market candlestick chart");
      wrap.appendChild(host);
    }
    const chart=LIB.createChart(host,{
      width:Math.max(320,host.clientWidth||wrap.clientWidth||800),height:470,
      layout:{background:{type:"solid",color:"#050505"},textColor:"#858585",fontFamily:'"DM Mono", monospace',fontSize:11},
      grid:{vertLines:{color:"#171717"},horzLines:{color:"#202020"}},
      rightPriceScale:{borderColor:"#303030",scaleMargins:{top:.08,bottom:.23}},
      timeScale:{borderColor:"#303030",timeVisible:true,secondsVisible:false,rightOffset:7,barSpacing:9,minBarSpacing:2},
      crosshair:{mode:LIB.CrosshairMode?.Normal ?? 0,vertLine:{color:"#777",width:1,style:2,labelBackgroundColor:"#eee"},horzLine:{color:"#777",labelBackgroundColor:"#eee"}},
      handleScroll:{mouseWheel:true,pressedMouseMove:true,horzTouchDrag:true,vertTouchDrag:false},
      handleScale:{mouseWheel:true,pinch:true,axisPressedMouseMove:true},
      localization:{priceFormatter:v=>fmt(v,6)}
    });
    const candles=chart.addSeries(LIB.CandlestickSeries,{
      upColor:"#f2f2f2",downColor:"#686868",borderUpColor:"#f2f2f2",borderDownColor:"#686868",
      wickUpColor:"#f2f2f2",wickDownColor:"#777",priceLineColor:"#aaa",lastValueVisible:true
    });
    const volume=chart.addSeries(LIB.HistogramSeries,{
      priceScaleId:"volume",priceFormat:{type:"volume"},lastValueVisible:false,priceLineVisible:false
    });
    chart.priceScale("volume").applyOptions({scaleMargins:{top:.82,bottom:0},borderVisible:false});
    const sma20=addLine(chart,"#fff",2), sma50=addLine(chart,"#777",1);
    const resize=()=>{if(host.isConnected)chart.applyOptions({width:Math.max(320,host.clientWidth),height:Math.max(330,Math.min(560,Math.round(host.clientWidth*.48)))});};
    const observer=new ResizeObserver(resize); observer.observe(host);
    const state={chart,candles,volume,sma20,sma50,observer,rows:[],card,host};
    charts.set(card,state);
    chart.subscribeCrosshairMove(param=>{
      const tooltip=$(".cd-chart-tooltip",card);
      if(!tooltip)return;
      const candle=param?.seriesData?.get(candles);
      if(!param?.time||!candle){tooltip.hidden=true;return;}
      const vol=param.seriesData.get(volume);
      const date=typeof param.time==="number"?new Date(param.time*1000).toISOString().slice(0,16).replace("T"," "):"";
      tooltip.hidden=false;
      tooltip.textContent=date+"  O "+fmt(candle.open,6)+"  H "+fmt(candle.high,6)+"  L "+fmt(candle.low,6)+"  C "+fmt(candle.close,6)+"  V "+fmt(vol?.value,0);
    });
    resize();
    return state;
  }
  async function load(card, force=false) {
    if (!card.isConnected) return;
    const instrument=instrumentOf(card);
    if (!instrument?.symbol) return;
    const token=(pending.get(card)||0)+1; pending.set(card,token);
    const interval=intervalOf(card);
    card.classList.add("cd-engine-loading");
    status(card,"REQUESTING VERIFIED OHLCV DATA…");
    try {
      const query=new URLSearchParams({symbol:instrument.symbol,interval,outputsize:"500"});
      if(instrument.exchange)query.set("exchange",instrument.exchange);
      const response=await fetch("/api/market/candles?"+query.toString(),{headers:{Accept:"application/json"},cache:force?"no-store":"default"});
      const body=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(body.error?.message||"Market data request failed ("+response.status+").");
      if(pending.get(card)!==token||!card.isConnected)return;
      const rows=normalized(body.candles||[]);
      if(!rows.length)throw new Error("The provider returned no valid OHLCV candles for this interval.");
      let state=charts.get(card)||build(card);
      if(!state)return;
      state.rows=rows;
      state.candles.setData(rows.map(({time,open,high,low,close})=>({time,open,high,low,close})));
      state.volume.setData(rows.map(x=>({time:x.time,value:x.volume,color:x.close>=x.open?"#777777":"#383838"})));
      state.sma20.setData($('[data-sma="20"]',card)?.checked?sma(rows,20):[]);
      state.sma50.setData($('[data-sma="50"]',card)?.checked?sma(rows,50):[]);
      state.chart.timeScale().fitContent();
      const first=rows[0],last=rows[rows.length-1];
      status(card,rows.length+" BARS · "+interval.toUpperCase()+" · "+(body.provider||"PUBLIC FEED")+" · "+new Date(last.time*1000).toISOString().slice(0,10));
      const source=$("[data-source]",card);if(source)source.textContent=body.provider||"PROVIDER";
      const price=$("[data-price]",card);if(price)price.textContent=fmt(last.close,6);
      const info=$("[data-asof]",card);if(info)info.textContent=new Date(last.time*1000).toISOString().replace("T"," ").slice(0,16)+" UTC";
      const market=$("[data-market-state]",card);if(market)market.textContent="HISTORICAL";
      const vol=$("[data-volume]",card);if(vol)vol.textContent=fmt(last.volume,0);
      card.classList.remove("cd-chart-failed");
      card.dataset.engineReady="true";
    } catch(error) {
      if(pending.get(card)!==token||!card.isConnected)return;
      const previous=charts.get(card);
      if(previous?.rows?.length) status(card,"REFRESH FAILED · RETAINING "+previous.rows.length+" LAST SUCCESSFUL BARS · "+error.message,true);
      else status(card,"DATA UNAVAILABLE · "+error.message,true);
    } finally {
      if(pending.get(card)===token&&card.isConnected)card.classList.remove("cd-engine-loading");
    }
  }
  function attach(card) {
    if(card.dataset.cdEngineAttached==="true")return;
    card.dataset.cdEngineAttached="true";
    const controls=$(".cd-chart-controls",card);
    if(controls&&!$(".cd-chart-engine-tools",card)){
      const tools=document.createElement("div");
      tools.className="cd-chart-engine-tools";
      tools.innerHTML='<span>CHART ENGINE / INTERACTIVE</span><button type="button" data-cd-fit>FIT</button><button type="button" data-cd-reset>RESET VIEW</button>';
      controls.insertAdjacentElement("afterend",tools);
    }
    const state=build(card);
    if(state)load(card);
  }
  function scan(){
    if(document.getElementById("app")?.hidden)return;
    const cardsNow=$$(".cd-market-card",root);
    cardsNow.forEach(attach);
    for(const [card,state] of charts)if(!card.isConnected){state.observer.disconnect();state.chart.remove();charts.delete(card);pending.delete(card);}
  }
  root.addEventListener("click",event=>{
    const card=event.target.closest(".cd-market-card");
    if(!card)return;
    const frame=event.target.closest("[data-card-frame]");
    if(frame){setTimeout(()=>load(card),80);return;}
    if(event.target.closest("[data-card-refresh]")){setTimeout(()=>load(card,true),80);return;}
    if(event.target.closest("[data-cd-fit]")){const s=charts.get(card);if(s)s.chart.timeScale().fitContent();}
    if(event.target.closest("[data-cd-reset]")){const s=charts.get(card);if(s){s.chart.timeScale().resetTimeScale();s.chart.timeScale().fitContent();}}
  },true);
  root.addEventListener("change",event=>{
    const input=event.target.closest("[data-sma]");
    if(!input)return;
    const card=input.closest(".cd-market-card"),state=charts.get(card);
    if(!state)return;
    const period=Number(input.dataset.sma);
    (period===20?state.sma20:state.sma50).setData(input.checked?sma(state.rows,period):[]);
  });
  const observer=new MutationObserver(scan);
  observer.observe(root,{childList:true,subtree:true});
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)scan();});
  const appObserver=new MutationObserver(scan);
  const app=document.getElementById("app");
  if(app)appObserver.observe(app,{attributes:true,attributeFilter:["hidden"]});
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",scan);else scan();
  window.addEventListener("resize",()=>charts.forEach(state=>state.chart.applyOptions({width:Math.max(320,state.host.clientWidth)})));
})();