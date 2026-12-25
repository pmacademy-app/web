export interface FirstStepsProps {
  lessonTime: string
  requiredLessons: number
  moduleLessons: number
  capstone: { deliverableType: string; estimatedHours: string } | null
}

/** What a new learner sees until lesson 1 is done: the way to their first product document. */
export function FirstSteps({ lessonTime, requiredLessons, moduleLessons, capstone }: FirstStepsProps) {
  const steps = [
    { title: 'Finish your first lesson', text: `About ${lessonTime}, with the quiz and reflection.` },
    { title: `Finish ${requiredLessons} of the ${moduleLessons} lessons in this module`, text: 'That opens the capstone.' },
    ...(capstone
      ? [
          {
            title: 'Write your first product document',
            text: `${capstone.deliverableType}, ${capstone.estimatedHours.replace('hrs', 'hours')}. You choose whether it shows on your portfolio.`,
          },
        ]
      : []),
  ]

  return (
    <section aria-labelledby="first-steps-title" className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <h2 id="first-steps-title" className="text-lg font-bold tracking-tight">
        Your way to a first product document
      </h2>
      <ol className="mt-4 space-y-4">
        {steps.map((step, i) => (
          <li key={step.title} className="flex gap-3">
            <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-primary-soft text-sm font-semibold text-primary">
              {i + 1}
            </span>
            <div>
              <p className="font-semibold leading-snug">{step.title}</p>
              <p className="mt-0.5 text-sm text-ink-muted">{step.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
