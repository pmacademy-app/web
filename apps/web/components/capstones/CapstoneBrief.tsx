import type { CapstoneDefinition } from '@/config/capstones'
import { CAPSTONE_SCORE_LEVELS } from '@/lib/capstones/rubric'
import { CapstoneMarkdown } from './CapstoneMarkdown'

const HEADING = 'text-sm font-bold text-foreground'
const SUMMARY = `${HEADING} cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary`

/** What each score means, shown before a learner submits. */
export function CapstoneScoreScale() {
  return (
    <dl className="space-y-1 text-xs leading-relaxed">
      {CAPSTONE_SCORE_LEVELS.map(({ value, label, description }) => (
        <div key={value} className="flex gap-2">
          <dt className="w-24 shrink-0 font-semibold text-foreground">
            {value} {label}
          </dt>
          <dd className="text-muted-foreground">{description}</dd>
        </div>
      ))}
    </dl>
  )
}

/** The whole brief: situation, facts, steps, what is scored, and how. */
export function CapstoneBrief({ definition }: { definition: CapstoneDefinition }) {
  const { scenario, dataPack, instructions, requirements, examples, selfCheck } = definition
  return (
    <div className="space-y-6">
      <section className="space-y-1.5">
        <h3 className={HEADING}>The situation</h3>
        <p className="text-sm leading-relaxed text-muted-foreground">{scenario}</p>
      </section>

      {dataPack && (
        <details open className="rounded-lg border border-border/60 bg-background/60 p-4">
          <summary className={SUMMARY}>Data pack: the facts to work from</summary>
          <CapstoneMarkdown content={dataPack} className="mt-3" />
        </details>
      )}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section className="space-y-2">
          <h3 className={HEADING}>Steps</h3>
          <ol className="list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-muted-foreground">
            {instructions.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </section>

        <section className="space-y-2">
          <h3 className={HEADING}>What gets scored</h3>
          <ul className="space-y-2">
            {requirements.map(({ id, label, description }) => (
              <li key={id} className="rounded-lg border border-border/60 bg-background/60 p-3">
                <span className="block text-sm font-semibold text-foreground">{label}</span>
                <span className="block text-xs leading-relaxed text-muted-foreground">{description}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="space-y-2">
        <h3 className={HEADING}>How it is scored</h3>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Each part above gets a score from 0 to 3. Your work is approved when every part gets a 2 or more.
        </p>
        <CapstoneScoreScale />
      </section>

      {examples && (
        <details className="rounded-lg border border-border/60 bg-background/60 p-4">
          <summary className={SUMMARY}>A weak and a strong example</summary>
          <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
            {(['weak', 'strong'] as const).map((kind) => (
              <figure key={kind} className="space-y-2">
                <figcaption className="text-xs font-semibold text-foreground">
                  {kind === 'weak' ? 'Weak' : 'Strong'}
                </figcaption>
                <blockquote className="border-l-2 border-border pl-3 text-sm leading-relaxed text-foreground">
                  {examples[kind].text}
                </blockquote>
                <p className="text-xs leading-relaxed text-muted-foreground">{examples[kind].note}</p>
              </figure>
            ))}
          </div>
        </details>
      )}

      {selfCheck && (
        <section className="space-y-2">
          <h3 className={HEADING}>Check before you submit</h3>
          <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-muted-foreground">
            {selfCheck.map((question) => (
              <li key={question}>{question}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
