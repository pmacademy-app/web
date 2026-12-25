import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { FirstSteps } from '@/components/dashboard/home/FirstSteps'
import { NextLessonPanel } from '@/components/dashboard/home/NextLessonPanel'
import { calculateLevel } from '@/lib/xp/xp'

const lesson = {
  id: 'les_zoyq8a', module: 'foundations', positionLabel: 'Module 1 · Lesson 1', moduleTitle: 'Product Thinking Foundations',
  title: 'What is Product Management?', estimatedTime: '35 min', moduleDone: 0, moduleTotal: 10, started: false,
}
const panel = (newLearner: boolean) =>
  renderToStaticMarkup(<NextLessonPanel lesson={lesson} level={calculateLevel(0)} totalXp={0} firstSession newLearner={newLearner} />)

describe('first dashboard', () => {
  it('offers the first lesson and leaves XP out until a lesson is done', () => {
    expect(panel(true)).toContain('Start your first lesson')
    expect(panel(true)).not.toContain('XP')
    expect(panel(false)).toContain('XP')
  })

  it('shows the way to the first capstone with the real unlock number', () => {
    const html = renderToStaticMarkup(
      <FirstSteps lessonTime="35 min" requiredLessons={8} moduleLessons={10} capstone={{ deliverableType: 'Opportunity Brief', estimatedHours: '2 to 3 hrs' }} />,
    )
    expect(html).toContain('Finish 8 of the 10 lessons')
    expect(html).toContain('Opportunity Brief, 2 to 3 hours')
  })
})
