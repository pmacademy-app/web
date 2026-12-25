# API Contract: Pagination and Versioning

**Batch:** B13-B · **Established:** 2026-09-17

This document says what a list endpoint returns, and whether `/api/v2` means anything.

---

## 1. API versioning policy

> **This application has no API versioning scheme, and will not adopt one until a
> non-web client exists.**

### `/api/v2` is not a version boundary

Five routes sit under `/api/v2/`:

```
app/api/v2/lessons/[lessonId]/feedback/route.ts
app/api/v2/lessons/[lessonId]/progress/route.ts
app/api/v2/lessons/[lessonId]/quiz/route.ts
app/api/v2/lessons/[lessonId]/quiz/check/route.ts
app/api/v2/lessons/[lessonId]/theory-read/route.ts
```

They are an artifact of a **data** migration, not an API version. Migration
`20260802000001` renamed `lesson_slug` to `lesson_id` and moved the curriculum onto
stable `les_XXXXXX` identifiers; the routes that read the new column were written
alongside the old slug-based ones and marked `v2` to tell the pair apart during the
cutover. The cutover finished and the v1 routes were deleted.

`quiz/check` was added later as a sub-resource of the existing quiz route (it reveals one
quiz answer after the learner commits it, so the lesson payload carries no answers). It
extends the quiz resource, not the `/v2` prefix as a version.

**There is no `/api/lessons/[slug]/*` any more.** `/v2` is therefore a version of
nothing, a label that outlived the thing it distinguished.

### What this means in practice

| Question | Answer |
|---|---|
| Where does a new route go? | `/api/<resource>`, unversioned, like the other routes |
| Should `/api/v2/lessons/*` be renamed? | **No.** Renaming live routes is explicitly out of scope for B13-B, and the churn buys nothing while the only client is this app |
| Is `/v2` the "current version"? | No. It carries no version semantics and must not be extended |
| When do we get real versioning? | **D-04**, which the locked plan gates on **D-01** (mobile platform choice) |

### Why defer rather than decide

**D-04** (API versioning) is only meaningful once a non-web client exists, so it is revisited when **D-01** (mobile platform choice) is decided. Until then, contracts are kept client-agnostic. These were recorded in an older plan: `git show 1dbd2a4^:docs/FINAL_IMPLEMENTATION_PLAN.md`.

A versioning scheme chosen with no second client would likely fit nothing. A path prefix, an `Accept-Version` header or dated versions all remain open.

### Rules that follow from this policy

1. **Do not add routes under `/api/v2/`.** New work goes at `/api/<resource>`.
2. **Do not treat the absence of a version as permission to break a contract.** Until a
   scheme exists, every route is effectively "v1 forever" to the deployed app, so a
   breaking change must ship with its client, in the same deploy.
3. **Additive changes are safe**; removing or retyping a response field is not.

---

## 2. Pagination contract

Every list-returning endpoint uses the same request parameters, the same response
envelope, and the same server-side caps. The implementation is
`apps/web/lib/api/pagination.ts`.

### Request

| Parameter | Type | Default | Bound |
|---|---|---:|---|
| `limit` | integer | `20` (`DEFAULT_PAGE_SIZE`) | clamped to `1 … 100` (`MAX_PAGE_SIZE`) |
| `offset` | integer | `0` | clamped to `0 … 10000` (`MAX_OFFSET`) |

```
GET /api/notifications?limit=20&offset=40
```

A malformed value (`?limit=abc`) falls back to the default rather than returning 400:
a broken client is not an attack, and a usable page is a friendlier answer than an
error. A value that is merely *too large* is clamped, never honoured.

### Response

```jsonc
{
  "items": [ /* … */ ],
  "pagination": {
    "limit":   20,      // the page size actually applied, after clamping
    "offset":  40,      // the offset actually applied, after clamping
    "total":   137,     // total matching rows, or null when not counted
    "hasMore": true     // whether another page exists
  }
}
```

**`total` is nullable by design.** It needs an exact `count` from PostgREST, which is a
second scan. An endpoint that cannot afford one reports `null` rather than passing off
`items.length` as a total, a confident lie a client would render as a page count.

**`hasMore` is always present.** It is what a "load more" control actually needs, and it
is answerable without a count: when `total` is known it is `offset + items.length <
total`; otherwise a short page is the signal that the last page was reached.

`limit` and `offset` are echoed back **as applied**, not as requested. A client that asks
for `limit=100000` gets `100`, and can see that it did.

### Why limit/offset rather than cursors

Cursors are more robust when rows shift between pages and cheaper at depth. Limit and offset were kept because page numbers and totals need them, and the existing routes already used offsets.

The envelope is additive-friendly: a `nextCursor` field can join `pagination` later
without breaking a client reading `limit`/`offset`/`total`.

### The cap is a security control

Pagination is also an abuse control: the page size is capped on the server.

An unbounded list endpoint is a cheap amplification primitive: one small request, an
arbitrarily large response, paid for by the server and the database. The clamp is
therefore **not** a default a caller may override. `clampPagination()` is exported
separately from the zod schema precisely so a route that reads `searchParams` by hand
still reaches the same bound; the clamp is the control, and the schema is a convenience
on top of it.

`MAX_OFFSET` exists for the same reason at the other end: an offset instructs the
database to count and discard that many rows, so an unbounded offset is a slow query
anyone can request. Past 10,000 rows deep, a filter is the right tool.

### Usage

```ts
import {
  clampPagination,
  paginated,
  toRange,
} from '@/lib/api/pagination'

export const GET = withRoute({ /* … */ }, async ({ request, actor }) => {
  const { searchParams } = new URL(request.url)
  const page = clampPagination({
    limit: searchParams.get('limit'),
    offset: searchParams.get('offset'),
  })
  const { from, to } = toRange(page)

  const { data, count } = await supabase
    .from('table')
    .select('*', { count: 'exact' })
    .range(from, to)

  return NextResponse.json(paginated(data ?? [], page, count))
})
```

`toRange()` exists because PostgREST's `.range()` is **inclusive at both ends**, so the
last index is `offset + limit - 1`. Getting that off by one returns one extra row on
every page, a defect that survives review because each page still looks right.

---

## 3. Endpoints on the contract

- `GET /api/notifications`
- `GET /api/announcements/active`

The admin list endpoints moved to the admin console repository with the console.

### Not on the contract

- **Single-object endpoints** (`.single()` / `.maybeSingle()`): not lists.
- **Server-side full reads** with `fetchAllRows()` from `lib/db/pagination.ts`: they build a complete internal answer and never reach a client unpaged.
- **Cron routes**: no browser caller, and their `errors` arrays are diagnostic output bounded by the size of the job.

---

## 4. Quiz receipts

`POST /api/v2/lessons/[lessonId]/quiz/check` reveals a question's correct option after the
learner commits an answer (one check per learner, attempt and question). So that the reveal
cannot change the score, the check response also carries `receipt`: an HMAC-SHA256 signed
record of the checked answer (`lib/academy/quiz-receipts.ts`). The format is
`<payload>.<signature>`, both base64url, where the payload is the JSON
`{u, l, q, a, t, iat}` (user id, lesson id, question id, answer index, attempt id, issued-at
in Unix seconds). Receipts expire after 24 hours.

The quiz block sends `{ attempts, attemptId, receipts }` to `POST .../quiz`. For every
question with a valid receipt for this learner, lesson and attempt, the submit scores the
receipt's answer and ignores the submitted one. A receipt that fails verification (bad
signature, another learner, lesson or attempt, expired, or conflicting with another receipt
for the same question) is ignored and withholds the first-attempt perfect bonus; a warning
with the user id only is logged. The perfect bonus also needs a valid receipt for every
submitted question.

**Check records.** Each successful check (after every gate has passed, before the answer is
returned) also writes an attempt-independent record per learner and question through the
persistent limiter: key `lesson_quiz_checked_<userId>_<questionId>` in `rate_limits`, via
`consume_rate_limit` with a 2 hour window and a limit high enough that it never blocks. For
every submitted question without a valid receipt, the submit makes one batched read of those
rows (service-role client). The limiter window is fixed (`last_requested_at` is the window
start), so the submit looks back two windows (4 hours), which covers every check made in the
last 2 hours.

- Checked recently, no valid receipt: the learner saw the answer without proving which
  option they committed to. The question scores as incorrect (the submitted option is still
  recorded) and the perfect bonus is withheld.
- Never checked (offline, a failed check, an older client): scored from the submitted
  answer, as before.
- A retry attempt after seeing the answers is allowed: its own checks issue new receipts for
  the new attempt id, and receipted questions are not looked up.
- If the record read fails, the submit fails open (scores as if unchecked) and logs a
  warning with the user id only.

No migration: the records reuse `rate_limits` and its 30 day retention rule.

**Secret:** `QUIZ_RECEIPT_SECRET`, a random string of at least 32 bytes
(`openssl rand -base64 48`), server only, never prefixed with `NEXT_PUBLIC_`. Rotating it
invalidates receipts issued before the rotation, which costs a learner mid-quiz at most the
perfect bonus for that attempt.

**Without the secret** (unset, or shorter than 32 characters) receipts are off: the check
route returns no `receipt` and writes no check record, the submit ignores any receipts and records and scores the submitted answers
exactly as before, and one warning is logged per server process. The site keeps working
until the variable is added in Vercel.

---

## 5. Related

- `apps/web/lib/api/pagination.ts`: the implementation
- `apps/web/lib/__tests__/b13b-pagination-contract.test.ts`: the tests, including the
  clamp cases that are this batch's security tests
- `apps/web/lib/db/pagination.ts`: `fetchAllRows()`, the *server-side* complete-read
  helper; unrelated to this contract
- `docs/AUTHENTICATION.md` §1: the client-agnostic session model (B13-A), the other half
  of what makes a non-web client possible
- **D-01** (mobile platform) and **D-04** (API versioning), the deferrals this policy depends on
