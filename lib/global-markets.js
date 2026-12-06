"use strict";
const { yahooChart, chartResult, normalizeQuote } = require("./market-data");

const UNIVERSE = [
  {symbol:"^GSPC",name:"S&P 500",category:"EQUITY INDICES",region:"UNITED STATES"},
  {symbol:"^DJI",name:"Dow Jones Industrial Average",category:"EQUITY INDICES",region:"UNITED STATES"},
  {symbol:"^IXIC",name:"NASDAQ Composite",category:"EQUITY INDICES",region:"UNITED STATES"},
  {symbol:"^FTSE",name:"FTSE 100",category:"EQUITY INDICES",region:"UNITED KINGDOM"},
  {symbol:"^GDAXI",name:"DAX",category:"EQUITY INDICES",region:"GERMANY"},
  {symbol:"^N225",name:"Nikkei 225",category:"EQUITY INDICES",region:"JAPAN"},
  {symbol:"EURUSD=X",name:"EUR / USD",category:"FOREX",region:"GLOBAL"},
  {symbol:"GBPUSD=X",name:"GBP / USD",category:"FOREX",region:"GLOBAL"},
  {symbol:"USDJPY=X",name:"USD / JPY",category:"FOREX",region:"GLOBAL"},
  {symbol:"USDINR=X",name:"USD / INR",category:"FOREX",region:"GLOBAL"},
  {symbol:"BTC-USD",name:"Bitcoin / USD",category:"DIGITAL ASSETS",region:"GLOBAL"},
  {symbol:"ETH-USD",name:"Ethereum / USD",category:"DIGITAL ASSETS",region:"GLOBAL"},
  {symbol:"GC=F",name:"Gold Futures",category:"COMMODITIES",region:"GLOBAL"},
  {symbol:"SI=F",name:"Silver Futures",category:"COMMODITIES",region:"GLOBAL"},
  {symbol:"CL=F",name:"WTI Crude Oil Futures",category:"COMMODITIES",region:"GLOBAL"},
  {symbol:"BZ=F",name:"Brent Crude Oil Futures",category:"COMMODITIES",region:"GLOBAL"}
];

async function mapLimit(items, limit, worker) {
  const results = new Array(items.length);
  let cursor = 0;
  async function run() {
    while (cursor < items.length) {
      const index = cursor++;
      try { results[index] = await worker(items[index]); }
      catch (error) { results[index] = {symbol:items[index].symbol,name:items[index].name,category:items[index].category,region:items[index].region,error:{code:error.code||"SOURCE_UNAVAILABLE",message:error.message||"Source unavailable"}}; }
    }
  }
  await Promise.all(Array.from({length:Math.min(limit,items.length)},run));
  return results;
}

async function getGlobalSnapshot(category) {
  const selected = category && category !== "ALL" ? UNIVERSE.filter(x=>x.category===category) : UNIVERSE;
  const results = await mapLimit(selected,4,async item => {
    const payload = await yahooChart(item.symbol,"1d","5d",30);
    const quote = normalizeQuote(chartResult(payload),item.symbol);
    return {...item,...quote,sourceStatus:"provider-response"};
  });
  const available = results.filter(x=>!x.error).length;
  return {
    provider:"Yahoo Finance public chart endpoint",
    providerType:"unofficial-public-source",
    category:category||"ALL",
    count:results.length,
    available,
    unavailable:results.length-available,
    fetchedAt:new Date().toISOString(),
    dataStatus:"provider-sourced; delay and coverage vary",
    note:"Indicative public data only. Quotes may be delayed, incomplete or unavailable. Not an exchange-certified real-time feed.",
    markets:results
  };
}
module.exports={getGlobalSnapshot,UNIVERSE};
