import { describe, expect, it } from 'vitest'

import { renderEmailTemplate } from '@/emails'

// Badges earned by one lesson share one email (lib/badges/badges-db.ts).

const badge = { userName: 'Jordan PM', badgeName: 'First Step', badgeDescription: 'Completed your first lesson.' }

describe('badge earned email', () => {
  it('names the other badges earned at the same moment', async () => {
    const { subject, text } = await renderEmailTemplate('achievement.badge_earned', {
      ...badge,
      otherBadges: [{ name: 'Sharpshooter', description: 'Scored 100% on your first attempt.' }],
    })
    expect(subject).toBe('You earned the First Step badge')
    expect(text).toContain('You also earned')
    expect(text).toContain('Sharpshooter')
    expect(text).toContain('Scored 100% on your first attempt.')
  })

  // An email queued before `otherBadges` existed has no such variable.
  it.each([[undefined], [[]]])('says nothing about other badges when there are none (%j)', async (otherBadges) => {
    const { text } = await renderEmailTemplate('achievement.badge_earned', { ...badge, otherBadges })
    expect(text).not.toContain('You also earned')
  })
})
