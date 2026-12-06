"use strict";
const { searchSymbols, sendError } = require("../../lib/market-data");
const publicMarket = require("../../lib/public-market");
module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=90, stale-while-revalidate=180");
  if (req.method !== "GET") { res.setHeader("Allow", "GET"); return res.status(405).json({ error: { code: "METHOD_NOT_ALLOWED", message: "Use GET." } }); }
  const query = String(req.query.q || "").trim();
  if (query.length < 1 || query.length > 64) return res.status(400).json({ error: { code: "INVALID_QUERY", message: "Search must contain 1–64 characters." } });
  try { const [primary, crypto] = await Promise.allSettled([searchSymbols(query), publicMarket.search(query)]); const results = []; for (const item of (primary.status === "fulfilled" ? primary.value : [])) results.push(item); for (const item of (crypto.status === "fulfilled" ? crypto.value : [])) if (!results.some(x => x.symbol === item.symbol && x.exchange === item.exchange)) results.push(item); return res.status(200).json({ provider: "Multi-source public catalogue", results: results.slice(0, 20), count: Math.min(results.length, 20), fetchedAt: new Date().toISOString(), sources: ["Yahoo Finance", "Binance Public Spot"] }); }
  catch (error) { return sendError(res, error); }
};