/**
 * One-time session handoff from prodily.app to dashboard.prodily.app.
 *
 * The session cookies are host-only, so a learner signed in on prodily.app has no
 * session on the dashboard address. Rather than widening those cookies to
 * `.prodily.app` (two cookies with the same name would then coexist in browsers that
 * already hold the host-only one, and either could be read), the proxy on prodily.app
 * seals the refresh token into a short-lived encrypted value and redirects to
 * `/api/auth/handoff` on the dashboard, which exchanges it for a fresh session.
 *
 * Why this is safe enough for a URL:
 *  - AES-256-GCM: unreadable and tamper-evident without the server key.
 *  - 60 second lifetime, checked on open.
 *  - It opens only in the browser it was made for: the redirect also sets a cookie named
 *    after a random value, and the handoff route looks for the one named in the sealed copy.
 *  - The handoff route refreshes immediately, and Supabase rotates refresh tokens, so
 *    the sealed token stops working the moment it is used. A replay after that fails.
 *  - The handoff route answers with `Referrer-Policy: no-referrer` and a redirect, so
 *    the value does not leak onward.
 *
 * Web Crypto only, so it runs in the proxy and in route handlers alike.
 */

const HANDOFF_TTL_MS = 60_000
/** Ties a handoff to one browser. One cookie per handoff, so two tabs moving at once both work. */
export const handoffCookieName = (nonce: string) => `prodily_handoff_${nonce}`
export const HANDOFF_COOKIE_PATH = '/api/auth/handoff'
export const HANDOFF_MAX_AGE_SECONDS = HANDOFF_TTL_MS / 1000
const encoder = new TextEncoder()
const decoder = new TextDecoder()

export interface HandoffPayload {
  /** The refresh token from the prodily.app session. */
  rt: string
  /** Where to land on the dashboard (a same-origin path). */
  next: string
  /** Names the cookie the browser that opens this must hold. */
  nonce: string
  /** Expiry, epoch ms. */
  exp: number
}

function secretMaterial(): string {
  const secret = process.env.SESSION_HANDOFF_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!secret) throw new Error('No key available for the session handoff')
  return `prodily-session-handoff:v1:${secret}`
}

async function key(): Promise<CryptoKey> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(secretMaterial()))
  return crypto.subtle.importKey('raw', digest, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt'])
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const b of bytes) binary += String.fromCharCode(b)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(value: string): Uint8Array {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((value.length + 3) % 4)
  const binary = atob(padded)
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i)
  return out
}

export async function sealHandoff(refreshToken: string, next: string, nonce: string, now = Date.now()): Promise<string> {
  const payload: HandoffPayload = { rt: refreshToken, next, nonce, exp: now + HANDOFF_TTL_MS }
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(), encoder.encode(JSON.stringify(payload)))
  )
  const packed = new Uint8Array(iv.length + cipher.length)
  packed.set(iv, 0)
  packed.set(cipher, iv.length)
  return toBase64Url(packed)
}

/** The payload, or null when the value is malformed, tampered with or expired. */
export async function openHandoff(sealed: string, now = Date.now()): Promise<HandoffPayload | null> {
  try {
    const packed = fromBase64Url(sealed)
    if (packed.length < 13) return null
    const iv = packed.slice(0, 12)
    const cipher = packed.slice(12)
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, await key(), cipher)
    const payload = JSON.parse(decoder.decode(plain)) as Partial<HandoffPayload>
    if (typeof payload.rt !== 'string' || !payload.rt) return null
    if (typeof payload.next !== 'string') return null
    if (typeof payload.nonce !== 'string' || !payload.nonce) return null
    if (typeof payload.exp !== 'number' || payload.exp < now) return null
    return { rt: payload.rt, next: payload.next, nonce: payload.nonce, exp: payload.exp }
  } catch {
    return null
  }
}
