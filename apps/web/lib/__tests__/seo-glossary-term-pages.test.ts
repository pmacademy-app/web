import { describe, it, expect } from 'vitest'
import { BRAND } from '../brand'
import {
  assignGlossarySlugs,
  fetchGlossaryData,
  getGlossaryTermDescription,
  getGlossaryTermTitle,
  glossarySignupHref,
  glossaryTermPath,
  isIndexableGlossaryTerm,
  resolveRelatedTerms,
  GLOSSARY_DESCRIPTION_MAX,
  GLOSSARY_TITLE_MAX,
} from '../glossary'
import { getBreadcrumbSchema, getGlossaryTermSchema } from '../schema'
import { safeJsonLd } from '../seo/safe-json-ld'
import sitemap from '../../app/sitemap'
import {
  generateMetadata,
  generateStaticParams,
} from '../../app/(marketing)/glossary/[slug]/page'

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? BRAND.siteUrl).replace(/\/$/, '')

describe('Glossary term pages', () => {
  it('has one unique, URL-safe slug per term (no collisions)', async () => {
    const terms = await fetchGlossaryData()
    const slugs = terms.map((t) => t.slug)
    expect(new Set(slugs).size).toBe(terms.length)
    for (const s of slugs) expect(s).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  })

  it('disambiguates colliding terms deterministically', () => {
    const input = ['Sprint', '"Sprint"', 'Sprint (Agile)', 'Other']
    const a = assignGlossarySlugs(input)
    expect(a).toEqual(['sprint', 'sprint-2', 'sprint-agile', 'other'])
    expect(assignGlossarySlugs(['A', 'a', 'A!'])).toEqual(['a', 'a-2', 'a-3'])
    expect(assignGlossarySlugs(input)).toEqual(a)
  })

  it('generateStaticParams covers every term and every slug resolves', async () => {
    const terms = await fetchGlossaryData()
    const params = await generateStaticParams()
    expect(params.map((p) => p.slug).sort()).toEqual(terms.map((t) => t.slug).sort())
    for (const p of params) {
      const meta = await generateMetadata({ params: Promise.resolve(p) })
      expect(meta.alternates?.canonical).toBe(`${siteUrl}/glossary/${p.slug}`)
    }
  })

  it('returns a noindex "not found" metadata for unknown slugs', async () => {
    const meta = await generateMetadata({ params: Promise.resolve({ slug: 'no-such-term-xyz' }) })
    expect(meta.title).toBe('Term Not Found')
    expect(meta.robots).toEqual({ index: false, follow: false })
  })

  it('keeps titles and descriptions inside length bounds and unique', async () => {
    const terms = await fetchGlossaryData()
    const titles = new Set<string>()
    const descriptions = new Set<string>()
    for (const t of terms) {
      const title = getGlossaryTermTitle(t.displayName)
      const description = getGlossaryTermDescription(t)
      expect(title.length).toBeLessThanOrEqual(GLOSSARY_TITLE_MAX)
      expect(title.endsWith('| Prodily')).toBe(true)
      expect(description.length).toBeLessThanOrEqual(GLOSSARY_DESCRIPTION_MAX)
      expect(description.length).toBeGreaterThan(0)
      titles.add(title)
      descriptions.add(description)
    }
    expect(titles.size).toBe(terms.length)
    expect(descriptions.size).toBe(terms.length)
  })

  it('truncates very long names safely', () => {
    const title = getGlossaryTermTitle('A very long glossary term name that keeps going well past any sensible limit')
    expect(title.length).toBeLessThanOrEqual(GLOSSARY_TITLE_MAX)
    expect(title).toContain('…')
  })

  it('uses the full title pattern when it fits', () => {
    expect(getGlossaryTermTitle('MVP')).toBe('MVP: Definition & Meaning in Product Management | Prodily')
  })

  it('builds an Open Graph block consistent with lesson pages', async () => {
    const [first] = await generateStaticParams()
    const meta = await generateMetadata({ params: Promise.resolve(first) })
    expect(meta.openGraph?.url).toBe(`${siteUrl}/glossary/${first.slug}`)
    expect((meta.openGraph as { type?: string }).type).toBe('article')
    expect(meta.twitter).toBeDefined()
  })

  it('noindexes thin definitions and indexes the rest', async () => {
    expect(isIndexableGlossaryTerm({ definition: '' })).toBe(false)
    expect(isIndexableGlossaryTerm({ definition: 'Too short.' })).toBe(false)
    expect(isIndexableGlossaryTerm({ definition: 'x'.repeat(40) })).toBe(true)
    const terms = await fetchGlossaryData()
    for (const t of terms.filter((x) => !isIndexableGlossaryTerm(x))) {
      const meta = await generateMetadata({ params: Promise.resolve({ slug: t.slug }) })
      expect(meta.robots).toEqual({ index: false, follow: true })
    }
  })

  it('links related terms only to pages that exist', async () => {
    const terms = await fetchGlossaryData()
    const slugs = new Set(terms.map((t) => t.slug))
    for (const t of terms) {
      for (const r of resolveRelatedTerms(t.related, terms, t.slug)) {
        expect(slugs.has(r.slug)).toBe(true)
        expect(r.slug).not.toBe(t.slug)
      }
    }
    const withRelated = terms.filter((t) => resolveRelatedTerms(t.related, terms, t.slug).length > 0)
    expect(withRelated.length).toBeGreaterThan(100)
  })

  it('tags the signup CTA with glossary attribution', () => {
    const href = glossarySignupHref('mvp')
    const url = new URL(href, siteUrl)
    expect(url.pathname).toBe('/signup')
    expect(url.searchParams.get('utm_source')).toBe('glossary')
    expect(url.searchParams.get('utm_medium')).toBe('seo')
    expect(url.searchParams.get('utm_campaign')).toBe('mvp')
  })

  it('emits parseable DefinedTerm and breadcrumb JSON-LD pointing at the hub', async () => {
    const terms = await fetchGlossaryData()
    const t = terms[0]
    const term = JSON.parse(
      safeJsonLd(
        getGlossaryTermSchema({
          name: t.name,
          definition: t.definition,
          slug: t.slug,
          lessonNumber: t.firstTaughtLesson,
        }),
      ),
    )
    expect(term['@type']).toBe('DefinedTerm')
    expect(term.url).toBe(`${siteUrl}/glossary/${t.slug}`)
    expect(term.inDefinedTermSet['@id']).toBe(`${siteUrl}/glossary#termset`)
    expect(term.inDefinedTermSet.url).toBe(`${siteUrl}/glossary`)

    const crumbs = JSON.parse(
      safeJsonLd(
        getBreadcrumbSchema([
          { name: 'Home', url: siteUrl },
          { name: 'Glossary', url: `${siteUrl}/glossary` },
          { name: t.name, url: `${siteUrl}${glossaryTermPath(t.slug)}` },
        ]),
      ),
    )
    expect(crumbs.itemListElement).toHaveLength(3)
  })

  it('lists every indexable term URL in the sitemap and no noindexed ones', async () => {
    const terms = await fetchGlossaryData()
    const entries = await sitemap()
    const urls = new Set(entries.map((e) => e.url))
    for (const t of terms) {
      const url = `${siteUrl}/glossary/${t.slug}`
      expect(urls.has(url)).toBe(isIndexableGlossaryTerm(t))
    }
    expect(entries.length).toBeLessThan(50000)
    expect(urls.size).toBe(entries.length)
  })

  it('contains no em or en dashes in generated copy', async () => {
    const terms = await fetchGlossaryData()
    for (const t of terms) {
      expect(getGlossaryTermTitle(t.displayName)).not.toMatch(/[\u2014\u2013]/)
      expect(getGlossaryTermDescription(t)).not.toMatch(/[\u2014\u2013]/)
    }
  })
})
