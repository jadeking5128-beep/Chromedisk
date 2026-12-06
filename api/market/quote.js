"use strict";

const { request, validateSymbol, sendError } = require("../../lib/market-data");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=10, stale-while-revalidate=20");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: { code: "METHOD_NOT_ALLOWED", message: "Use GET." } });
  }
  try {
    const symbol = validateSymbol(req.query.symbol);
    const exchange = req.query.exchange ? String(req.query.exchange).trim().toUpperCase() : "";
    if (exchange && !/^[A-Z0-9 ._-]{2,24}$/.test(exchange)) return res.status(400).json({ error: { code: "INVALID_EXCHANGE", message: "Enter a valid exchange name." } });
    const payload = await request("/quote", { symbol, exchange: exchange || undefined, interval: "1day", timezone: "UTC" }, 10);
    const number = value => value === undefined || value === null || value === "" ? null : Number(value);
    return res.status(200).json({
      provider: "Twelve Data",
      symbol: payload.symbol || symbol,
      name: payload.name || payload.instrument_name || null,
      exchange: payload.exchange || null,
      currency: payload.currency || null,
      datetime: payload.datetime || null,
      timestamp: number(payload.timestamp),
      price: number(payload.close || payload.price),
      open: number(payload.open),
      high: number(payload.high),
      low: number(payload.low),
      close: number(payload.close),
      previousClose: number(payload.previous_close),
      change: number(payload.change),
      percentChange: number(payload.percent_change),
      volume: number(payload.volume),
      marketState: payload.is_market_open === true ? "open" : payload.is_market_open === false ? "closed" : "not-reported",
      fetchedAt: new Date().toISOString(),
      cache: payload.cache || "UNKNOWN"
    });
  } catch (error) {
    return sendError(res, error);
  }
};
