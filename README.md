# Chromedisk

Chromedisk is an experimental, ephemeral peer-communication project with a monochrome interface and Satellite ID addressing.

> **Security status:** this repository is currently a Phase 1 interface and identity-addressing foundation. It is not yet a working messenger. Peer discovery, transport, and Signal Protocol encryption are not active. Do not use it to send private or sensitive information.

## Phase 1 — foundation

- React + TypeScript + Vite application shell.
- Satellite IDs are generated locally using the browser cryptographic random-number generator.
- IDs are held in application memory only; there is no account system, database, or message archive.
- The UI clearly distinguishes a Satellite ID (an address) from cryptographic identity and session keys.
- The secure-session boundary fails closed. It does not silently substitute a homemade cipher or transmit plaintext.

## Phase 2 — secure transport

The next phase must implement and test:

1. A browser-capable integration of the actual Signal Protocol implementation from [signalapp/libsignal](https://github.com/signalapp/libsignal), including identity keys, pre-key material, session setup, and Double Ratchet message encryption.
2. A short-lived signaling and relay service, following relevant design patterns from [signalapp/Signal-Server](https://github.com/signalapp/Signal-Server), but without adopting persistent message queues or conversation storage.
3. Encrypted packet forwarding only. The relay must not receive plaintext, private identity keys, or session secrets.
4. In-memory-only message and session handling, with explicit cleanup on disconnect, expiry, and page teardown.
5. Tests for two-party session establishment, encryption/decryption, replay handling, key changes, disconnect cleanup, and absence of persistent message storage.

### Important libsignal integration constraint

Signal publishes a TypeScript/Node package, but its own README says the library is intended for Signal's clients and server and that use outside Signal is unsupported. Its NPM package uses native platform bindings; it must not be assumed to run inside a browser bundle. Phase 2 must resolve this properly—such as by building and auditing an appropriate browser-compatible binding—rather than moving users' private keys to a server or substituting WebCrypto and calling it Signal Protocol.

Review the upstream API, version, build constraints, and AGPL-3.0-only license before integration. Any distribution must comply with the applicable license.

## Run locally

```sh
npm install
npm run dev
```

Type-check and build:

```sh
npm run typecheck
npm run build
```

## Privacy design requirements

- No Supabase.
- No persistent message database, message history, or server-side plaintext.
- No conventional account, email, phone, or password registration.
- Satellite ID is an address, not an authentication credential or encryption key.
- No claims of anonymity or end-to-end encryption until implementation and independent review support those claims.
