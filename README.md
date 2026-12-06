# Chromedisk

Chromedisk is an experimental, ephemeral peer-communication project with a monochrome interface and Satellite ID addressing.

> **Security status:** this repository is not yet a working messenger. The Signal WASM adapter is an experimental third-party wrapper around Signal's Rust `libsignal` source. Local identity initialization is being integrated; peer session establishment, message encryption/decryption, peer discovery, and transport are not active. Do not use it to send private or sensitive information.

## Phase 1 — browser Signal runtime

- React + TypeScript + Vite application shell.
- Satellite IDs are generated locally using the browser cryptographic random-number generator.
- `vendor/libsignal-wasm` pins the browser adapter source as a Git submodule.
- The adapter compiles Signal's Rust `libsignal` crates to WebAssembly; it does not implement a substitute cipher in JavaScript.
- Local identity initialization keeps the private identity object in runtime memory only.
- No identity/session snapshot, private key, or message is written to localStorage, IndexedDB, cookies, or a database.
- The secure-session boundary fails closed when the WASM bundle is absent or initialization fails.

### Build the Signal WASM bundle

Requirements: Git with submodule support, Node.js/npm, Rust, the `wasm32-unknown-unknown` target, `wasm-pack`, and Protocol Buffers compiler (`protoc`).

Clone the repository including submodules:

```sh
git clone --recurse-submodules https://github.com/jadeking5128-beep/Chromedisk.git
cd Chromedisk
npm install
npm run build:signal
```

If the repository is already cloned:

```sh
git submodule update --init --recursive
npm run build:signal
```

The script builds the adapter and copies its generated browser module and WASM binary into `public/signal/`. Then run the app:

```sh
npm run dev
```

The normal `npm run build` does not automatically compile Rust/WASM, so existing Vercel frontend builds are not forced to install a Rust toolchain. The Signal runtime will remain unavailable in the deployed frontend until a deployment pipeline builds and includes the WASM assets.

### Adapter provenance and limitations

- Adapter: [theju/libsignal-wasm](https://github.com/theju/libsignal-wasm), pinned at commit `0dca004f340b5aea3fc5eedab3703e75ec95fd28`.
- Its README identifies the adapter as AI-generated and experimental.
- Its vendored upstream libsignal baseline is v0.102.3, not necessarily the current upstream release.
- Signal states that libsignal use outside Signal is unsupported and APIs may change.
- The adapter's license is AGPL-3.0-only. Review licensing obligations before distribution.
- This is an integration candidate, not an endorsement or security audit.

## Phase 1 remaining work

1. Build the pinned adapter in a reproducible CI environment.
2. Add browser tests for WASM initialization, identity generation, invalid input handling, and memory-only lifecycle.
3. Review and minimize the adapter's exported API and vendored dependencies.
4. Confirm that no secret material reaches browser storage, logs, analytics, or network requests.

## Ephemeral signaling service

The repository includes a Node.js WebSocket signaling service in `server/` intended for Render.

- WebSocket endpoint: `/signal`; health endpoint: `/healthz`.
- Keeps only currently connected Satellite ID → socket mappings in process memory.
- Forwards connection requests, SDP offers/answers, and ICE candidates directly to online peers.
- Does not accept application chat messages, maintain an offline queue, or write to a database or disk.
- Disconnects and process restarts clear the in-memory peer directory.
- Optional `ALLOWED_ORIGINS` environment variable restricts browser origins (comma-separated exact origins). Configure it to the Chromedisk frontend origin in Render.
- Free Render instances may sleep when idle; the first connection after sleep can take time.

Deploy from Render by creating a Node web service for this repository:
- Build command: `npm install --prefix server --omit=dev`
- Start command: `npm --prefix server start`
- Region: Singapore
- Plan: Free
- Health check path: `/healthz`

After deployment, set the frontend's signaling endpoint to `wss://YOUR-RENDER-SERVICE.onrender.com/signal`.

## Phase 2 — secure transport

1. Establish actual Signal Protocol sessions using pre-key bundles and the Double Ratchet.
2. Integrate browser WebRTC DataChannels so application messages travel peer-to-peer rather than through the signaling service.
3. Forward signaling metadata only; the service must never receive plaintext, private identity keys, or session secrets.
4. Add two-device encryption/decryption, replay, disconnect, expiry, and cleanup tests.

**Current status:** the signaling service is a transport foundation only. The frontend is not yet wired to it, and Signal Protocol session establishment, encrypted messaging, WebRTC negotiation, and two-device tests are not complete. Do not use this build for sensitive communication.

## Privacy design requirements

- No Supabase.
- No persistent message database, message history, or server-side plaintext.
- No conventional account, email, phone, or password registration.
- Satellite ID is an address, not an authentication credential or encryption key.
- No claims of anonymity or end-to-end encryption until implementation and independent review support those claims.
