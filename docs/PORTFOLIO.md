# Learner Portfolio, Fellow and Verification (Prodily)

Code lives in `apps/web/`. This file is the only home of the PM Fellow and portfolio verification rules.

The two signals below are separate. A portfolio can have either, both or neither.

| Signal | Stored in | How it is given |
|---|---|---|
| **PM Fellow** | `users.is_fellow` | By an admin |
| **Profile complete** (portfolio verification) | computed, with `users.portfolio_verification_override` | Automatic, an admin can override |

## 1. Public portfolio (`/p/[username]`)

- Route: `app/(portfolio)/p/[username]/page.tsx`. Each public capstone also has its own page at `/p/[username]/capstones/[moduleSlug]`.
- Visibility: `users.is_portfolio_public`. A private or unknown portfolio shows the "unavailable" state.
- Capstones: only public ones are shown. Each has an anchor (`#project-[id]`, `#featured-project-[id]`), a share button, a reading time and a "Reviewed by Prodily" or "Submitted to Prodily" label.
- Learners edit the portfolio at `/settings?tab=portfolio`: section order (`users.portfolio_layout`) and one featured capstone (`users.featured_capstone_id`), which must be their own and public.
- Views are counted in `users.portfolio_view_count` through `increment_portfolio_view_count`.

## 2. PM Fellow

**It means:** Prodily administrators reviewed the learner's public portfolio and work, and named them a "Product Management Fellow at Prodily".

**It does not mean:** employment at Prodily (never add `worksFor: Prodily` to the JSON-LD or the UI), a job or recruiter guarantee, or a cohort enrolment.

**A Fellow must have a public portfolio.** The request path needs public visibility, and the admin console refuses a grant on a private portfolio.

### Request flow (learner)

1. The learner is eligible only when **every** readiness item is complete (`lib/portfolio/portfolio-readiness.ts`, `lib/fellow/fellow.ts`): display name, username, public visibility, bio, at least one public capstone, avatar and at least one professional link. This is stricter than "Ready to Share", which needs only the essential items.
2. Settings shows **Request PM Fellow** (`FellowRequestCard.tsx`). `POST /api/fellow-requests` checks eligibility again on the server and inserts a `pending` row in `fellow_requests`. A unique index allows one pending request per learner.
3. An admin approves or rejects it in the admin console. A rejection reason, if given, is shown to the learner, who can request again once eligible.

States: `not_eligible`, `eligible`, `pending`, `approved`, `rejected`. A Fellow stays `approved` even if readiness later drops.

### Admin override

An admin does this in the admin console: grant or remove Fellow for any learner, with or without a request. It writes the same `is_fellow` column.

## 3. Profile complete (portfolio verification)

`calculatePortfolioVerification()` in `lib/portfolio/portfolio-readiness.ts` marks a profile complete when it has:

- an avatar,
- a bio,
- at least 2 of 3 links: LinkedIn, GitHub, personal website.

It is computed on every read. There is no request. The UI says **"Profile complete"**, never "Verified", because it says nothing about identity or skill.

An admin can override it in the admin console (`users.portfolio_verification_override`: `verified`, `rejected` or `null`). The override wins. `null` means automatic.

## 4. Social preview card

`app/api/og/portfolio/[username]/route.tsx` renders the card with `next/og`: name, avatar, bio, public capstone count, skill clusters, and "PM Fellow at Prodily" or "Product Portfolio". It shows no XP, levels or lesson counts. It is cached, and portfolio or profile changes revalidate it. Lessons and blog posts have their own cards: `app/api/og/lessons/[slug]` and `app/api/og/blog/[slug]`, both drawn by `lib/og/content-card.tsx`.

## 5. Certificates

- `/verify/[certificateId]` confirms a certificate's date, recipient and scope.
- "Add to LinkedIn" links come from `lib/certificates/linkedin-url.ts`.
- Codes come from `generateCertificateCode()`. There is one certificate layout.
