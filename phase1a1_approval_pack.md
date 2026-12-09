# Phase 1A.1 — Public Website UI/UX Foundation · Approval Pack

**Local preview:** http://localhost:3000 (running now) · Run yourself: `pnpm install && pnpm dev`

> [!IMPORTANT]
> Prototype only. All papers, courses and products shown are labeled synthetic fixtures. No auth, payments, database, AI or deployment. Nothing committed.

## Screenshots

````carousel
![Desktop 1440 · Light](/Users/bullbillion/.gemini/antigravity/brain/a4cc3f90-ef0e-46e7-a5dc-217e5f58bfe7/screenshots/qa-desktop-1440-light.png)
<!-- slide -->
![Desktop 1440 · Dark](/Users/bullbillion/.gemini/antigravity/brain/a4cc3f90-ef0e-46e7-a5dc-217e5f58bfe7/screenshots/qa-desktop-1440-dark.png)
<!-- slide -->
![Mobile 375 · Light](/Users/bullbillion/.gemini/antigravity/brain/a4cc3f90-ef0e-46e7-a5dc-217e5f58bfe7/screenshots/qa-mobile-375-light.png)
<!-- slide -->
![Mobile 375 · Dark](/Users/bullbillion/.gemini/antigravity/brain/a4cc3f90-ef0e-46e7-a5dc-217e5f58bfe7/screenshots/qa-mobile-375-dark.png)
<!-- slide -->
![Board selector · Light](/Users/bullbillion/.gemini/antigravity/brain/a4cc3f90-ef0e-46e7-a5dc-217e5f58bfe7/screenshots/qa-state-board-selector-light.png)
<!-- slide -->
![Global search "0610" · Dark](/Users/bullbillion/.gemini/antigravity/brain/a4cc3f90-ef0e-46e7-a5dc-217e5f58bfe7/screenshots/qa-state-search-dark.png)
<!-- slide -->
![Mobile navigation drawer · Dark](/Users/bullbillion/.gemini/antigravity/brain/a4cc3f90-ef0e-46e7-a5dc-217e5f58bfe7/screenshots/qa-state-mobile-drawer-dark.png)
<!-- slide -->
![Cart drawer · Light](/Users/bullbillion/.gemini/antigravity/brain/a4cc3f90-ef0e-46e7-a5dc-217e5f58bfe7/screenshots/qa-state-cart-drawer-light.png)
<!-- slide -->
![Mobile 320 header · Dark](/Users/bullbillion/.gemini/antigravity/brain/a4cc3f90-ef0e-46e7-a5dc-217e5f58bfe7/screenshots/qa-mobile-320-dark-header.png)
````

## What was built

| Area | Implementation |
|---|---|
| Header | Official logo + wordmark, board selector pill, Past Papers, Resources (popover), Courses (popover), Pro, search (`⌘K`), System/Light/Dark switch, cart, Sign in. Mobile: logo, active-board pill, search, cart (≥375 px), menu drawer |
| Board selector | 8 candidate boards; persists in `localStorage`; does not reset on returning home; deep links under `/preview/boards/<board>` sync context |
| Global search | Frontend-only over synthetic fixtures: board, qualification, subject, syllabus code + aliases (`0610`/`0970`), paper ID (`0580/42/M/J/26`, `9709_w25_qp_12`), resources, courses; category tabs, board-only filter, ↑↓/Enter/Esc, empty, loading and error/retry states |
| Homepage | Hero + inline search, board discovery, interactive demos (split view/annotations/dark paper, curriculum with preview/lock, fixed-duration Pro + chat mock), paired past-paper rows, resources, product categories, courses, Pro, final CTA |
| Footer | Resources, Study Products, Courses & Pro, Support & Company, Legal (marked pending approval). No invented entity, contact or external links |
| Placeholders | Every unbuilt destination resolves to a labeled `/preview/*` page naming its planned phase |

**Shared components (`@papacambridge/ui`):** Button, IconButton, Badge, BrandMark, ModalDialog (dialog/drawer), NavPopover, Skeleton, BrandLoader, EmptyState, ErrorState, ThemeSwitch — built from actual screen needs.

## Dependencies (exact, verified 7 Dec 2026)

Next.js 16.5.0 · React/React DOM 19.3.1 · TypeScript 6.0.3 · Tailwind CSS 4.3.5 · `@base-ui/react` 1.9.0 · `lucide-react` 1.88.0 · `@fontsource-variable/plus-jakarta-sans` 5.3.1 · ESLint 9.39.5 + `eslint-config-next` 16.5.0 · Vitest 5.1.2 · Testing Library · jsdom 31.0.1 · pnpm 11.25.0 · Node 26.13.0.

TypeScript 6.0.3 (not 7) because `eslint-config-next@16.5.0` requires `typescript <6.1.0`.

## QA results

| Check | Result |
|---|---|
| `typecheck` / `lint` / `test` (8) / `build` | Pass |
| Viewports 320–1440, light + dark | No overflow or collisions after fixes |
| System theme + persistence without flash | Pass |
| Board persistence (select → navigate → home) | Pass |
| Search, popovers, drawers, Escape, focus return, skip link | Pass |
| Reduced motion | Pass (emulated) |
| Console / network / fonts | 0 errors, 0 404s, font self-hosted |
| Reference-brand leakage, old blue accent | None found |
| Lighthouse desktop | Accessibility, Best Practices, SEO: 100 |

**Defects found and fixed during QA:** Tailwind `@source` path wrong (overlays off-screen, stray borders); duplicate logo and header collision under 1024 px; 320 px wordmark touching board pill; two label-in-name mismatches; duplicate native search clear icon.

**Not verified:** Lighthouse re-run after the last search-button label change; scripted `scrollWidth` (checked via computed widths + screenshots instead); real screen readers; Safari, Firefox and physical devices; Web Vitals on real networks.

## Decisions needed

1. **Logo in dark mode:** shown on a small white rounded plate so the navy and red stay legible on black. Approve, or supply a dark-mode variant.
2. **Supply-chain exception:** pnpm added a `minimumReleaseAgeExclude` entry for the font package to `pnpm-workspace.yaml`. Accept it, or I pin an older release.
3. **Homepage content density:** eight sections plus interactive demos. Keep as is, or trim (for example, merge Resources and Product Categories)?

## Recommended next batch: Phase 1A.2

Board hubs (`/boards/[board]`), qualification subject directory, subject hub with grouped QP/MS/ER/GT list and year/series/paper/variant filters, syllabus/timetable/resource listings. All synthetic, mobile-first.
