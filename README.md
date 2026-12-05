# Chromedisk

Chromedisk is a monochrome, browser-first music discovery and listening interface.

## Playback architecture

- Music discovery through the official YouTube Data API v3.
- Playback through the official YouTube IFrame Player API. The YouTube player remains visible in the Now Playing view.
- Search results are filtered for embeddable videos where the API exposes that status.
- Live radio through the community-maintained Radio Browser directory.
- Lyrics lookup through LRCLIB.
- Local audio imports and liked-track IDs stored in the browser.
- Responsive desktop/mobile interface with queue navigation, shuffle, repeat, seeking, volume and playback speed.

## Configure YouTube discovery on Vercel

1. In Google Cloud Console, create a project and enable **YouTube Data API v3**.
2. Create an API key and restrict it to YouTube Data API v3.
3. In Vercel, open the Chromedisk project → Settings → Environment Variables.
4. Add `YOUTUBE_API_KEY` with the key value for Production and Preview as needed.
5. Redeploy the project.

The key is read only by the serverless endpoint at `/api/search`; it is not embedded in the browser bundle or committed to GitHub. Search requests consume YouTube Data API quota. Monitor quota in Google Cloud Console.

## Browser playback limitations

Chromedisk is a web application, not a port of LastWave's native Android/desktop audio engine. It does not resolve or proxy private YouTube Music audio stream URLs. Search results are YouTube video results and play through YouTube's official embedded player. Some videos may be unavailable, region-restricted, age-restricted, or disallow embedding. Chromedisk does not bypass those restrictions.

The YouTube Data API does not expose the full YouTube Music catalog or provide direct audio stream URLs. As a result, Chromedisk cannot guarantee a one-to-one copy of LastWave's native track catalog or native playback behavior.

Radio streams are hosted by their respective broadcasters; availability and browser compatibility vary. Imported local audio is stored in browser IndexedDB and is not uploaded.

## Run locally

Configure `YOUTUBE_API_KEY` in a local `.env.local` file and run the Vercel development server. Do not commit environment files or API keys.

## Attribution and licensing

Chromedisk is an independent project. The repository's GPL-3.0 license applies to the project as distributed. Third-party services and trademarks remain the property of their respective owners. Chromedisk is not affiliated with or endorsed by YouTube, Google, LastWave, or Radio Browser.