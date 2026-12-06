"use strict";

const BASE_URL = "https://api.twelvedata.com";
const cache = new Map();
const CACHE_LIMIT = 250;

function cacheGet(key) {
  const item = cache.get(key);
  if (!item || item.expiresAt <= Date.now()) {
    if (item) cache.delete(key);
    return null;
  }
  return item.value;
}

function cacheSet(key, value, ttlSeconds) {
  if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value);
  cache.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
}

function cleanError(message, fallback) {
  return String(message || fallback || "Market data request failed").slice(0, 220);
}

async function request(endpoint, params, ttlSeconds = 15) {
  const apiKey = process.env.TWELVE_DATA_API_KEY;
  if (!apiKey) {
    const error = new Error("Market data provider is not configured. Add TWELVE_DATA_API_KEY to the Vercel environment.");
    error.statusCode = 503;
    error.code = "PROVIDER_NOT_CONFIGURED";
    throw error;
  }

  const url = new URL(endpoint, BASE_URL);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value));
  });
  const cacheKey = url.pathname + "?" + url.searchParams.toString();
  const cached = cacheGet(cacheKey);
  if (cached) return { ...cached, cache: "HIT" };

  let response;
  try {
    response = await fetch(url, {
      headers: { Authorization: "apikey " + apiKey, Accept: "application/json" },
      signal: AbortSignal.timeout(10000)
    });
  } catch (cause) {
    const error = new Error("Market data provider could not be reached.");
    error.statusCode = 502;
    error.code = "UPSTREAM_UNAVAILABLE";
    throw error;
  }

  let payload;
  try { payload = await response.json(); }
  catch {
    const error = new Error("Market data provider returned an unreadable response.");
    error.statusCode = 502;
    error.code = "UPSTREAM_INVALID_RESPONSE";
    throw error;
  }

  if (!response.ok || payload.status === "error" || payload.code) {
    const statusCode = response.status === 429 || payload.code === 429 ? 429 :
      response.status === 401 || response.status === 403 ? 502 :
      response.status >= 500 ? 502 : 400;
    const error = new Error(cleanError(payload.message, "Market data provider rejected the request."));
    error.statusCode = statusCode;
    error.code = statusCode === 429 ? "PROVIDER_RATE_LIMIT" : "PROVIDER_REQUEST_FAILED";
    throw error;
  }

  cacheSet(cacheKey, payload, ttlSeconds);
  return { ...payload, cache: "MISS" };
}

function validateSymbol(value) {
  const symbol = String(value || "").trim().toUpperCase();
  if (!symbol || symbol.length > 32 || !/^[A-Z0-9._:/-]+$/.test(symbol)) {
    const error = new Error("Enter a valid instrument symbol.");
    error.statusCode = 400;
    error.code = "INVALID_SYMBOL";
    throw error;
  }
  return symbol;
}

function sendError(res, error) {
  const status = Number(error.statusCode) || 500;
  res.status(status).json({
    error: {
      code: error.code || "INTERNAL_ERROR",
      message: status >= 500 && !error.code ? "The market data service is temporarily unavailable." : error.message
    },
    source: "twelve_data",
    timestamp: new Date().toISOString()
  });
}

module.exports = { request, validateSymbol, sendError };
