"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const market = require("../lib/market-data");
const publicMarket = require("../lib/public-market");

test("FX normalization is restricted to the explicit supported pair list", () => {
  assert.equal(market.yahooSymbol("EURUSD"), "EURUSD=X");
  assert.equal(market.yahooSymbol("XAUUSD"), "XAUUSD=X");
  assert.equal(market.yahooSymbol("ABCDEF"), "ABCDEF");
  assert.equal(market.yahooSymbol("AAPL"), "AAPL");
});

test("Yahoo candle normalization rejects malformed OHLC rows and records quality", () => {
  const base = 1767225600;
  const result = market.normalizeCandles({
    meta: { symbol: "TEST" },
    timestamp: [base, base + 60, "bad"],
    indicators: { quote: [{ open: [10, 12, 4], high: [12, 11, 5], low: [9, 13, 3], close: [11, 12, 4], volume: [100, 200, 10] }] }
  }, "TEST", "1min");
  assert.equal(result.count, 1);
  assert.equal(result.quality.receivedRows, 3);
  assert.equal(result.quality.acceptedRows, 1);
  assert.equal(result.quality.rejectedRows, 2);
  assert.equal(result.candles[0].close, 11);
});

test("Yahoo candle normalization rejects duplicate timestamps", () => {
  const t = 1767225600;
  assert.throws(() => market.normalizeCandles({
    meta: { symbol: "TEST" },
    timestamp: [t, t],
    indicators: { quote: [{ open: [10, 10], high: [12, 12], low: [9, 9], close: [11, 11], volume: [1, 1] }] }
  }, "TEST", "1min"), error => error.code === "INVALID_CANDLE_SEQUENCE");
});

test("four-hour candles aggregate on UTC epoch boundaries", () => {
  const t = 1767225600; // 2026-01-01 00:00:00 UTC
  const result = market.normalizeCandles({
    meta: { symbol: "TEST" },
    timestamp: [t, t + 3600, t + 14400],
    indicators: { quote: [{ open: [10, 11, 12], high: [12, 13, 14], low: [9, 10, 11], close: [11, 12, 13], volume: [100, 200, 300] }] }
  }, "TEST", "4h");
  assert.equal(result.count, 2);
  assert.equal(result.candles[0].timestamp, t);
  assert.equal(result.candles[0].open, 10);
  assert.equal(result.candles[0].close, 12);
  assert.equal(result.candles[0].high, 13);
  assert.equal(result.candles[0].low, 9);
  assert.equal(result.candles[0].volume, 300);
  assert.equal(result.candles[1].timestamp, t + 14400);
});

test("quote normalization uses the provider market price and finite prior close", () => {
  const quote = market.normalizeQuote({
    meta: { symbol: "TEST", regularMarketPrice: 12, chartPreviousClose: 10, regularMarketTime: 1767225600 },
    timestamp: [1767225600],
    indicators: { quote: [{ open: [10], high: [13], low: [9], close: [11], volume: [50] }] }
  }, "TEST");
  assert.equal(quote.price, 12);
  assert.equal(quote.change, 2);
  assert.equal(quote.percentChange, 20);
});

test("quote normalization rejects missing or invalid market prices", () => {
  assert.throws(() => market.normalizeQuote({
    meta: { symbol: "EMPTY" },
    timestamp: [],
    indicators: { quote: [{}] }
  }, "EMPTY"), error => error.code === "INVALID_QUOTE");
});

test("crypto pair recognition is explicit and does not infer arbitrary tickers", () => {
  assert.equal(publicMarket.cryptoPair("BTCUSDT"), "BTCUSDT");
  assert.equal(publicMarket.cryptoPair("BTC/USDT"), "BTCUSDT");
  assert.equal(publicMarket.cryptoPair("BTC"), "BTCUSDT");
  assert.equal(publicMarket.cryptoPair("AAPL"), null);
  assert.equal(publicMarket.cryptoPair("ABCDEF"), null);
});

test("Binance candle adapter filters invalid OHLC rows and reports quality", async () => {
  const originalFetch = global.fetch;
  global.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => [
      [1767225600000, "10", "12", "9", "11", "100"],
      [1767229200000, "10", "9", "11", "10", "100"]
    ]
  });
  try {
    const result = await publicMarket.candles("QAONLYUSDT", "1h", 10);
    assert.equal(result.count, 1);
    assert.equal(result.quality.receivedRows, 2);
    assert.equal(result.quality.acceptedRows, 1);
    assert.equal(result.quality.rejectedRows, 1);
  } finally {
    global.fetch = originalFetch;
  }
});
