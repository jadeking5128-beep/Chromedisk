"use strict";
module.exports = function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") { res.setHeader("Allow", "GET"); return res.status(405).json({ error: { code: "METHOD_NOT_ALLOWED", message: "Use GET." } }); }
  return res.status(200).json({ provider: "Multi-source public feeds", providerId: "public_multi_source", configured: true,
    status: "public_feed", sources: ["Binance Public Spot", "Yahoo Finance public chart feed", "Stooq historical CSV"],
    coverage: { crypto: "Binance spot-listed pairs", forexAndMetals: "Yahoo Finance symbol coverage; delayed or unavailable for some instruments", equities: "Yahoo Finance with Stooq daily/weekly/monthly fallback" },
    message: "No API key or subscription is configured. Public-feed coverage, delay, rate limits and redistribution rights vary by provider and instrument.",
    checkedAt: new Date().toISOString() });
};