"use strict";

module.exports = function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: { code: "METHOD_NOT_ALLOWED", message: "Use GET." } });
  }
  const configured = Boolean(process.env.TWELVE_DATA_API_KEY);
  return res.status(200).json({
    provider: "Twelve Data",
    providerId: "twelve_data",
    configured,
    status: configured ? "configured" : "needs_api_key",
    message: configured
      ? "Provider credentials are present. Instrument access and feed entitlements are validated per request."
      : "Add TWELVE_DATA_API_KEY in Vercel → Project Settings → Environment Variables, then redeploy.",
    checkedAt: new Date().toISOString()
  });
};
