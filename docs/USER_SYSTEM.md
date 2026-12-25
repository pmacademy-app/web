# Progress, Flashcards, Streaks, Badges and Referrals (Prodily)

Code lives in `apps/web/`. Cohorts, friends and rankings are in [`LEADERBOARD.md`](LEADERBOARD.md). PM Fellow is in [`PORTFOLIO.md`](PORTFOLIO.md).

## 1. Progress tables

- `user_lesson_progress`: lesson status, quiz score and completion time. A lesson is completed by passing its quiz at 70 percent.
- `reflections`: what learners write after a lesson.
- `user_feedback`: also holds lesson clarity ratings and tags.
- `xp_events`: the XP ledger. A database trigger (`update_user_xp_and_level`) keeps total XP and level on `users`.

## 2. Flashcards

SM-2 spaced repetition. `POST /api/flashcards/[id]/review` takes a rating from 0 to 5 and sets the next review date. `GET /api/review/queue` returns the cards that are due.

## 3. Streaks and badges

- Streaks (`lib/streaks/`) follow the learner's timezone and are stored on `users`. One streak freeze is earned every 7 days, up to 2.
- Badges (`user_badges`) are awarded by application code (`lib/badges/`), not by a database trigger. A completed lesson or perfect quiz awards the study badges (`LESSON_COMPLETION_BADGE_KEYS`). A capstone submission checks every badge. Badges earned together share one email.
- The badges page and public portfolio work out "earned" at render time, so a badge can show before its row exists. See [`ISSUES_KNOWN.md`](ISSUES_KNOWN.md) ISSUE-23.

## 4. Referrals

Code: `lib/referral/`. The link is `/signup?ref=<username>` (or the user id). Learners see their link and invited peers at `/settings?tab=referrals`.

**Attribution**

1. The signup form sends `?ref=` in the signup request. If it is missing, the server uses the 30-day `prodily_referrer` cookie, which `proxy.ts` sets only after the visitor accepts optional cookies.
2. A `referrals` row is created with status `signed_up`.

**Rules**

- No self-referral.
- At most 10 credited signups per referrer in any 24 hours. Signups over that are not attributed.
- One reward per person: a new account is attributed to one referrer only, and the XP is awarded once per referral.
- Activation happens on the invited learner's first completed lesson, never at signup. The status becomes `rewarded`, and the referrer gets XP (50 by default, an admin can change it in the admin console) and an in-app notification. If the award fails, the next completed lesson retries it.

## 5. Progress and dashboard pages

- `/dashboard`: what to do next.
- `/progress`: summary. It redirects to `/progress/radar`; the other subpages are `badges`, `capstones`, `certificates`, `metrics` and `milestones`. Finishing all 90 lessons earns the `full_curriculum` certificate.
