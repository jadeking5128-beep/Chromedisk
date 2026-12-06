"use strict";
const { searchSymbols, sendError } = require("../../lib/market-data");
module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=90, stale-while-revalidate=180");
  if (req.method !== "GET") { res.setHeader("Allow", "GET"); return res.status(405).json({ error: { code: "METHOD_NOT_ALLOWED", message: "Use GET." } }); }
  const query = String(req.query.q || "").trim();
  if (query.length < 1 || query.length > 64) return res.status(400).json({ error: { code: "INVALID_QUERY", message: "Search must contain 1–64 characters." } });
  try { const results = await searchSymbols(query); return res.status(200).json({ provider: "Yahoo Finance", results, count: results.length, fetchedAt: new Date().toISOString() }); }
  catch (error) { return sendError(res, error); }
};