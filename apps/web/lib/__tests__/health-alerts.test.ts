import { describe, expect, it } from 'vitest'
import { healthAlerts, type HealthNumbers } from '@/lib/growth/health-alerts'

const fine: HealthNumbers = { signupsLast3Days: 4, lessons: 30, lessonsBefore: 30, optOuts: 1, optOutsBefore: 1, sendsLeft: 60 }
const keys = (over: Partial<HealthNumbers>) => healthAlerts({ ...fine, ...over }).map((alert) => alert.key)

describe('healthAlerts', () => {
  it.each<[string, Partial<HealthNumbers>, string[]]>([
    ['all fine', {}, []],
    ['no signups', { signupsLast3Days: 0 }, ['noSignups']],
    ['lessons exactly half', { lessons: 15 }, []],
    ['lessons under half', { lessons: 14 }, ['lessonsDown']],
    ['too few lessons to compare', { lessons: 0, lessonsBefore: 9 }, []],
    ['4 opt-outs after none', { optOuts: 4, optOutsBefore: 0 }, []],
    ['5 opt-outs after 2', { optOuts: 5, optOutsBefore: 2 }, ['optOutsUp']],
    ['5 opt-outs after 3', { optOuts: 5, optOutsBefore: 3 }, []],
    ['15 sends left', { sendsLeft: 15 }, []],
    ['14 sends left', { sendsLeft: 14 }, ['lowReserve']],
    ['nothing could be read', { signupsLast3Days: null, lessons: null, lessonsBefore: null, optOuts: null, optOutsBefore: null, sendsLeft: null }, []],
  ])('%s', (_why, over, expected) => {
    expect(keys(over)).toEqual(expected)
  })
})
