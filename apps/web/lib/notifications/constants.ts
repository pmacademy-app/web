import type { PriorityDefinition, NotificationPriorityLevel } from './types'

/**
 * Notification Priority Matrix Definitions
 */
export const PRIORITY_MATRIX: Record<NotificationPriorityLevel, PriorityDefinition> = {
  critical: {
    name: 'critical',
    numericValue: 1,
    maxRetries: 5,
    initialRetryDelayMinutes: 1,
    rateLimitCategory: 'none',
    allowBypassPreferences: true,
    allowBypassRateLimits: true,
  },
  high: {
    name: 'high',
    numericValue: 2,
    maxRetries: 3,
    initialRetryDelayMinutes: 5,
    rateLimitCategory: 'none',
    allowBypassPreferences: false,
    allowBypassRateLimits: true,
  },
  medium: {
    name: 'medium',
    numericValue: 5,
    maxRetries: 3,
    initialRetryDelayMinutes: 15,
    rateLimitCategory: 'standard',
    allowBypassPreferences: false,
    allowBypassRateLimits: false,
  },
  low: {
    name: 'low',
    numericValue: 8,
    maxRetries: 2,
    initialRetryDelayMinutes: 60,
    rateLimitCategory: 'reminders',
    allowBypassPreferences: false,
    allowBypassRateLimits: false,
  },
  bulk: {
    name: 'bulk',
    numericValue: 10,
    maxRetries: 1,
    initialRetryDelayMinutes: 240,
    rateLimitCategory: 'marketing',
    allowBypassPreferences: false,
    allowBypassRateLimits: false,
  },
}

/** The preference that decides whether a learner gets broadcast emails, when queued and when sent. */
export const BROADCAST_EMAIL_CATEGORY = 'learning' as const
