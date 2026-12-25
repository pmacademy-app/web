import path from 'path'
import { readFile } from 'fs/promises'
import { existsSync } from 'fs'
import { cache } from 'react'
import { appHref } from '@/lib/hosts'

export interface RawGlossaryEntry {
  term: string
  definition: string
  related?: string
  difficulty?: string
  first_taught_lesson: number
  appears_in_lessons?: number[]
}

export interface ParsedGlossaryItem {
  term: string
  name: string
  /** Name shown on term pages: the badge is appended when two terms share a name. */
  displayName: string
  badge: string | null
  slug: string
  definition: string
  related?: string
  difficulty: string | null
  firstTaughtLesson: number
  lessonSlug: string
}

/**
 * Normalizes term names and extracts parenthetical suffixes like "(Failure Pattern)" or "(HMW)".
 */
export function parseGlossaryTerm(rawTerm: string): { name: string; badge: string | null } {
  const match = rawTerm.match(/^(.*?)(?:\s*\(([^)]+)\))\s*$/)
  let name = rawTerm
  let badge: string | null = null

  if (match) {
    name = match[1].trim()
    badge = match[2].trim()
  }

  // Strip leading and trailing quotes
  name = name.replace(/^["']|["']$/g, '').trim()

  return { name, badge }
}

/**
 * Generates a unique, URL-safe anchor slug from a term.
 */
export function slugifyGlossaryTerm(term: string): string {
  return term
    .toLowerCase()
    .replace(/["'()]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/**
 * Resolves the path to content/master_glossary.json in both Next.js server runtime
 * and vitest / monorepo test environments.
 */
function resolveGlossaryFilePath(): string {
  const candidate1 = path.resolve(process.cwd(), '..', '..', 'content', 'master_glossary.json')
  if (existsSync(candidate1)) return candidate1

  const candidate2 = path.resolve(process.cwd(), 'content', 'master_glossary.json')
  if (existsSync(candidate2)) return candidate2

  const candidate3 = path.resolve(__dirname, '..', '..', '..', '..', 'content', 'master_glossary.json')
  if (existsSync(candidate3)) return candidate3

  return candidate1
}

let cachedGlossary: ParsedGlossaryItem[] | null = null

/**
 * Fetches and parses all 479 glossary entries, sorted alphabetically by clean term name.
 */
export const fetchGlossaryData = cache(async (): Promise<ParsedGlossaryItem[]> => {
  if (cachedGlossary) {
    return cachedGlossary
  }

  const filePath = resolveGlossaryFilePath()
  const raw = await readFile(filePath, 'utf-8')
  const entries = JSON.parse(raw) as RawGlossaryEntry[]

  const slugs = assignGlossarySlugs(entries.map((e) => e.term))
  const parsed: ParsedGlossaryItem[] = entries.map((entry, index) => {
    const { name, badge } = parseGlossaryTerm(entry.term)
    const slug = slugs[index]
    const lessonSlug = `lesson-${String(entry.first_taught_lesson).padStart(3, '0')}`

    return {
      term: entry.term,
      name,
      displayName: name,
      badge,
      slug,
      definition: entry.definition,
      related: entry.related,
      difficulty: entry.difficulty ?? null,
      firstTaughtLesson: entry.first_taught_lesson,
      lessonSlug,
    }
  })

  // Sort alphabetically by clean name
  parsed.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))

  const nameCounts = new Map<string, number>()
  for (const p of parsed) nameCounts.set(p.name.toLowerCase(), (nameCounts.get(p.name.toLowerCase()) ?? 0) + 1)
  for (const p of parsed) {
    if ((nameCounts.get(p.name.toLowerCase()) ?? 0) > 1 && p.badge) p.displayName = `${p.name} (${p.badge})`
  }

  cachedGlossary = parsed
  return parsed
})

export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')

/**
 * Groups items into letter buckets (A to Z).
 */
export function groupGlossaryByLetter(items: ParsedGlossaryItem[]): Record<string, ParsedGlossaryItem[]> {
  const groups: Record<string, ParsedGlossaryItem[]> = {}
  for (const letter of ALPHABET) {
    groups[letter] = []
  }

  for (const item of items) {
    const firstChar = item.name.charAt(0).toUpperCase()
    if (groups[firstChar]) {
      groups[firstChar].push(item)
    } else {
      // Fallback for non-alphabetic starting characters if any
      const bucket = '#'
      if (!groups[bucket]) groups[bucket] = []
      groups[bucket].push(item)
    }
  }

  return groups
}

// ─── Per-term pages (/glossary/[slug]) ───────────────────────────────────────

/** Definitions shorter than this are too thin to index (noindex, not in the sitemap). */
export const MIN_INDEXABLE_DEFINITION_LENGTH = 40

export const GLOSSARY_TITLE_MAX = 60
export const GLOSSARY_DESCRIPTION_MAX = 155

/**
 * Assigns one slug per term, in input order. A repeated base slug keeps its plain
 * form for the first term and gets a stable numeric suffix (-2, -3) for later ones.
 * The hub anchors and the term pages both read the result, so they always agree.
 */
export function assignGlossarySlugs(terms: string[]): string[] {
  const used = new Set<string>()
  return terms.map((term) => {
    const base = slugifyGlossaryTerm(term) || 'term'
    let slug = base
    let n = 2
    while (used.has(slug)) {
      slug = `${base}-${n}`
      n += 1
    }
    used.add(slug)
    return slug
  })
}

export function glossaryTermPath(slug: string): string {
  return `/glossary/${slug}`
}

/** Replaces dashes used as punctuation so rendered copy stays dash-free. */
export function plainGlossaryText(text: string): string {
  return text
    .replace(/\s+[\u2014\u2013]\s*|\s*[\u2014\u2013]\s+/g, ', ')
    .replace(/[\u2014\u2013]/g, '-')
    .trim()
}

/** Some definitions were written without a closing full stop. */
export function withFullStop(text: string): string {
  const trimmed = text.trim()
  return /[.!?\u2026]["')\u201d]?$/.test(trimmed) ? trimmed : `${trimmed}.`
}

export function isIndexableGlossaryTerm(item: Pick<ParsedGlossaryItem, 'definition'>): boolean {
  return plainGlossaryText(item.definition ?? '').length >= MIN_INDEXABLE_DEFINITION_LENGTH
}

function truncateAtWord(text: string, max: number): string {
  if (text.length <= max) return text
  const cut = text.slice(0, max - 1)
  const lastSpace = cut.lastIndexOf(' ')
  const base = lastSpace > max * 0.5 ? cut.slice(0, lastSpace) : cut
  return `${base.replace(/[\s,;:.\-]+$/, '')}\u2026`
}

/** Title tiers, longest first; the first one that fits the limit wins. */
export function getGlossaryTermTitle(rawName: string): string {
  const name = plainGlossaryText(rawName)
  const tiers = [
    `${name}: Definition & Meaning in Product Management | Prodily`,
    `${name}: Definition & Meaning | Prodily`,
    `${name} Definition | Prodily`,
  ]
  for (const t of tiers) {
    if (t.length <= GLOSSARY_TITLE_MAX) return t
  }
  const suffix = ' Definition | Prodily'
  return `${truncateAtWord(name, GLOSSARY_TITLE_MAX - suffix.length)}${suffix}`
}

export function getGlossaryTermDescription(item: Pick<ParsedGlossaryItem, 'name' | 'definition'>): string {
  const definition = plainGlossaryText(item.definition)
  return truncateAtWord(definition, GLOSSARY_DESCRIPTION_MAX)
}

/**
 * Turns a free-text `related` field ("Sprint (Lesson 4), INVEST, Lesson 61") into
 * term pages that really exist. Unknown names and bare lesson references are dropped.
 */
export function resolveRelatedTerms(
  related: string | undefined,
  all: ParsedGlossaryItem[],
  selfSlug?: string,
): ParsedGlossaryItem[] {
  if (!related) return []
  const byKey = new Map<string, ParsedGlossaryItem>()
  for (const item of all) {
    for (const key of [item.name, item.term]) {
      const k = key.toLowerCase().replace(/["']/g, '').trim()
      if (!byKey.has(k)) byKey.set(k, item)
    }
  }
  const out: ParsedGlossaryItem[] = []
  for (const part of related.split(',')) {
    const cleaned = part
      .replace(/\(\s*lessons?\s*\d+[^)]*\)/gi, '')
      .replace(/["']/g, '')
      .trim()
      .toLowerCase()
    if (!cleaned || /^lessons?\s*\d+$/.test(cleaned)) continue
    const hit = byKey.get(cleaned)
    if (hit && hit.slug !== selfSlug && !out.some((o) => o.slug === hit.slug)) out.push(hit)
  }
  return out
}

/** Signup link tagged for glossary SEO attribution. */
export function glossarySignupHref(slug: string): string {
  const params = new URLSearchParams({
    utm_source: 'glossary',
    utm_medium: 'seo',
    utm_campaign: slug,
  })
  return appHref(`/signup?${params.toString()}`)
}
