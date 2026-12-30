// Checks every blog post must pass before it can be published. No dependencies: the
// daily job, the unit test and a person at a terminal all run this same file.
//   node scripts/blog/rules.mjs            checks every post in content/blog and scripts/blog/backup
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
export const POSTS_DIR = path.join(ROOT, 'content', 'blog')
export const BACKUPS_DIR = path.join(ROOT, 'scripts', 'blog', 'backup')
export const CATEGORIES = ['Interview prep', 'Careers', 'Templates', 'Comparisons', 'Guides']

const FRAMEWORKS_FILE = path.join(ROOT, 'apps', 'web', 'config', 'frameworks.ts')
const GLOSSARY_FILE = path.join(ROOT, 'content', 'master_glossary.json')
const PLAIN_PAGES = ['/', '/curriculum', '/frameworks', '/glossary', '/faq', '/about', '/blog']
const BANNED = [
  /\u2014/, /PM Academy/i, /\bdelve/i, /fast-paced/i, /game.chang/i, /\bunlock(s|ing)? (the|your)/i, /ever-evolving/i,
  /in conclusion/i, /\btestament to\b/i, /(?<!such )\bas an ai\b/i, /!{2,}/,
  /important to note/i, /cutting.edge/i, /\bseamless/i, /\btapestry\b/i, /harness the power/i, /\bdive into\b/i,
]

export const words = (text) => (text.match(/[\p{L}\p{N}][\p{L}\p{N}'’%.,-]*/gu) ?? []).length

// Same slug rule as slugifyGlossaryTerm in apps/web/lib/glossary.ts.
const glossarySlug = (term) => term.toLowerCase().replace(/["'()]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

export function knownPaths(postSlugs = []) {
  const frameworks = [...readFileSync(FRAMEWORKS_FILE, 'utf8').matchAll(/^ {4}slug: '([^']+)'/gm)].map((m) => m[1])
  const glossary = JSON.parse(readFileSync(GLOSSARY_FILE, 'utf8')).map((g) => glossarySlug(g.term))
  const lessons = Array.from({ length: 90 }, (_, i) => `lesson-${String(i + 1).padStart(3, '0')}`)
  return new Set([
    ...PLAIN_PAGES,
    ...lessons.map((s) => `/lessons/${s}`),
    ...frameworks.map((s) => `/frameworks/${s}`),
    ...glossary.map((s) => `/glossary/${s}`),
    ...postSlugs.map((s) => `/blog/${s}`),
  ])
}

export function readPosts(dir = POSTS_DIR) {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((file) => ({ file, post: JSON.parse(readFileSync(path.join(dir, file), 'utf8')) }))
}

/** Posts kept for days when the job cannot write one. They have no publishAt until they are used. Git drops the folder when it is empty. */
export const readBackups = () => (existsSync(BACKUPS_DIR) ? readPosts(BACKUPS_DIR) : [])

const shingles = (text) => {
  const w = text.toLowerCase().match(/[a-z0-9]+/g) ?? []
  return new Set(w.slice(7).map((_, i) => w.slice(i, i + 8).join(' ')))
}

/** Share of this post's 8-word runs that already appear in another post. */
export function overlap(a, b) {
  const mine = shingles(a)
  const theirs = shingles(b)
  let hits = 0
  for (const s of mine) if (theirs.has(s)) hits++
  return mine.size ? hits / mine.size : 0
}

/** Returns a list of problems. Empty means the post may be published. */
export function checkPost(post, others, paths) {
  const problems = []
  const need = (ok, message) => { if (!ok) problems.push(message) }
  const texts = ['slug', 'title', 'seoTitle', 'description', 'category', 'publishAt', 'answer', 'body', 'lesson']
  for (const key of texts) need(typeof post[key] === 'string' && post[key].trim(), `${key} is missing`)
  need(Array.isArray(post.faqs) && post.faqs.every((f) => f.question && f.answer), 'faqs is malformed')
  need(Array.isArray(post.sources) && post.sources.every((s) => s.title && s.url), 'sources is malformed')
  if (problems.length) return problems

  need(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(post.slug) && post.slug.length <= 70, 'slug must be lowercase words joined by hyphens, 70 characters at most')
  need(post.title.length <= 90, `title is ${post.title.length} characters, 90 at most`)
  need(post.seoTitle.length <= 60, `seoTitle is ${post.seoTitle.length} characters, 60 at most`)
  need(post.description.length >= 100 && post.description.length <= 160, `description is ${post.description.length} characters, needs 100 to 160`)
  need(CATEGORIES.includes(post.category), `category must be one of: ${CATEGORIES.join(', ')}`)
  need(!Number.isNaN(Date.parse(post.publishAt)), 'publishAt is not a date')
  need(paths.has(`/lessons/${post.lesson}`), `lesson ${post.lesson} does not exist`)

  const answerWords = words(post.answer)
  need(answerWords >= 35 && answerWords <= 65, `answer is ${answerWords} words, needs 40 to 60`)
  const bodyWords = words(post.body)
  need(bodyWords >= 900 && bodyWords <= 2600, `body is ${bodyWords} words, needs 1,000 to 2,200`)
  need(!/^# /m.test(post.body.replace(/```[\s\S]*?```/g, '')), 'body must not contain a # heading')
  need((post.body.match(/^## /gm) ?? []).length >= 3, 'body needs at least 3 ## headings')
  need(/^\|.*\|\s*\n\|[\s:|-]+\|/m.test(post.body), 'body needs at least one table')
  need(!/<[a-z/!][^>]*>/i.test(post.body.replace(/```[\s\S]*?```|`[^`]*`/g, '')), 'body must not contain HTML')
  need(!/!\[/.test(post.body), 'body must not contain images')
  need(post.faqs.length >= 3 && post.faqs.length <= 5, 'needs 3 to 5 faqs')
  need(post.sources.length >= 2, 'needs at least 2 sources')

  const everything = [post.title, post.seoTitle, post.description, post.answer, post.body, ...post.faqs.flatMap((f) => [f.question, f.answer])].join('\n')
  for (const pattern of BANNED) {
    const hit = everything.match(pattern)
    if (hit) problems.push(`banned wording: "${hit[0]}"`)
  }

  const sourceUrls = new Set(post.sources.map((s) => s.url))
  for (const url of sourceUrls) need(/^https:\/\/[^\s]+$/.test(url), `source is not an https link: ${url}`)
  const links = [...post.body.matchAll(/\]\(([^)\s]+)[^)]*\)/g)].map((m) => m[1])
  const internal = links.filter((l) => l.startsWith('/'))
  for (const link of internal) need(paths.has(link.split('#')[0]), `link goes nowhere: ${link}`)
  for (const link of links.filter((l) => !l.startsWith('/'))) need(sourceUrls.has(link), `linked page is not in sources: ${link} (add it to sources, or cut the link and the claim that needs it)`)
  // Markdown also turns bare addresses and reference definitions into links.
  const prose = post.body.replace(/```[\s\S]*?```|`[^`]*`/g, '')
  for (const [bare] of prose.matchAll(/https?:\/\/[^\s()<>"'\]|]+/gi)) {
    const url = bare.replace(/[.,;:!?*_]+$/, '')
    need([...sourceUrls].some((s) => s === url || s.startsWith(url)), `linked page is not in sources: ${url}`)
  }
  need(!/(^|[^/.\w])www\./im.test(prose), 'write links as [text](https://...)')
  need(!/^\s*\[[^\]]+\]:/m.test(prose), 'write links as [text](url), not as references')
  need(new Set(internal).size >= 3, 'needs at least 3 different links to Prodily pages')

  for (const other of others) {
    if (other.slug === post.slug) problems.push(`slug already used: ${post.slug}`)
    const share = Math.max(overlap(post.body, other.body), overlap(other.body, post.body))
    need(share < 0.1, `${Math.round(share * 100)}% of the text repeats /blog/${other.slug}`)
  }
  return problems
}

/** Backups can be left out: a stale one must not stop the day's post from being saved. */
export function checkAll({ withBackups = true } = {}) {
  const posts = readPosts()
  const paths = knownPaths(posts.map((p) => p.post.slug))
  const backups = (withBackups ? readBackups() : []).map(({ file, post }) => ({ file, post: { ...post, publishAt: '2000-01-01T12:00:00+05:30' } }))
  const all = [...posts, ...backups]
  return all.flatMap((entry) => {
    const { file, post } = entry
    const others = all.filter((p) => p !== entry).map((p) => p.post)
    const problems = checkPost(post, others, paths)
    if (file !== `${post.slug}.json`) problems.push('file name must match slug')
    return problems.map((p) => `${file}: ${p}`)
  })
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const problems = checkAll({ withBackups: false })
  if (problems.length) {
    console.error(problems.join('\n'))
    process.exit(1)
  }
  for (const problem of checkAll()) console.log(`::warning::${problem}`)
  console.log(`blog posts: OK (${readPosts().length}, and ${readBackups().length} backups)`)
}
