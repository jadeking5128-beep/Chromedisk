"use strict";

const { request, validateSymbol, sendError } = require("../../lib/market-data");

const INTERVALS = new Set(["1min", "5min", "15min", "30min", "1h", "4h", "1day", "1week", "1month"]);

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=30, stale-while-revalidate=60");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: { code: "METHOD_NOT_ALLOWED", message: "Use GET." } });
  }
  try {
    const symbol = validateSymbol(req.query.symbol);
    const exchange = req.query.exchange ? String(req.query.exchange).trim().toUpperCase() : "";
    if (exchange && !/^[A-Z0-9 ._-]{2,24}$/.test(exchange)) return res.status(400).json({ error: { code: "INVALID_EXCHANGE", message: "Enter a valid exchange name." } });
    const interval = String(req.query.interval || "1day");
    if (!INTERVALS.has(interval)) {
      return res.status(400).json({ error: { code: "INVALID_INTERVAL", message: "Unsupported candle interval." } });
    }
    const requested = Number.parseInt(req.query.outputsize || "100", 10);
    const outputsize = Number.isFinite(requested) ? Math.max(1, Math.min(500, requested)) : 100;
    const payload = await request("/time_series", {
      symbol, exchange: exchange || undefined, interval, outputsize, order: "asc", timezone: "UTC", format: "JSON"
    }, interval === "1min" || interval === "5min" ? 10 : 30);

    const values = Array.isArray(payload.values) ? payload.values : [];
    const candles = values.map(row => ({
      time: row.datetime || null,
      timestamp: row.timestamp ? Number(row.timestamp) : (row.datetime ? Math.floor(Date.parse(row.datetime.replace(" ", "T") + (row.datetime.includes("T") ? "" : "Z")) / 1000) : null),
      open: Number(row.open),
      high: Number(row.high),
      low: Number(row.low),
      close: Number(row.close),
      volume: row.volume === undefined || row.volume === null || row.volume === "" ? null : Number(row.volume)
    })).filter(row =>
      row.time && [row.open, row.high, row.low, row.close].every(Number.isFinite) &&
      row.high >= Math.max(row.open, row.close, row.low) &&
      row.low <= Math.min(row.open, row.close, row.high)
    );

    return res.status(200).json({
      provider: "Twelve Data",
      symbol: payload.meta && payload.meta.symbol || symbol,
      interval,
      timezone: "UTC",
      exchange: payload.meta && payload.meta.exchange || null,
      currency: payload.meta && payload.meta.currency || null,
      instrumentType: payload.meta && payload.meta.type || null,
      candles,
      count: candles.length,
      fetchedAt: new Date().toISOString(),
      cache: payload.cache || "UNKNOWN",
      dataStatus: "provider-returned",
      note: "Availability, delay and history depend on the provider plan and instrument entitlement."
    });
  } catch (error) {
    return sendError(res, error);
  }
};
