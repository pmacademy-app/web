import { renderEmailTemplate } from '@/emails'
import { sendGovernedEmail } from '@/lib/email-governance'
import { logSystemError } from '@/lib/monitoring/logger'
import { EmailAutomationsService } from '@/lib/notifications/automations/service'

/** Best effort and never throws. The switch is read fail-closed: unreadable means no email. */
export async function sendContactAutoReply(to: string, messageId: string): Promise<void> {
  try {
    const { globalPause, automations } = await EmailAutomationsService.readSwitches()
    if (globalPause || !automations.find((a) => a.key === 'contact.auto_reply')?.enabled) return

    const { subject, html, text } = await renderEmailTemplate('contact.auto_reply', {})
    const result = await sendGovernedEmail({
      purpose: 'contact.auto_reply',
      to,
      subject,
      html,
      text,
      idempotencyKey: `contact-auto-reply:${messageId}`,
    })
    // A refusal (limit, suppression, quota) is expected; only a provider failure is worth a log.
    if (!result.sent && !result.blocked) throw new Error(result.error || 'provider refused')
  } catch (err) {
    void logSystemError({
      severity: 'warning',
      category: 'email',
      operation: 'contact.auto_reply',
      message: `Contact auto-reply failed for message ID ${messageId}: ${err instanceof Error ? err.message : String(err)}`,
      details: { messageId },
    })
  }
}
