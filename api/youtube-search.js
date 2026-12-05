export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  const query = String(req.query?.q || '').trim().slice(0, 120);
  if (query.length < 2) {
    return res.status(400).json({ error: 'Enter at least two characters to search.' });
  }

  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) {
    return res.status(503).json({ error: 'YouTube search is not configured on the server yet.' });
  }

  const params = new URLSearchParams({
    part: 'snippet',
    q: query,
    type: 'video',
    maxResults: '25',
    order: 'relevance',
    videoEmbeddable: 'true',
    videoSyndicated: 'true',
    key: apiKey
  });

  try {
    const upstream = await fetch('https://www.googleapis.com/youtube/v3/search?' + params.toString(), {
      headers: { Accept: 'application/json' }
    });
    const payload = await upstream.json().catch(() => ({}));

    if (!upstream.ok) {
      const message = payload.error?.message || 'YouTube search failed.';
      const status = upstream.status === 403 ? 502 : upstream.status;
      return res.status(status).json({
        error: upstream.status === 403
          ? 'YouTube rejected the API request. Check the API key, API restrictions and quota in Google Cloud.'
          : message
      });
    }

    const items = (payload.items || [])
      .filter(item => item.id?.videoId)
      .map(item => ({
        videoId: item.id.videoId,
        title: item.snippet?.title || 'Untitled video',
        artist: item.snippet?.channelTitle || 'YouTube creator',
        image: item.snippet?.thumbnails?.high?.url ||
          item.snippet?.thumbnails?.medium?.url ||
          item.snippet?.thumbnails?.default?.url || ''
      }));

    res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=60');
    return res.status(200).json({ items });
  } catch (error) {
    console.error('YouTube search proxy error:', error);
    return res.status(502).json({ error: 'Could not reach YouTube. Try again shortly.' });
  }
}
