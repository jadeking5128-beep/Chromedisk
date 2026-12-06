# Chromedisk

**Chromedisk** is a monochrome, browser-based educational workspace for researching global markets, price structure and liquidity concepts. The website keeps its own visual identity: pure black/white surfaces, chrome-inspired details, restrained motion and a multi-market workspace.

## Public market-data architecture

Chromedisk uses a provider-adapter architecture inspired by OpenTerminal. OpenTerminal is a reference for provider isolation, normalized responses, caching and fallback handling; its dashboard UI and application stack are not imported.

- **Primary source:** Yahoo Finance public chart and symbol-search endpoints.
- **Historical fallback:** Stooq CSV for daily, weekly and monthly candles when the primary chart source fails.
- **No API key:** these public endpoints do not require a Twelve Data key.
- **Normalized contract:** symbol search, quotes and OHLCV candles are normalized by Chromedisk server functions.
- **Caching:** short-lived in-memory cache plus Vercel CDN cache headers.
- **Failure handling:** explicit source errors; no synthetic market prices are substituted.

### Source limitations

These are public, unofficial market-data endpoints, not a guaranteed licensed real-time feed. Data can be delayed, incomplete, unavailable for some symbols or subject to provider terms. Stooq is used only as a historical fallback for supported intervals. The 4-hour interval is aggregated from hourly candles and is limited by the hourly history returned by the primary source. Exchange identifiers are descriptive search metadata; the provider-native ticker is used for quote/history requests.

## API routes

| Route | Purpose |
|---|---|
| GET /api/market/status | Report active public providers; no secret required |
| GET /api/market/search?q=AAPL | Search public instrument metadata |
| GET /api/market/quote?symbol=AAPL | Retrieve the latest available quote snapshot |
| GET /api/market/candles?symbol=AAPL&interval=1day&outputsize=100 | Retrieve normalized OHLCV |
| GET /api/market/global?category=ALL | Aggregate cross-asset market snapshots |

Supported candle intervals: 1min, 5min, 15min, 30min, 1h, 4h, 1day, 1week, 1month. Provider coverage and intraday history vary.

## Phase 2 — Multi-market chart workspace

- Up to eight provider-searched instruments visible at once.
- Independent quote requests and per-card timeframes.
- Candlesticks and volume derived from returned OHLCV.
- Crosshair and OHLCV inspection tooltip.
- SMA 20 and SMA 50 calculated from returned closes.
- Manual per-card and grid refresh; quotes refresh every 90 seconds.
- Browser-local market grid persistence.

## Phase 3 — Global market infrastructure

- Global Markets workspace covering equity indices, FX pairs, digital assets and commodity futures.
- Cross-asset quote snapshot with source timestamp, region, provider status and partial-failure handling.
- Bounded concurrency to reduce upstream request bursts.
- Per-category filtering, local text filtering and manual refresh.
- Two-minute refresh while the Global Markets view is active.
- Server-side aggregation and CDN cache headers; no provider credentials are exposed to the browser.

The curated symbol universe is a starting coverage set, not a complete directory of every global exchange or instrument. Public Yahoo Finance endpoints are unofficial and not an exchange-certified real-time feed. Some symbols may fail, return delayed data or have incomplete fields.

## Current experience

Market X-Ray, Structure Lab, Global Markets, Liquidity Board, Global Sessions, Study Journal, Learning Centre and Replay Lab. Replay Lab scenarios are synthetic educational examples and are kept separate from provider-sourced data. Chart-based liquidity concepts are not actual order-book depth.

## Run locally

Use Node.js 20 or newer and run `npx vercel dev`. No market-data API key is required.

## Data integrity and security

- No synthetic quote or candle fallback.
- Public market feeds are labelled as source-dependent and may be delayed.
- No brokerage connectivity, order execution, personalized advice or trade signals.
- The early-access code is client-side demonstration logic, not secure authentication.
- The Study Journal and watchlist are browser-local.
