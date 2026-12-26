import { describe, it, expect } from 'vitest'
import { Linter } from 'eslint'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'

import prodily from '../../eslint-rules/require-with-route.mjs'

/**
 * B7-H — the wrapper is enforced, not merely adopted.
 *
 * B7-C…G2 migrated every route; this batch is what keeps them migrated. Two
 * separate things have to hold and both are asserted here:
 *
 *   1. the lint rule actually rejects a raw handler — a rule that only ever sees a
 *      compliant tree proves nothing, so the cases below are linted directly;
 *   2. the repository's own inventory is exactly what the exemption list says it
 *      is, so a route cannot be added to the allowlist without that showing up.
 *
 * This suite owns the global inventory. Earlier waves assert only their own scope
 * and deliberately no longer count the total.
 */

const API_DIR = path.resolve(import.meta.dirname, '../../app/api')
const RULE_ID = 'prodily/require-with-route'

/**
 * The complete exemption list, mirrored from `eslint.config.mjs`.
 *
 * Duplicated on purpose. A test that imported the config would pass whatever the
 * config happened to say, including a fourth entry someone added quietly; this
 * copy means adding an exemption requires editing two files and reading this note.
 */
const EXEMPT = [
  'auth/callback/route.ts',
  'auth/send-email-hook/route.ts',
  'email/webhooks/route.ts',
]

function lint(code: string, filename: string, allow: string[] = EXEMPT) {
  const linter = new Linter()
  return linter.verify(code, [
    {
      // The snippets are plain ESM; the rule reads structure that TypeScript
      // syntax does not change, so the default parser is enough and the test
      // stays independent of the project's parser configuration.
      files: ['**/*.ts'],
      plugins: { prodily },
      languageOptions: { ecmaVersion: 2023, sourceType: 'module' },
      rules: { [RULE_ID]: ['error', { allow }] },
    },
  ], filename)
}

const ROUTE_FILE = path.join(API_DIR, 'probe', 'route.ts')

// ─── The rule rejects what it is supposed to reject ──────────────────────────

describe('B7-H — a raw handler fails lint', () => {
  it('rejects an exported async function handler', () => {
    const messages = lint('export async function GET() { return null }', ROUTE_FILE)

    expect(messages).toHaveLength(1)
    expect(messages[0].ruleId).toBe(RULE_ID)
    expect(messages[0].message).toContain('withRoute')
  })

  it('rejects a bare arrow-function handler', () => {
    const messages = lint('export const POST = async () => null', ROUTE_FILE)

    expect(messages).toHaveLength(1)
  })

  it('rejects a handler produced by some other wrapper', () => {
    const messages = lint('export const PATCH = somethingElse({}, async () => null)', ROUTE_FILE)

    expect(messages).toHaveLength(1)
  })

  it('reports every raw handler in a file, not just the first', () => {
    const messages = lint(
      'export async function GET() { return null }\nexport async function DELETE() { return null }',
      ROUTE_FILE
    )

    expect(messages).toHaveLength(2)
  })

  it('covers every HTTP method Next.js will route', () => {
    for (const method of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']) {
      const messages = lint(`export async function ${method}() { return null }`, ROUTE_FILE)
      expect(messages, method).toHaveLength(1)
    }
  })
})

// ─── ...and accepts what it is supposed to accept ────────────────────────────

describe('B7-H — compliant code and non-route code pass', () => {
  it('accepts a withRoute handler', () => {
    const messages = lint(
      "export const GET = withRoute({ actor: { allow: ['admin'] } }, async () => null)",
      ROUTE_FILE
    )

    expect(messages).toEqual([])
  })

  it('accepts a handler aliased to another compliant handler in the same file', () => {
    const messages = lint(
      "export const POST = withRoute({}, async () => null)\nexport const PATCH = POST",
      ROUTE_FILE
    )

    expect(messages).toEqual([])
  })

  it('ignores exports that are not HTTP methods', () => {
    const messages = lint(
      "export const runtime = 'nodejs'\nexport const dynamic = 'force-dynamic'\nexport async function helper() { return null }",
      ROUTE_FILE
    )

    expect(messages).toEqual([])
  })

  it('ignores a raw GET outside app/api', () => {
    const messages = lint(
      'export async function GET() { return null }',
      path.resolve(import.meta.dirname, '../../lib/some-module/route.ts')
    )

    expect(messages).toEqual([])
  })

  it('ignores a non-route file inside app/api', () => {
    const messages = lint(
      'export async function GET() { return null }',
      path.join(API_DIR, 'probe', 'helpers.ts')
    )

    expect(messages).toEqual([])
  })

  it('accepts an allowlisted route, and only because it is allowlisted', () => {
    const raw = 'export async function GET() { return null }'
    const exemptFile = path.join(API_DIR, 'auth', 'callback', 'route.ts')

    expect(lint(raw, exemptFile)).toEqual([])
    // Take it off the list and the same file is reported.
    expect(lint(raw, exemptFile, [])).toHaveLength(1)
  })
})

// ─── The repository's own inventory ──────────────────────────────────────────

function allRouteFiles(fileName = 'route.ts'): string[] {
  const hits: string[] = []
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const full = path.join(dir, entry)
      if (statSync(full).isDirectory()) walk(full)
      else if (entry === fileName) hits.push(path.relative(API_DIR, full).split(path.sep).join('/'))
    }
  }
  walk(API_DIR)
  return hits.sort()
}

/**
 * The only `route.tsx` handlers. The lint rule and the inventory below both look at
 * `route.ts`, so a handler in a `.tsx` file is checked by neither. These two render OG
 * images with JSX, which is the one reason for the extension; they are public, read-only
 * and return an image, so there is no JSON envelope for `withRoute` to produce.
 */
const TSX_ROUTES = [
  'og/blog/[slug]/route.tsx',
  'og/lessons/[slug]/route.tsx',
  'og/portfolio/[username]/capstones/[moduleSlug]/route.tsx',
  'og/portfolio/[username]/route.tsx',
]

describe('B7-H — the repository satisfies the rule it just adopted', () => {
  const files = allRouteFiles()
  const migrated = files.filter((f) =>
    readFileSync(path.join(API_DIR, f), 'utf8').includes('@/lib/api/with-route')
  )
  const unmigrated = files.filter((f) => !migrated.includes(f))

  it('has migrated every route except the documented exemptions', () => {
    expect(unmigrated).toEqual([...EXEMPT].sort())
  })

  // 128 since B13-A added `user/quick-start/route.ts`: `QuickStartContext` used to
  // write the completion flag with a browser-held Supabase session, which B13-A
  // removed, so the write needed a server route. It uses `withRoute` like the rest.
  // 129 since Phase 1.5 added `cron/lifecycle/route.ts` (also on `withRoute`).
  // 130 since Phase 6 added `user/curriculum-access/route.ts`: the public search index is
  // edge-cached, so per-learner lesson lock state is served by this authenticated route
  // (also on `withRoute`).
  // 131 since Growth R1 added `notifications/celebrations/route.ts`: the learner's one-time
  // achievement celebration is claimed server-side with a compare-and-set (also on `withRoute`).
  // 133 since Admin R6 added `admin/automations/lifecycle-preview/route.ts` (an admin dry run of
  // the lifecycle job) and `admin/cache/revalidate/route.ts` (admin cache refresh), both on `withRoute`.
  // 135 since Google sign-in added `auth/google/route.ts` (starts the OAuth flow) and
  // `auth/complete-consent/route.ts` (the consent gate's answer), both on `withRoute`.
  // (The 135 above was never applied to the assertion: Phase 3 pruning removed two
  // routes in PR #79, which kept the count at 133.)
  // 132 since the post-Phase 3 cleanup removed `waitlist/route.ts` (it was on `withRoute`).
  // 134 since AG-29 added `settings/goal/route.ts` (learner weekly goals, on `withRoute`).
  // 135 since the quiz answer fix added `v2/lessons/[lessonId]/quiz/check/route.ts` (checks one
  // answer and reveals it after the learner commits, on `withRoute`).
  // 136 since perf plan item 13 added `portfolio/[username]/view/route.ts` (the public portfolio
  // view beacon, moved out of the cached page render, on `withRoute`).
  // 135 since the security pass removed the unused `auth/update-password/route.ts` (the reset
  // page uses a server action; the route was on `withRoute`).
  // 74 since the admin console moved to its own repository: its 62 `admin/*` routes (all on
  // `withRoute`) left with it, and `internal/revalidate/route.ts` (the admin console's cache
  // invalidation call into this app, on `withRoute`) was added.
  // 75 since avatar frames added `settings/avatar-frame/route.ts` (the frame picker, on `withRoute`).
  // 78 since the mobile app's read routes added `curriculum/route.ts`, `lessons/[lessonId]/route.ts`
  // and `progress/route.ts`, all on `withRoute`.
  // 79 since the dashboard address added `auth/handoff/route.ts` (session handoff, on `withRoute`).
  // 80 since the Product Hunt launch bar added `launch-banner/route.ts` (public yes or no, on `withRoute`).
  // 79 since the Skill Radar reset went: the radar is computed from lesson progress alone.
  // 83 since measurement added `email/pace`, `email/visit`, `page-view` and `v2/lessons/[lessonId]/study`.
  // 84 since click counting added `clicks/route.ts` (on `withRoute`).
  it('accounts for all 84 routes', () => {
    expect(files).toHaveLength(84)
    expect(migrated).toHaveLength(81)
  })

  it('allows a route.tsx handler only for the listed OG image routes', () => {
    const tsxRoutes = allRouteFiles('route.tsx')

    // A new `.tsx` route shows up here: move it to `route.ts` so the wrapper rule sees it,
    // or, if it is another OG image, add it to the list above on purpose.
    expect(tsxRoutes).toEqual(TSX_ROUTES)
    for (const file of tsxRoutes) expect(file.startsWith('og/'), file).toBe(true)
  })

  it('keeps each wave at the size its own suite asserts', () => {
    const inGroup = (prefix: string) => migrated.filter((f) => f.startsWith(prefix)).length

    // 7 cron routes since Phase 1.5 added the lifecycle reactivation cron.
    expect(inGroup('cron/')).toBe(7)
    // 10 auth routes since Google sign-in added auth/google and auth/complete-consent; 9 since
    // the unused auth/update-password route was removed.
    // 10 since the dashboard address added auth/handoff.
    expect(inGroup('auth/')).toBe(10)
    // 13 since the avatar frame picker added settings/avatar-frame.
    expect(inGroup('settings/')).toBe(12)
    // 0 since the admin routes moved to the admin console repository.
    expect(inGroup('admin/')).toBe(0)
    expect(inGroup('internal/')).toBe(1)
  })

  it('leaves no route resolving admin authorization by hand', () => {
    for (const file of migrated) {
      const source = readFileSync(path.join(API_DIR, file), 'utf8')
      // The import is the thing that matters — a route that still pulls in the
      // guard is still deciding authorization for itself. Prose mentioning the
      // helper (several routes explain that `resolveActor` delegates to it) is not
      // a call site, so match the import rather than any occurrence of the name.
      expect(source, file).not.toMatch(/import\s*\{[^}]*\brequireAdminUser\b[^}]*\}/)
      expect(source, file).not.toMatch(/\brequireAdminUser\s*\(/)
    }
  })

  it('declares an explicit actor policy on every migrated route', () => {
    for (const file of migrated) {
      const source = readFileSync(path.join(API_DIR, file), 'utf8')
      expect(source, file).toContain('actor: { allow:')
    }
  })

  it('still authenticates every exempt route by its own means', () => {
    // Exempt from the wrapper, never from authorization. Each of these verifies a
    // credential itself, and this asserts the verification is still present.
    const callback = readFileSync(path.join(API_DIR, 'auth/callback/route.ts'), 'utf8')
    expect(callback).toMatch(/verifyOtp|exchangeCodeForSession|token_hash/)

    for (const hook of ['auth/send-email-hook/route.ts', 'email/webhooks/route.ts']) {
      const source = readFileSync(path.join(API_DIR, hook), 'utf8')
      expect(source, hook).toMatch(/createHmac|secretsMatch|secretMatchesAny/)
    }
  })
})
