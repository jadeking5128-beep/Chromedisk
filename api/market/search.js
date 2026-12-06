"use strict";

const { request, sendError } = require("../../lib/market-data");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=120");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: { code: "METHOD_NOT_ALLOWED", message: "Use GET." } });
  }
  const query = String(req.query.q || "").trim();
  if (query.length < 1 || query.length > 64) {
    return res.status(400).json({ error: { code: "INVALID_QUERY", message: "Search must contain 1–64 characters." } });
  }
  try {
    const payload = await request("/symbol_search", { symbol: query, outputsize: 12, show_plan: true }, 60);
    const results = (Array.isArray(payload.data) ? payload.data : []).map(item => ({
      symbol: item.symbol || "",
      name: item.instrument_name || item.name || "",
      exchange: item.exchange || "",
      micCode: item.mic_code || "",
      country: item.country || "",
      currency: item.currency || "",
      type: item.instrument_type || "",
      access: item.access || null
    }));
    return res.status(200).json({
      provider: "Twelve Data",
      results,
      count: results.length,
      fetchedAt: new Date().toISOString(),
      cache: payload.cache || "UNKNOWN"
    });
  } catch (error) {
    return sendError(res, error);
  }
};
