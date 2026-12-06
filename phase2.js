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
  const frames = [
    ["1h", "1H"], ["4h", "4H"], ["1day", "1D"], ["1week", "1W"]
  ];
  const cards = new Map();
  const dataCache = new Map();
  let markets = readMarkets();
  let searchTimer = null;
  let quoteTimer = null;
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
      (interval ? "&interval=" + encodeURIComponent(interval) + "&outputsize=90" : "");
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
      statusSidebar(status.configured, status.configured ? "Public provider responding" : "Public provider unavailable");
      return status;
    } catch (error) {
      statusSidebar(false, "Status check unavailable");
      return null;
    }
  }
  function workspaceHead(structure) {
    return '<div class="cd-workspace-head"><div><div class="eyebrow">' +
      (structure ? "02 / REAL CHART ENGINE" : "01 / MULTI-MARKET WORKSPACE") +
      '</div><h2>' + (structure ? "Structure Lab." : "Markets in parallel.") +
      '</h2><p>' + (structure
        ? "Inspect provider-sourced candles with independent timeframes, volume and moving averages."
        : "Keep several instruments visible together. Every card loads its own provider quote and historical candles.") +
      '</p></div><div class="cd-workspace-actions"><span class="cd-feed-state" id="cdFeedState"><i></i> CHECKING PROVIDER</span><button class="cd-refresh-all" id="cdRefreshAll">↻ REFRESH ALL</button></div></div>';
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
      '<div class="cd-chart-controls"><div class="cd-frames">' + frames.map(([value, label]) =>
        '<button data-card-frame="' + value + '" class="' + (timeframe === value ? "selected" : "") + '">' + label + '</button>'
      ).join("") + '</div><div class="cd-indicators"><label><input type="checkbox" data-sma="20" checked> SMA 20</label><label><input type="checkbox" data-sma="50"> SMA 50</label></div></div>' +
      '<div class="cd-chart-wrap"><canvas class="cd-chart" aria-label="' + esc(item.symbol) + ' provider candlestick chart"></canvas><div class="cd-chart-loading" aria-hidden="true"><span>UPDATING MARKET DATA</span></div><div class="cd-chart-tooltip" hidden></div></div>' +
      '<div class="cd-chart-legend"><span><i class="cd-up"></i> UP CLOSE</span><span><i class="cd-down"></i> DOWN CLOSE</span><span>VOLUME / SMA OVERLAYS</span></div>' +
      '<div class="cd-chart-foot"><span data-chart-info>LOADING HISTORICAL OHLCV…</span><span data-source>PUBLIC FEED</span></div>' +
      '<div class="cd-card-error" data-error hidden></div></article>';
  }
  function renderWorkspace(root, structure) {
    cards.clear();
    const selected = structure ? [{ ...activeStructure, interval: activeStructure.interval || "1day" }] : markets;
    root.innerHTML = workspaceHead(structure) +
      (structure ? searchMarkup("cdStructureSearch") : searchMarkup("cdMarketSearch")) +
      '<div class="cd-market-grid ' + (structure ? "single" : "") + '" id="cdMarketGrid">' +
      selected.map((item, index) => cardMarkup(item, index, structure)).join("") + '</div>' +
      '<div class="cd-workspace-foot"><span>DATA SOURCE: PUBLIC PROVIDERS · SERVER-SIDE API</span><span>NO GENERATED PRICES · COVERAGE VARIES BY INSTRUMENT</span></div>';
    selected.forEach((item, index) => {
      const key = keyOf(item);
      const encodedKey = encodeURIComponent(key);
      const node = Array.from(root.querySelectorAll("[data-card]")).find(element => element.dataset.card === encodedKey);
      if (!node) return;
      const cached = dataCache.get(key);
      const state = cached
        ? { ...cached, item, node, hover: null, request: 0 }
        : { item, node, candles: [], quote: null, interval: item.interval || "1day", hover: null, request: 0 };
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
    root.addEventListener("click", onWorkspaceClick);
    root.addEventListener("change", onWorkspaceChange);
    root.addEventListener("pointermove", onChartPointer);
    root.addEventListener("pointerleave", onChartLeave, true);
    verifyStatus().then(status => {
      const state = $("#cdFeedState", root);
      if (state) {
        state.classList.toggle("connected", !!status?.configured);
        state.innerHTML = '<i></i> ' + (status?.configured ? "PUBLIC FEED AVAILABLE" : "PUBLIC FEED UNAVAILABLE");
      }
    });
    if (!structure) startAutoRefresh();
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
      $("[data-card-frame]", card).forEach(button => button.classList.toggle("selected", button === frame));
      loadCard(key, false);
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
      const values = await Promise.all(jobs);
      if (requestId !== state.request || !state.node.isConnected) return;
      const candleData = values[0];
      state.candles = candleData.candles || [];
      state.interval = candleData.interval || state.item.interval || "1day";
      if (includeQuote || !state.quote) state.quote = values[1];
      renderQuote(state);
      const info = $("[data-chart-info]", state.node);
      if (info) info.textContent = state.candles.length + " OHLCV BARS · " + candleData.interval + " · UTC · " + (candleData.provider || "PUBLIC FEED");
      const source = $("[data-source]", state.node);
      if (source) source.textContent = candleData.provider || "PROVIDER";
      drawChart(state);
      dataCache.set(key, { quote: state.quote, candles: state.candles, interval: state.interval });
      statusSidebar(true, "Public provider response received");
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
  function drawChart(state) {
    const canvas = $(".cd-chart", state.node);
    if (!canvas || !state.candles.length) return;
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(300, rect.width || canvas.parentElement.clientWidth || 600);
    const height = 280;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.height = height + "px";
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);
    const rows = state.candles;
    const lows = rows.map(x => x.low);
    const highs = rows.map(x => x.high);
    const min = Math.min(...lows), max = Math.max(...highs);
    const span = Math.max(max - min, Math.abs(max) * 0.001, 0.000001);
    const left = 12, right = width - 12, top = 18, priceBottom = 198, volumeTop = 222, bottom = 258;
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
      ctx.fillText(number(value, 4), right - 2, yy - 4);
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
    ctx.fillText(rows[0]?.time || "", left, 274);
    ctx.textAlign = "right"; ctx.fillText(rows[rows.length - 1]?.time || "", right, 274);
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
  function onChartPointer(event) {
    const canvas = event.target.closest(".cd-chart");
    if (!canvas) return;
    const card = canvas.closest(".cd-market-card");
    const state = cards.get(decodeURIComponent(card.dataset.card));
    if (!state || !state.candles.length) return;
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const left = 12, right = rect.width - 12;
    const step = (right - left) / state.candles.length;
    state.hover = Math.max(0, Math.min(state.candles.length - 1, Math.floor((x - left) / step)));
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
    showToast("MARKET GRID REFRESH COMPLETE");
  }
  function startAutoRefresh() {
    clearInterval(quoteTimer);
    quoteTimer = setInterval(() => {
      for (const [key, state] of cards) {
        api(requestUrl("/api/market/quote", state.item)).then(q => {
          if (!state.node.isConnected) return;
          state.quote = q;
          dataCache.set(key, { quote: state.quote, candles: state.candles, interval: state.interval });
          renderQuote(state);
          statusSidebar(true, "Public provider responses received");
        }).catch(error => {
          const err = $("[data-error]", state.node);
          if (err) { err.hidden = false; err.textContent = message(error); }
        });
      }
    }, 90000);
  }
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
  window.addEventListener("resize", () => {
    for (const state of cards.values()) drawChart(state);
  });
})();