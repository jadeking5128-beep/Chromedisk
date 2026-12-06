const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'

export function createSatelliteId(): string {
  const bytes = new Uint8Array(12)
  crypto.getRandomValues(bytes)
  const symbols = Array.from(bytes, (byte) => alphabet[byte % alphabet.length])
  return `CD-${symbols.slice(0, 4).join('')}-${symbols.slice(4, 8).join('')}-${symbols.slice(8).join('')}`
}

export function normalizeSatelliteId(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, '')
}

export function isValidSatelliteId(value: string): boolean {
  return /^CD[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{12}$/.test(normalizeSatelliteId(value))
}
