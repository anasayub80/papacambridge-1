# Project status — single source of truth

**Current stage:** Phase 1A.1 public website UI/UX foundation + homepage refinement complete locally; design-asset refinement Phase A (hero + board picker) and the pack's illustrations (as prototype concept art) built locally; **awaiting owner visual approval**. Approved sequence: public website UI/UX → approval → learner UI/UX → approval → admin UI → production engineering (see DEVELOPMENT_PLAN). No backend, auth, database, payments, AI, hosting or deployment exist. Nothing committed.

| Workstream | State | Next action |
|---|---|---|
| Product direction | Confirmed; details open | See PRODUCT; open decisions in `docs/PHASE_0_DISCOVERY_PLAN.md` §7 |
| Reference audit | Phase 0 complete 7 Dec 2026 (public pages only) | Authorized Papafy Pro / `premium.papacambridge.com` walkthrough if owner provides access |
| Brand | Approved 7 Dec 2026: official supplied logo, red `#C41419`, navy `#14114D`, green `#005728`, `#FFFFFF` / `#000000` | Owner review of refined homepage & dark-mode logo plate |
| UI guidelines | v0.3; token block synced to `packages/theme/src/tokens.css` 7 Dec 2026 (text pairs AA-verified; hairline borders below 3:1 documented) | Trim to ~16 KB at next doc pass (currently ~19 KB) |
| Frontend workspace | `apps/web`, `packages/theme`, `packages/ui` (pnpm 11.25.0, Node 26) | Owner approval of refined Phase 1A.1, then Phase 1A.2 |
| Phase 1A.1 screens | Refined 7-part public homepage (header, search-first hero, compact 8-board picker + level pills, unified resources & study packs, 3-card course showcase with concept-art thumbnails, Pro band with concept-art laptop, compact footer) + `/preview/*` placeholders | Owner visual approval |
| Design-asset refinement (`PapaCambridge-Design-Assets/`) | Owner approved 7 Dec 2026: concept 02 layout, 01 light palette, 02 dark palette, 03 on phones. After reviewing Phase A the owner asked for the pack's illustrations: **Phase A + illustrations built locally** as prototype concept art | Owner visual review; then Phase B (resources + courses), Phase C (Pro, footer, header) |
| Production release | None | No deployment or migration |

## Verification (7 Dec 2026, local only)

- `pnpm typecheck`, `pnpm lint` (`apps/web` + `packages/ui`), `pnpm test` (5 files, 19 tests), `pnpm build` (Next.js 16.5.0, Turbopack) — all pass with 0 errors and 0 warnings (re-run after the fixes below).
- Design-asset Phase A, 7 Dec 2026:
  - The hero is now a centered, two-line "Your exams. / Your preparation." headline. The first line uses the new `--display-ink` token (navy in light, `#ececec` in dark) and the second uses `--accent`, at 3.97:1 on black in dark, large text only.
  - The search field stacks above a full-width Search button below 640px, and inline suggestions now anchor under the field rather than under the chips. The board pill and the two hero CTAs were removed.
  - The board picker sits directly under the search: one row of 8 at 1024px and wider, 4×2 at 640px, 2 columns on phones. The selected board has a red edge, a red bar and a check; other boards have neutral bars. Level shortcuts and the hub link follow.
  - No raster images or dependencies were added.
  - Changed: `apps/web/src/components/home/{hero-section,board-discovery}.tsx`, `packages/theme/src/tokens.css`, `apps/web/src/app/globals.css`, `apps/web/src/test/public-foundation.test.tsx`.
  - Checks: lint, typecheck, test (5 files, 19 tests) and build all pass.
  - Browser checks on the dev server, light and dark, at 320/375/768/1024/1440: no horizontal overflow, the headline stays on 2 lines, and board labels are not truncated. Page height: 1440 3,039→2,686; 1024 3,134→2,781; 768 3,467→3,189; 375 5,736→5,317; 320 5,952→5,488.
  - Keyboard: the board picker is one Tab stop; Arrow, Home and End select and persist. ⌘K opens 1 dialog, Escape closes it and returns focus. Hero suggestions work with Arrow and Escape. No console errors.
  - Homepage JS from the production build HTML (gzip -9): 236.6 KB gzip / 762.8 KB raw, against the 242.6 / 781 baseline, whose measurement method was not recorded.
- Design-asset illustrations, 7 Dec 2026 (owner asked to see the pack's artwork after reviewing Phase A):
  - **Prototype concept art, to be replaced before launch.** It is AI-generated and 1× only, so it looks soft on 2× screens; it is never shown above native width. `apps/web/public/concept-art/` holds 8 images, each as WebP plus an AVIF twin of matching fidelity (33.1 KB WebP / 27.0 KB AVIF in total), exported without modifying the pack.
  - Hero at 1024px and wider: text and board picker left-aligned, the books/past-paper/video illustration on the right at its native 374px. Below 1024px the text-first concept 03 hero stays and the art is not downloaded.
  - Course cards: the pack's light and dark thumbnail strips sit at native size bottom-right, fading into the banner, with the category badge top-left. Physics dark uses `physics-atom-green` (the pack has no dark cradle).
  - Pro: the laptop art plus the pack's pixel motif (inline SVG on theme tokens) replace the HTML split-view mock.
  - Dark mode: the books and laptop art have baked light backgrounds, so they sit on rounded plates dimmed by `--art-filter`.
  - Retouched copies: the logo glyph redrawn on the red book cover and the mark on the laptop screen were removed.
  - Not used:
    - `hero-student-with-books`: rejected by the owner, 7 Dec 2026.
    - `hero-brand-emblem-dark` and `pro-brand-emblem-*`: they redraw the logo.
    - `economics-globe-dark`: no matching course.
    - `past-paper-solving-red`: maths already has light and dark strips.
    - `sections/*`: flattened screenshots with baked copy.
    - The pack's logo files: not the approved logo.
    - `icons/*.svg`: the same glyphs as Lucide, which is already used and tree-shaken, so the site keeps one icon library.
  - Markup is `<picture>` (AVIF source, WebP `<img>` with width/height, lazy, `alt=""` in `aria-hidden` containers) rather than `next/image`, which with `images.unoptimized` added about 5 KB gzip of runtime and no optimization.
  - Changed: `apps/web/src/components/home/{concept-art (new),hero-section,board-discovery,courses-section,pro-section}.tsx`, `packages/theme/src/tokens.css` (`--art-filter`), `apps/web/src/app/globals.css` (`dark:` variant on `data-theme`, `.pc-concept-art`, `.pc-art-fade`), `apps/web/src/test/public-foundation.test.tsx`, `apps/web/public/concept-art/*`.
  - Checks: lint, typecheck, test (5 files, 19 tests) and build all pass.
  - Browser, light and dark at 320/375/768/1024/1440: no horizontal overflow, the h1 stays on 2 lines, and no image renders above native width. Page height (light = dark): 1440 2,670; 1024 2,805; 768 3,213; 375 4,914; 320 5,216.
  - Uncached loads in fixed-width frames fetch only the active theme's AVIF; WebP fallbacks, hidden theme variants and the hero art below 1024px are never requested.
  - No console errors on current loads, and nothing focusable inside the decorative art.
  - Homepage JS: 236.1 KB gzip / 759.1 KB raw, measured the same way as Phase A. At 1024px the search placeholder fits without truncation.
- Fixed 7 Dec 2026 (approval-pack follow-ups): hero search suggestions were mouse-only. The hero input is now a combobox (`aria-activedescendant`): Up/Down move through the matches and a final "View all results" option (wrapping), Enter opens the active one, Escape hides the list and keeps the query; options are not Tab stops. The header cart button now reads "Open cart (1 item)" for a single item. Regression tests in `apps/web/src/test/hero-search-and-cart.test.tsx`; keyboard and mouse paths re-checked with real key presses against a local production build.
- Analysis fixes 7 Dec 2026: homepage copy no longer claims coverage ("every past paper"), board list, rights ("official") or Pro tools/boards — Pro lists only confirmed purchase rules and says inclusions are undecided; site-wide `noindex`; reviewer-only controls (search loading/error states, new sample cart item) render only outside production builds; board, theme and search-filter pickers share `useRadioGroup` (one Tab stop, Arrow/Home/End), search results are no longer Tab stops, footer theme switch has its own name; `packages/ui` is linted; typeface tokens renamed to `--typeface-sans`/`--typeface-mono` to remove a self-referencing Tailwind variable. Browser-verified on the dev server. Homepage JS baseline for Phase 1A.2: 242.6 KB gzip / 781 KB raw.
- Fixed 7 Dec 2026: `⌘K` on the homepage opened two stacked search dialogs (header and hero each mounted one with its own shortcut listener). `SearchProvider` now owns search state and the shortcut, and the header renders the only dialog. Regression test `apps/web/src/test/search-shortcut.test.tsx`; re-verified in the browser (one dialog, one Escape closes it, hero chips prefill the query). `.gitignore` now excludes `*.tsbuildinfo` and `next-env.d.ts`; `typecheck` runs `next typegen` first so a fresh clone still typechecks.
- Homepage refinement reduced full-page height by **~57%**: desktop `1440px` reduced from `7,265 CSS px` to `3,069 CSS px` (-57.8%); mobile `375px` reduced from `13,373 CSS px` to `5,844 CSS px` (-56.3%) by removing documentation-style copy, detailed past-paper tables, nested curriculum accordions and redundant CTA bands while adding concise visual course cards and a side-by-side paper/mark-scheme workspace visual.
- Live Chrome QA at 320/375/768/1024/1440 px in light/dark/system: 0 console errors, 0 failed network requests, self-hosted Plus Jakarta Sans, board persistence + qualification quick-pills verified, hero search + `⌘K` modal + popovers + cart/mobile drawers verified. Lighthouse desktop (`1440×900`, light & dark): **Accessibility 100, Best Practices 100, SEO 100 (55/55 passed, 0 failed)** — measured before `noindex` was added; the SEO audit will now flag indexing as blocked, intentionally, until launch approval.
- Not verified: real screen readers; Safari/Firefox/physical devices; Web Vitals on target networks.

## Open blockers / decisions

Launch boards and content rights; legacy migration (accounts, orders, pre-orders, wallet, SEO redirects); Pro durations/pricing/inclusions; chat purpose/provider/minor safeguards; legal entity, policies and support contact; ad policy for free tier; owner approval of the neutral homepage and Pro copy.

Design-asset pack, open with the owner:
- The headline "Your exams. Your preparation." comes from the concepts and is not yet approved as final copy.
- The pack's `brand/papacambridge-original.png` is not the approved logo: same shape, but 5,711 pixels differ in colour. Keep `apps/web/public/brand/papacambridge-logo.png`.
- The artwork shown is AI-generated prototype concept art at 1× (course strips are 186–297px wide). Commission clean, licensed artwork at 2× before launch, and confirm whether the art-led desktop hero stays. The emblem illustrations redraw the mark and are not used.
- The concepts' wording for Pro inclusions, coverage, durations, lesson counts and social links is not used. `pnpm-workspace.yaml` contains a pnpm-added `minimumReleaseAgeExclude` entry for `@fontsource-variable/plus-jakarta-sans@5.3.1` (published 2026-12-06 13:29 UTC); drop it once that version clears pnpm's release-age window. A production fixture guard, CI and browser E2E/visual/a11y automation are Phase 2 items (DEVELOPMENT_PLAN).

## Releases and rollback

None. Keep only five latest actual releases here (date, environment, version/SHA, rollout, verification, rollback reference); never invent release records.
