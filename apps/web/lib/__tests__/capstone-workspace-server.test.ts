/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Capstone workspace fixes: a save that writes nothing must not report success, revisions are
 * stored apart from the reviewed version, a different second submit is refused, and a lost
 * reflection is said out loud.
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/notifications/dispatcher', () => ({
  globalNotificationDispatcher: { dispatch: vi.fn(async () => ({ dispatched: true })) },
}))
vi.mock('@/lib/notifications/events/connectors', () => ({ initializeNotificationConnectors: vi.fn() }))
vi.mock('@/lib/xp/xp-service', () => ({ awardXp: vi.fn(async () => {}), hasXpEvent: vi.fn(async () => false) }))
vi.mock('@/lib/xp/xp', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  getRuntimeXpValues: vi.fn(async () => ({ CAPSTONE_SUBMITTED: 150 })),
}))
vi.mock('@/lib/streaks/streaks-db', () => ({ updateUserStreak: vi.fn(async () => {}) }))

import { CURRENT_CAPSTONE_VERSION, getCapstoneDefinition } from '@/config/capstones'
import { saveDraftAction, submitCapstoneAction } from '@/lib/capstones/capstones-db'

const CONTENT = 'problem statement jobs done target persona success metrics guardrails '.repeat(40)

type Res = { data: unknown; error: unknown }

function chain(result: () => Res, single: () => Res = result): any {
  const c: any = new Proxy(
    {},
    {
      get(_t, prop) {
        if (prop === 'then') return (ok: any, no: any) => Promise.resolve(result()).then(ok, no)
        if (prop === 'single' || prop === 'maybeSingle') return async () => single()
        return () => c
      },
    }
  )
  return c
}

function createDb(
  row: Record<string, unknown>,
  errors: { read?: unknown; update?: unknown; reflection?: unknown } = {}
) {
  const updates: Record<string, unknown>[] = []
  const client: any = {
    from: (table: string) => {
      if (table === 'users') {
        return chain(() => ({ data: { email: 'a@example.com', name: 'A', is_portfolio_public: true }, error: null }))
      }
      if (table === 'reflections') {
        return {
          select: () => chain(() => ({ data: [], error: null })),
          insert: async () => ({ data: null, error: errors.reflection ?? null }),
        }
      }
      if (table !== 'capstone_submissions') return chain(() => ({ data: null, error: null }))
      return {
        select: () =>
          chain(() => (errors.read ? { data: null, error: errors.read } : { data: [{ ...row }], error: null })),
        update: (payload: Record<string, unknown>) => {
          updates.push(payload)
          if (!errors.update) Object.assign(row, payload)
          return chain(() => ({ data: errors.update ? null : { ...row }, error: errors.update ?? null }))
        },
      }
    },
  }
  return { client, row, updates }
}

const reviewed = (action: string) => ({
  id: 's1',
  status: 'reviewed',
  content: 'reviewed text',
  submitted_at: '2026-12-01T00:00:00Z',
  reviewed_at: '2026-12-02T00:00:00Z',
  is_public: action === 'approve',
  review_history: [{ action, reviewed_at: '2026-12-02T00:00:00Z' }],
  revision_count: 0,
})

beforeEach(() => vi.clearAllMocks())

describe('saveDraftAction on a reviewed or submitted capstone', () => {
  it.each(['request_changes', 'reject', 'approve'])('saves a revision after %s and touches nothing else', async (action) => {
    const db = createDb(reviewed(action))
    const res = await saveDraftAction(db.client, 'u1', 'foundations', 'better text')

    expect(res.success).toBe(true)
    expect(db.updates).toEqual([{ revision_content: 'better text' }])
    expect(db.row.content).toBe('reviewed text')
  })

  it('refuses a submitted capstone', async () => {
    const db = createDb({ id: 's1', status: 'submitted', content: 'sent' })
    await expect(saveDraftAction(db.client, 'u1', 'foundations', 'x')).rejects.toMatchObject({
      status: 409,
      code: 'INVALID_STATE',
      message: expect.stringContaining('already submitted'),
    })
    expect(db.updates).toHaveLength(0)
  })

  it('fails when the revision column is missing instead of reporting success', async () => {
    const db = createDb(reviewed('request_changes'), { update: { code: 'PGRST204' } })
    await expect(saveDraftAction(db.client, 'u1', 'foundations', 'x')).rejects.toEqual({ code: 'PGRST204' })
  })

  it('fails when the existing row cannot be read, rather than treating it as absent', async () => {
    const db = createDb({}, { read: { code: '57014' } })
    await expect(saveDraftAction(db.client, 'u1', 'foundations', 'x')).rejects.toEqual({ code: '57014' })
    await expect(submitCapstoneAction(db.client, 'u1', 'foundations', CONTENT)).rejects.toEqual({ code: '57014' })
  })
})

describe('the brief edition', () => {
  const template = getCapstoneDefinition('foundations', 1)!.starterTemplate

  it('moves an untouched old draft to the current brief', async () => {
    const db = createDb({ id: 's1', status: 'draft', brief_version: 1, content: template })
    await saveDraftAction(db.client, 'u1', 'foundations', 'my words')
    expect(db.row.brief_version).toBe(CURRENT_CAPSTONE_VERSION)
  })

  it('keeps a started draft on the brief it was started with', async () => {
    const db = createDb({ id: 's1', status: 'draft', brief_version: 1, content: 'Owners stop at the share step.' })
    await saveDraftAction(db.client, 'u1', 'foundations', 'Owners stop at the share step, I think.')
    expect(db.row.brief_version).toBe(1)
  })

  it('accepts an improved version of approved work and keeps its brief', async () => {
    const db = createDb({ ...reviewed('approve'), brief_version: 1 })
    await submitCapstoneAction(db.client, 'u1', 'foundations', CONTENT)
    expect(db.row).toMatchObject({ status: 'submitted', content: CONTENT, brief_version: 1, reviewed_at: null })
    expect(db.row.review_history).toHaveLength(1)
  })
})

describe('submitCapstoneAction', () => {
  it('clears the saved revision when it is submitted', async () => {
    const db = createDb({ ...reviewed('request_changes'), revision_content: CONTENT })
    await submitCapstoneAction(db.client, 'u1', 'foundations', CONTENT)

    expect(db.row.revision_content).toBeNull()
    expect(db.row.content).toBe(CONTENT)
  })

  it('stays idempotent for the same text and refuses different text', async () => {
    const db = createDb({ id: 's1', status: 'submitted', content: CONTENT })

    await expect(submitCapstoneAction(db.client, 'u1', 'foundations', CONTENT)).resolves.toMatchObject({
      message: 'Capstone already submitted.',
    })
    await expect(submitCapstoneAction(db.client, 'u1', 'foundations', `${CONTENT} more`)).rejects.toMatchObject({
      status: 409,
      code: 'INVALID_STATE',
    })
    expect(db.updates).toHaveLength(0)
  })

  it('does not call a repeat saved when its reflection is not', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const db = createDb({ id: 's1', status: 'submitted', content: CONTENT }, { reflection: { code: '57014' } })
    const res = await submitCapstoneAction(db.client, 'u1', 'foundations', CONTENT, 'edited note')
    expect(res).toMatchObject({ success: true, reflectionSaved: false })
    expect(res.message).toContain('reflection was not saved')
    log.mockRestore()
  })

  it('submits but says so when the reflection is not saved, and logs it', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const db = createDb({ id: 's1', status: 'draft', content: '' }, { reflection: { code: '23514' } })

    const res = await submitCapstoneAction(db.client, 'u1', 'foundations', CONTENT, 'my note')

    expect(res.success).toBe(true)
    expect(res.reflectionSaved).toBe(false)
    expect(res.message).toContain('reflection was not saved')
    expect(log).toHaveBeenCalledWith(expect.stringContaining('reflection'), { code: '23514' })
    log.mockRestore()
  })
})

describe('the unsubmitted revision stays private', () => {
  it.each([
    'lib/portfolio/portfolio-db.ts',
    'lib/badges/badges-db.ts',
    'lib/growth/proof-state-db.ts',
    'lib/dashboard/proof-extras-db.ts',
    'lib/notifications/in-app/achievement-celebrations.ts',
  ])('%s never selects it', (file) => {
    const source = readFileSync(path.resolve(__dirname, '../..', file), 'utf8')
    expect(source).not.toContain('revision_content')
    expect(source).not.toMatch(/from\('capstone_submissions'\)\s*\.select\((\)|'\*')/)
  })
})
