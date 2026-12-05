# Chromedisk

Chromedisk is a browser-first music player with a liquid-glass interface and polished chrome visual identity.

## Online music source

**YouTube is the only online music catalog.** Search uses the official YouTube Data API v3 and playback uses YouTube's official embedded player. Chromedisk does not extract, download or convert YouTube videos into audio files.

The app also supports a **local library**. Imported audio files are kept in browser IndexedDB on that device and are not uploaded to Chromedisk.

## Player features

- Chrome-finished liquid-glass interface with a floating navigation dock.
- Animated page transitions, reflective surfaces and responsive layouts.
- YouTube catalog search and official embedded playback.
- Local audio imports and locally stored liked tracks.
- Queue navigation, shuffle, repeat, seeking, volume and playback speed.
- Three-band browser equalizer for local audio where supported.
- Dedicated Now Playing screen with animated artwork framing and playback controls.
- Synchronized lyrics from LRCLIB when timestamped lyrics are available, with active-line tracking, tap-to-seek, Flow/Halo styles and expanded lyrics view.
- Plain lyrics fallback when synchronized timestamps are unavailable.

## Vercel configuration

Add this environment variable to the Vercel project:

```text
YOUTUBE_API_KEY
```

Set it for the environments you deploy (Production, Preview and Development as needed), then redeploy.

The key is read only by the serverless function at `/api/youtube-search`. It is not stored in browser local storage or returned to the client. Restrict the Google API key to **YouTube Data API v3** and monitor the project's quota. Search is subject to Google's quota and is not unlimited.

## Lyrics service

Lyrics are searched through the public LRCLIB API. No API key is required. Results depend on the service's catalog and may be missing or unsynchronized for some tracks. The player follows LRC timestamps when available and falls back to plain text otherwise. Chromedisk identifies itself in requests and should respect the service's rate limits.

## Limitations

YouTube search quota, catalog availability, embedding permissions, regional availability and playback restrictions are controlled by Google and each video's owner. Some videos cannot be embedded or played in certain regions or contexts.

A browser cannot guarantee bit-perfect output, exclusive USB DAC access or hardware clock switching. Codec support varies by browser and device.

Chromedisk does not bypass DRM, paywalls, private-video restrictions or regional restrictions. It does not extract direct audio streams from YouTube.

## Run and deploy

The UI is a static browser application with a Vercel serverless API route. Deploy the repository to Vercel with `YOUTUBE_API_KEY` configured in the project environment.

## Privacy

Imported audio, liked-track IDs and playback preferences remain in the browser's local storage or IndexedDB. YouTube search queries are sent to the Chromedisk Vercel API route and then to YouTube Data API v3. Lyrics searches are sent to LRCLIB. The YouTube API key remains server-side.

## License

See [LICENSE](./LICENSE) for the repository's license. Third-party services and trademarks remain the property of their respective owners.
