/**
 * Cryptographic boundary for Chromedisk.
 *
 * IMPORTANT: No fallback cipher is provided. The UI must not send plaintext or
 * claim E2EE until a browser-compatible, audited libsignal integration exists.
 * Signal's published Node package uses native bindings and is not a browser
 * implementation. Keep private identity/session material on the endpoint.
 */
export type SecureSessionState = 'unavailable' | 'ready' | 'closed'

export class SecureSession {
  readonly state: SecureSessionState = 'unavailable'

  async initialize(): Promise<never> {
    throw new Error(
      'Signal Protocol runtime is not connected yet. Secure messaging remains disabled until the libsignal client is integrated and verified.',
    )
  }

  close(): void {
    // Reserved for zeroization and disposal by the eventual libsignal adapter.
  }
}
