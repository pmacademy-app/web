/** What each of the ten weekly emails says for one learner, or null when that kind does not fit. */
import { CAPSTONE_DEFINITIONS, getCapstoneDefinition } from '@/config/capstones'
import { FRAMEWORK_DETAILS } from '@/config/frameworks'
import { WHATS_NEW } from '@/config/whats-new'
import { blogPostPath, type BlogPost } from '@/lib/blog'
import { lessonPath } from '@/lib/curriculum/lesson-url'
import { MODULE_SLUGS } from '@/lib/curriculum/module-meta'
import { getLessonIdsForModule } from '@/lib/curriculum-registry'
import { standsAlone, stripMarkdown, userHash, type WeeklyEmailKey } from '@/lib/growth/weekly-emails'
import { MARKETING_ORIGIN, appOrigin } from '@/lib/hosts'
import { fetchCompiledLesson } from '@/lib/lesson-loader'
import { daysBetweenLocalDates } from '@/lib/notifications/lifecycle/segments'
import type { createServiceRoleClient } from '@/lib/supabase'
import type { CompiledLesson } from '@/types'

const WHATS_NEW_DAYS = 60
const BLOG_FRESH_MS = 7 * 24 * 60 * 60 * 1000

interface PublicWork {
  username: string
  moduleSlug: string
}

/** Read once and shared by every page of a run. */
export interface WeeklyRun {
  lessons?: Map<string, Promise<CompiledLesson | null>>
  work?: Promise<PublicWork[]>
}

export interface WeeklyContext {
  supabase: ReturnType<typeof createServiceRoleClient>
  run: WeeklyRun
  userId: string
  username: string | null
  localDate: string
  lastStudyDate: string
  now: Date
  round: number
  /** Published posts, newest first. */
  posts: BlogPost[]
  done: Set<string>
  /** Lessons with a progress row, finished or not. */
  started: string[]
  lessonTitle: (id: string) => Promise<string | null>
}

const LESSONS = MODULE_SLUGS.flatMap((module) => getLessonIdsForModule(module).map((id) => ({ module, id })))

const lessonUrl = (lesson: { module: string; id: string }) => `${appOrigin()}${lessonPath(lesson.module, lesson.id)}`

/** The learner's own starting place in a list; each round moves on by one. */
const seat = (context: WeeklyContext, length: number) => (userHash(context.userId) + context.round) % length

export function postLinks(posts: BlogPost[]) {
  return posts.slice(0, 3).map((post) => ({
    title: post.title,
    url: `${MARKETING_ORIGIN}${blogPostPath(post.slug)}`,
    excerpt: post.description,
  }))
}

/**
 * The first lesson from the learner's seat that `read` finds something usable in. Only lessons that
 * are open to them: a link to a locked one would break the promise in the email.
 */
async function fromLessons<T>(context: WeeklyContext, read: (lesson: CompiledLesson) => T | null) {
  const lessons = (context.run.lessons ??= new Map())
  const next = LESSONS.find((lesson) => !context.done.has(lesson.id))
  const open = LESSONS.filter((lesson) => lesson === next || context.done.has(lesson.id) || context.started.includes(lesson.id))
  const start = seat(context, open.length)
  for (let i = 0; i < open.length; i++) {
    const at = open[(start + i) % open.length]
    if (!lessons.has(at.id)) lessons.set(at.id, fetchCompiledLesson(at.id))
    const lesson = await lessons.get(at.id)!
    const found = lesson ? read(lesson) : null
    if (found) return { ...found, lessonTitle: lesson!.title, url: lessonUrl(at) }
  }
  return null
}

async function publicWork(context: WeeklyContext): Promise<PublicWork[]> {
  context.run.work ??= import('@/lib/portfolio/portfolio-db').then(async ({ getPublicPortfolioSitemapEntries }) =>
    (await getPublicPortfolioSitemapEntries(context.supabase))
      .flatMap((entry) => (entry.capstones ?? []).map((c) => ({ username: entry.username.toLowerCase(), moduleSlug: c.moduleSlug })))
      .filter((work) => getCapstoneDefinition(work.moduleSlug))
      .sort((a, b) => `${a.username} ${a.moduleSlug}`.localeCompare(`${b.username} ${b.moduleSlug}`))
  )
  return context.run.work
}

export async function weeklyContent(key: WeeklyEmailKey, context: WeeklyContext): Promise<Record<string, unknown> | null> {
  const { done, posts, now } = context
  const unfinished = LESSONS.find((lesson) => !done.has(lesson.id))
  const lessonVariables = async (lesson: { module: string; id: string } | undefined) => {
    const lessonTitle = lesson ? await context.lessonTitle(lesson.id) : null
    return lessonTitle ? { lessonTitle, lessonUrl: lessonUrl(lesson!) } : null
  }

  switch (key) {
    case 'lifecycle.weekly_digest': {
      if (!posts[0] || Date.parse(posts[0].publishAt) < now.getTime() - BLOG_FRESH_MS) return null
      const lesson = unfinished ?? LESSONS[0]
      return { posts: postLinks(posts), lessonTitle: await context.lessonTitle(lesson.id), lessonUrl: lessonUrl(lesson) }
    }
    case 'lifecycle.weekly_next_lesson':
      return lessonVariables(unfinished)
    case 'lifecycle.weekly_where_you_stopped': {
      const doneCount = LESSONS.filter((lesson) => done.has(lesson.id)).length
      const open = LESSONS.find((lesson) => context.started.includes(lesson.id))
      if (!open) return null
      const next = await lessonVariables(doneCount > 0 ? unfinished : open)
      return next && { ...next, doneCount }
    }
    case 'lifecycle.weekly_interview_question':
      return fromLessons(context, (lesson) => {
        for (const block of lesson.blocks) {
          if (block.type !== 'interviewPerspective') continue
          const question = (block.questions ?? []).map((q) => stripMarkdown(q.question)).find(standsAlone)
          if (question) return { question }
        }
        return null
      }).then((found) => found && { question: found.question, lessonTitle: found.lessonTitle, lessonUrl: found.url })
    case 'lifecycle.weekly_quiz_question':
      return fromLessons(context, (lesson) => {
        for (const block of lesson.blocks) {
          if (block.type !== 'quiz') continue
          for (const item of block.questions ?? []) {
            const question = stripMarkdown(item.question)
            const options = item.options.map(stripMarkdown)
            if (options.length > 1 && [question, ...options].every(standsAlone)) return { question, options }
          }
        }
        return null
      }).then(
        (found) => found && { question: found.question, options: found.options, lessonTitle: found.lessonTitle, lessonUrl: `${found.url}?tab=quiz` }
      )
    case 'lifecycle.weekly_capstone_brief': {
      const briefs = Object.values(CAPSTONE_DEFINITIONS)
      const brief = briefs[seat(context, briefs.length)]
      return {
        capstoneTitle: brief.title,
        tagline: brief.tagline,
        estimatedHours: brief.estimatedHours,
        capstoneUrl: `${appOrigin()}/capstones/${brief.moduleSlug}`,
      }
    }
    case 'lifecycle.weekly_finished_work': {
      const own = context.username?.toLowerCase()
      const others = (await publicWork(context)).filter((work) => work.username !== own)
      if (others.length === 0) return null
      const work = others[seat(context, others.length)]
      return {
        // The module, not the capstone title: older work was written to an older brief.
        moduleTitle: getCapstoneDefinition(work.moduleSlug)!.moduleTitle,
        workUrl: `${MARKETING_ORIGIN}/p/${encodeURIComponent(work.username)}/capstones/${work.moduleSlug}`,
      }
    }
    case 'lifecycle.weekly_framework': {
      const framework = FRAMEWORK_DETAILS[seat(context, FRAMEWORK_DETAILS.length)]
      return {
        frameworkTitle: framework.title,
        whenToUse: framework.whenToUse,
        frameworkUrl: `${MARKETING_ORIGIN}/frameworks/${framework.slug}`,
      }
    }
    case 'lifecycle.weekly_whats_new': {
      const fresh = WHATS_NEW.filter(
        (entry) => entry.date > context.lastStudyDate && (daysBetweenLocalDates(context.localDate, entry.date) ?? WHATS_NEW_DAYS) < WHATS_NEW_DAYS
      )
      if (fresh.length === 0) return null
      return {
        entries: fresh.map((entry) => ({
          title: entry.title,
          excerpt: entry.text,
          url: `${entry.area === 'app' ? appOrigin() : MARKETING_ORIGIN}${entry.path}`,
        })),
      }
    }
    case 'lifecycle.weekly_keep_writing':
      return {}
  }
}
