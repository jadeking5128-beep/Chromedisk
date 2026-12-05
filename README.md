# Chromedisk

Chromedisk is an independent, monochrome music player with a liquid-glass interface. It is browser-first and supports live radio, local audio libraries, lyrics lookup, and user-connected music provider modules.

## Current capabilities

- Liquid-glass surfaces, translucent navigation and floating playback controls.
- Live radio discovery and playback through Radio Browser.
- Local audio imports stored in browser IndexedDB.
- User-configured provider modules with connection checks.
- Queue navigation, shuffle, repeat, seeking, volume and playback speed.
- Three-band browser equalizer where supported.
- LRCLIB lyrics lookup.
- Liked tracks stored locally in the browser.

## No paid API requirement

Chromedisk does not require a YouTube Data API key, paid subscription, or application-owned API credential. The app itself does not impose a search quota. Provider availability and any limits imposed by an external provider remain outside Chromedisk's control.

Live radio is freely discoverable, but it is not equivalent to an unlimited on-demand commercial music catalogue. Chromedisk does not claim that every commercial track is available for free. Local playback works with audio files the listener supplies.

## Provider module protocol

Provider modules are configured in Settings and are fetched directly by the browser. A provider must:
- Be served over HTTPS.
- Allow cross-origin browser requests (CORS) from the Chromedisk origin.
- Expose a JSON manifest at the URL entered by the user.
- Expose a search endpoint that accepts a `q` query parameter. Optionally expose `losslessSearchEndpoint` in the manifest for background FLAC matching.
- Return playable HTTPS stream URLs for audio the provider is authorized to distribute.

Example manifest:

```json
{
  "name": "Example Music Provider",
  "version": "1.0.0",
  "searchEndpoint": "https://provider.example/api/search",\n  "losslessSearchEndpoint": "https://provider.example/api/lossless"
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

The `streamUrl` must be a direct, browser-playable audio resource. Browser codec support varies. The optional lossless endpoint accepts the same `q` parameter and returns exact title/artist matches with `format: "flac"` and a direct HTTPS `streamUrl`. Chromedisk starts the initial stream first, then checks configured lossless endpoints in the background; if an exact FLAC match is found, it switches streams while preserving the playback position. The manifest and search response are data contracts, not a resolver for protected third-party services. Do not use modules to bypass paywalls, DRM, authentication, or access controls. Only connect providers you trust.

Provider configuration is stored in local browser storage. It is not synced between devices. A module may be removed at any time from Settings.

## Browser limitations

A web browser cannot guarantee bit-perfect output, exclusive USB DAC access, or hardware clock switching. FLAC playback depends on browser codec support and on the provider actually supplying a lossless source. A browser app also cannot guarantee uninterrupted playback when the provider changes or expires stream URLs.

## Run and deploy

This is a static browser application with no mandatory server-side API key. Deploy the repository to Vercel as a static site. For local development, serve the project root with any static HTTP server.

## Privacy

Local imports and liked-track IDs remain in the browser. Connected provider URLs are stored locally. Audio streams and metadata are requested directly from the selected provider. Radio Browser and LRCLIB are third-party services.

## License

See [LICENSE](./LICENSE) for the repository's license. Third-party services and trademarks remain the property of their respective owners.
