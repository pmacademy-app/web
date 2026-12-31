# Daily blog job

One post a day at `prodily.app/blog`, written by Claude Sonnet 5.6 and committed straight to `main` by `.github/workflows/daily-blog.yml`. Nobody approves posts first (owner decision, 24 December 2026).

## What runs when (IST)

| Time | What happens |
|---|---|
| 05:23, 08:23, 10:23 | Write today's post. If it already exists, the run does nothing, so later runs are retries |
| 12:00 | The post appears. Its `publishAt` hides it until then, and the pages refresh every 5 minutes |
| 12:41 | Last try to write |

Every scheduled run then checks that the newest due post is live and tells Bing through IndexNow. It fails, and GitHub emails the owner, if the page is missing. GitHub often starts these runs hours late.

GitHub can start scheduled runs late or drop one, which is why the post is written early and shown on time by the site.

## How a post is made

`scripts/blog/generate.mjs` takes the next unused topic from `scripts/blog/topics.json`, then:

1. **Researcher** searches the web and writes a brief with a link for every fact. It can open only pages its searches found or that `SOURCES.md` lists, because the web tool refuses addresses it has not seen. A brief that rests on fewer than three websites gets one more round of research before anything is written.
2. **Writer** writes the post from the brief, the matching lesson, `EDITORIAL.md` and the format for its category in `FORMATS.md`. To change how posts read, edit those two files.
3. **Checks**: `rules.mjs` (length, links, banned wording, copied text), then a **fact-checker** that did not write the post. It gets the brief and anything the rules found, opens up to five sources, redoes the maths and scores the post out of 100.
4. **Repair**: the fact-checker returns exact find-and-replace edits, and `edits.mjs` applies them at no cost. The first version that scores 80 or more with no blocking problem (an unsupported claim, a wrong sum, copied text) is published. If an edit fixed a blocking problem, the post gets one more look first, and it does not go out if that look cannot happen (spending limit or outage). The writer rewrites the post only when edits are not enough. There are at most four reviews, and those after the first open no pages.

## When a draft fails

A **backup post** from `scripts/blog/backup` goes out for that day instead, at no cost. These are complete posts, written and checked by hand, without a `publishAt`. The job uses them in file name order and warns when fewer than two are left. If there are none, the day has no post and the run fails.

- The topic is marked with the date (`tried`), so later runs that day do not pay again, and moves to the end of the queue. It is marked `rejected`, and `"skipped": true` after a second rejection, or at once if it cannot be written truthfully.
- A backup post that no longer passes the rules, for example because a page it links to was removed, is passed over with a warning. The unit test in `blog.test.ts` fails for it, so it is caught when the page is removed.
- The unfinished draft is on the run's summary page, so it can be finished by hand and saved as a backup post.
- If Claude could not be reached (key, credit, outage), the backup still goes out, and the run is marked failed so GitHub emails the owner.

**Cost:** the owner's limit is 3 dollars a post. A run starts no new request once it has spent 2.00 (`STOP_AT`), and prints its cost on its summary page. The limits on searches, pages and reviews are at the top of `generate.mjs`. A post already dated for a day, such as one written by hand, makes that day free. The summary page also lists pages the web tool could not open.

The score, the order in which sources are trusted, the style checks and the post formats are adapted from [claude-blog](https://github.com/AgriciDaniel/claude-blog) (MIT, commit `c513e54`). The plugin itself is not installed: it needs Claude Code, Python packages and a page renderer, and makes HTML and PDF files this site does not use.

The agents can only search and read web pages. They have no shell, no repository access and no secrets.

The commit is made with `GITHUB_TOKEN`, which cannot start other workflows by pushing, so the job starts `ci.yml` itself with `deploy`. That run does every check, including the database replay, before it deploys. If a deploy fails, the next run of the day starts it again.

## Setup

- Repository secret `ANTHROPIC_API_KEY`, from a Claude Console key with a monthly spend limit. Without it the job uses a backup post and is marked failed with a clear message.
- `main` must accept direct pushes from GitHub Actions. If a branch rule is added later, allow Actions to bypass it.

## Everyday tasks

- **Add topics:** add to `topics.json`. The job takes them from the top and warns when 10 or fewer are left. `search` is optional: real searches from Search Console that the post should answer. Keep one post per question: many pages for wordings of the same question count as spam with Google.
- **Add a trusted page:** open it, then add it to `SOURCES.md`.
- **Add a backup post:** save it as `scripts/blog/backup/<slug>.json` with the same fields as a post in `content/blog`, but no `publishAt`. Choose facts that will still be right in a few months. A topic with a backup post is skipped in the queue.
- **Remove or fix a post:** delete or edit `content/blog/<slug>.json` and push. Set `updatedAt` when the change matters to readers. A deleted post's topic would be written again, so mark that topic `"skipped": true`.
- **Pause:** Actions, "Daily blog post", "Disable workflow".
- **Run now:** the same page, "Run workflow". Give a date to write a post ahead of time; it stays hidden until 12:00 that day.
- **Cost and result of each run:** the run's summary page.
- **Check posts locally:** `node scripts/blog/rules.mjs`.
