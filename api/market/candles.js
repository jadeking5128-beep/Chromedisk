"use strict";
const { validateSymbol, getCandles, sendError } = require("../../lib/market-data");
const INTERVALS = new Set(["1min","5min","15min","30min","1h","4h","1day","1week","1month"]);
module.exports = async function handler(req, res) {
  const requestedInterval = String(req.query.interval || "1day");
  res.setHeader("Cache-Control", requestedInterval === "1min" ? "s-maxage=5, stale-while-revalidate=5" : requestedInterval === "5min" ? "s-maxage=10, stale-while-revalidate=10" : "s-maxage=20, stale-while-revalidate=30");
  if (req.method !== "GET") { res.setHeader("Allow", "GET"); return res.status(405).json({ error: { code: "METHOD_NOT_ALLOWED", message: "Use GET." } }); }
  try {
    const symbol = validateSymbol(req.query.symbol), interval = String(req.query.interval || "1day");
    if (!INTERVALS.has(interval)) return res.status(400).json({ error: { code: "INVALID_INTERVAL", message: "Unsupported candle interval." } });
    const requested = Number.parseInt(req.query.outputsize || "100", 10);
    const outputsize = Number.isFinite(requested) ? Math.max(1, Math.min(500, requested)) : 100;
    return res.status(200).json(await getCandles(symbol, interval, outputsize));
  } catch (error) { return sendError(res, error); }
};