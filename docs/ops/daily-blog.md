# Daily blog job

One post a day at `prodily.app/blog`, written by Claude Sonnet 5.6 and committed straight to `main` by `.github/workflows/daily-blog.yml`. Nobody approves posts first (owner decision, 24 December 2026).

## What runs when (IST)

| Time | What happens |
|---|---|
| 05:23, 08:23, 10:23 | Write today's post. If it already exists, the run does nothing, so later runs are retries |
| 12:00 | The post appears. Its `publishAt` hides it until then, and the pages refresh every 5 minutes |
| 12:41 | Last try to write, then check the page is live and tell Bing through IndexNow. Fails if the page is missing |

GitHub can start scheduled runs late or drop one, which is why the post is written early and shown on time by the site.

## How a post is made

`scripts/blog/generate.mjs` takes the next unused topic from `scripts/blog/topics.json`, then:

1. **Researcher** searches the web and writes a brief with a link for every fact.
2. **Writer** writes the post from the brief, the matching lesson, `EDITORIAL.md` and the format for its category in `FORMATS.md`. To change how posts read, edit those two files.
3. **Checks**: `rules.mjs` (length, links, banned wording, copied text), then a **fact-checker** that did not write the post opens up to five of its sources, redoes the maths and scores the post out of 100.
4. **Rewrite** from the reviewer's notes, then check again. The first version that scores 80 or more with no blocking problem (an unsupported claim, a wrong sum, copied text) is published. After three reviews without one, the topic is marked `"skipped": true`. Any try that cost money is also marked with its date (`tried`), and the later runs of that day do not pay for another. Reviews after the first check only the changes and open no pages.

**Cost:** the owner's limit is 3 dollars a post. A run starts no new request once it has spent 2.50 (`STOP_AT`), and prints its cost on its summary page. The limits on searches, pages and reviews are at the top of `generate.mjs`. To keep a day free of posts and API cost, add its date to `DAYS_OFF` in `generate.mjs`.

The score, the order in which sources are trusted, the style checks and the post formats are adapted from [claude-blog](https://github.com/AgriciDaniel/claude-blog) (MIT, commit `c513e54`). The plugin itself is not installed: it needs Claude Code, Python packages and a page renderer, and makes HTML and PDF files this site does not use.

The agents can only search and read web pages. They have no shell, no repository access and no secrets.

The commit is made with `GITHUB_TOKEN`, which cannot start other workflows by pushing, so the job starts `ci.yml` itself with `deploy`. That run does every check, including the database replay, before it deploys. If a deploy fails, the next run of the day starts it again.

## Setup

- Repository secret `ANTHROPIC_API_KEY`, from a Claude Console key with a monthly spend limit. Without it the job fails with a clear message.
- `main` must accept direct pushes from GitHub Actions. If a branch rule is added later, allow Actions to bypass it.

## Everyday tasks

- **Add topics:** append to `topics.json`. The run warns when 10 or fewer are left.
- **Remove or fix a post:** delete or edit `content/blog/<slug>.json` and push. Set `updatedAt` when the change matters to readers. A deleted post's topic would be written again, so mark that topic `"skipped": true`.
- **Pause:** Actions, "Daily blog post", "Disable workflow".
- **Run now:** the same page, "Run workflow". Give a date to write a post ahead of time; it stays hidden until 12:00 that day.
- **Cost and result of each run:** the run's summary page.
- **Check posts locally:** `node scripts/blog/rules.mjs`.
