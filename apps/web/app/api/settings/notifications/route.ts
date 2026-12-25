import { NextResponse } from 'next/server'
import { requireUserId } from '@/lib/api/actor'
import { RouteError, withRoute } from '@/lib/api/with-route'
import { getLearnerDbForRequest } from '@/lib/auth'
import { liftOwnUnsubscribe, readSuppression } from '@/lib/notifications/preferences/suppression'
import { createDefaultNotificationPreferences } from '@/lib/notifications/preferences/defaults'
import { logSystemError } from '@/lib/monitoring/logger'
import { notificationPreferencesUpdateSchema } from '@/lib/api/contracts/settings'

/** Every category a learner can unsubscribe from. Sign-in and password mails are not one. */
const OPTIONAL_EMAIL_KEYS = [
  'learning_email',
  'achievements_email',
  'certificates_email',
  'portfolio_email',
  'product_updates_email',
  'marketing_email',
] as const

const ALL_OPTIONAL_EMAIL_OFF = Object.fromEntries(OPTIONAL_EMAIL_KEYS.map((key) => [key, false]))

export const GET = withRoute(
  {
    actor: { allow: ['learner'] },
    operation: 'settings.notifications.read',
    domain: 'api',
    summary: 'Unexpected failure reading notification preferences',
  },
  async ({ actor, request }) => {
    const authUserId = requireUserId(actor)

  // Own users row and own preferences row, read under RLS.
  const supabase = await getLearnerDbForRequest(request)

  try {
    const { data: userRow } = await supabase
      .from('users')
      .select('timezone, email')
      .eq('id', authUserId)
      .single()

    const { data: prefRow } = await supabase
      .from('user_notification_preferences')
      .select('*')
      .eq('user_id', authUserId)
      .maybeSingle()

    // While the address is suppressed nothing optional is sent, whatever the row says.
    const email = userRow?.email?.trim().toLowerCase()
    const suppression = email ? await readSuppression(email) : null
    const emailState = suppression
      ? {
          email_blocked: suppression.reason === 'user_unsubscribe' ? 'unsubscribed' : 'undeliverable',
        }
      : {}
    const emailOverrides = suppression ? ALL_OPTIONAL_EMAIL_OFF : {}

    if (!prefRow) {
      const defaultPrefs = createDefaultNotificationPreferences(authUserId)
      return NextResponse.json({
        success: true,
        preferences: {
          in_app_enabled: defaultPrefs.allInApp,
          email_enabled: defaultPrefs.allEmail,
          all_notifications: defaultPrefs.allNotifications,
          all_email: defaultPrefs.allEmail,
          all_in_app: defaultPrefs.allInApp,
          learning_email: defaultPrefs.learning.email,
          learning_in_app: defaultPrefs.learning.inApp,
          achievements_email: defaultPrefs.achievements.email,
          achievements_in_app: defaultPrefs.achievements.inApp,
          security_email: defaultPrefs.security.email,
          security_in_app: defaultPrefs.security.inApp,
          marketing_email: defaultPrefs.marketing.email,
          marketing_in_app: defaultPrefs.marketing.inApp,
          preferred_reminder_hour: defaultPrefs.preferredReminderHour,
          ...emailOverrides,
        },
        ...emailState,
        timezone: (userRow)?.timezone || 'UTC',
      })
    }

    const typedPref = prefRow as Record<string, unknown>
    return NextResponse.json({
      success: true,
      preferences: {
        ...prefRow,
        in_app_enabled: typedPref.all_in_app ?? typedPref.in_app_enabled ?? true,
        email_enabled: typedPref.all_email ?? typedPref.email_enabled ?? true,
        ...emailOverrides,
      },
      ...emailState,
      timezone: (userRow)?.timezone || 'UTC',
    })
  } catch (err) {
    // Rethrown: the wrapper records the incident and returns generic copy with an
    // errorId. This branch previously sent err.message to the client.
    throw err
  }
  }
)

export const PATCH = withRoute(
  {
    actor: { allow: ['learner'] },
    operation: 'settings.notifications.update',
    domain: 'api',
    summary: 'Unexpected failure updating notification preferences',
    body: notificationPreferencesUpdateSchema,
  },
  async ({ actor, body, request }) => {
    const authUserId = requireUserId(actor)

  try {
    // Own-row insert/update policies exist on user_notification_preferences, so the
    // write runs under RLS with the caller's token.
    const learnerDb = await getLearnerDbForRequest(request)

    // Normalize field names between UI form contract and database schema
    const {
      in_app_enabled,
      email_enabled,
      ...rest
    } = body

    // The schema is strict, so `rest` holds only preference columns. user_id is
    // still set last so nothing in the body can ever point the write at another row.
    // The form sends only what the learner changed, so a `true` here is something they just
    // turned on. That lifts their own unsubscribe, never a bounce or a spam complaint.
    const turnedOn = email_enabled === true || OPTIONAL_EMAIL_KEYS.some((key) => rest[key] === true)
    let email: string | undefined
    if (turnedOn) {
      const { data: userRow } = await learnerDb.from('users').select('email').eq('id', authUserId).single()
      email = userRow?.email?.trim().toLowerCase()
    }
    const liftUnsubscribe = email ? (await readSuppression(email))?.reason === 'user_unsubscribe' : false

    const updatePayload: Record<string, unknown> = {
      // Everything the settings page showed as off stays off once the block is gone.
      ...(liftUnsubscribe ? ALL_OPTIONAL_EMAIL_OFF : {}),
      ...rest,
      user_id: authUserId,
      updated_at: new Date().toISOString(),
    }

    if (in_app_enabled !== undefined) {
      updatePayload.all_in_app = in_app_enabled
    }
    if (email_enabled !== undefined) {
      updatePayload.all_email = email_enabled
    }

    const { error } = await learnerDb
        .from('user_notification_preferences')
        .upsert(updatePayload as never, { onConflict: 'user_id' })

    if (error) {
      void logSystemError({
        severity: 'error',
        category: 'db',
        operation: 'settings.notifications.update_preferences',
        message: `Error updating preferences: ${error.message}`,
        userId: authUserId,
        details: { error: error.message },
      })
      throw new RouteError(500, 'SERVER_ERROR', 'Failed to update notification preferences')
    }

    // After the preferences are written, so the lifted address never sees the old ones.
    if (liftUnsubscribe && email && !(await liftOwnUnsubscribe(email))) {
      throw new RouteError(500, 'SERVER_ERROR', 'Your choices were saved, but email is still paused. Please save again.')
    }

    return NextResponse.json({ success: true, updated: body })
  } catch (err) {
    // Rethrown: the wrapper records the incident and returns generic copy with an
    // errorId. This branch previously sent err.message to the client.
    throw err
  }
  }
)
