"use strict";
const BASE = "https://data-api.binance.vision";
const cache = new Map();
const inflight = new Map();
const INTERVALS = new Set(["1min","5min","15min","30min","1h","4h","1day","1week","1month"]);
function fail(message,statusCode=502,code="UPSTREAM_UNAVAILABLE"){const e=new Error(message);e.statusCode=statusCode;e.code=code;return e;}
function cryptoPair(value){
  const raw=String(value||"").trim().toUpperCase().replace(/[\s/_-]/g,"");
  if(/^[A-Z0-9]{2,}(USDT|USDC|FDUSD|BTC|ETH|BNB)$/.test(raw))return raw;
  if(/^[A-Z]{2,8}$/.test(raw)&&["BTC","ETH","BNB","SOL","XRP","ADA","DOGE","AVAX","LINK","DOT","LTC","TRX","TON","BCH","NEAR","SUI"].includes(raw))return raw+"USDT";
  return null;
}
function cacheRead(key){const item=cache.get(key);if(!item||item.until<Date.now()){cache.delete(key);return null;}cache.delete(key);cache.set(key,item);return item.value;}
async function getJson(url,ttl=10){
  const hit=cacheRead(url);if(hit)return hit;
  if(inflight.has(url))return inflight.get(url);
  const job=(async()=>{let response;try{response=await fetch(url,{headers:{Accept:"application/json"},signal:AbortSignal.timeout(9000)});}catch(_){throw fail("Binance public market feed could not be reached.");}
    if(!response.ok)throw fail("Binance public market feed returned HTTP "+response.status,response.status===429?429:502,response.status===429?"PROVIDER_RATE_LIMIT":"UPSTREAM_HTTP_ERROR");
    const data=await response.json();while(cache.size>=180)cache.delete(cache.keys().next().value);cache.set(url,{value:data,until:Date.now()+ttl*1000});return data;})();
  inflight.set(url,job);try{return await job;}finally{if(inflight.get(url)===job)inflight.delete(url);}
}
function binanceInterval(value){return ({"1min":"1m","5min":"5m","15min":"15m","30min":"30m","1h":"1h","4h":"4h","1day":"1d","1week":"1w","1month":"1M"})[value];}
async function candles(symbol,interval,size){
  if(!INTERVALS.has(interval))throw fail("Unsupported candle interval.",400,"INVALID_INTERVAL");
  const pair=cryptoPair(symbol);if(!pair)throw fail("Not a Binance spot symbol.",404,"NO_MARKET_DATA");
  const url=new URL("/api/v3/klines",BASE);url.searchParams.set("symbol",pair);url.searchParams.set("interval",binanceInterval(interval));url.searchParams.set("limit",String(Math.min(1000,Math.max(1,size||350))));
  const rows=await getJson(url.toString(),interval==="1min"?5:15);
  if(!Array.isArray(rows)||!rows.length)throw fail("No Binance candle history is available for this pair.",404,"NO_MARKET_DATA");
  let rejectedRows=0;const data=rows.map(r=>{const timestamp=Number(r[0]),open=Number(r[1]),high=Number(r[2]),low=Number(r[3]),close=Number(r[4]),volume=Number(r[5]);if(!Number.isFinite(timestamp)||timestamp<0||timestamp>8640000000000000||![open,high,low,close].every(Number.isFinite)||high<Math.max(open,close,low)||low>Math.min(open,close,high)){rejectedRows++;return null;}return {time:new Date(timestamp).toISOString(),timestamp:Math.floor(timestamp/1000),open,high,low,close,volume:Number.isFinite(volume)&&volume>=0?volume:null};}).filter(Boolean);
  return {provider:"Binance Public Spot",providerId:"binance_public",symbol:pair,interval,timezone:"UTC",exchange:"BINANCE",currency:pair.endsWith("USDT")?"USDT":null,instrumentType:"CRYPTOCURRENCY",candles:data,count:data.length,quality:{receivedRows:rows.length,acceptedRows:data.length,rejectedRows},fetchedAt:new Date().toISOString(),dataStatus:"provider-returned-validated",note:"Public exchange data. Coverage is limited to Binance spot-listed pairs; not a consolidated crypto market."};
}
async function quote(symbol){
  const pair=cryptoPair(symbol);if(!pair)throw fail("Not a Binance spot symbol.",404,"NO_MARKET_DATA");
  const url=new URL("/api/v3/ticker/24hr",BASE);url.searchParams.set("symbol",pair);
  const q=await getJson(url.toString(),8),price=Number(q.lastPrice),prev=Number(q.prevClosePrice);
  return {provider:"Binance Public Spot",providerId:"binance_public",symbol:pair,name:pair,exchange:"BINANCE",currency:pair.endsWith("USDT")?"USDT":null,datetime:new Date(Number(q.closeTime)||Date.now()).toISOString(),timestamp:Math.floor((Number(q.closeTime)||Date.now())/1000),price,open:Number(q.openPrice),high:Number(q.highPrice),low:Number(q.lowPrice),close:price,previousClose:prev,change:Number(q.priceChange),percentChange:Number(q.priceChangePercent),volume:Number(q.volume),marketState:"OPEN_24_7",fetchedAt:new Date().toISOString()};
}
async function search(query){
  const q=String(query||"").trim().toUpperCase();if(!q)return [];
  const url=new URL("/api/v3/exchangeInfo",BASE);url.searchParams.set("permissions","SPOT");
  const info=await getJson(url.toString(),600);
  return (info.symbols||[]).filter(x=>x.status==="TRADING"&&x.isSpotTradingAllowed&&(x.symbol.includes(q)||x.baseAsset===q||x.quoteAsset===q)).slice(0,12).map(x=>({symbol:x.symbol,name:x.baseAsset+" / "+x.quoteAsset,exchange:"BINANCE",micCode:"BINANCE",country:"GLOBAL",currency:x.quoteAsset,type:"CRYPTOCURRENCY",access:{level:"public",delay:"exchange-stream"}}));
}
module.exports={cryptoPair,candles,quote,search};
