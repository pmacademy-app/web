# Design System (Prodily)

**Code:** `apps/web/theme/tokens.ts`, `apps/web/app/globals.css`

---

## 1. Colours

`theme/tokens.ts` (`TOKENS.colors`) is the brand palette, and `lib/brand.ts` re-exports it.

- **Background**: `#FBFAF6` (cream)
- **Foreground**: `#171A17`
- **Primary**: `#1F6B4E` (dark green)
- **Accent**: `#D98B24` (amber)
- **Border**: `#DED8CB`

There is no dark mode (owner decision). `lib/__tests__/ux20-no-dark-mode.test.ts` keeps it that way.

The logo mark uses its own colours, `#019E75` and `#011229` (`public/brand/logo-mark.svg`).

---

## 2. Type and Logo

- **Font**: Inter, with a system fallback. The wordmark uses Plus Jakarta Sans.
- **Logo**: use `components/brand/BrandLogo.tsx` (variants include `animated-full`, `full`, `icon` and `wordmark`).

---

## 3. Viewports

Design and test at 360px, 390px, 414px, 768px, 1024px and 1440px and above. No horizontal page scroll. Touch targets are about 44px.

---

## 4. Header and Feedback

`components/layout/Topbar.tsx` shows, on the right: search, feedback (pencil icon button), notification bell, profile menu.

The feedback button sends a `learner:feedback:prompt` event with `key: 'header_feedback'`. `LearnerFeedbackProvider` opens `ContextualFeedbackModal`, which posts private feedback to `/api/feedback` and public reviews to `/api/testimonials`.

---

## 5. Semantic Colour Tokens and Contrast (AG-18)

Raw palette text classes (such as `text-emerald-*` and `text-amber-*`) are banned by the ESLint rule `prodily/no-raw-palette-text`. Use these tokens from `app/globals.css`. All pass WCAG AA (4.5:1) on the page background (`#F8F6F0`) and on cards (`#FFFFFF`).

| Token | Class | Hex | On canvas | On surface | Use |
|:---|:---|:---|:---|:---|:---|
| `success` | `text-success` | `#15803D` | 4.64:1 | 5.02:1 | Completed, saved, verified |
| `warning` | `text-warning` | `#B45309` | 4.65:1 | 5.02:1 | Pending, streaks, warnings |
| `info` | `text-info` | `#2563EB` | 4.78:1 | 5.17:1 | Hints, links |
| `ai` | `text-ai` | `#7C3AED` | 5.27:1 | 5.70:1 | Intelligent prompts |
| `danger` | `text-danger` / `text-destructive` | `#C2410C` | 4.79:1 | 5.18:1 | Errors, destructive actions |
| `ink-muted` | `text-ink-muted` | `#625A4E` | 6.28:1 | 6.79:1 | Secondary text |
| `foreground` | `text-foreground` | `#171A17` | 16.24:1 | 17.55:1 | Body text and headings |

## Public website

The website, sign-in, onboarding, public portfolio and certificate pages have their own look, scoped to `.site-root` (`SITE_FONTS` in `apps/web/app/site-fonts.ts`). The signed-in app does not use it.

- **Colours:** set under `.site-root` in `apps/web/app/globals.css`. `brand` (`#019E75`) is for decoration only, never under white text.
- **Recipes:** type, buttons, fields and surfaces in `components/marketing/styles.ts`.
- **Page parts:** `PageHead`, `SkyFrame`, `CtaCard`, `SplitSection` and `FaqRow` in `components/marketing/site/page-parts.tsx`.
- **Sky pictures:** `public/marketing/site/sky-{hero,close,tall}.webp`, drawn for Prodily. Use them for the opening and closing of a page, not as general decoration.
