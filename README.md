# Chromedisk

Chromedisk is a monochrome, browser-first listening environment for independent music discovery, live internet radio, and a personal audio library.

## Features
- Search and stream independent music from the Jamendo catalog.
- Discover live stations through the Radio Browser directory.
- Persistent liked tracks and imported local audio.
- Queue-based playback, shuffle, repeat, seeking, volume and playback speed.
- Three-band browser equalizer and LRCLIB lyric lookup.
- Responsive desktop and mobile layouts.

## Run
This is a static web app. Open `index.html` locally or deploy the repository to Vercel.

## Music sources and setup
Chromedisk uses the Jamendo v3 read API for music discovery and audio stream URLs. The interface includes a public testing client ID for evaluation only. Register an application at [Jamendo Developer](https://developer.jamendo.com/) and replace the client ID in Settings for continued use.

Live radio discovery uses the community-maintained [Radio Browser API](https://docs.radio-browser.info/). Radio streams are hosted by their respective broadcasters; station availability, geographic restrictions, and playback compatibility vary.

Lyrics are requested from [LRCLIB](https://lrclib.net/). Imported audio and liked-track IDs are stored in the browser; they are not uploaded by this static app.

## Browser limitations
A browser cannot reproduce Android-only services such as exclusive USB DAC output, native background playback, Android Auto, platform downloads, or native notification controls. Stream availability depends on source CORS, codecs, network access, and the browser.

## Open-source notices
This web adaptation includes modified portions of [LastWave-Native](https://github.com/Clash-Projects/LastWave-Native), Copyright © the original contributors, licensed under GNU GPL version 3.0. Modifications for Chromedisk are dated 2026-12-05. This combined derivative is distributed under GPL-3.0; see [LICENSE](./LICENSE). Original source and notices remain available in the upstream repository.

Chromedisk is an independent project and is not affiliated with, endorsed by, or sponsored by the upstream project, Jamendo, Radio Browser, LRCLIB, Google, YouTube, Spotify, or other music services.
