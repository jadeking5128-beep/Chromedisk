"use strict";
module.exports = function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") { res.setHeader("Allow", "GET"); return res.status(405).json({ error: { code: "METHOD_NOT_ALLOWED", message: "Use GET." } }); }
  return res.status(200).json({ provider: "Yahoo Finance", providerId: "yahoo_finance", configured: true,
    status: "public_feed", fallbacks: ["Stooq historical candles"],
    message: "No API key is required. Public-feed availability, delay and coverage vary by instrument and source.",
    checkedAt: new Date().toISOString() });
};