/**
 * The follow-up lifecycle emails (automation batch 2): who is due which one, and what it says.
 *
 * `loadFollowUps` reads once per page of learners, only for keys that are wanted. A failed
 * read drops the keys that need it and nothing else: nothing is ever sent on a guess. Every
 * window is short, so switching a key on never mails an old backlog.
 */
import { getCapstoneDefinition } from '@/config/capstones'
import { fetchBlogPosts, publishedPosts, type BlogPost } from '@/lib/blog'
import { getLatestReviewAction } from '@/lib/capstones/capstones'
import { TEST_CERTIFICATE_PREFIX } from '@/lib/certificates/certificates'
import { buildLinkedInCertificationUrl } from '@/lib/certificates/linkedin-url'
import { CURRICULUM_MODULE_META } from '@/lib/curriculum/curriculum-meta'
import { lessonPath } from '@/lib/curriculum/lesson-url'
import { MODULE_META, MODULE_SLUGS } from '@/lib/curriculum/module-meta'
import { getLessonIdsForModule } from '@/lib/curriculum-registry'
import { fetchAllRows } from '@/lib/db/pagination'
import { MARKETING_ORIGIN, appOrigin } from '@/lib/hosts'
import { postLinks, weeklyContent, type WeeklyRun } from '@/lib/growth/weekly-content'
import {
  WEEKLY_EMAIL_KEYS,
  minDaysBetween,
  pickWeekly,
  userHash,
  type WeeklyEmailKey,
} from '@/lib/growth/weekly-emails'
import { fetchCurriculumData } from '@/lib/lesson-loader'
import { laneProviders } from '@/lib/notifications/email-lanes'
import { daysBetweenLocalDates, type LifecycleSequenceKey } from '@/lib/notifications/lifecycle/segments'
import { localIsoWeekKey } from '@/lib/notifications/send-window'
import { isMissingTable } from '@/lib/retention/sweep'
import { getLocalDateString } from '@/lib/streaks/streaks'
import type { createServiceRoleClient } from '@/lib/supabase'

type Client = ReturnType<typeof createServiceRoleClient>

const DAY_MS = 24 * 60 * 60 * 1000
const QUIET_DIGEST_DAYS = 30
/** Regular sends left free for the rest of the day when the weekly email takes its share. */
const DIGEST_HELD_BACK = 100

export interface ProgressRow {
  user_id: string
  lesson_id: string
  status: string
  quiz_attempts: number | null
  completed_at: string | null
}

export interface FollowUpCandidate {
  user: { id: string; created_at: string; last_streak_date?: string | null; timezone?: string | null; username?: string | null }
  /** Delivery zone, and today's date in it. */
  timezone: string
  localDate: string
  localDayOfWeek: number
}

export interface FollowUp {
  key: LifecycleSequenceKey
  idempotencyKey: string
  variables: Record<string, unknown>
  /** For a weekly email: what to save in `email_rotation` once it is queued. */
  rotation?: { had: string[]; round: number; unanswered: number }
}

/** Read once and shared by every page of a run. */
export interface FollowUpRun extends WeeklyRun {
  posts?: Promise<BlogPost[]>
  titles?: Promise<Map<string, string>>
  /** Weekly emails that still fit today; counted down by the caller. */
  digestRoom?: number
}

/** A stable weekday (0 to 6) per learner, so the weekly email is spread over the week. */
export function digestWeekday(userId: string): number {
  return userHash(userId) % 7
}

/** The first unfinished lesson in module order, or lesson 1 when everything is done. */
function nextLesson(done: Set<string>): { module: string; id: string } {
  for (const slug of MODULE_SLUGS) {
    const id = getLessonIdsForModule(slug).find((lesson) => !done.has(lesson))
    if (id) return { module: slug, id }
  }
  return { module: MODULE_SLUGS[0], id: getLessonIdsForModule(MODULE_SLUGS[0])[0] }
}

/** The next lesson's title and address, for the freeze email and the digest. */
export async function nextLessonLink(done: Set<string>, run: FollowUpRun): Promise<{ lessonTitle: string | null; lessonUrl: string }> {
  const { module, id } = nextLesson(done)
  return { lessonTitle: await lessonTitle(id, run), lessonUrl: `${appOrigin()}${lessonPath(module, id)}` }
}

async function lessonTitle(id: string, run: FollowUpRun): Promise<string | null> {
  run.titles ??= fetchCurriculumData().then(
    (data) => new Map((data?.lessons ?? []).map((lesson) => [lesson.id, lesson.title])),
    () => new Map<string, string>(),
  )
  return (await run.titles).get(id) ?? null
}

export async function loadFollowUps(
  supabase: Client,
  options: {
    candidates: FollowUpCandidate[]
    progress: ProgressRow[]
    wanted: (key: LifecycleSequenceKey) => boolean
    /** Switched on. Differs from `wanted` only in a dry run. */
    enabled?: (key: LifecycleSequenceKey) => boolean
    now: Date
    run: FollowUpRun
    onError: (read: string, error: unknown) => Promise<void>
  }
): Promise<Map<string, FollowUp[]>> {
  const { candidates, progress, wanted, enabled = wanted, now, run, onError } = options
  const found = new Map<string, FollowUp[]>()
  if (candidates.length === 0) return found

  const app = appOrigin()
  const ids = candidates.map((c) => c.user.id)
  const byId = new Map(candidates.map((c) => [c.user.id, c]))
  const add = (userId: string, key: LifecycleSequenceKey, ref: string, variables: Record<string, unknown>) => {
    const list = found.get(userId) ?? []
    list.push({ key, idempotencyKey: `${key}-${userId}-${ref}`, variables })
    found.set(userId, list)
  }
  /** Whole local days from a timestamp to today, both in the learner's delivery zone. */
  const daysAgo = (c: FollowUpCandidate, at: string | null | undefined) =>
    at ? daysBetweenLocalDates(c.localDate, getLocalDateString(c.timezone, new Date(at))) : null
  const within = (days: number | null, from: number, to: number) => days !== null && days >= from && days <= to
  /** `last_streak_date` is written in the raw users.timezone, so signup is read in it too. */
  const lastStudy = (c: FollowUpCandidate) => {
    const zone = c.user.timezone || 'UTC'
    const date = c.user.last_streak_date ?? getLocalDateString(zone, new Date(c.user.created_at))
    return { date, days: daysBetweenLocalDates(getLocalDateString(zone, now), date) ?? 0 }
  }
  /** One failed read, logged once, costs only the keys inside `load`. */
  const guard = async (read: string, keys: LifecycleSequenceKey[], load: () => Promise<void>) => {
    if (!keys.some(wanted)) return
    try {
      await load()
    } catch (error) {
      await onError(read, error)
    }
  }
  const posts = async () => {
    run.posts ??= fetchBlogPosts().then((all) => publishedPosts(all, now.getTime()))
    return run.posts
  }

  const done = new Map<string, Set<string>>()
  const started = new Map<string, Map<string, ProgressRow>>()
  for (const row of progress) {
    if (!started.has(row.user_id)) {
      started.set(row.user_id, new Map())
      done.set(row.user_id, new Set())
    }
    started.get(row.user_id)!.set(row.lesson_id, row)
    if (row.status === 'completed') done.get(row.user_id)!.add(row.lesson_id)
  }

  // d60 and d90: a week each, once per last study date.
  const quiet = candidates.flatMap((c) => {
    const { date, days } = lastStudy(c)
    const key: LifecycleSequenceKey | null = within(days, 60, 66)
      ? 'lifecycle.d60_quiet'
      : within(days, 90, 96)
        ? 'lifecycle.d90_quiet'
        : null
    return key && wanted(key) ? [{ id: c.user.id, key, date }] : []
  })
  if (quiet.length > 0) {
    await guard('blog', ['lifecycle.d60_quiet', 'lifecycle.d90_quiet'], async () => {
      const links = postLinks(await posts())
      for (const q of quiet) add(q.id, q.key, q.date, { posts: links })
    })
  }

  // A quiz tried but not passed, the last try 2 to 9 days ago. Newest first, once per lesson.
  await guard('quiz_attempts', ['lifecycle.lesson_below_70'], async () => {
    const open = progress.filter((row) => byId.has(row.user_id) && row.status !== 'completed' && (row.quiz_attempts ?? 0) > 0)
    if (open.length === 0) return
    const tries = await fetchAllRows<{ user_id: string | null; lesson_id: string; attempted_at: string }>((lo, hi) =>
      supabase
        .from('quiz_attempts')
        .select('user_id, lesson_id, attempted_at')
        .in('user_id', [...new Set(open.map((row) => row.user_id))])
        // Wider than the window, so a newer try always shows up and rules a lesson out.
        .gte('attempted_at', new Date(now.getTime() - 11 * DAY_MS).toISOString())
        .order('id')
        .range(lo, hi)
    )
    const lastTry = new Map<string, string>()
    for (const attempt of tries) {
      const id = `${attempt.user_id} ${attempt.lesson_id}`
      if (attempt.attempted_at > (lastTry.get(id) ?? '')) lastTry.set(id, attempt.attempted_at)
    }
    const due = open
      .map((row) => ({ row, at: lastTry.get(`${row.user_id} ${row.lesson_id}`) }))
      .filter(({ row, at }) => within(daysAgo(byId.get(row.user_id)!, at), 2, 9))
      .sort((a, b) => b.at!.localeCompare(a.at!))
    for (const { row } of due) {
      const slug = MODULE_SLUGS.find((module) => getLessonIdsForModule(module).includes(row.lesson_id))
      if (!slug) continue
      add(row.user_id, 'lifecycle.lesson_below_70', row.lesson_id, {
        lessonTitle: await lessonTitle(row.lesson_id, run),
        lessonUrl: `${app}${lessonPath(slug, row.lesson_id)}?tab=quiz`,
      })
    }
  })

  await guard('capstones', ['lifecycle.capstone_draft', 'lifecycle.capstone_changes'], async () => {
    const rows = await fetchAllRows((lo, hi) =>
      supabase
        .from('capstone_submissions')
        .select('id, user_id, module_slug, status, submitted_at, reviewed_at, review_history, is_public')
        .in('user_id', ids)
        .order('id')
        .range(lo, hi)
    )
    // Only the newest row per learner and module counts.
    const newest = new Map<string, (typeof rows)[number]>()
    const approved = new Set<string>()
    for (const row of rows) {
      const id = `${row.user_id} ${row.module_slug}`
      const history = Array.isArray(row.review_history) ? (row.review_history as Array<{ action?: string } | null>) : []
      // is_public is the learner's own visibility choice until a review, so ask only reviewed rows.
      if (history.some((h) => h?.action === 'approve') || (row.status === 'reviewed' && getLatestReviewAction(row) === 'approve')) {
        approved.add(id)
      }
      const current = newest.get(id)
      if (!current || Date.parse(row.submitted_at) > Date.parse(current.submitted_at)) newest.set(id, row)
    }
    for (const [id, row] of newest) {
      const c = byId.get(row.user_id ?? '')
      if (!c) continue
      const variables = {
        capstoneTitle: getCapstoneDefinition(row.module_slug)?.title ?? null,
        capstoneUrl: `${app}/capstones/${row.module_slug}`,
      }
      if (row.status === 'draft') {
        if (within(daysAgo(c, row.submitted_at), 5, 12)) add(c.user.id, 'lifecycle.capstone_draft', row.id, variables)
      } else if (
        row.status === 'reviewed' &&
        !approved.has(id) &&
        getLatestReviewAction(row) === 'request_changes' &&
        within(daysAgo(c, row.reviewed_at), 5, 12)
      ) {
        add(c.user.id, 'lifecycle.capstone_changes', `${row.id}-${row.reviewed_at}`, variables)
      }
    }
  })

  // A finished module, its last lesson 3 to 10 days ago, and nothing opened in the next one.
  if (wanted('lifecycle.next_module')) {
    for (const c of candidates) {
      const rows = started.get(c.user.id)
      if (!rows) continue
      const finished = MODULE_SLUGS.slice(0, -1).flatMap((slug, index) => {
        const lessons = getLessonIdsForModule(slug)
        const next = MODULE_SLUGS[index + 1]
        if (!lessons.every((id) => done.get(c.user.id)!.has(id))) return []
        if (getLessonIdsForModule(next).some((id) => rows.has(id))) return []
        const last = lessons.map((id) => rows.get(id)!.completed_at ?? '').sort().pop()!
        return within(daysAgo(c, last), 3, 10) ? [{ slug, next, last }] : []
      })
      for (const { slug, next } of finished.sort((a, b) => b.last.localeCompare(a.last))) {
        add(c.user.id, 'lifecycle.next_module', slug, {
          moduleTitle: MODULE_META[slug].title,
          nextModuleTitle: MODULE_META[next].title,
          nextModuleUrl: `${app}${lessonPath(next, getLessonIdsForModule(next)[0])}`,
        })
      }
    }
  }

  await guard('certificates', ['lifecycle.certificate_followup'], async () => {
    const rows = await fetchAllRows((lo, hi) =>
      supabase
        .from('certificates')
        .select('id, user_id, certificate_code, type, module_slug, career_title, issued_at')
        .in('user_id', ids)
        .gte('issued_at', new Date(now.getTime() - 12 * DAY_MS).toISOString())
        .order('id')
        .range(lo, hi)
    )
    const due = rows
      .filter(
        (row) =>
          byId.has(row.user_id) &&
          !row.certificate_code.startsWith(TEST_CERTIFICATE_PREFIX) &&
          within(daysAgo(byId.get(row.user_id)!, row.issued_at), 3, 10)
      )
      .sort((a, b) => b.issued_at.localeCompare(a.issued_at))
    if (due.length === 0) return
    const reviews = await supabase
      .from('testimonials')
      .select('user_id')
      .in('user_id', [...new Set(due.map((row) => row.user_id))])
    if (reviews.error) throw new Error(reviews.error.message)
    const reviewed = new Set((reviews.data ?? []).map((row) => row.user_id))
    for (const row of due) {
      const verificationUrl = `${MARKETING_ORIGIN}/verify/${encodeURIComponent(row.certificate_code)}`
      add(row.user_id, 'lifecycle.certificate_followup', row.id, {
        certificateTitle:
          row.type === 'full_curriculum'
            ? 'full curriculum'
            : (CURRICULUM_MODULE_META[row.module_slug ?? '']?.name ?? null),
        linkedInUrl: buildLinkedInCertificationUrl({
          certificateCode: row.certificate_code,
          careerTitle: row.career_title,
          type: row.type,
          issuedAt: row.issued_at,
          verificationUrl,
        }),
        verificationUrl,
        inviteUrl: `${app}/settings?tab=referrals`,
        // Opens the review form in the app: the public page has no sign-in session.
        testimonialUrl: reviewed.has(row.user_id) ? null : `${app}/dashboard?review=1`,
      })
    }
  })

  // The weekly email: one of ten kinds (weekly-emails.ts). One key a learner a week whatever the
  // kind, in the digest's old form, so a later run or a deploy cannot send a second one.
  await guard('digest', [...WEEKLY_EMAIL_KEYS], async () => {
    const quietToday = candidates.filter(
      (c) => digestWeekday(c.user.id) === c.localDayOfWeek && lastStudy(c).days >= QUIET_DIGEST_DAYS
    )
    if (quietToday.length === 0 || run.digestRoom === 0) return
    run.digestRoom ??= await readDigestRoom(supabase, now)
    if (run.digestRoom === 0) return

    const stored = await supabase
      .from('email_rotation')
      .select('user_id, had, round, unanswered, pace, last_queue_id, last_sent_at')
      .in('user_id', quietToday.map((c) => c.user.id))
    const noTable = stored.error !== null && isMissingTable(stored.error)
    // Any other failure sends nothing: a learner who asked us to stop must not be guessed.
    if (stored.error && !noTable) throw new Error(stored.error.message)
    const states = new Map((stored.data ?? []).map((row) => [row.user_id, row]))

    // A click on the last one, read only for those a click would matter to.
    const lastIds = [...states.values()].flatMap((row) => (row.unanswered > 0 && row.last_queue_id ? [row.last_queue_id] : []))
    const clicked = new Set<string>()
    if (lastIds.length > 0) {
      const [events, visits] = await Promise.all([
        supabase.from('email_delivery_events').select('email_queue_id').eq('event_type', 'email.clicked').in('email_queue_id', lastIds),
        supabase.from('email_visits').select('email_queue_id').in('email_queue_id', lastIds),
      ])
      if (events.error) throw new Error(events.error.message)
      if (visits.error && !isMissingTable(visits.error)) throw new Error(visits.error.message)
      for (const row of [...(events.data ?? []), ...(visits.data ?? [])]) clicked.add(row.email_queue_id ?? '')
    }

    const published = WEEKLY_EMAIL_KEYS.some(wanted)
      ? await posts().catch(async (error: unknown) => {
          await onError('blog', error)
          return [] as BlogPost[]
        })
      : []
    const kinds = WEEKLY_EMAIL_KEYS.filter((key) => wanted(key) && !(noTable && key === 'lifecycle.weekly_keep_writing'))

    for (const c of quietToday) {
      const state = states.get(c.user.id)
      const sentAt = state?.last_sent_at
      const studiedSince = sentAt
        ? (c.user.last_streak_date ?? '') > getLocalDateString(c.user.timezone || 'UTC', new Date(sentAt))
        : false
      const unanswered = !state || studiedSince || clicked.has(state.last_queue_id ?? '') ? 0 : state.unanswered
      const wait = minDaysBetween(state?.pace ?? 'weekly', unanswered)
      if (wait === null || (sentAt && (daysAgo(c, sentAt) ?? 0) < wait)) continue

      // With no table there is no memory, so the ISO week moves the kind and its content on.
      const week = noTable ? Number(localIsoWeekKey(c.localDate).slice(-2)) : 0
      const pick = (among: WeeklyEmailKey[]) =>
        pickWeekly(c.user.id, { had: state?.had ?? [], round: state?.round ?? week }, week, among, (key, round) =>
          weeklyContent(key, {
            supabase,
            run,
            userId: c.user.id,
            username: c.user.username ?? null,
            localDate: c.localDate,
            lastStudyDate: lastStudy(c).date,
            now,
            round,
            posts: published,
            done: done.get(c.user.id) ?? new Set(),
            started: [...(started.get(c.user.id)?.keys() ?? [])],
            lessonTitle: (id) => lessonTitle(id, run),
          })
        )
      const picks = [await pick(kinds)]
      // A dry run looks at every kind, so also say which one would really go today.
      if (picks[0] && !enabled(picks[0].key)) picks.push(await pick(kinds.filter(enabled)))
      for (const picked of picks) {
        if (!picked) continue
        const list = found.get(c.user.id) ?? []
        list.push({
          key: picked.key,
          idempotencyKey: `lifecycle.weekly_digest-${c.user.id}-${localIsoWeekKey(c.localDate)}`,
          variables: picked.value,
          rotation: noTable ? undefined : { had: picked.had, round: picked.round, unanswered: unanswered + 1 },
        })
        found.set(c.user.id, list)
      }
    }
  })

  return found
}

/**
 * Digests that fit today (UTC day): the regular allowance, less what was delivered or is
 * waiting, less what is held for the rest of the day. Throws when it cannot be counted.
 */
async function readDigestRoom(supabase: Client, now: Date): Promise<number> {
  // Regular rows are stored with a priority of 10 or more (email-lanes.ts).
  const regular = () =>
    supabase
      .from('email_queue')
      .select('id', { count: 'exact', head: true })
      .gte('priority', 10)
  const [delivered, waiting] = await Promise.all([
    regular()
      .eq('status', 'delivered')
      .gte('delivered_at', `${now.toISOString().slice(0, 10)}T00:00:00.000Z`),
    regular().in('status', ['pending', 'processing', 'retrying']),
  ])
  const failed = delivered.error ?? waiting.error
  if (failed || delivered.count === null || waiting.count === null) {
    throw new Error(failed?.message ?? 'email count unavailable')
  }
  const allowance = laneProviders('marketing').reduce((sum, step) => sum + step.limit, 0)
  return Math.max(0, allowance - delivered.count - waiting.count - DIGEST_HELD_BACK)
}
