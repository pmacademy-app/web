# Product Requirements (Prodily)

---

## 1. Vision

**Prodily** is a free, structured, gamified product management course for people who want to become or grow as PMs. It offers 90 short lessons, flashcard review, capstone projects for a portfolio, certificates and streaks.

---

## 2. Users

1. **Aspiring PMs**: finish the 9 modules and capstones, publish a portfolio (`/p/[username]`) and share certificates.
2. **Practicing PMs**: refresh frameworks through search, framework pages, the glossary and flashcards.
3. **Administrators**: run the platform from the admin console, a separate app (https://admin.prodily.app).

---

## 3. Fixed Rules

- No AI mentor or chat, and no AI capstone grader.
- Streaks cannot be bought or restored with money.
- No paywalled lessons.
- Free tiers only.

---

## 4. Features

| Feature | Description | Location (in `apps/web/` unless stated) |
|---|---|---|
| Lessons | 9 modules, Markdown compiled to JSON | `content/` (repository root) |
| Quizzes | 4-option quizzes, pass at 70 percent | `app/(app)/academy/` |
| Flashcards | SM-2 spaced repetition | `app/(app)/review/`, `app/api/flashcards/` |
| XP and streaks | Timezone-aware daily streaks | `lib/xp/`, `lib/streaks/` |
| Capstones | One per module, with second-edition briefs | `config/capstones-v2.ts`, `lib/capstones/` |
| Certificates | Public verification and sharing | `app/verify/[certificateId]/` |
| Portfolio | Public profile page | `app/(portfolio)/p/[username]/` |
| Verification and Fellows | Automatic verification, and PM Fellow requests | [`PORTFOLIO.md`](PORTFOLIO.md) |
| Leaderboard | Global, cohort and friends rankings | `lib/leaderboard/`, [`LEADERBOARD.md`](LEADERBOARD.md) |
| Friends | One-way add by username | `app/api/friends/` |
| Referrals | XP reward after the friend's first lesson | [`USER_SYSTEM.md`](USER_SYSTEM.md) |
| Blog | One AI-written post a day | [`ops/daily-blog.md`](ops/daily-blog.md) |
| Glossary and frameworks | Public reference pages | `app/(marketing)/glossary/`, `app/(marketing)/frameworks/` |
