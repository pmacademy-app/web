// Free fixes the daily job makes in code, so it does not pay Claude to write the whole post again.

const slots = (post) => [
  ...['title', 'seoTitle', 'description', 'answer', 'body'].map((key) => [post, key]),
  ...post.faqs.flatMap((f) => [[f, 'question'], [f, 'answer']]),
  ...post.sources.flatMap((s) => [[s, 'title'], [s, 'url']]),
]

/** Applies the reviewer's find-and-replace edits. An edit whose text is not there exactly once is returned as missed. */
export function applyEdits(original, edits) {
  const post = structuredClone(original)
  const missed = []
  for (const edit of edits) {
    // A page's address sits in `sources` and in the body's links, so both change together.
    const listed = post.sources.filter((s) => s.url === edit.find)
    if (listed.length) {
      for (const s of listed) s.url = edit.replace
      post.body = post.body.replaceAll(`](${edit.find})`, () => `](${edit.replace})`)
      continue
    }
    const hits = edit.find ? slots(post).flatMap(([o, k]) => Array(o[k].split(edit.find).length - 1).fill([o, k])) : []
    if (hits.length !== 1) {
      missed.push(edit)
      continue
    }
    const [[target, key]] = hits
    target[key] = target[key].replace(edit.find, () => edit.replace)
  }
  return { post, missed }
}

/** The outside pages a research brief names. */
export const pagesIn = (brief) => new Set((brief.match(/https:\/\/[^\s()<>"'\]|`]+/g) ?? []).map((url) => url.replace(/[.,;:!?*_]+$/, '')))

/** How many different websites a brief rests on. */
export const sitesIn = (brief) => new Set([...pagesIn(brief)].map((url) => url.split('/')[2].replace(/^www\./, ''))).size

/** Lists a page the body links to but `sources` forgot, when the researcher opened it. Other pages are left for the rules to catch. */
export function addSources(post, brief) {
  const opened = pagesIn(brief)
  const sources = [...post.sources]
  for (const [, url] of post.body.matchAll(/\]\((https:\/\/[^)\s]+)\)/g)) {
    if (opened.has(url) && !sources.some((s) => s.url === url)) sources.push({ title: new URL(url).hostname.replace(/^www\./, ''), url })
  }
  return { ...post, sources }
}
