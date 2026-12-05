# Chromedisk

Chromedisk is a browser-first music player with a liquid-glass interface and polished chrome visual identity.

## Online music source

**YouTube is the only online music catalog.**

- Search uses the official YouTube Data API v3.
- Results include video titles, creator names and artwork.
- Playback uses YouTube's official embedded IFrame player.
- Queue navigation, seeking, volume, playback speed, shuffle and repeat are supported.
- Chromedisk does not extract, download or convert YouTube videos into audio files.

The app also supports a **local library**: import audio files into the browser and keep them in IndexedDB on that device. Local files are not an external media provider and are not uploaded to Chromedisk.

## Vercel configuration

Add this environment variable to the Vercel project:

```text
YOUTUBE_API_KEY
```

Set it for the environments you deploy (Production, Preview and Development as needed), then redeploy.

The key is read only by the serverless function at `/api/youtube-search`. It is not stored in browser local storage or returned to the client. The endpoint validates the search query, calls YouTube Data API v3 and returns only the public video metadata needed by the player.

Restrict the Google API key to **YouTube Data API v3**. Since requests are made server-side, browser HTTP-referrer restrictions are not appropriate for this server-side key; use API restrictions and any available server-side controls. Monitor the project's YouTube quota in Google Cloud. Search is subject to Google's quota and is not unlimited.

## Player features

- Liquid-glass surfaces, reflective chrome styling and responsive layouts.
- YouTube catalog search and official embedded playback.
- Local audio imports stored in browser IndexedDB.
- Liked tracks stored locally in the browser.
- Queue navigation, shuffle, repeat, seeking, volume and playback speed.
- Three-band browser equalizer for local audio where supported.
- LRCLIB lyrics lookup.

## Limitations

YouTube search quota, catalog availability, embedding permissions, regional availability and playback restrictions are controlled by Google and each video's owner. Some videos cannot be embedded or played in certain regions or contexts.

A browser cannot guarantee bit-perfect output, exclusive USB DAC access or hardware clock switching. Codec support varies by browser and device.

Chromedisk does not bypass DRM, paywalls, private-video restrictions or regional restrictions. It does not extract direct audio streams from YouTube.

## Run and deploy

The UI is a static browser application with a Vercel serverless API route. Deploy the repository to Vercel with `YOUTUBE_API_KEY` configured in the project environment.

## Privacy

Imported audio, liked-track IDs and playback preferences remain in the browser's local storage or IndexedDB. YouTube search queries are sent to the Chromedisk Vercel API route and then to YouTube Data API v3. The API key remains server-side.

## License

See [LICENSE](./LICENSE) for the repository's license. Third-party services and trademarks remain the property of their respective owners.
