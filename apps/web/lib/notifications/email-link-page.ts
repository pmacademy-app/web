/** What the signed-out pages behind email links share: unsubscribe and pace. */
import { BRAND } from '@/lib/brand'
import type { createServiceRoleClient } from '@/lib/supabase'

export const HTML_HEADERS = { 'Content-Type': 'text/html; charset=utf-8' }

type ServiceClient = ReturnType<typeof createServiceRoleClient>

export function cleanToken(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

/** Token from the URL first (one-click), then from a form body (confirm page). */
export async function readPostToken(request: Request): Promise<string | null> {
  const fromQuery = cleanToken(new URL(request.url).searchParams.get('token'))
  if (fromQuery) return fromQuery

  const contentType = request.headers.get('content-type') || ''
  if (contentType.includes('application/x-www-form-urlencoded') || contentType.includes('multipart/form-data')) {
    try {
      const form = await request.formData()
      return cleanToken(form.get('token'))
    } catch {
      return null
    }
  }
  return null
}

/** Throws on a read error so a database fault is never reported as a bad link. */
export async function findUserIdByToken(supabase: ServiceClient, token: string): Promise<string | null> {
  const { data, error } = await supabase
    .from('user_notification_preferences')
    .select('user_id')
    .eq('unsubscribe_token', token)
    .maybeSingle()

  if (error) throw new Error(`unsubscribe token lookup failed: ${error.message}`)
  return (data as { user_id?: string } | null)?.user_id ?? null
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function renderEmailLinkPage(opts: {
  title: string
  heading: string
  message: string
  tone: 'success' | 'error' | 'confirm'
  /** A button that POSTs the token back to `action`, which may carry its own query. */
  confirm?: { action: string; token: string; label: string }
}) {
  const headingColor = opts.tone === 'error' ? '#dc2626' : BRAND.colors.primary
  const icon = opts.tone === 'success' ? '✓' : opts.tone === 'error' ? '⚠️' : ''
  const { confirm } = opts
  const form = confirm
    ? `<form method="post" action="${confirm.action}${confirm.action.includes('?') ? '&' : '?'}token=${encodeURIComponent(confirm.token)}">
        <input type="hidden" name="token" value="${escapeHtml(confirm.token)}">
        <button type="submit">${confirm.label}</button>
      </form>`
    : ''
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="robots" content="noindex">
    <meta name="color-scheme" content="light">
    <title>${opts.title}</title>
    <style>
      body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: ${BRAND.colors.background}; padding: 40px 20px; text-align: center; color: ${BRAND.colors.foreground}; margin: 0; }
      .card { max-width: 480px; margin: 0 auto; background: #ffffff; padding: 36px 28px; border-radius: 12px; border: 1px solid #e5e7eb; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05); }
      .icon { font-size: 36px; margin-bottom: 12px; }
      h1 { color: ${headingColor}; font-size: 22px; margin: 0 0 12px 0; font-weight: 700; }
      p { color: #4b5563; font-size: 14px; line-height: 1.6; margin: 0 0 20px 0; }
      form { margin: 0 0 16px 0; }
      button { font: inherit; font-size: 14px; font-weight: 600; color: #ffffff; background: ${BRAND.colors.primary}; border: 1px solid ${BRAND.colors.primary}; padding: 10px 20px; border-radius: 6px; cursor: pointer; }
      button:focus-visible, a:focus-visible { outline: 2px solid ${BRAND.colors.primary}; outline-offset: 2px; }
      a { display: inline-block; color: ${BRAND.colors.primary}; font-size: 14px; font-weight: 600; text-decoration: none; border: 1px solid ${BRAND.colors.primary}; padding: 8px 16px; border-radius: 6px; }
      a:hover { background-color: #f3f4f6; }
    </style>
  </head>
  <body>
    <div class="card">
      ${icon ? `<div class="icon">${icon}</div>` : ''}
      <h1>${opts.heading}</h1>
      <p>${opts.message}</p>
      ${form}
      <a href="/settings?tab=notifications">Manage Notification Settings</a>
    </div>
  </body>
</html>`
}
