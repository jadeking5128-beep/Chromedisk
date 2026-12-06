# Chromedisk

Chromedisk is an experimental, account-free peer communication project with a monochrome interface and temporary Satellite ID addressing.

> **Security status:** the repository now contains a Signal Protocol session adapter and WebRTC peer-transport implementation, but the WASM build and two-device end-to-end tests are still being validated. Do not use this build for sensitive communication or treat it as an audited Signal client.

## Architecture

- **Frontend:** React + TypeScript + Vite.
- **Cryptography:** pinned third-party browser WASM adapter around Signal's Rust `libsignal` implementation.
- **Peer transport:** WebRTC DataChannel. Chat payloads are intended to travel directly between peers.
- **Signaling:** Node.js WebSocket service hosted on Render. It forwards temporary Satellite ID discovery, public pre-key bundles, SDP offers/answers, ICE candidates, and encrypted ciphertext packets when direct WebRTC is unavailable.
- **Addressing:** Satellite IDs are random temporary addresses, not authentication credentials or encryption keys.

## Render signaling service

- Service: [chromedisk-signaling](https://chromedisk-signaling.onrender.com)
- Health endpoint: [`/healthz`](https://chromedisk-signaling.onrender.com/healthz)
- WebSocket endpoint: `wss://chromedisk-signaling.onrender.com/signal`
- Region: Singapore; free plan.
- `ALLOWED_ORIGINS` is configured for the production Chromedisk origin.

The server keeps only live Satellite ID → WebSocket references in process memory. It never receives plaintext chat content. It forwards Signal ciphertext immediately when used as a relay, and does not persist packets, conversations, or maintain an offline queue. Connection metadata and ICE/SDP information pass through the signaling service; peers must both be online. Render's free service may sleep when idle.

## Local development

Requirements: Node.js/npm, Git with submodule support, Rust, the `wasm32-unknown-unknown` target, `wasm-pack`, and Protocol Buffers compiler (`protoc`).

```sh
git clone --recurse-submodules https://github.com/jadeking5128-beep/Chromedisk.git
cd Chromedisk
npm install
npm --prefix vendor/libsignal-wasm install
git clone --depth 1 --branch v0.102.3 https://github.com/signalapp/libsignal.git vendor/libsignal-wasm/vendor/libsignal
npm run build:signal
npm run dev
```

The WASM build script copies the generated module and binary into `public/signal/`. The browser loads the WASM module from `https://chromedisk-signaling.onrender.com/signal/libsignal_wasm.js`. GitHub Actions builds the pinned adapter and publishes the generated JS/WASM files to the `signal-wasm-runtime` GitHub Release; Render proxies those public assets with CORS headers. This avoids storing compiled binaries in the application repository.

## Signal adapter provenance and limitations

- Adapter: [theju/libsignal-wasm](https://github.com/theju/libsignal-wasm), pinned at commit `0dca004f340b5aea3fc5eedab3703e75ec95fd28`.
- Its README identifies it as AI-generated and experimental; it is not Signal-endorsed or audited.
- Its vendored upstream baseline is Signal `libsignal` v0.102.3.
- Signal states that external use of `libsignal` is unsupported and APIs may change.
- Adapter license: AGPL-3.0-only. Review obligations before distribution.

## Privacy and security requirements

- No Supabase, database, persistent message queue, or message history.
- No account, email, phone, or password registration.
- No identity/session snapshots in localStorage or IndexedDB. Protocol state is held in browser/WASM memory; session shutdown frees the exposed objects and releases references. This is not a guarantee of secure memory zeroization or forensic erasure.
- Offline delivery is intentionally unsupported.
- A Satellite ID is not proof of identity. Compare the displayed Signal identity fingerprints out-of-band before trusting a peer.
- The initiating peer processes the responder's pre-key bundle. The responder establishes its receiving session by decrypting the first pre-key Signal message; both peers must not independently initiate from each other's bundles.
- Signaling reveals connection metadata and network information such as ICE candidates. This design does not guarantee anonymity.
- No claim of production-grade end-to-end security until the adapter build, protocol exchange, two-device tests, and independent review are complete.

## Current implementation status

| Component | Status |
| --- | --- |
| Monochrome frontend and temporary Satellite IDs | Implemented |
| Render memory-only signaling service | Deployed |
| Signaling + ciphertext-only relay for pre-key bundles and WebRTC negotiation | Implemented; deployment active |
| In-memory Signal pre-key generation and session setup | Implemented in source; build validation pending |
| WebRTC DataChannel chat transport | Implemented in source; two-device verification pending |
| WASM build and frontend asset delivery | CI build + GitHub Release + Render proxy pipeline being validated |
| Two-device encryption/decryption and lifecycle tests | Not yet completed |

