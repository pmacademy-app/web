# Content System (Prodily)

**Code:** `scripts/compiler/`, `content/`

---

## 1. Source

- Lessons are Markdown files: `content/lessons/lesson-001.md` to `lesson-090.md`. There are no module subfolders.
- A lesson can start with YAML frontmatter for `seoTitle`, `seoDescription` and `inShort`.
- Prerequisites and next-lesson data come from the `## Learning Path` table in the body. The module comes from the lesson number (`getModuleSlugForLessonNumber()` in `compile.ts`).
- Every lesson needs a date in `content/lesson-dates.json`, or the build fails.
- Lesson text is never stored in the database.

Other content:

- Blog posts: `content/blog/*.json`, written daily ([`ops/daily-blog.md`](ops/daily-blog.md)).
- Glossary: `content/master_glossary.json`, read by `lib/glossary.ts`.
- Framework pages: `apps/web/config/frameworks.ts`.
- Capstone briefs: `apps/web/config/capstones-v2.ts`.

---

## 2. Compiler

`scripts/compiler/compile.ts` runs with `npm run content:compile` and during `npm run build`. It:

1. Parses each lesson.
2. Renders Mermaid blocks to inline SVG with Node.js and JSDOM (`mermaid-svg.ts`).
3. Validates lesson IDs, quiz option counts (4) and links.
4. Writes `content/dist/`: `lessons/`, `curriculum.json`, `search-index.json`, `glossary-index.json`, `module-graph.json`.

Search has no library: `GET /api/search-index` serves the index (cached for an hour) and `components/search/SearchOverlay.tsx` scores it in the browser.

---

## 3. Lesson Feedback Metrics

Learners can rate a lesson (1 to 5 stars), add clarity tags and a note. `lib/feedback/lesson-feedback-service.ts` calculates:

- **Clarity score**: average rating, 1 decimal place.
- **Clarity %**: share of ratings that are 4 or 5.
- **Flagged issues**: ratings of 2 or less, or a critical tag (`too_technical`, `confusing_example`, `outdated`, `pacing_too_fast`).
- **Needs review**: clarity score below 3.5.
