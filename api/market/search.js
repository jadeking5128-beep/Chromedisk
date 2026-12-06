"use strict";
const { searchSymbols, sendError } = require("../../lib/market-data");
const publicMarket = require("../../lib/public-market");
const aliases = [
  ["XAUUSD=X","Gold Spot / U.S. Dollar","FOREX"],["XAGUSD=X","Silver Spot / U.S. Dollar","FOREX"],
  ["EURUSD=X","Euro / U.S. Dollar","FOREX"],["GBPUSD=X","British Pound / U.S. Dollar","FOREX"],
  ["USDJPY=X","U.S. Dollar / Japanese Yen","FOREX"],["AUDUSD=X","Australian Dollar / U.S. Dollar","FOREX"],
  ["USDCAD=X","U.S. Dollar / Canadian Dollar","FOREX"],["USDCHF=X","U.S. Dollar / Swiss Franc","FOREX"],
  ["NZDUSD=X","New Zealand Dollar / U.S. Dollar","FOREX"],["GC=F","Gold Futures","COMMODITY"],
  ["SI=F","Silver Futures","COMMODITY"],["CL=F","WTI Crude Oil Futures","COMMODITY"],["NG=F","Natural Gas Futures","COMMODITY"]
];
module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=90, stale-while-revalidate=180");
  if (req.method !== "GET") { res.setHeader("Allow", "GET"); return res.status(405).json({ error: { code: "METHOD_NOT_ALLOWED", message: "Use GET." } }); }
  const query = String(req.query.q || "").trim();
  if (query.length < 1 || query.length > 64) return res.status(400).json({ error: { code: "INVALID_QUERY", message: "Search must contain 1–64 characters." } });
  try { const [primary, crypto] = await Promise.allSettled([searchSymbols(query), publicMarket.search(query)]); const results = []; for (const item of (primary.status === "fulfilled" ? primary.value : [])) results.push(item); for (const item of (crypto.status === "fulfilled" ? crypto.value : [])) if (!results.some(x => x.symbol === item.symbol && x.exchange === item.exchange)) results.push(item); for (const [symbol,name,exchange] of aliases) if ((symbol+" "+name).toUpperCase().includes(query.toUpperCase()) && !results.some(x => x.symbol === symbol)) results.push({symbol,name,exchange,micCode:exchange,country:"GLOBAL",currency:"USD",type:exchange==="FOREX"?"CURRENCY":"FUTURE",access:{level:"public",delay:"source-dependent"}}); return res.status(200).json({ provider: "Multi-source public catalogue", results: results.slice(0, 20), count: Math.min(results.length, 20), fetchedAt: new Date().toISOString(), sources: ["Yahoo Finance", "Binance Public Spot"] }); }
  catch (error) { return sendError(res, error); }
};