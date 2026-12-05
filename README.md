# Chromedisk

Chromedisk is a browser-first music player with a liquid-glass and polished-chrome interface. It combines independent music catalogs, live radio, a local audio library and optional user-connected provider modules.

## Built-in sources

- **YouTube** — primary catalog when a YouTube Data API v3 key is configured. Search results use the official Data API; playback uses YouTube's official embedded IFrame player. Chromedisk does not extract direct audio streams from YouTube.
- **Audius** — independent music discovery and direct MP3 streaming through its public discovery infrastructure.
- **Jamendo** — independent catalog search and MP3 VBR streams. Add your own Jamendo read-only `client_id` in Settings. Track license metadata is retained; usage must follow the artist's license and Jamendo's API terms.
- **SoundCloud** — public, playable-track search and stream resolution. Requires a registered SoundCloud application and an OAuth access token entered in Settings. Restricted, blocked or non-progressive tracks may not play.
- **Internet Archive** — audio search with license metadata checks. Only items with explicit Creative Commons or public-domain license metadata are considered; available formats vary by item.
- **Radio Browser** — live internet radio discovery and playback. Radio availability and stream reliability are controlled by station operators.

The YouTube API key, Jamendo client ID and SoundCloud access token are stored in the current browser's local storage. A SoundCloud access token is sensitive: do not share it or enter a client secret. Clear credentials from Settings or browser storage when no longer needed. Credentials are not synced across devices.

## Player features

- Liquid-glass panels, chrome styling, responsive desktop/mobile navigation.
- Unified search across configured on-demand providers.
- Artwork, artist, album, duration and provider metadata.
- Queue navigation, shuffle, repeat, seeking, volume and playback speed.
- Local audio imports stored in browser IndexedDB.
- Liked tracks stored locally in the browser.
- Three-band browser equalizer where supported. External streams may bypass Web Audio processing to avoid playback/CORS failures.
- LRCLIB lyrics lookup.
- Optional user-hosted provider modules, including background exact-match FLAC upgrades.

## YouTube setup

1. Create or select a project in Google Cloud Console.
2. Enable YouTube Data API v3 for that project.
3. Create an API key and restrict it to the YouTube Data API and the Chromedisk website's HTTP referrers.
4. Open Chromedisk Settings, paste the key and save it.

The browser uses the key for YouTube search. Protect it with API restrictions and monitor its quota in Google Cloud. The default YouTube Data API quota includes a separate search request allowance; it is not unlimited. The embedded player is controlled through the official IFrame Player API.

## Catalog and quality limitations

Chromedisk does not provide an unlimited commercial music catalog. Provider catalogs, stream permissions, regional availability, rate limits and playback formats are controlled by each service. Audius and Jamendo streams are not guaranteed to be lossless. SoundCloud may return playable, preview-only or blocked tracks. FLAC playback depends on the actual source file and browser codec support.

The app does not bypass DRM, paywalls, private-track restrictions, regional restrictions or provider authentication. Only use streams you are authorized to access.

## Provider module protocol

Provider modules are configured in Settings and fetched directly by the browser. A provider must:

- Be served over HTTPS.
- Allow cross-origin browser requests (CORS) from the Chromedisk origin.
- Expose a JSON manifest at the URL entered by the user.
- Expose a search endpoint that accepts a `q` query parameter.
- Return direct, browser-playable HTTPS audio URLs for content it is authorized to distribute.

Example manifest:

```json
{
  "name": "Example Music Provider",
  "version": "1.0.0",
  "searchEndpoint": "https://provider.example/api/search",
  "losslessSearchEndpoint": "https://provider.example/api/lossless"
}
```

Example search response:

```json
{
  "items": [
    {
      "id": "track-001",
      "title": "Example Track",
      "artist": "Example Artist",
      "album": "Example Release",
      "artwork": "https://provider.example/art/track-001.jpg",
      "duration": 214,
      "streamUrl": "https://cdn.provider.example/audio/track-001.flac",
      "format": "flac",
      "quality": "lossless"
    }
  ]
}
```

The optional lossless endpoint accepts the same `q` parameter and returns exact title/artist matches with `format: "flac"` and a direct HTTPS `streamUrl`. Chromedisk starts the initial stream first, then checks configured lossless endpoints in the background. It switches only when an exact match is found and preserves the playback position. The manifest is a data contract, not a resolver for protected third-party services. Only connect providers you trust.

## Browser limitations

A browser cannot guarantee bit-perfect output, exclusive USB DAC access or hardware clock switching. Codec support varies by browser and device. External stream URLs may expire, require provider headers or be unavailable in some regions. A provider may also change its API or rate limits without notice.

## Run and deploy

Chromedisk is a static browser application. Serve the repository root with any static HTTP server for local development, or deploy the repository to Vercel. Some providers require user-supplied credentials; there is no single credential that unlocks every catalog.

## Privacy

Local imports, liked-track IDs and provider credentials remain in the browser's local storage or IndexedDB. Audio streams and metadata are requested from the selected third-party provider. Review each provider's privacy policy and terms before connecting it.

## License

See [LICENSE](./LICENSE) for the repository's license. Third-party services and trademarks remain the property of their respective owners.
