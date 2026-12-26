import Image from 'next/image'
import Link from 'next/link'

import type { DirectoryLearner } from '@/lib/portfolio/learner-directory'

const count = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`

/** One learner in a ranked list. Put it inside an `<ol>` with HAIRLINE_ROWS. */
export function LearnerRow({ learner, rank }: { learner: DirectoryLearner; rank: number }) {
  return (
    <li>
      <Link
        href={`/p/${learner.username}`}
        prefetch={false}
        className="group grid min-h-[4.5rem] grid-cols-[1.75rem_2.75rem_minmax(0,1fr)] items-center gap-x-3 rounded-sm py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus sm:grid-cols-[2.25rem_2.75rem_minmax(0,1fr)_auto] sm:gap-x-4"
      >
        <span aria-hidden="true" className="text-[1rem] font-semibold tabular-nums text-ink-muted">
          {rank}
        </span>
        <span
          aria-hidden="true"
          className="relative flex size-11 items-center justify-center overflow-hidden rounded-full bg-primary-soft text-[0.9375rem] font-semibold text-primary"
        >
          {learner.avatarUrl ? (
            <Image src={learner.avatarUrl} alt="" fill unoptimized sizes="44px" className="object-cover" />
          ) : (
            learner.initials
          )}
        </span>
        <span className="min-w-0 truncate font-display text-[1.1875rem] font-semibold tracking-[-0.022em] text-foreground group-hover:text-primary">
          {learner.name}
        </span>
        <span className="col-start-3 flex flex-wrap gap-x-4 text-[0.9375rem] tabular-nums text-ink-muted sm:col-start-4">
          <span className="font-semibold text-foreground">Level {learner.level}</span>
          <span>{count(learner.badges, 'badge')}</span>
          <span>{count(learner.lessons, 'lesson')}</span>
        </span>
      </Link>
    </li>
  )
}
