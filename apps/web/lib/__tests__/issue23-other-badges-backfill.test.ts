import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { BADGE_DEFINITIONS } from '@/config/badges'
import { CANONICAL_MODULE_SLUGS, MODULE_LESSON_MAP } from '@/lib/curriculum-registry'
import { calculateLevel } from '@/lib/xp/xp'

// The backfill repeats rules that live in the app. The SQL cannot run in a unit test, so this
// compares the two.

const dir = path.resolve(__dirname, '../../../../supabase/migrations/pending-approval')
const read = (file: string) => fs.readFileSync(path.join(dir, file), 'utf8').replace(/\r\n/g, '\n')
const NAME = '20261223000002_backfill_other_badges'
const forward = read(`${NAME}.sql`)
const rollback = read(`rollback/${NAME}.down.sql`)
const validation = read(`validation/${NAME}_validation.sql`)
const code = (sql: string) => sql.replace(/--.*$/gm, '')
const rules = (sql: string) => sql.slice(sql.indexOf('WITH module_lessons'), sql.indexOf('FROM nth_capstone WHERE n = 9'))
const goal = (key: string) => BADGE_DEFINITIONS.find((badge) => badge.key === key)!.targetGoal

const NOT_EARNED_BY_STUDYING = ['portfolio_published', 'streak_comeback']
const KEYS = BADGE_DEFINITIONS.map((badge) => badge.key).filter(
  (key) => key !== 'first_lesson' && !NOT_EARNED_BY_STUDYING.includes(key)
)

describe('backfill of the other badges', () => {
  it('counts a finished module from the same lessons as the app', () => {
    const modules = [...forward.matchAll(/^ {4}\('(\w+)', ARRAY\[(.+)\]\)/gm)].map(([, slug, ids]) => [
      slug,
      [...ids.matchAll(/'(\w+)'/g)].map((id) => id[1]),
    ])
    expect(modules).toEqual(CANONICAL_MODULE_SLUGS.map((slug) => [slug, MODULE_LESSON_MAP[slug]]))
  })

  it('uses the goals of the app', () => {
    const sql = rules(forward)
    for (const [key, condition] of [
      ['curriculum_explorer', 'FROM nth_lesson WHERE n = '],
      ['pm_academy_graduate', 'FROM nth_lesson WHERE n = '],
      ['quiz_master', 'FROM nth_perfect WHERE n = '],
      ['first_capstone', 'FROM nth_capstone WHERE n = '],
      ['streak_7', 'WHERE greatest(current_streak, longest_streak) >= '],
      ['streak_30', 'WHERE greatest(current_streak, longest_streak) >= '],
      ['xp_1000', 'WHERE total_xp >= '],
      ['xp_5000', 'WHERE total_xp >= '],
      ['first_level_up', 'WHERE level >= '],
    ]) {
      const rule = sql.slice(sql.indexOf(`'${key}'`)).split('UNION ALL')[0]
      expect(rule.trim().endsWith(`${condition}${goal(key)}`), key).toBe(true)
    }
    expect(goal('capstones_all')).toBe(9)
    expect(goal('module_complete')).toBe(1)
    expect([calculateLevel(249).level, calculateLevel(250).level]).toEqual([1, 2])
  })

  it('gives, checks and takes back the same badges, and never the two nobody earns by studying', () => {
    for (const sql of [forward, rollback, validation]) {
      for (const key of KEYS) expect(code(sql), key).toContain(`'${key}'`)
      for (const key of NOT_EARNED_BY_STUDYING) expect(code(sql)).not.toContain(key)
    }
    expect(rules(validation)).toBe(rules(forward))
  })

  it('only adds badges, marks them for the rollback, and checks without writing', () => {
    expect(code(forward).match(/\b(INSERT INTO|UPDATE|DELETE|ALTER|DROP)\b[^\n(]*/g)).toEqual([
      'INSERT INTO public.user_badges ',
    ])
    expect(forward).toContain('ON CONFLICT (user_id, badge_id) DO NOTHING')
    expect(forward).toContain("+ interval '1 microsecond'")
    expect(rollback).toContain("date_trunc('milliseconds', ub.earned_at) + interval '1 microsecond'")
    expect(code(validation)).not.toMatch(/\b(INSERT|UPDATE|DELETE)\b/)
  })
})
