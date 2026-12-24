// After a post's time has passed: confirm the newest one is on the site, then tell Bing
// and the other IndexNow search engines about it. Fails (and GitHub emails the owner) if
// the page is missing.
import { readPosts } from './rules.mjs'

const SITE = 'https://prodily.app'
// Public by design: IndexNow proves ownership by reading apps/web/public/<this>.txt.
const INDEXNOW = 'prodily-blog-indexnow'

const due = readPosts()
  .map((p) => p.post)
  .filter((p) => Date.parse(p.publishAt) <= Date.now())
  .sort((a, b) => Date.parse(b.publishAt) - Date.parse(a.publishAt))
const latest = due.filter((p) => p.publishAt === due[0].publishAt)

for (const { slug } of latest) {
  const url = `${SITE}/blog/${slug}`
  let status
  // A post written by this same run still has to deploy, which takes up to about 15 minutes.
  for (let attempt = 0; attempt < 35; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 60_000))
    status = (await fetch(url)).status
    if (status === 200) break
  }
  if (status !== 200) throw new Error(`${url} answered ${status}`)
  console.log(`live: ${url}`)
}

const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'content-type': 'application/json; charset=utf-8' },
  body: JSON.stringify({
    host: new URL(SITE).host,
    key: INDEXNOW,
    keyLocation: `${SITE}/${INDEXNOW}.txt`,
    urlList: [`${SITE}/blog`, ...latest.map((p) => `${SITE}/blog/${p.slug}`)],
  }),
})
console.log(`IndexNow answered ${res.status}`)
