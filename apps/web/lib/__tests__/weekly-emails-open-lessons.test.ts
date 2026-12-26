import { describe, expect, it } from 'vitest'

import { lessonPath } from '@/lib/curriculum/lesson-url'
import { MODULE_SLUGS } from '@/lib/curriculum/module-meta'
import { getLessonIdsForModule } from '@/lib/curriculum-registry'
import { weeklyContent, type WeeklyContext } from '@/lib/growth/weekly-content'

const LESSONS = MODULE_SLUGS.flatMap((module) => getLessonIdsForModule(module).map((id) => ({ module, id })))

describe('interview and quiz emails', () => {
  it('only point at a lesson the learner can open', async () => {
    const run = {}
    let found = 0
    for (const finished of [0, 3, 12]) {
      const open = LESSONS.slice(0, finished + 1).map((lesson) => lessonPath(lesson.module, lesson.id))
      for (let user = 0; user < 10; user++) {
        const context = {
          run, userId: `learner-${user}`, round: user, now: new Date(), posts: [], started: [],
          done: new Set(LESSONS.slice(0, finished).map((lesson) => lesson.id)),
        } as unknown as WeeklyContext
        for (const key of ['lifecycle.weekly_interview_question', 'lifecycle.weekly_quiz_question'] as const) {
          const content = await weeklyContent(key, context)
          if (!content) continue
          found++
          expect(open).toContain(new URL(String(content.lessonUrl)).pathname)
        }
      }
    }
    expect(found).toBeGreaterThan(0)
  })
})
