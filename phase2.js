(() => {
  "use strict";
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));
  const STORE = "chromedisk-multiview-v2";
  const DEFAULTS = [
    { symbol: "AAPL", exchange: "NASDAQ", name: "Apple Inc." },
    { symbol: "MSFT", exchange: "NASDAQ", name: "Microsoft Corporation" },
    { symbol: "NVDA", exchange: "NASDAQ", name: "NVIDIA Corporation" }
  ];
  const frames = [["1min","1M"],["5min","5M"],["15min","15M"],["30min","30M"],["1h","1H"],["4h","4H"],["1day","1D"],["1week","1W"],["1month","1MO"]];
  let activeMarketKey = (() => { try { return localStorage.getItem("chromedisk-active-market-v1") || ""; } catch (_) { return ""; } })();
  const cards = new Map();
  const dataCache = new Map();
  const tvCharts = new Map();
  let markets = readMarkets();
  let searchTimer = null;
  let quoteTimer = null;
  let autoRefreshEnabled = true;
  const searchRequests = new Map();
  let observer = null;
  let activeStructure = { symbol: "AAPL", exchange: "NASDAQ", name: "Apple Inc." };

  function readMarkets() {
    try {
      const value = JSON.parse(localStorage.getItem(STORE) || "null");
      if (Array.isArray(value) && value.length) return value.slice(0, 8);
    } catch (_) {}
    return DEFAULTS.map(x => ({ ...x }));
  }
  function persist() {
    localStorage.setItem(STORE, JSON.stringify(markets.slice(0, 8)));
  }
  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, c => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[c]);
  }
  function keyOf(item) {
    return item.symbol.toUpperCase() + "|" + (item.exchange || "").toUpperCase();
  }
  async function api(path) {
    const response = await fetch(path, { headers: { Accept: "application/json" } });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(body.error?.message || "Market data request failed.");
      error.code = body.error?.code || "REQUEST_FAILED";
      throw error;
    }
    return body;
  }
  function message(error) {
    if (error.code === "PROVIDER_RATE_LIMIT") return "The public data source is rate-limiting requests. Wait before refreshing.";
    if (error.code === "NO_MARKET_DATA") return "No historical data is currently available for this instrument.";
    if (error.code === "UPSTREAM_UNAVAILABLE") return "The public data source is temporarily unavailable.";
    return error.message || "Market data is temporarily unavailable.";
  }
  function number(value, digits = 2) {
    if (value === null || value === undefined || value === "" || !Number.isFinite(Number(value))) return "—";
    return Number(value).toLocaleString(undefined, { maximumFractionDigits: digits });
  }
  function pct(value) {
    if (value === null || value === undefined || !Number.isFinite(Number(value))) return "—";
    return (Number(value) > 0 ? "+" : "") + number(value, 2) + "%";
  }
  function requestUrl(path, item, interval) {
    return path + "?symbol=" + encodeURIComponent(item.symbol) +
      (item.exchange ? "&exchange=" + encodeURIComponent(item.exchange) : "") +
      (interval ? "&interval=" + encodeURIComponent(interval) + "&outputsize=350" : "");
  }
  function statusSidebar(connected, text) {
    const box = $(".simulation-note");
    if (!box) return;
    const dot = $(".status-dot", box);
    if (dot) dot.classList.toggle("cd-connected", !!connected);
    const title = $("b", box);
    const sub = $("small", box);
    if (title) title.textContent = connected ? "PUBLIC DATA CONNECTED" : "MARKET DATA STATUS";
    if (sub) sub.textContent = text || (connected ? "Public provider responding" : "Checking provider");
  }
  async function verifyStatus() {
    try {
      const status = await api("/api/market/status");
      const available = !!(status.configured || status.status === "public_feed" || status.provider);
      statusSidebar(false, available ? "Public sources configured; live availability is checked per instrument" : "Public status endpoint unavailable");
      return status;
    } catch (error) {
      statusSidebar(false, "Status check unavailable");
      return null;
    }
  }
  function workspaceHead(structure) {
    return '<div class="cd-workspace-head"><div><div class="eyebrow">' +
      (structure ? "02 / REAL CHART ENGINE" : "01 / SINGLE-CHART TERMINAL") +
      '</div><h2>' + (structure ? "Structure Lab." : "Market workspace.") +
      '</h2><p>' + (structure
        ? "Inspect provider-sourced candles with independent timeframes, volume and moving averages."
        : "Inspect one instrument at a time in a full-width chart. Switch symbols from your watchlist or search the global catalogue.") +
      '</p></div><div class="cd-workspace-actions"><span class="cd-feed-state" id="cdFeedState"><i></i> CHECKING PROVIDER</span><button class="cd-live-toggle" id="cdToggleLive" type="button" aria-pressed="true">Ⅱ PAUSE UPDATES</button><button class="cd-refresh-all" id="cdRefreshAll">↻ REFRESH CHART</button></div></div>';
  }
  function searchMarkup(id) {
    return '<section class="panel cd-search-panel"><form class="cd-search-form" id="' + id + '">' +
      '<label for="' + id + 'Input">ADD A GLOBAL INSTRUMENT</label>' +
      '<div><input id="' + id + 'Input" type="search" maxlength="64" autocomplete="off" placeholder="Search ticker or company — e.g. Apple, SAP, EUR/USD">' +
      '<button type="submit">SEARCH ↗</button></div></form><div class="cd-search-results" id="' + id + 'Results"></div></section>';
  }
  function cardMarkup(item, index, structure) {
    const key = keyOf(item);
    const encoded = encodeURIComponent(key);
    const timeframe = item.interval || "1day";
    return '<article class="cd-market-card" data-card="' + esc(encoded) + '">' +
      '<div class="cd-card-top"><div><span class="cd-card-index">' + String(index + 1).padStart(2, "0") +
      ' / ' + esc(item.exchange || "PROVIDER ROUTED") + '</span><h3>' + esc(item.symbol) +
      '</h3><small>' + esc(item.name || "Provider instrument") + '</small></div>' +
      '<div class="cd-card-actions"><button data-card-refresh="' + esc(encoded) + '" title="Refresh this market">↻</button>' +
      (structure ? "" : '<button data-card-remove="' + esc(encoded) + '" title="Remove market">×</button>') +
      '</div></div><div class="cd-quote-row"><div class="cd-price" data-price>—</div><div class="cd-change" data-change>WAITING FOR PROVIDER</div></div>' +
      '<div class="cd-quote-meta"><span>AS OF <b data-asof>—</b></span><span>MARKET <b data-market-state>—</b></span><span>VOLUME <b data-volume>—</b></span></div>' +
      '<div class="cd-chart-controls"><div class="cd-frames" role="group" aria-label="Chart timeframe">' + frames.map(([value, label]) =>
        '<button type="button" data-card-frame="' + value + '" aria-pressed="' + (timeframe === value ? "true" : "false") + '" class="' + (timeframe === value ? "selected" : "") + '">' + label + '</button>'
      ).join("") + '</div><div class="cd-indicators"><label><input type="checkbox" data-sma="20" checked> SMA 20</label><label><input type="checkbox" data-sma="50"> SMA 50</label><span class="cd-live-state"> ' + (timeframe === "1min" ? "1M · LIVE POLL" : timeframe.toUpperCase() + " · AUTO") + '</span></div></div>' +
      '<div class="cd-chart-wrap"><div class="cd-tv-chart" role="img" aria-label="' + esc(item.symbol) + ' provider candlestick chart"></div><canvas class="cd-chart" hidden></canvas><div class="cd-chart-loading" aria-hidden="true"><span>UPDATING MARKET DATA</span></div><div class="cd-chart-tooltip" hidden></div></div>' +
      '<div class="cd-chart-legend"><span><i class="cd-up"></i> UP CLOSE</span><span><i class="cd-down"></i> DOWN CLOSE</span><span>VOLUME / SMA OVERLAYS</span></div>' +
      '<div class="cd-chart-foot"><span data-chart-info>LOADING HISTORICAL OHLCV…</span><span data-source>PUBLIC FEED</span></div>' +
      '<div class="cd-card-error" data-error hidden></div></article>';
  }
  function renderWorkspace(root, structure) {
    for (const chart of tvCharts.values()) { try { chart.observer?.disconnect(); chart.chart.remove(); } catch (_) {} }
    tvCharts.clear();
    cards.clear();
    if (!structure && !markets.some(x => keyOf(x) === activeMarketKey)) activeMarketKey = keyOf(markets[0]);
    const selected = structure ? [{ ...activeStructure, interval: activeStructure.interval || "1day" }] : [markets.find(x => keyOf(x) === activeMarketKey) || markets[0]];
    root.innerHTML = workspaceHead(structure) +
      (structure ? searchMarkup("cdStructureSearch") : searchMarkup("cdMarketSearch")) +
      (structure ? "" : '<div class="cd-watchlist-strip"><span>WATCHLIST</span>' + markets.map(item => '<button type="button" data-select-market="' + esc(encodeURIComponent(keyOf(item))) + '" class="' + (keyOf(item) === activeMarketKey ? "selected" : "") + '"><b>' + esc(item.symbol) + '</b><small>' + esc(item.exchange || "PUBLIC") + '</small></button>').join("") + '</div>') +
      '<div class="cd-market-grid ' + "single" + '" id="cdMarketGrid">' +
      selected.map((item, index) => cardMarkup(item, index, structure)).join("") + '</div>' +
      '<div class="cd-workspace-foot"><span>DATA SOURCE: PUBLIC PROVIDERS · SERVER-SIDE API</span><span>NO GENERATED PRICES · COVERAGE VARIES BY INSTRUMENT</span></div>';
    selected.forEach((item, index) => {
      const key = keyOf(item);
      const encodedKey = encodeURIComponent(key);
      const node = Array.from(root.querySelectorAll("[data-card]")).find(element => element.dataset.card === encodedKey);
      if (!node) return;
      const cached = dataCache.get(key);
      const state = cached && cached.interval === (item.interval || "1day")
        ? { ...cached, item, node, hover: null, request: 0 }
        : { item, node, candles: [], quote: cached?.quote || null, interval: item.interval || "1day", hover: null, request: 0 };
      cards.set(key, state);
      node.classList.add("cd-card-entering");
      requestAnimationFrame(() => { if (node.isConnected) node.classList.remove("cd-card-entering"); });
      if (state.quote && state.candles.length && state.interval === (item.interval || "1day")) {
        renderQuote(state);
        const info = $("[data-chart-info]", node);
        if (info) info.textContent = state.candles.length + " CACHED OHLCV BARS · " + state.interval + " · UTC";
        drawChart(state);
      } else {
        loadCard(key, !state.quote);
      }
    });
    const formId = structure ? "cdStructureSearch" : "cdMarketSearch";
    const form = $("#" + formId, root);
    const input = $("#" + formId + "Input", root);
    form.addEventListener("submit", event => {
      event.preventDefault();
      search(input.value.trim(), formId + "Results", structure);
    });
    input.addEventListener("input", () => {
      clearTimeout(searchTimer);
      if (input.value.trim().length < 2) {
        $("#" + formId + "Results", root).innerHTML = "";
        return;
      }
      searchTimer = setTimeout(() => search(input.value.trim(), formId + "Results", structure), 380);
    });
    $("#cdRefreshAll", root).addEventListener("click", () => refreshAll(true));
    $("#cdToggleLive", root)?.addEventListener("click", event => {
      autoRefreshEnabled = !autoRefreshEnabled;
      event.currentTarget.textContent = autoRefreshEnabled ? "Ⅱ PAUSE UPDATES" : "▶ RESUME UPDATES";
      event.currentTarget.setAttribute("aria-pressed", autoRefreshEnabled ? "true" : "false");
      const labels = $(".cd-live-state", root);
      labels.forEach(node => { node.textContent = autoRefreshEnabled ? "AUTO UPDATE ON" : "UPDATES PAUSED"; });
      if (autoRefreshEnabled) refreshAll(true);
    });
    if (root.dataset.cdChartHandlers !== "ready") {
      root.addEventListener("click", onWorkspaceClick);
      root.addEventListener("change", onWorkspaceChange);
      root.addEventListener("pointermove", onChartPointer);
      root.addEventListener("pointerdown", onChartPointerDown);
      root.addEventListener("wheel", onChartWheel, { passive: false });
      root.addEventListener("pointerleave", onChartLeave, true);
      root.dataset.cdChartHandlers = "ready";
    }
    verifyStatus().then(status => {
      const state = $("#cdFeedState", root);
      if (state) {
        state.classList.remove("connected");
        state.innerHTML = '<i></i> ' + ((status?.configured || status?.status === "public_feed" || status?.provider) ? "PUBLIC SOURCES LISTED · NOT LIVE-VERIFIED" : "PUBLIC FEED STATUS UNKNOWN");
      }
    });
    startAutoRefresh();
  }
  async function search(query, targetId, structure) {
    const target = $("#" + targetId);
    if (!target) return;
    const requestId = (searchRequests.get(targetId) || 0) + 1;
    searchRequests.set(targetId, requestId);
    target.classList.add("is-loading");
    target.setAttribute("aria-busy", "true");
    if (!target.children.length) target.innerHTML = '<div class="cd-search-message">SEARCHING PUBLIC INSTRUMENT CATALOGUE…</div>';
    try {
      const data = await api("/api/market/search?q=" + encodeURIComponent(query));
      if (searchRequests.get(targetId) !== requestId || !$("#" + targetId)) return;
      target.innerHTML = data.results.length ? data.results.map((item, i) =>
        '<button class="cd-search-result" data-add-result="' + i + '" data-target="' + (structure ? "structure" : "grid") + '">' +
        '<span><b>' + esc(item.symbol) + '</b><small>' + esc(item.name) + '</small></span><em>' +
        esc([item.exchange, item.country, item.access?.global ? "ACCESS " + item.access.global.toUpperCase() : ""].filter(Boolean).join(" · ")) +
        '</em></button>'
      ).join("") : '<div class="cd-search-message">NO MATCHES FOUND IN PROVIDER CATALOGUE.</div>';
      target._results = data.results;
      target.classList.remove("is-loading");
      target.removeAttribute("aria-busy");
      target.classList.add("is-updated");
      requestAnimationFrame(() => target.classList.remove("is-updated"));
    } catch (error) {
      if (searchRequests.get(targetId) !== requestId) return;
      target.innerHTML = '<div class="cd-search-message error">' + esc(message(error)) + '</div>';
      target.classList.remove("is-loading");
      target.removeAttribute("aria-busy");
    }
  }
  function onWorkspaceClick(event) {
    const selectMarket = event.target.closest("[data-select-market]");
    if (selectMarket) { activeMarketKey = decodeURIComponent(selectMarket.dataset.selectMarket); try { localStorage.setItem("chromedisk-active-market-v1", activeMarketKey); } catch (_) {} renderWorkspace($("#viewRoot"), false); return; }
    const result = event.target.closest("[data-add-result]");
    if (result) {
      const target = result.dataset.target;
      const resultsNode = result.closest(".cd-search-results");
      const item = resultsNode?._results?.[Number(result.dataset.addResult)];
      if (!item) return;
      const next = { symbol: item.symbol, exchange: item.exchange, name: item.name };
      if (target === "structure") {
        activeStructure = { ...next, interval: "1day" };
        const root = $("#viewRoot");
        if (root) renderWorkspace(root, true);
      } else {
        if (markets.some(x => x.symbol === next.symbol && x.exchange === next.exchange)) {
          showToast("INSTRUMENT ALREADY IN YOUR GRID");
          return;
        }
        if (markets.length >= 8) {
          showToast("GRID LIMIT: 8 MARKETS");
          return;
        }
        markets.push(next);
        activeMarketKey = keyOf(next);
        try { localStorage.setItem("chromedisk-active-market-v1", activeMarketKey); } catch (_) {}
        persist();
        const root = $("#viewRoot");
        if (root) renderWorkspace(root, false);
        showToast(next.symbol + " ADDED TO MARKET GRID");
      }
      return;
    }
    const remove = event.target.closest("[data-card-remove]");
    if (remove) {
      const key = decodeURIComponent(remove.dataset.cardRemove);
      markets = markets.filter(x => keyOf(x) !== key);
      dataCache.delete(key);
      if (activeMarketKey === key) activeMarketKey = keyOf(markets[0] || DEFAULTS[0]);
      if (!markets.length) markets = DEFAULTS.slice(0, 1).map(x => ({ ...x }));
      persist();
      renderWorkspace($("#viewRoot"), false);
      return;
    }
    const refresh = event.target.closest("[data-card-refresh]");
    if (refresh) {
      const key = decodeURIComponent(refresh.dataset.cardRefresh);
      loadCard(key, true);
      return;
    }
    const frame = event.target.closest("[data-card-frame]");
    if (frame) {
      const card = frame.closest(".cd-market-card");
      const key = decodeURIComponent(card.dataset.card);
      const state = cards.get(key);
      if (!state) return;
      if (state.item.interval === frame.dataset.cardFrame) return;
      state.item.interval = frame.dataset.cardFrame;
      state.interval = frame.dataset.cardFrame;
      state.request++;
      $("[data-card-frame]", card).forEach(button => {
        button.classList.toggle("selected", button === frame);
        button.setAttribute("aria-pressed", button === frame ? "true" : "false");
      });
      const market = markets.find(x => keyOf(x) === key);
      if (market) { market.interval = frame.dataset.cardFrame; persist(); }
      if (activeStructure && keyOf(activeStructure) === key) activeStructure.interval = frame.dataset.cardFrame;
      const liveLabel = $(".cd-live-state", card);
      if (liveLabel) liveLabel.textContent = frame.dataset.cardFrame === "1min" ? "1M · LIVE POLL" : frame.dataset.cardFrame.toUpperCase() + " · AUTO";
      loadCard(key, false);
      startAutoRefresh();
    }
  }
  function onWorkspaceChange(event) {
    const input = event.target.closest("[data-sma]");
    if (!input) return;
    const card = input.closest(".cd-market-card");
    const state = cards.get(decodeURIComponent(card.dataset.card));
    if (state) drawChart(state);
  }
  async function loadCard(key, includeQuote) {
    const state = cards.get(key);
    if (!state) return;
    const requestId = ++state.request;
    const errorNode = $("[data-error]", state.node);
    if (errorNode) errorNode.hidden = true;
    state.node.classList.add("is-loading");
    state.node.setAttribute("aria-busy", "true");
    const loadingLabel = $(".cd-chart-loading", state.node);
    if (loadingLabel) loadingLabel.classList.add("is-visible");
    const infoBefore = $("[data-chart-info]", state.node);
    if (infoBefore && !state.candles.length) infoBefore.textContent = "FETCHING PROVIDER OHLCV…";
    try {
      const jobs = [api(requestUrl("/api/market/candles", state.item, state.item.interval || "1day"))];
      if (includeQuote || !state.quote) jobs.push(api(requestUrl("/api/market/quote", state.item)));
      const values = await Promise.allSettled(jobs);
      if (requestId !== state.request || !state.node.isConnected) return;
      if (values[0].status === "rejected") throw values[0].reason;
      const candleData = values[0].value;
      state.candles = candleData.candles || [];
      state.interval = candleData.interval || state.item.interval || "1day";
      if ((includeQuote || !state.quote) && values[1]?.status === "fulfilled") state.quote = values[1].value;
      const quoteError = (includeQuote || !state.quote) && values[1]?.status === "rejected" ? values[1].reason : null;
      renderQuote(state);
      const info = $("[data-chart-info]", state.node);
      if (info) { const rejected = Number(candleData.quality?.rejectedRows) || 0; info.textContent = state.candles.length + " OHLCV BARS · " + candleData.interval + " · " + (candleData.provider || "PUBLIC FEED") + (rejected ? " · " + rejected + " INVALID ROWS EXCLUDED" : "") + " · AUTO-REFRESH ENABLED"; }
      const source = $("[data-source]", state.node);
      if (source) source.textContent = candleData.provider || "PROVIDER";
      drawChart(state);
      if (quoteError && errorNode) { errorNode.hidden = false; errorNode.textContent = "Chart history loaded; quote unavailable: " + message(quoteError); }
      dataCache.set(key, { quote: state.quote, candles: state.candles, interval: state.interval });
      statusSidebar(true, quoteError ? "Historical candles available; quote unavailable" : "Public provider response received");
    } catch (error) {
      if (requestId !== state.request || !state.node.isConnected) return;
      if (errorNode) {
        errorNode.hidden = false;
        errorNode.textContent = message(error);
      }
      const info = $("[data-chart-info]", state.node);
      if (info) info.textContent = state.candles.length ? "SHOWING LAST SUCCESSFUL DATA · REFRESH FAILED" : "NO VERIFIED CANDLE DATA";
      if (!state.quote) statusSidebar(false, "Provider response needs review");
    } finally {
      if (requestId === state.request && state.node.isConnected) {
        state.node.classList.remove("is-loading");
        state.node.removeAttribute("aria-busy");
        if (loadingLabel) loadingLabel.classList.remove("is-visible");
      }
    }
  }
  function transitionValue(node, value) {
    const next = String(value);
    if (node.textContent === next) return;
    node.classList.add("cd-value-changing");
    node.textContent = next;
    requestAnimationFrame(() => node.classList.remove("cd-value-changing"));
  }
  function renderQuote(state) {
    const q = state.quote;
    if (!q) return;
    const price = $("[data-price]", state.node);
    const change = $("[data-change]", state.node);
    if (price) transitionValue(price, number(q.price, 6));
    if (change) {
      transitionValue(change, pct(q.percentChange));
      change.className = "cd-change " + (Number(q.percentChange) > 0 ? "positive" : Number(q.percentChange) < 0 ? "negative" : "");
    }
    const asof = $("[data-asof]", state.node);
    if (asof) transitionValue(asof, q.datetime || q.fetchedAt || "—");
    const market = $("[data-market-state]", state.node);
    if (market) transitionValue(market, String(q.marketState || "NOT REPORTED").toUpperCase());
    const volume = $("[data-volume]", state.node);
    if (volume) transitionValue(volume, number(q.volume, 0));
  }
  function sma(values, period) {
    const out = new Array(values.length).fill(null);
    let sum = 0;
    for (let i = 0; i < values.length; i++) {
      sum += values[i].close;
      if (i >= period) sum -= values[i - period].close;
      if (i >= period - 1) out[i] = sum / period;
    }
    return out;
  }
  function drawTradingViewChart(state) {
    const host = $(".cd-tv-chart", state.node), lib = window.LightweightCharts;
    if (!host || !lib) return false;
    const rows = state.candles.filter(x => Number.isFinite(Number(x.timestamp)) && [x.open,x.high,x.low,x.close].every(Number.isFinite));
    if (!rows.length) return false;
    const key = keyOf(state.item);
    let view = tvCharts.get(key);
    if (!view) {
      const chart = lib.createChart(host, {
        width: Math.max(320, host.clientWidth || 640), height: host.clientHeight || 460,
        layout: { background: { type: lib.ColorType.Solid, color: "#050505" }, textColor: "#888", fontFamily: "DM Mono, monospace", fontSize: 10 },
        grid: { vertLines: { color: "#1c1c1c" }, horzLines: { color: "#1c1c1c" } },
        crosshair: { mode: lib.CrosshairMode.Normal, vertLine: { color: "#aaa", width: 1, style: lib.LineStyle.Dashed }, horzLine: { color: "#aaa", width: 1, style: lib.LineStyle.Dashed } },
        rightPriceScale: { borderColor: "#333", scaleMargins: { top: 0.08, bottom: 0.2 } },
        timeScale: { borderColor: "#333", timeVisible: true, secondsVisible: false, rightOffset: 5, barSpacing: 8 },
        handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false },
        handleScale: { mouseWheel: true, pinch: true, axisPressedMouseMove: true }
      });
      const candle = chart.addSeries(lib.CandlestickSeries, { upColor: "#f2f2f2", downColor: "#686868", borderUpColor: "#f2f2f2", borderDownColor: "#686868", wickUpColor: "#e8e8e8", wickDownColor: "#777", priceLineVisible: true, lastValueVisible: true });
      const volume = chart.addSeries(lib.HistogramSeries, { priceScaleId: "volume", priceFormat: { type: "volume" }, lastValueVisible: false, priceLineVisible: false });
      chart.priceScale("volume").applyOptions({ scaleMargins: { top: 0.84, bottom: 0 }, visible: false });
      const sma20 = chart.addSeries(lib.LineSeries, { color: "#f4f4f4", lineWidth: 2, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
      const sma50 = chart.addSeries(lib.LineSeries, { color: "#888888", lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
      const tooltip = $(".cd-chart-tooltip", state.node);
      chart.subscribeCrosshairMove(param => {
        if (!tooltip) return;
        const bar = param && param.seriesData ? param.seriesData.get(candle) : null;
        if (!bar || !param.time) { tooltip.hidden = true; return; }
        const time = typeof param.time === "number" ? new Date(param.time * 1000).toISOString().slice(0, 16).replace("T", " ") : String(param.time);
        const vol = param.seriesData.get(volume);
        tooltip.hidden = false;
        tooltip.textContent = time + " UTC  O " + number(bar.open, 6) + " H " + number(bar.high, 6) + " L " + number(bar.low, 6) + " C " + number(bar.close, 6) + " V " + number(vol?.value, 0);
      });
      let observer = null;
      if (typeof ResizeObserver !== "undefined") {
        observer = new ResizeObserver(entries => { const width = Math.floor(entries[0]?.contentRect?.width || host.clientWidth); if (width > 0) chart.applyOptions({ width }); });
        observer.observe(host);
      }
      view = { chart, candle, volume, sma20, sma50, observer };
      tvCharts.set(key, view);
      chart.timeScale().fitContent();
    }
    const candles = rows.map(x => ({ time: Math.floor(Number(x.timestamp)), open: x.open, high: x.high, low: x.low, close: x.close }));
    const timeScale = view.chart.timeScale();
    const visibleBefore = timeScale.getVisibleLogicalRange?.();
    const wasFollowingLive = !visibleBefore || visibleBefore.to >= rows.length - 2;
    view.candle.setData(candles);
    view.volume.setData(rows.map(x => ({ time: Math.floor(Number(x.timestamp)), value: Number(x.volume) || 0, color: x.close >= x.open ? "rgba(235,235,235,.28)" : "rgba(110,110,110,.35)" })));
    // Follow the newest provider candle only when the user was already at the right edge.
    if (wasFollowingLive) timeScale.scrollToRealTime();
    const show20 = $('[data-sma="20"]', state.node)?.checked;
    const show50 = $('[data-sma="50"]', state.node)?.checked;
    const lineData = period => { let sum=0; const out=[]; rows.forEach((row,i)=>{sum+=row.close;if(i>=period)sum-=rows[i-period].close;if(i>=period-1)out.push({time:Math.floor(Number(row.timestamp)),value:sum/period});});return out; };
    view.sma20.setData(show20 ? lineData(20) : []);
    view.sma50.setData(show50 ? lineData(50) : []);
    window.dispatchEvent(new CustomEvent("chromedisk:chart-updated", { detail: { key, interval: state.interval } }));
    return true;
  }
  function drawChart(state) {
    if (drawTradingViewChart(state)) return;
    const canvas = $(".cd-chart", state.node);
    if (canvas) canvas.hidden = false;
    if (!canvas || !state.candles.length) return;
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(300, rect.width || canvas.parentElement.clientWidth || 600);
    const height = 460;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.height = height + "px";
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);
    const allRows = state.candles;
    const viewCount = Math.max(20, Math.min(allRows.length, state.viewCount || 120));
    const viewEnd = Math.max(viewCount, Math.min(allRows.length, state.viewEnd || allRows.length));
    const rows = allRows.slice(viewEnd - viewCount, viewEnd);
    const lows = rows.map(x => x.low);
    const highs = rows.map(x => x.high);
    const min = Math.min(...lows), max = Math.max(...highs);
    const span = Math.max(max - min, Math.abs(max) * 0.001, 0.000001);
    const left = 18, right = width - 82, top = 28, priceBottom = 332, volumeTop = 362, bottom = 414;
    const y = value => priceBottom - ((value - (min - span * .06)) / (span * 1.12)) * (priceBottom - top);
    const xStep = (right - left) / rows.length;
    const candleWidth = Math.max(2, Math.min(10, xStep * .58));
    ctx.strokeStyle = "#242424";
    ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      const yy = top + (priceBottom - top) * i / 4;
      ctx.beginPath(); ctx.moveTo(left, yy); ctx.lineTo(right, yy); ctx.stroke();
      const value = max - span * i / 4;
      ctx.fillStyle = "#666"; ctx.font = "9px monospace"; ctx.textAlign = "right";
      ctx.fillText(number(value, 4), width - 5, yy - 4);
    }
    const maxVolume = Math.max(1, ...rows.map(x => Number(x.volume) || 0));
    rows.forEach((row, i) => {
      const x = left + xStep * (i + .5);
      const rising = row.close >= row.open;
      ctx.strokeStyle = rising ? "#f1f1f1" : "#777";
      ctx.fillStyle = rising ? "#eee" : "#666";
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, y(row.high)); ctx.lineTo(x, y(row.low)); ctx.stroke();
      const bodyTop = y(Math.max(row.open, row.close));
      const bodyHeight = Math.max(1.5, Math.abs(y(row.open) - y(row.close)));
      ctx.fillRect(x - candleWidth / 2, bodyTop, candleWidth, bodyHeight);
      const volume = Number(row.volume) || 0;
      ctx.fillStyle = rising ? "#aaa" : "#555";
      const barHeight = volume / maxVolume * 30;
      ctx.fillRect(x - candleWidth / 2, bottom - barHeight, candleWidth, barHeight);
    });
    const closeValues = rows.map(x => x.close);
    const card = state.node;
    [20, 50].forEach(period => {
      const toggle = $('[data-sma="' + period + '"]', card);
      if (!toggle?.checked) return;
      const values = sma(rows, period);
      ctx.strokeStyle = period === 20 ? "#fff" : "#888";
      ctx.lineWidth = period === 20 ? 1.5 : 1;
      ctx.beginPath();
      let started = false;
      values.forEach((value, i) => {
        if (value === null) return;
        const px = left + xStep * (i + .5), py = y(value);
        if (!started) { ctx.moveTo(px, py); started = true; }
        else ctx.lineTo(px, py);
      });
      if (started) ctx.stroke();
    });
    ctx.fillStyle = "#555"; ctx.font = "8px monospace"; ctx.textAlign = "left";
    ctx.fillText(rows[0]?.time || "", left, 448);
    ctx.textAlign = "right"; ctx.fillText(rows[rows.length - 1]?.time || "", right, 448);
    if (state.hover !== null && state.hover >= 0 && state.hover < rows.length) {
      const i = state.hover, row = rows[i], px = left + xStep * (i + .5);
      ctx.strokeStyle = "#aaa"; ctx.setLineDash([3, 4]);
      ctx.beginPath(); ctx.moveTo(px, top); ctx.lineTo(px, bottom); ctx.stroke(); ctx.setLineDash([]);
      const tooltip = $(".cd-chart-tooltip", card);
      if (tooltip) {
        tooltip.hidden = false;
        tooltip.textContent = (row.time || "") + "  O " + number(row.open, 5) + " H " + number(row.high, 5) +
          " L " + number(row.low, 5) + " C " + number(row.close, 5) + " V " + number(row.volume, 0);
      }
    } else {
      const tooltip = $(".cd-chart-tooltip", card);
      if (tooltip) tooltip.hidden = true;
    }
  }
  function onChartPointerDown(event) {
    const canvas = event.target.closest(".cd-chart"); if (!canvas) return;
    const card = canvas.closest(".cd-market-card"), state = cards.get(decodeURIComponent(card.dataset.card));
    if (!state) return; state.dragX = event.clientX - canvas.getBoundingClientRect().left; state.dragEnd = state.viewEnd || state.candles.length;
  }
  function onChartWheel(event) {
    const canvas = event.target.closest(".cd-chart"); if (!canvas) return;
    const card = canvas.closest(".cd-market-card"), state = cards.get(decodeURIComponent(card.dataset.card));
    if (!state || !state.candles.length) return; event.preventDefault();
    const count = state.viewCount || Math.min(120, state.candles.length);
    state.viewCount = Math.max(20, Math.min(state.candles.length, Math.round(count * (event.deltaY < 0 ? .82 : 1.22))));
    state.viewEnd = Math.max(state.viewCount, Math.min(state.candles.length, state.viewEnd || state.candles.length)); state.hover = null; drawChart(state);
  }
  function onChartPointer(event) {
    const canvas = event.target.closest(".cd-chart");
    if (!canvas) return;
    const card = canvas.closest(".cd-market-card");
    const state = cards.get(decodeURIComponent(card.dataset.card));
    if (!state || !state.candles.length) return;
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const left = 18, right = rect.width - 82;
    if (event.buttons === 1 && state.dragX !== undefined) {
      const step = (right - left) / Math.max(1, state.viewCount || 120);
      const shift = Math.round((state.dragX - x) / step);
      state.viewEnd = Math.max(state.viewCount || 120, Math.min(state.candles.length, (state.dragEnd || state.candles.length) + shift));
      drawChart(state); return;
    }
    const visible = Math.max(20, Math.min(state.candles.length, state.viewCount || 120));
    const step = (right - left) / visible;
    state.hover = Math.max(0, Math.min(visible - 1, Math.floor((x - left) / step)));
    drawChart(state);
  }
  function onChartLeave(event) {
    const card = event.target.closest?.(".cd-market-card");
    if (!card || (event.relatedTarget && card.contains(event.relatedTarget))) return;
    const state = cards.get(decodeURIComponent(card.dataset.card));
    if (state) { state.hover = null; drawChart(state); }
  }
  async function refreshAll(includeCandles) {
    const jobs = [];
    for (const [key, state] of cards) {
      jobs.push(loadCard(key, true));
    }
    await Promise.allSettled(jobs);
    showToast("CHART REFRESH COMPLETE");
  }
  function startAutoRefresh() {
    clearInterval(quoteTimer);
    const tick = async () => {
      if (document.hidden || !autoRefreshEnabled) return;
      const jobs = [];
      for (const [key, state] of cards) {
        if (!state.node.isConnected || state.node.classList.contains("is-loading")) continue;
        // Refresh OHLCV as well as the quote: setData updates the developing
        // provider candle without rebuilding the chart or resetting its viewport.
        jobs.push(loadCard(key, true));
      }
      await Promise.allSettled(jobs);
    };
    const interval = () => {
      const active = Array.from(cards.values()).find(x => x.node.isConnected);
      return active?.item.interval === "1min" ? 15000 :
        active?.item.interval === "5min" ? 30000 : 60000;
    };
    let currentDelay = interval();
    quoteTimer = setInterval(() => {
      const nextDelay = interval();
      if (nextDelay !== currentDelay) {
        clearInterval(quoteTimer);
        currentDelay = nextDelay;
        quoteTimer = setInterval(tick, currentDelay);
      }
      tick();
    }, currentDelay);
  }
  window.ChromediskChartAPI = {
    get: key => { const state = cards.get(key), view = tvCharts.get(key); return state && view ? { key, state, view } : null; },
    active: () => { for (const [key, state] of cards) { const view = tvCharts.get(key); if (state.node.isConnected && view) return { key, state, view }; } return null; }
  };
  function mount() {
    const root = $("#viewRoot");
    if (!root || !$("#app") || $("#app").hidden) return;
    const heading = $(".page-heading h1", root)?.textContent || "";
    if (heading.includes("The bigger picture")) {
      renderWorkspace(root, false);
    } else if (heading.includes("Structure Lab")) {
      renderWorkspace(root, true);
    }
  }
  function boot() {
    const root = $("#viewRoot");
    if (!root) return;
    observer = new MutationObserver(() => {
      const heading = $(".page-heading h1", root)?.textContent || "";
      if (heading.includes("The bigger picture") || heading.includes("Structure Lab")) {
        if (!root.dataset.cdPhase2 || root.dataset.cdPhase2 !== heading) {
          root.dataset.cdPhase2 = heading;
          mount();
        }
      } else if ($(".cd-workspace-head", root)) {
        return;
      } else {
        root.dataset.cdPhase2 = "";
        clearInterval(quoteTimer);
      }
    });
    observer.observe(root, { childList: true, subtree: false });
    const originalNav = $$(".nav-item");
    originalNav.forEach(button => button.addEventListener("click", () => {
      setTimeout(() => {
        const heading = $(".page-heading h1", root)?.textContent || "";
        if (heading.includes("The bigger picture") || heading.includes("Structure Lab")) {
          root.dataset.cdPhase2 = heading;
          mount();
        }
      }, 0);
    }));
    const accessForm = $("#accessForm");
    if (accessForm) accessForm.addEventListener("submit", () => setTimeout(mount, 0));
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
  let resizeFrame = 0;
  window.addEventListener("resize", () => {
    if (resizeFrame) return;
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = 0;
      // Lightweight Charts owns its own ResizeObserver; redraw only the canvas fallback.
      for (const state of cards.values()) if (!tvCharts.has(keyOf(state.item))) drawChart(state);
    });
  }, { passive: true });
})();