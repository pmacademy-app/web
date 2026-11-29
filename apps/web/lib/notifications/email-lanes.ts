import type { EmailProviderName } from './config'

/**
 * Two email lanes, each with its own providers and daily allowance.
 *
 *   transactional  auth, OTPs, password resets and one-off triggers (welcome,
 *                  achievements, capstone reviews, admin messages).
 *                  Resend first (100/day), then Brevo, which may use its whole 300.
 *   marketing      broadcasts and campaigns, plus the scheduled non-urgent mail:
 *                  daily reminders, weekly recaps, lifecycle (comeback) emails and
 *                  proof nudges. Brevo only, capped at 280/day, so 20 Brevo sends a
 *                  day always stay free for transactional overflow. Never falls back
 *                  to Resend: Resend's 100 belong to sign-in and resets.
 *
 * Both lanes draw on the same per-provider counter (email_provider_quota, one row per
 * provider per UTC day). Marketing simply stops at a lower ceiling: once Brevo's count
 * reaches 280 a marketing send is refused, while a transactional send can still use
 * 281 to 300. Counters reset at 00:00 UTC.
 *
 * Limits can be tuned with env vars without a code change:
 *   RESEND_DAILY_LIMIT (100), BREVO_DAILY_LIMIT (300), BREVO_TRANSACTIONAL_RESERVE (20).
 */
export type EmailLane = 'transactional' | 'marketing'

function envInt(name: string, fallback: number): number {
  const raw = Number(process.env[name])
  return Number.isFinite(raw) && raw >= 0 ? Math.floor(raw) : fallback
}

export function providerDailyLimit(provider: EmailProviderName): number {
  return provider === 'resend' ? envInt('RESEND_DAILY_LIMIT', 100) : envInt('BREVO_DAILY_LIMIT', 300)
}

/** Brevo sends a day held back for transactional overflow. */
export function brevoTransactionalReserve(): number {
  return Math.min(providerDailyLimit('brevo'), envInt('BREVO_TRANSACTIONAL_RESERVE', 20))
}

/** The marketing lane's daily ceiling on Brevo (300 - 20 = 280 by default). */
export function marketingDailyCap(): number {
  return Math.max(0, providerDailyLimit('brevo') - brevoTransactionalReserve())
}

/** Everything both providers can send in a day (400 by default). */
export function totalDailyCapacity(): number {
  return providerDailyLimit('resend') + providerDailyLimit('brevo')
}

export interface LaneStep {
  provider: EmailProviderName
  /** The ceiling to reserve against on that provider's counter. */
  limit: number
}

/** Providers to try in order, with the ceiling each may use, for a lane. */
export function laneProviders(lane: EmailLane): LaneStep[] {
  if (lane === 'marketing') return [{ provider: 'brevo', limit: marketingDailyCap() }]
  return [
    { provider: 'resend', limit: providerDailyLimit('resend') },
    { provider: 'brevo', limit: providerDailyLimit('brevo') },
  ]
}

/**
 * The lane's steps limited to providers that have credentials. With none configured
 * (local development, tests, simulated sends) the lane's normal order is kept, so the
 * simulated transport still runs instead of every send being refused.
 */
export function usableLaneProviders(lane: EmailLane, isConfigured: (p: EmailProviderName) => boolean): LaneStep[] {
  const steps = laneProviders(lane)
  const configured = steps.filter((s) => isConfigured(s.provider))
  return configured.length > 0 ? configured : steps
}

const MARKETING_TEMPLATE_KEYS = new Set(['learning.daily_reminder', 'learning.weekly_recap'])
const MARKETING_TEMPLATE_PREFIXES = ['marketing.', 'lifecycle.', 'nudge.']

/** The queue's bulk priority (PRIORITY_MATRIX.bulk.level). */
const BULK_PRIORITY = 10

export interface LaneInput {
  templateKey: string
  priority?: number | null
  broadcastId?: string | null
}

/** Which lane a message belongs to. Auth templates are always transactional. */
export function laneFor(input: LaneInput): EmailLane {
  const key = input.templateKey || ''
  if (key.startsWith('auth.')) return 'transactional'
  if (input.broadcastId) return 'marketing'
  if (typeof input.priority === 'number' && input.priority >= BULK_PRIORITY) return 'marketing'
  if (MARKETING_TEMPLATE_KEYS.has(key)) return 'marketing'
  if (MARKETING_TEMPLATE_PREFIXES.some((p) => key.startsWith(p))) return 'marketing'
  return 'transactional'
}

/**
 * Marketing sends are spaced out instead of sent in a burst: at most this many per
 * queue run (every 5 minutes), one after another with MARKETING_SEND_GAP_MS between
 * them. 280 a day then spreads over the day rather than leaving in one go.
 */
export const MARKETING_SENDS_PER_RUN = envInt('MARKETING_SENDS_PER_RUN', 6)
export const MARKETING_SEND_GAP_MS = envInt('MARKETING_SEND_GAP_MS', 2_000)

/** Milliseconds until the next 00:00 UTC, plus a small spread so a backlog does not all fire at once. */
export function msUntilNextUtcDay(now = new Date(), spreadMs = 15 * 60 * 1000): number {
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0)
  return Math.max(60_000, next - now.getTime()) + Math.floor(Math.random() * spreadMs)
}
