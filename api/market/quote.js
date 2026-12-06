"use strict";
const { validateSymbol, yahooChart, chartResult, normalizeQuote, sendError } = require("../../lib/market-data");
module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=15, stale-while-revalidate=30");
  if (req.method !== "GET") { res.setHeader("Allow", "GET"); return res.status(405).json({ error: { code: "METHOD_NOT_ALLOWED", message: "Use GET." } }); }
  try {
    const symbol = validateSymbol(req.query.symbol);
    const payload = await yahooChart(symbol, "1d", "5d", 15);
    return res.status(200).json(normalizeQuote(chartResult(payload), symbol));
  } catch (error) { return sendError(res, error); }
};