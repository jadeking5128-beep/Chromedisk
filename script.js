(() => {
  // Release day is interpreted in the visitor's local timezone.
  const release = new Date(2026, 11, 26, 0, 0, 0, 0);
  const start = new Date(2026, 11, 6, 0, 0, 0, 0);
  const ids = ["days", "hours", "minutes", "seconds"];
  const nodes = ids.map(id => document.getElementById(id));
  const progress = document.getElementById("progress");
  const status = document.getElementById("status");
  const pad = n => String(n).padStart(2, "0");
  function update() {
    const now = new Date();
    const remaining = Math.max(0, release.getTime() - now.getTime());
    const totalSeconds = Math.floor(remaining / 1000);
    const values = [
      Math.floor(totalSeconds / 86400),
      Math.floor((totalSeconds % 86400) / 3600),
      Math.floor((totalSeconds % 3600) / 60),
      totalSeconds % 60
    ];
    nodes.forEach((node, index) => { node.textContent = index === 0 ? String(values[index]).padStart(2, "0") : pad(values[index]); });
    const elapsed = Math.min(1, Math.max(0, (now - start) / (release - start)));
    progress.style.width = (elapsed * 100).toFixed(2) + "%";
    if (remaining <= 0) {
      status.textContent = "RELEASE DAY";
      document.querySelector(".countdown-label > span:first-child").textContent = "CHROMEDISK IS HERE";
    } else if (remaining < 86400000) {
      status.textContent = "FINAL HOURS";
    } else {
      status.textContent = "RELEASE SEQUENCE ACTIVE";
    }
  }
  update();
  setInterval(update, 1000);
})();