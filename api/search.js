export default async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=180, stale-while-revalidate=300");
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return res.status(503).json({ error: "YouTube discovery is not configured yet. Add YOUTUBE_API_KEY to Vercel environment variables." });
  const q = String(req.query.q || "").trim().slice(0, 120);
  if (!q) return res.status(400).json({ error: "A search query is required." });
  try {
    const params = new URLSearchParams({ key, part: "snippet", type: "video", q: /official audio|official video|music/i.test(q) ? q : q + " official audio", maxResults: "15", safeSearch: "moderate", videoEmbeddable: "true", videoSyndicated: "true", order: "relevance" });
    const searchRes = await fetch("https://www.googleapis.com/youtube/v3/search?" + params);
    const searchData = await searchRes.json();
    if (!searchRes.ok) return res.status(searchRes.status).json({ error: searchData.error?.message || "YouTube search request failed." });
    const ids = (searchData.items || []).map(x => x.id?.videoId).filter(Boolean);
    if (!ids.length) return res.status(200).json({ items: [] });
    const detailsParams = new URLSearchParams({ key, part: "contentDetails,status", id: ids.join(",") });
    const detailsRes = await fetch("https://www.googleapis.com/youtube/v3/videos?" + detailsParams);
    const detailsData = await detailsRes.json();
    if (!detailsRes.ok) return res.status(detailsRes.status).json({ error: detailsData.error?.message || "YouTube video details request failed." });
    const details = new Map((detailsData.items || []).map(x => [x.id, x]));
    const items = (searchData.items || []).flatMap(x => {
      const videoId = x.id?.videoId, d = details.get(videoId);
      if (!videoId || !d || d.status?.embeddable === false) return [];
      const thumbs = x.snippet?.thumbnails || {};
      const thumbnail = thumbs.high?.url || thumbs.medium?.url || thumbs.default?.url || "";
      const iso = d.contentDetails?.duration || "";
      const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
      const durationSeconds = m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0;
      return [{ videoId, title: x.snippet?.title || "Untitled", channelTitle: x.snippet?.channelTitle || "YouTube", thumbnail, durationSeconds }];
    });
    return res.status(200).json({ items });
  } catch {
    return res.status(502).json({ error: "Unable to reach YouTube right now." });
  }
}