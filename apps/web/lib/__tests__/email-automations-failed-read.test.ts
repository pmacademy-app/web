import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { EmailAutomationsService } from '../notifications/automations/service'
import { CommsDb } from './helpers/comms-db-fake'

/**
 * The automation switches and the digest times are one row each, written back whole. A write
 * based on a failed read used to replace what an admin had saved with the built-in values.
 */
const state = vi.hoisted(() => ({ db: null as unknown }))
vi.mock('@/lib/supabase', () => ({ createServiceRoleClient: () => state.db }))

let db: CommsDb
const saved = (key: string) => db.tables.system_settings.find((row) => row.key === key)?.value
const writes = () => db.log.filter((entry) => entry.table === 'system_settings' && entry.op === 'upsert')

const TOGGLES = { 'learning.daily_reminder': false, 'auth.welcome': false, 'custom.unknown': true }
const SCHEDULES = {
  weeklyRecap: { enabled: false, dayOfWeek: 4, hourUtc: 9, lastRunAt: '2026-12-01T00:00:00.000Z' },
  dailyReminder: { enabled: false, hourUtc: 7, lastRunAt: null },
}

beforeEach(() => {
  db = new CommsDb({
    system_settings: [
      { key: 'email_automations', value: { ...TOGGLES } },
      { key: 'email_digest_schedules', value: structuredClone(SCHEDULES) },
      { key: 'email_global_pause', value: { enabled: true } },
    ],
  })
  state.db = db
  vi.stubEnv('RESEND_API_KEY', '')
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('when the saved settings cannot be read', () => {
  beforeEach(() => db.fail('system_settings', 'select'))

  it('does not record a digest run over the saved times', async () => {
    await EmailAutomationsService.recordDigestRun('weeklyRecap')

    expect(writes()).toHaveLength(0)
    expect(saved('email_digest_schedules')).toEqual(SCHEDULES)
  })

  it('does not change a digest time', async () => {
    const result = await EmailAutomationsService.updateDigestSchedule({ dailyReminder: { hourUtc: 12 } })

    expect(result.success).toBe(false)
    expect(saved('email_digest_schedules')).toEqual(SCHEDULES)
  })

  it('does not change a switch', async () => {
    const result = await EmailAutomationsService.updateSetting('toggle', {
      automationKey: 'learning.weekly_recap',
      enabled: false,
    })

    expect(result.success).toBe(false)
    expect(saved('email_automations')).toEqual(TOGGLES)
  })

  it('can still pause all email', async () => {
    const result = await EmailAutomationsService.updateSetting('global_pause', { enabled: true })

    expect(result.success).toBe(true)
  })

  it('still answers live callers with the built-in values', async () => {
    expect(await EmailAutomationsService.isAutomationEnabled('auth.welcome')).toBe(true)
    expect(await EmailAutomationsService.isGlobalPauseActive()).toBe(false)
    expect((await EmailAutomationsService.getDigestSchedules()).dailyReminder.enabled).toBe(true)
    expect((await EmailAutomationsService.getState()).dailyLimit).toBe(100)
  })

  it('tells a broadcast that it does not know', async () => {
    await expect(EmailAutomationsService.readSwitches()).rejects.toThrow('system_settings is unavailable')
  })
})

describe('when the saved settings can be read', () => {
  it('changes one switch and keeps the rest, including keys this app does not know', async () => {
    await EmailAutomationsService.updateSetting('toggle', { automationKey: 'auth.welcome', enabled: true })

    expect(saved('email_automations')).toMatchObject({ ...TOGGLES, 'auth.welcome': true })
  })

  it('records a digest run and keeps the saved times', async () => {
    await EmailAutomationsService.recordDigestRun('dailyReminder')

    const after = saved('email_digest_schedules') as typeof SCHEDULES
    expect(after.weeklyRecap).toEqual(SCHEDULES.weeklyRecap)
    expect(after.dailyReminder).toMatchObject({ enabled: false, hourUtc: 7 })
    expect(after.dailyReminder.lastRunAt).toEqual(expect.any(String))
  })

  it('answers from the saved values without asking the mail provider', async () => {
    vi.stubEnv('RESEND_API_KEY', 'test-key')
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)

    expect(await EmailAutomationsService.isAutomationEnabled('auth.welcome')).toBe(false)
    expect(await EmailAutomationsService.isGlobalPauseActive()).toBe(true)
    expect(await EmailAutomationsService.readSwitches()).toMatchObject({ globalPause: true })
    expect(fetchSpy).not.toHaveBeenCalled()
  })
})
