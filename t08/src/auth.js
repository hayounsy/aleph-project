export const CHALLENGE_TTL_SECONDS = 120;
export const SESSION_TTL_SECONDS = 60 * 60 * 8;

export function nowSeconds() { return Math.floor(Date.now() / 1000); }
export function bytesToB64url(bytes) {
  let raw = '';
  for (const b of bytes) raw += String.fromCharCode(b);
  return btoa(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}
export function b64urlToBytes(input) {
  if (typeof input !== 'string' || !/^[A-Za-z0-9_-]+$/.test(input)) throw new Error('INVALID_BASE64URL');
  const raw = atob(input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - input.length % 4) % 4));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}
export function randomToken() { return bytesToB64url(crypto.getRandomValues(new Uint8Array(32))); }
export async function tokenHash(token) {
  const data = new TextEncoder().encode(token);
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', data))].map(n => n.toString(16).padStart(2, '0')).join('');
}
export function parseSessionCookie(value = '') {
  const item = value.split(';').map(s => s.trim()).find(s => s.startsWith('__Host-t08_session='));
  return item ? item.slice('__Host-t08_session='.length) : '';
}
export function sessionCookie(token, maxAge = SESSION_TTL_SECONDS, secure = true) {
  return `__Host-t08_session=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}
export function safeName(v) { return (typeof v === 'string' ? v : '').trim().slice(0, 40); }
export function allowedOwner(requested, actual) { return requested === actual; }
export function isChallengeLive(row, purpose, now = nowSeconds()) {
  return Boolean(row && row.purpose === purpose && !row.consumed_at && row.expires_at > now);
}
export function noStoreHeaders(extra = {}) { return { 'Cache-Control': 'no-store, private', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', ...extra }; }
