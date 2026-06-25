/**
 * Generates a random ID using Web Crypto API (no external deps).
 * @param prefix Optional prefix separated by underscore (e.g. "usr" → "usr_abc123...")
 */
export function generateId(prefix = ''): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
  return prefix ? `${prefix}_${hex}` : hex
}
