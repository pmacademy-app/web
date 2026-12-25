# Leaderboard, Cohorts and Friends (Prodily)

Code lives in `apps/web/`. UI: `app/(app)/leaderboard/page.tsx`. Data: `lib/leaderboard/leaderboard-db.ts`. Ranking: `lib/leaderboard/leaderboard.ts`.

## 1. Ranking

The order is consistency first, for the current week (from Monday, UTC):

1. Days studied
2. Lessons completed
3. XP earned
4. Current streak

Tiers (`Bronze`, `Silver`, `Gold`, `Diamond`, `Elite`) come from level and total XP and are cosmetic only.

## 2. Scopes

- **Global:** every learner with XP, except those who opted out (`user_leaderboard_settings.is_opted_in = false`). Viewers always see themselves. If the opt-out list cannot be read, no one is shown by mistake.
- **Cohort:** the same weekly data filtered to `cohort_members`, then ranked again.
- **Friends:** filtered to the viewer's `user_friends`, then ranked again.

The weekly board is cached across instances for 5 minutes (tag `leaderboard`). Opting out expires it at once. The database function `get_weekly_leaderboard` is used when it exists; otherwise the app aggregates the data itself.

## 3. Cohorts

Small opt-in interest groups, not tied to signup dates. Learners join or leave with `POST /api/cohorts`. The first migration seeds `foundations-2026` and `career-switchers`.

## 4. Friends

This works like a one-way "follow for comparison", not friending.

- `addFriend()` saves the link as `accepted` at once. The other person is not asked or told.
- Either side can remove it.
- Call it "add for accountability" in UI copy, never "friend request".
- Adds are limited to 30 per 10 minutes, so usernames cannot be probed.

All cohort, friend and leaderboard routes use the service role after checking the signed-in learner.
