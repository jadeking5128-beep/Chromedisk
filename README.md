# Chromedisk

**Chromedisk** is a monochrome, browser-based educational workspace for researching global markets, price structure and liquidity concepts.

The product separates provider-sourced market data from educational examples. It does not execute trades, connect brokerage accounts or provide personalized investment recommendations.

## Phase 1 — Real Data Foundation

Phase 1 adds a server-side Twelve Data adapter and a normalized market-data contract.

- **Instrument search** — provider-backed symbol and company search, including exchange, country and provider-plan access metadata.
- **Quotes** — normalized latest quote fields, market-state metadata where supplied, and retrieval timestamps.
- **Historical OHLCV** — normalized Unix timestamps, open, high, low, close and volume records, with exchange-aware requests.
- **Server-side credentials** — the provider key is read only by Vercel Functions and is never exposed to browser JavaScript.
- **Caching** — short-lived in-memory response caching plus Vercel CDN cache headers.
- **Validation** — allow-listed intervals, symbol validation, bounded history requests and OHLC sanity checks.
- **Failure handling** — explicit provider-not-configured, rate-limit, invalid-symbol and upstream-error responses. Missing data is never replaced with generated prices.

### Configure the provider

1. Create a Twelve Data API key in your provider account.
2. In Vercel, open the Chromedisk project → **Settings → Environment Variables**.
3. Add TWELVE_DATA_API_KEY and set its value to your key for Preview and Production.
4. Redeploy the project so the server functions receive the new environment variable.

For local development, copy .env.example to .env.local and add your key. Never commit the real key.

### API routes

| Route | Purpose |
|---|---|
| GET /api/market/status | Check whether the server has a configured provider key |
| GET /api/market/search?q=AAPL | Search symbols and instruments |
| GET /api/market/quote?symbol=AAPL | Retrieve a normalized quote |
| GET /api/market/candles?symbol=AAPL&interval=1day&outputsize=100 | Retrieve historical OHLCV |

Supported intervals: 1min, 5min, 15min, 30min, 1h, 4h, 1day, 1week, 1month.

The provider's coverage, real-time/delayed status, available history and API quotas depend on the instrument, exchange and subscription. Chromedisk reports the provider response and does not claim that every instrument is real-time. The app currently uses Twelve Data as its Phase 1 provider adapter; the adapter boundary is designed to allow additional providers later.

## Current experience

- **Market X-Ray** — instrument search, quote snapshot and recent historical OHLCV.
- **Structure Lab** — normalized historical OHLCV inspection. Interactive chart rendering is Phase 2.
- **Liquidity Board** — educational chart-reference concepts; not actual order-book depth.
- **Global Sessions** — world clocks and simplified reference windows.
- **Study Journal** — notes stored locally in the current browser.
- **Learning Centre** — market-structure definitions and short knowledge checks.
- **Replay Lab** — generated educational scenarios, kept separate from provider-sourced market data.
- **Early access** — local preview gate using the demonstration code configured in the front-end.

## Run locally

Use Node.js 20 or newer so the Vercel Node functions and built-in fetch APIs are available.

    cp .env.example .env.local
    # Add your TWELVE_DATA_API_KEY to .env.local
    npx vercel dev

The static HTML/CSS/JS frontend can still be previewed with a basic static server, but the /api/market/* endpoints require the Vercel Functions runtime.

## Data integrity and security boundaries

- No synthetic quote, candle or price value is used as a fallback for missing provider data.
- The Replay Lab remains explicitly generated and educational.
- Chart-defined liquidity concepts are not verified order-book liquidity.
- Provider entitlements and exchange licensing determine what data may be displayed and whether it is real-time or delayed.
- The early-access code is client-side demonstration logic, not secure authentication.
- The Study Journal and watchlist are browser-local and are not synced to a server.
- No brokerage connectivity, order execution, personalized advice or trade signals are provided.

## Technology

- Semantic HTML, responsive CSS and vanilla JavaScript
- Vercel Node.js Functions
- Twelve Data REST API
- Server-side API-key handling
- Normalized JSON market-data responses
- Short-lived server cache and CDN cache headers
