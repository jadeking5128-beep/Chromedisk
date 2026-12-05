# LastWave Web

A browser-based listening interface inspired by the feature set and visual direction of LastWave Native. This is an independent web implementation, not an official product or an endorsed project of Clash Projects.

## Current web build

- Responsive desktop and mobile player UI
- Import local audio files into browser storage (IndexedDB)
- Local library, search, liked tracks and recently played
- Playback queue, shuffle, repeat, seek, volume and playback speed
- Browser Web Audio equalizer (low / presence / high)
- Lyrics lookup through LRCLIB, including synced-line highlighting when timestamps are available
- Playlist creation stored in browser local storage

## Run locally

Open `index.html` in a modern browser, or serve the folder with any static web server.

## Deploy to Vercel

Import this repository into Vercel. It is a static site; no build command is required and the output directory is the repository root.

## Scope and limitations

This web version does not reproduce Android-only functionality such as USB DAC exclusive mode, Android Auto, native background playback, Android widgets, or native audio pipeline processing. Streaming catalog integrations and account sync are not included in this first browser build. Imported audio remains in the current browser profile and is not uploaded to a server.

## Credits and trademarks

LastWave is an independent project by Clash Projects. This repository is a third-party web implementation and is not affiliated with, sponsored by, or endorsed by Clash Projects, Google, YouTube, Spotify, Apple, or Last.fm. Product names and trademarks belong to their respective owners.
