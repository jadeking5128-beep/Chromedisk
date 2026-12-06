/**
 * Browser adapter boundary for the experimental libsignal WASM wrapper.
 *
 * The wrapper source is pinned as a Git submodule. Run `npm run build:signal`
 * to compile it and copy its browser artifacts into public/signal/.
 *
 * No protocol state or private key bytes are written to browser storage.
 * This is local identity initialization only; it does not establish a peer
 * session, encrypt messages, or provide anonymity.
 */

type WasmIdentityKeyPair = {
  publicKey: { serialize(): Uint8Array; free?: () => void }
  free?: () => void
}

type SignalWasmModule = {
  default: () => Promise<unknown>
  IdentityKeyPair: { generate(): WasmIdentityKeyPair }
}

export type SecureSessionState = 'unavailable' | 'ready' | 'closed'

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

export class SecureSession {
  private identity: WasmIdentityKeyPair | null = null
  private stateValue: SecureSessionState = 'unavailable'
  private fingerprintValue: string | null = null

  get state(): SecureSessionState {
    return this.stateValue
  }

  get publicKeyFingerprint(): string | null {
    return this.fingerprintValue
  }

  async initialize(): Promise<{ publicKeyFingerprint: string }> {
    if (this.stateValue === 'ready' && this.fingerprintValue) {
      return { publicKeyFingerprint: this.fingerprintValue }
    }

    try {
      const moduleUrl = '/signal/libsignal_wasm.js'
      const wasm = (await import(/* @vite-ignore */ moduleUrl)) as SignalWasmModule
      await wasm.default()

      const identity = wasm.IdentityKeyPair.generate()
      const publicKey = identity.publicKey
      const serializedPublicKey = publicKey.serialize()

      if (!(serializedPublicKey instanceof Uint8Array) || serializedPublicKey.length === 0) {
        identity.free?.()
        publicKey.free?.()
        throw new Error('libsignal returned an invalid public identity key.')
      }

      this.identity = identity
      this.fingerprintValue = toHex(serializedPublicKey)
      this.stateValue = 'ready'
      publicKey.free?.()

      return { publicKeyFingerprint: this.fingerprintValue }
    } catch (error) {
      this.close()
      const detail = error instanceof Error ? error.message : 'Unknown WASM initialization error.'
      throw new Error(
        `Signal WASM runtime unavailable. Run npm run build:signal and reload. Details: ${detail}`,
      )
    }
  }

  close(): void {
    this.identity?.free?.()
    this.identity = null
    this.fingerprintValue = null
    this.stateValue = 'closed'
  }
}
