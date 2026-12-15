/**
 * Where a signup came from, captured without cookies. Pure helpers: safe to import
 * from client code. Server-only parts live in signup-attribution-server.ts.
 *
 * The signup page reads `utm_*` from its own URL and posts them in the signup body,
 * together with an optional self-reported "How did you hear about Prodily?" answer.
 * Everything here is attacker-controlled input: it is lowercased, restricted to a
 * small alphabet, length-capped, and dropped when it does not fit. It is never logged
 * (values) and never joined to anything personal.
 */

export const MAX_ATTRIBUTION_VALUE_LENGTH = 64

/** After lowercasing: letters, digits, underscore, dot, hyphen. */
const ATTRIBUTION_VALUE_RE = /^[a-z0-9_.-]+$/

/** Fixed options for the optional self-reported select. `value` is what is stored. */
export const HEARD_FROM_OPTIONS = [
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'youtube', label: 'YouTube' },
  { value: 'google_search', label: 'Google search' },
  { value: 'friend_or_classmate', label: 'Friend or classmate' },
  { value: 'reddit_or_community', label: 'Reddit or community' },
  { value: 'other', label: 'Other' },
] as const

export type HeardFromValue = (typeof HEARD_FROM_OPTIONS)[number]['value']

const HEARD_FROM_SET: ReadonlySet<string> = new Set(HEARD_FROM_OPTIONS.map((o) => o.value))

export interface SignupAttribution {
  source?: string
  medium?: string
  campaign?: string
  content?: string
  heardFrom?: HeardFromValue
}

/** The URL parameter behind each field. */
export const UTM_PARAM_KEYS = {
  source: 'utm_source',
  medium: 'utm_medium',
  campaign: 'utm_campaign',
  content: 'utm_content',
} as const

/**
 * Trims and lowercases one value. Returns null when it is empty, longer than 64
 * characters, or has any character outside [a-z0-9_.-]. A bad value is dropped whole
 * rather than repaired, so junk never turns into a plausible-looking label.
 */
export function sanitizeAttributionValue(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const value = raw.trim().toLowerCase()
  if (value.length === 0 || value.length > MAX_ATTRIBUTION_VALUE_LENGTH) return null
  return ATTRIBUTION_VALUE_RE.test(value) ? value : null
}

/** The select value, or null when it is not one of the fixed options. */
export function sanitizeHeardFrom(raw: unknown): HeardFromValue | null {
  const value = sanitizeAttributionValue(raw)
  return value !== null && HEARD_FROM_SET.has(value) ? (value as HeardFromValue) : null
}

/** Sanitizes an untrusted object. Returns null when nothing usable is left. */
export function sanitizeSignupAttribution(input: unknown): SignupAttribution | null {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) return null
  const raw = input as Record<string, unknown>
  const out: SignupAttribution = {}
  const source = sanitizeAttributionValue(raw.source)
  const medium = sanitizeAttributionValue(raw.medium)
  const campaign = sanitizeAttributionValue(raw.campaign)
  const content = sanitizeAttributionValue(raw.content)
  const heardFrom = sanitizeHeardFrom(raw.heardFrom)
  if (source) out.source = source
  if (medium) out.medium = medium
  if (campaign) out.campaign = campaign
  if (content) out.content = content
  if (heardFrom) out.heardFrom = heardFrom
  return Object.keys(out).length > 0 ? out : null
}

/** Reads the four UTM parameters from a page's search params (server or client). */
export function readUtmFromSearchParams(
  params: Record<string, string | string[] | undefined>
): SignupAttribution | null {
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)
  return sanitizeSignupAttribution({
    source: first(params[UTM_PARAM_KEYS.source]),
    medium: first(params[UTM_PARAM_KEYS.medium]),
    campaign: first(params[UTM_PARAM_KEYS.campaign]),
    content: first(params[UTM_PARAM_KEYS.content]),
  })
}

/** Product event properties for the 'signup' event. Flat keys, only the ones present. */
export function attributionEventProperties(attr: SignupAttribution | null | undefined): Record<string, string> {
  const props: Record<string, string> = {}
  if (!attr) return props
  if (attr.source) props.utm_source = attr.source
  if (attr.medium) props.utm_medium = attr.medium
  if (attr.campaign) props.utm_campaign = attr.campaign
  if (attr.content) props.utm_content = attr.content
  if (attr.heardFrom) props.heard_from = attr.heardFrom
  return props
}

/**
 * Appends the visitor's own utm_* parameters (from the marketing page URL) to a
 * link to the signup page, so they survive the hop to dashboard.prodily.app/signup.
 * Values are sanitized, existing query params on `href` win, and a link with no
 * usable utm values is returned unchanged. Pure: pass `window.location.search`.
 */
export function withForwardedUtm(href: string, search: string): string {
  const incoming = new URLSearchParams(search)
  const utm = readUtmFromSearchParams(Object.fromEntries(incoming.entries()))
  if (!utm) return href
  const hashAt = href.indexOf('#')
  const hash = hashAt >= 0 ? href.slice(hashAt) : ''
  const beforeHash = hashAt >= 0 ? href.slice(0, hashAt) : href
  const queryAt = beforeHash.indexOf('?')
  const base = queryAt >= 0 ? beforeHash.slice(0, queryAt) : beforeHash
  const params = new URLSearchParams(queryAt >= 0 ? beforeHash.slice(queryAt + 1) : '')
  for (const [field, key] of Object.entries(UTM_PARAM_KEYS)) {
    const value = utm[field as keyof typeof UTM_PARAM_KEYS]
    if (value && !params.has(key)) params.set(key, value)
  }
  const query = params.toString()
  return `${base}${query ? `?${query}` : ''}${hash}`
}
