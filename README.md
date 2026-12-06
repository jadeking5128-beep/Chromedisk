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

## Phase 2 — Market chart workspace

- Provider-searched watchlist with one focused chart at a time.
- Independent instrument selection and nine supported timeframes.
- Candlesticks, volume, crosshair, OHLCV inspection and SMA 20/50.
- Automatic candle and quote refresh: 15 seconds for 1-minute, 30 seconds for 5-minute, and 60 seconds for longer intervals; the public provider may update less frequently.
- Pause/resume updates, manual refresh and browser-local watchlist persistence.

## Phase 6 — Advanced charting and quantitative research

- Candlestick, Heikin-Ashi and line chart modes.
- EMA 9/21/200, Bollinger Bands and session-reset VWAP overlays.
- RSI 14, MACD 12/26/9 and ATR 14 analysis panels.
- Horizontal price levels and trendlines, saved locally by instrument and timeframe.
- Local price alerts, checked while the chart workspace is open.
- Global provider snapshot scanner, ranked by absolute percentage move.
- Historical candle replay with step, play/pause, reset and live-end controls; indicators and volume follow the replay cursor without exposing later candles.
- Educational EMA 9/21 long-only historical backtest using next-candle execution and a 0.05% fee per side assumption.

Indicators, alerts, drawings and backtests use the candle history currently returned by the public data provider. They do not constitute trade recommendations or exchange-grade live data. Backtests exclude slippage, market impact, taxes and financing costs.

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

## Quality checks

Run the built-in Node.js test suite with `node --test tests/*.test.js`. The tests cover symbol normalization, provider candle validation, UTC 4-hour aggregation and crypto-pair recognition. GitHub Actions also checks JavaScript syntax for the frontend, API handlers and shared modules.

The public-feed status endpoint only reports configured source routes; it does not prove that a particular instrument is currently available or real-time. Each symbol and interval must be verified from its own provider response. The release countdown targets 26 December 2026 (UTC).

## Run locally

Use Node.js 20 or newer and run `npx vercel dev`. No market-data API key is required.

## Data integrity and security

- No synthetic quote or candle fallback.
- Public market feeds are labelled as source-dependent and may be delayed.
- No brokerage connectivity, order execution, personalized advice or trade signals.
- The early-access code is client-side demonstration logic, not secure authentication.
- The Study Journal and watchlist are browser-local.


## Runtime and API efficiency

- Shared in-flight request coalescing prevents duplicate Yahoo chart fetches for the same URL within a warm serverless instance.
- The in-memory provider cache uses bounded least-recently-used eviction and a 10-second upstream timeout.
- Chart moving averages use rolling sums rather than repeatedly slicing and reducing candle windows.
- Resize work is animation-frame coalesced; Lightweight Charts uses its own element-level ResizeObserver.
- JavaScript bundles are deferred so HTML parsing can complete before app code executes; the chart library is loaded before chart modules.
