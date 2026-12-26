import { describe, expect, it } from 'vitest'
import { emailWeeks, learnerWeek, saveWeeklyTotals, studyWeek, weekKey, weekStartMs } from '../growth/weekly-totals'

import { SupabaseFake } from './helpers/supabase-fake'

const DAY = 86_400_000
const WEEK = 7 * DAY
const at = (iso: string) => Date.parse(iso)

describe('weeks', () => {
  it('start on Monday at midnight in India', () => {
    expect(weekKey(weekStartMs(at('2026-12-20T18:29:59Z')))).toBe('2026-12-14')
    expect(weekKey(weekStartMs(at('2026-12-20T18:30:00Z')))).toBe('2026-12-21')
    expect(weekKey(weekStartMs(at('2026-12-26T10:00:00Z')))).toBe('2026-12-21')
  })
})

describe('emailWeeks', () => {
  const now = at('2026-12-26T00:00:00Z')
  const sent = (id: string, user_id: string, delivered_at: string) => ({
    id, user_id, delivered_at, to_email: `${user_id}@example.com`, template_key: 'k',
  })
  it('sorts each email into what happened after it', () => {
    const [row] = emailWeeks({
      sent: ['a', 'b', 'c', 'd', 'e'].map((id) => sent(id, `u-${id}`, '2026-12-08T06:00:00Z')),
      failed: [{ template_key: 'k', failed_at: '2026-12-08T06:00:00Z' }],
      visits: [
        { email_queue_id: 'a', signed_in_at: 'x', already_signed_in: true },
        { email_queue_id: 'b', signed_in_at: 'x', already_signed_in: false },
        { email_queue_id: 'c', signed_in_at: null, already_signed_in: false },
      ],
      leavers: [{ email: 'U-E@example.com', suppressed_at: '2026-12-09T06:00:00Z' }],
      study: new Map([
        ['u-a', [at('2026-12-09T06:00:00Z'), at('2026-12-16T06:00:00Z')]],
        // Within the hour: the same sitting, not a return.
        ['u-b', [at('2026-12-08T06:30:00Z')]],
        ['u-d', [at('2026-12-10T06:00:00Z')]],
      ]),
      now,
    })
    expect(row.totals).toEqual({
      delivered: 5, failed: 1, clicked: 3, clickedSignedInAlready: 1, clickedThenSignedIn: 1, clickedNeverSignedIn: 1,
      signedInNoStudy: 1, judged3: 5, studied3: 2, studiedWithoutClick: 1, judged14: 5, studiedSecondWeek: 1, unsubscribed: 1,
    })
  })
  it('does not judge an email that is too new', () => {
    const [row] = emailWeeks({
      sent: [sent('a', 'u-a', '2026-12-25T06:00:00Z')], failed: [], visits: [], leavers: [], study: new Map(), now,
    })
    expect(row.totals).toMatchObject({ delivered: 1, judged3: 0, judged14: 0 })
  })
})

describe('learnerWeek', () => {
  it('counts who stayed, the signup group of four weeks ago and who came back', async () => {
    const week = weekStartMs(at('2026-12-15T00:00:00Z'))
    const joined = (id: string, weeksAgo: number) => ({ id, created_at: new Date(week - weeksAgo * WEEK + DAY).toISOString() })
    const users = [joined('old1', 10), joined('old2', 10), joined('old3', 10), joined('c1', 4), joined('c2', 4), joined('new', 0)]
    const active = new Map([
      [week, ['old1', 'old2', 'c1', 'new']],
      [week - WEEK, ['old1', 'c2']],
    ])
    expect(await learnerWeek(week, users, async (w) => new Set(active.get(w) ?? []))).toEqual({
      active: 4, activeWeekBefore: 2, stayed: 1, signups: 1, cohortSize: 2, cohortActive: 1, quiet: 2, returned: 1,
    })
  })
})

describe('studyWeek', () => {
  it('adds minutes per learner and groups cards by how long ago they were seen', () => {
    expect(
      studyWeek(
        [{ user_id: 'a', active_seconds: 600 }, { user_id: 'a', active_seconds: 600 }, { user_id: 'b', active_seconds: 240 }],
        [{ days_since: 3, remembered: true }, { days_since: 6, remembered: true }, { days_since: 15, remembered: false }, { days_since: 38, remembered: true }]
      )
    ).toEqual({
      studyMinutes: 24, studyLearners: 2, medianMinutes: 12,
      cardsWeek: 2, cardsWeekRemembered: 1, cardsMonth: 1, cardsMonthRemembered: 1,
    })
    expect(studyWeek([], []).medianMinutes).toBeNull()
  })
})

describe('saveWeeklyTotals', () => {
  it('reads every table it names and writes counts without ids', async () => {
    const id = '11111111-2222-4333-8444-555555555555'
    const db = new SupabaseFake()
    db.setRpcHandler('admin_active_users', () => [{ user_id: id }])
    db.seed('weekly_totals', [{ week_start: '2026-11-30', name: 'learning', totals: { active: 99 } }])
    db.seed('users', [{ id, created_at: '2026-01-01T00:00:00.000Z' }])
    db.seed('user_lesson_progress', [
      { user_id: id, lesson_id: 'les_1', status: 'completed', quiz_score: 80, completed_at: '2026-12-22T06:00:00.000Z' },
    ])
    db.seed('lesson_study', [{ id: 's', user_id: id, active_seconds: 300, study_date: '2026-12-22' }])
    db.seed('flashcard_reviews', [{ id: 'f', days_since: 7, remembered: true, reviewed_at: '2026-12-22T06:00:00.000Z' }])
    db.seed('page_views', [
      // Imported history: must not move the day email tracking began.
      { view_date: '2026-08-12', path: '/', source: 'google_analytics' },
      { view_date: '2026-12-17', path: '/', source: 'direct' },
    ])
    db.seed('email_queue', [
      { id: 'old', user_id: id, to_email: 'a@example.com', template_key: 'k', status: 'delivered', delivered_at: '2026-12-15T06:00:00.000Z' },
      { id: 'q', user_id: id, to_email: 'a@example.com', template_key: 'k', status: 'delivered', delivered_at: '2026-12-22T06:00:00.000Z' },
    ])
    db.seed('email_visits', [
      { email_queue_id: 'q', first_visit_at: '2026-12-22T07:00:00.000Z', signed_in_at: null, already_signed_in: false },
    ])
    db.seed('email_suppressions', [])
    db.seed('capstone_submissions', [])
    db.seed('xp_events', [{ id: 'x', user_id: id, source_type: 'theory_read', created_at: '2026-12-23T06:00:00.000Z' }])

    // Twelve weeks less the one already saved, plus two email rows.
    expect(await saveWeeklyTotals(db as never, new Date('2026-12-26T10:00:00Z'))).toEqual({ status: 'saved', rows: 13 })
    const rows = db.getTableRows('weekly_totals')
    const of = (week: string, name: string) => rows.find((row) => row.week_start === week && row.name === name)?.totals
    expect(of('2026-12-21', 'learning')).toMatchObject({ active: 1, stayed: 1, passed: 1, studyMinutes: 5, cardsWeekRemembered: 1 })
    expect(of('2026-12-14', 'learning')).not.toHaveProperty('studyMinutes')
    expect(of('2026-12-21', 'email:k')).toMatchObject({ delivered: 1, clicked: 1, clickedNeverSignedIn: 1, studied3: 1 })
    // That week began before visits were recorded.
    expect(of('2026-12-14', 'email:k')).toMatchObject({ delivered: 1, judged3: 1 })
    expect(of('2026-12-14', 'email:k')).not.toHaveProperty('clicked')
    expect(of('2026-11-30', 'learning')).toEqual({ active: 99 })
    expect(JSON.stringify(rows)).not.toContain(id)
  })

  it('does nothing until the table exists', async () => {
    const db = { from: () => ({ select: () => ({ eq: async () => ({ data: null, error: { code: 'PGRST205', message: 'no table' } }) }) }) }
    expect(await saveWeeklyTotals(db as never)).toEqual({ status: 'skipped', reason: 'table_missing' })
  })
})
