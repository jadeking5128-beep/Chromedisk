# Chromedisk

**Chromedisk** is a monochrome, browser-based educational workspace for exploring global market structure, liquidity concepts and price behaviour.

The project is designed for an international audience. It is not tied to one country's exchange calendar or currency conventions.

## Current experience

- **Market X-Ray** — a synthetic global overview with fictional index and asset series, plus a browser-local watchlist.
- **Structure Lab** — generated candlestick charts with toggleable study annotations and a save-to-journal action.
- **Liquidity Board** — chart-based reference concepts grouped by structure, session and imbalance.
- **Global Sessions** — local clocks for New York, London, Tokyo and Sydney, with simplified reference windows.
- **Study Journal** — private notes saved in the current browser using local storage.
- **Learning Centre** — concept explanations and short knowledge checks.
- **Replay Lab** — step-through, generated chart scenarios for pattern-recognition practice.
- **Early access** — local preview gate using the code configured in the front-end demo.
- **Release countdown** — target date: December 26, 2026, interpreted in the visitor's local timezone.

## Run locally

Open `index.html` in a browser, or serve the repository with any static web server:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.

## Data and safety boundaries

All market names, values, candles, chart overlays and replay scenarios in this build are **synthetic educational examples**. They are not live market data, forecasts, verified order-book liquidity, trade signals or investment recommendations.

Chromedisk does not provide brokerage services, real-money execution, personalised financial advice or trading-account connectivity.

The early-access code check is client-side and is only a demonstration gate. It is not secure authentication and must not protect private or confidential information. The journal is stored locally in the visitor's browser and is not synced to a server.

## Technology

- Semantic HTML
- CSS with responsive layouts and reduced-motion support
- Vanilla JavaScript
- SVG-based generated chart visuals
- Browser local storage for study notes

No external market-data provider or API key is required for the current simulated build.
