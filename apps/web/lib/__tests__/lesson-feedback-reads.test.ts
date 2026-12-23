import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'

import {
  getAllLessonsQualityMetrics,
  getLearnerLessonFeedback,
  getLessonQualityMetrics,
  recordLessonFeedback,
} from '../feedback/lesson-feedback-service'
import { CommsDb, uuid } from './helpers/comms-db-fake'

/** A failed read used to look like "nobody rated this lesson", and a read stops at 1,000 rows. */
let db: CommsDb
const client = () => db as unknown as SupabaseClient<Database>

const rating = (n: number, value: number) => ({
  id: uuid(n),
  user_id: uuid(n),
  lesson_id: 'les-1',
  type: 'lesson_rating',
  rating: value,
  tags: [],
  content: '',
  created_at: new Date().toISOString(),
})

beforeEach(() => {
  vi.restoreAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  db = new CommsDb({ user_feedback: [] })
})

it('counts every rating of a lesson, also past 1,000', async () => {
  // The first 1,000 are fives, the 500 after them ones: a cut-off read says 5.0.
  db.tables.user_feedback = Array.from({ length: 1_500 }, (_, index) => rating(index + 1, index < 1_000 ? 5 : 1))

  expect(await getLessonQualityMetrics(client(), 'les-1')).toMatchObject({ totalFeedback: 1_500, averageClarityScore: 3.7 })
  expect((await getAllLessonsQualityMetrics(client())).get('les-1')).toMatchObject({ totalFeedback: 1_500, flaggedIssuesCount: 500 })
})

it('reads only the lessons it is asked for', async () => {
  db.tables.user_feedback = ['les-1', 'les-2', 'les-3'].map((lesson_id, index) => ({ ...rating(index + 1, 4), lesson_id }))
  const metrics = await getAllLessonsQualityMetrics(client(), ['les-1', 'les-3'])
  expect([...metrics.keys()].sort()).toEqual(['les-1', 'les-3'])
})

describe('a failed read is an error, not an empty answer', () => {
  beforeEach(() => db.fail('user_feedback', 'select'))

  it.each([
    ['the metrics of one lesson', () => getLessonQualityMetrics(client(), 'les-1')],
    ['the metrics of all lessons', () => getAllLessonsQualityMetrics(client())],
    ['the rating of a learner', () => getLearnerLessonFeedback(client(), uuid(1), 'les-1')],
  ])('%s', async (_label, read) => {
    await expect(read()).rejects.toThrow()
  })

  it('and a new rating is not saved twice because the earlier one could not be read', async () => {
    db.tables.user_feedback = [rating(1, 4)]

    await expect(recordLessonFeedback(client(), uuid(1), 'les-1', { rating: 2 })).rejects.toThrow(
      'Failed to record lesson feedback.'
    )
    expect(db.tables.user_feedback).toHaveLength(1)
  })
})
