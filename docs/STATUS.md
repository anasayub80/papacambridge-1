# Project status — single source of truth

**Current stage:** **Complete UI/UX replacement through Phase 1A.2 committed as `a858715` on branch `phase-1a-ui-replacement` and fast-forwarded and pushed to `main` on 8 Dec 2026 with owner authorization; the owner-requested homepage refinements and course card redesign were committed and pushed to `main` on 8 Dec 2026 with owner authorization.** The owner rejected the previous UI on 8 Dec 2026 and made the Tickring landing page the authoritative visual template (UI_GUIDELINES v1.1). Phase 1A.3 has not started. Phase 1A.1, design-asset Phase A and the illustrations were committed and pushed to `main` at `028f8a6` on 7 Dec 2026 with owner approval; the homepage QA fix and Phase 1A.2 were committed as `edf3732` on branch `phase-1a2-discovery-ui` and fast-forwarded and pushed to `main` on 7 Dec 2026 with owner approval. Approved sequence: public website UI/UX → approval → learner UI/UX → approval → admin UI → production engineering (see DEVELOPMENT_PLAN). No backend, auth, database, payments, AI, hosting or deployment exist.

| Workstream | State | Next action |
|---|---|---|
| Product direction | Confirmed; details open | See PRODUCT; open decisions in `docs/PHASE_0_DISCOVERY_PLAN.md` §7 |
| Reference audit | Phase 0 complete 7 Dec 2026 (public pages only) | Authorized Papafy Pro / `premium.papacambridge.com` walkthrough if owner provides access |
| Brand | Approved 7 Dec 2026: official supplied logo, red `#C41419`, navy `#14114D`, green `#005728`, `#FFFFFF` / `#000000` | Owner review of refined homepage & dark-mode logo plate |
| UI guidelines | v1.1 (8 Dec 2026): reference landing page is the visual template, with the refinements below; tokens in `packages/theme/src/tokens.css` | Owner approval of the refined homepage |
| Frontend workspace | `apps/web`, `packages/theme`, `packages/ui` (pnpm 11.25.0, Node 26) | Owner instruction for Phase 1A.3 |
| UI replacement (through 1A.2) | Rebuilt on the reference design (`a858715`), then refined 8 Dec 2026 (on `main`): asset-pack artwork, course row and course cards, blank-space and header fixes | Phase 1A.3 only on owner instruction |
| Phase 1A.2 (board & subject discovery) | Functionality unchanged; presentation replaced 8 Dec 2026 | Covered by the replacement approval |
| Rejected UI v1 (Phase 1A.1 + 1A.2 design, design-asset Phase A, concept art) | Rejected by the owner 8 Dec 2026; archived locally (below) | None. Its layout directions (design-asset Phases B and C) are superseded; the pack's brand assets and artwork stay in use (owner, 8 Dec 2026) |
| Production release | None | No deployment or migration |

## UI refinements (8 Dec 2026, on `main`)

Owner brief "Tickring UI/UX Final Refinements". Two parallel sessions in separate worktrees (homepage; header and board pickers) each left changes uncommitted. They were copied into this checkout with the owner's approval; the `site.css` three-way merge had no conflicts. The owner-approved Tickring wording is in AGENTS, PRODUCT and UI_GUIDELINES.
- **Artwork:** asset-pack images in `apps/web/public/art/` (20 files, 108 KB on disk), as light/dark AVIF + WebP via `ThemeArt`. They cover the hero study-resources tile (labelled as an illustration), three course thumbnails with baked-in play buttons cropped out, and the Pro laptop. Only the active theme's copy is fetched; never shown above native size.
- **Course row:** 4 synthetic fixtures were appended to `SYNTHETIC_COURSES` (7 in all, labelled "Sample", no prices, ratings or counts). The cards were then redesigned (below).
- **Blank space, cause:** `.reveal` blocks stayed invisible until an observer saw them, so in full-page captures (or with JS delayed) 19 of 19 were hidden. Content is now visible by default and animates only when entering from below. The pinned study-packs carousel's reserved travel showed as a gap only in captures; in a real browser the pinned block fills the window through the whole range (measured at 0–100% of it: block at 27–873px of 900, 3–4 cards in view).
  - The homepage session first reserved that travel only near the carousel. That broke focus and jumps: a focused course card landed off-screen (top at 2079px), and a smooth scroll to `#courses` landed 1,761px short.
  - The coordinator changed it back to always reserving, keeping the session's position compensation. Instant, smooth, jump-row and focus navigation all land on target, and the page height stays constant (7,389px at 1440).
  - QA full-page captures flatten the travel (capture only).
- **Header and pickers:**
  - **4px overflow:** caused by the header row, not the phone menu. The board pill widens with the code, and with Edexcel the page overflowed at 320–413px whether the menu was open or not. At 720px and below the pill now shows only the code.
  - **Check mark:** it was squeezed to 0px; all three pickers now share one selected style (tint, edge, weight 600, `BoardCheck` badge).
  - **Unrequested change, flagged to the owner:** the header collapses at 1180px instead of 1060px, because the nav overlapped the logo and board pill at 1061–1250px.
- **Copy:** headline kept. The subtitle is "Find past papers, notes and courses for your exam board, by subject or syllabus code."; Pro says "Pro for a fixed period. No automatic renewal.", with no prices or new benefits.
- **Checks (combined):**
  - `pnpm lint` (0 warnings), `pnpm typecheck` and `pnpm build` (231 pages) pass.
  - `pnpm test` passes: 10 files, 62 tests (47 + 15 new). No existing assertion was weakened. The session's own pinning test was replaced with tests for the always-reserved behaviour and position compensation.
  - Home JS gzip is 247.5 KB (+1.5); other pages are +0.3 to +0.4 KB.
- **Browser QA:** headless Chrome via CDP plus the in-app browser, with Edexcel (the longest code) selected.
  - **Overflow:** none at 320/375/390/768/1024/1280/1440 in both themes, nor with the phone menu open at 320/375/390 (the sheet spans exactly 0–width).
  - **Reveals:** 0 of 12 hidden at load, after scrolling, with reduced motion and with JS off.
  - **Artwork:** every visible image loads, at or below native size.
  - **Pickers:** the check mark measures 12px in all of them.
  - **Journeys:** board switch and persistence, level links, the course row's Next button, and `/search?q=9709` with the subject first. Only `localhost:3000` is requested.
  - The sessions also verified keyboard, touch emulation, scroll lock, focus trap and return, and contrast (new text ≥ 5.74:1 light and 8.22:1 dark; check badge 6.07 and 5.26:1).
- **Screenshots** (untracked): `qa/ui-refinements/combined/` (35: full pages at 7 widths × 2 themes, course section at 375/1440 × 2 themes, phone menu at 320/375/390 × 2 themes, folds, header 1100/1200, reduced motion, no-JS, discovery pages), plus each session's own sets in `qa/ui-refinements/homepage/` and `qa/ui-refinements/nav/`.
- **Not verified:** Safari, Firefox, real phones and notches, screen readers, 200% zoom, Windows-style scrollbars, Lighthouse.
- **Open:**
  - Course thumbnails are low-resolution strips (about 4:1); licensed 2× artwork is needed before launch.
  - At 375px the homepage is 7,594px tall, because phones stack every section.
  - The worktrees `.claude/worktrees/ui-refine-homepage-709288` and `ui-refine-nav-f3b611` still hold the sessions' copies.

## Course card redesign (8 Dec 2026, on `main`)

Owner brief "Homepage — Course Card UI/UX Redesign"; only the courses band changed.
- **Section:** "Explore our courses", one sentence and one "Sample" disclosure (replacing the per-card tags), with "View all courses" (→ `/preview/courses`) beside the heading. The course-formats list under the row was removed.
- **Cards:** whole-card link, 16:9 composed cover, category, two-line title, one board · qualification · code row; no descriptions. Covers sharing art are ordered four apart. Layout and cover rules are in UI_GUIDELINES §5 and §7.
- **Fixed on the way:**
  - The page grew to 1,742–2,284px wide. Cause: the visually hidden code label was positioned against the page, outside the row's clipping. The track is now positioned.
  - Splitting titles into separate text nodes made Chrome's accessible names run together ("Mathematics0580—…"). The title now keeps its spaces inside text, and a test guards it.
- **Checks:** `pnpm lint`, `pnpm typecheck` and `pnpm build` pass. `pnpm test` passes 62 tests. The course and homepage tests were rewritten for the new card, with the no-price/rating/count check kept. Home JS gzip is 247.8 KB (+0.3).
- **Browser QA** (production build, headless Chrome):
  - **Overflow:** none at 320/375/390/768/1024/1280/1440 in both themes.
  - **Layout:** cards fill the container exactly from 768px, with equal heights.
  - **Interaction:** Tab reaches all 7 cards, each shown whole with its ring. Next/Previous work with Enter, Space and click. A touch swipe snaps one card.
  - **Chrome accessibility tree:** each link is named by its title and described as category + board · qualification · code term + code.
  - **Screenshots:** `qa/ui-refinements/courses/` (+ `matrix.json`).
- **Not verified:** Safari, Firefox, real devices, screen readers.

## UI replacement on the reference design (8 Dec 2026, `main` at `a858715`)

- **Archive of the rejected UI:** `/Users/bullbillion/Desktop/Codes/papacambridge-archives/papacambridge-ui-v1-rejected/` (local only; no remote branch, tag or push).
  - It holds a git bundle of all refs (HEAD `edf3732`), the uncommitted patch, untracked files, a working-tree snapshot, 40 "before" screenshots, the before JS sizes and a SHA-256 manifest.
  - Recovery was tested on 8 Dec 2026. The restore steps are in its `README.md`. `git show edf3732:<path>` also recovers any single file.
- **Reference:** Tickring landing page, worktree `tickring-worktrees/vonka-landingpage`, branch `tickring`, commit `34c241e`. Only read; its git status stayed clean and the local server used for screenshots was stopped. Component mapping: UI_GUIDELINES §8.
- **Isolation:** no reference code, backend, routes, copy, assets, legal text, analytics or identifiers were copied. Storage keys stay `pc_theme_preference`, `pc_selected_board` and `pc_recent_qualifications` (no cookies); pages request only `localhost:3000`. A grep finds no reference or company names in `apps/web/src` (except the test's leakage regex), the built HTML or `.next/static`.
- **Changed** (full list: `git show a858715:docs/STATUS.md`): new `site.css`, header nav data and theme toggle, home previews, resources, study-packs carousel, home bands and reveal observer. Every header, discovery and 1A.1/1A.2 page component, the tokens and `packages/ui` primitives were rewritten; the concept-art component and `public/concept-art/*` were removed. No dependencies were added.
- **Checks:** lint, typecheck and build (231 pages) passed. 47 tests passed; only the homepage test was rewritten, still checking the h1, board radios, sample labelling, lightbox focus and no reference-brand leakage.
- **Browser QA** (local production build): 56 screenshots in `qa/ui-replacement/after/` (home at 7 widths, plus discovery pages, search, 404 and placeholder at 375 and 1440, both themes), with reference fold comparisons in `qa/ui-replacement/compare/`; no overflow. The lightbox, carousel, header drawers, ⌘K, board persistence, the discovery journey, the phone menu and theme persistence were verified with real clicks and keys.
- **JS** (gzip, from the built HTML's script tags): Home 240.2 → 246.0 KB (+5.8); Boards, Hub, Directory and Subject +0.5 to +1.0 KB.
- **Known issues:** resolved by the refinements below (phone-menu check mark, 375px overflow, full-page blank band). The headline is owner-approved; the subtitle and Pro copy still need approval.
- **Not verified:** real screen readers, Safari/Firefox, physical touch devices, Lighthouse, slow networks.

## Phase 1A.2 — board and subject discovery (7 Dec 2026, `main` at `edf3732`)

Full notes: `git show edf3732:docs/STATUS.md`. What still holds (functionality unchanged by the UI replacement):
- **Routes:** 231 pages, all static except `/search`. Unknown slugs return 404 (`dynamicParams = false`).
  - `/boards`: the 8 candidate boards.
  - `/boards/[board]`: a hub with board-scoped search, a qualification list and a "Last viewed" badge.
  - `/boards/[board]/[qualification]`: a subject directory. Search covers name, code, alias and short forms, and Enter opens the best match. Group chips show at 9 or more subjects; `?q=&group=` is kept in the URL.
  - `/boards/[board]/[qualification]/[subject]`: board-specific facts and only the applicable resource categories (to `/preview/*`).
  - `/search`: type filters with counts, an "Only {board}" scope, and empty states.
  - A custom 404 and an error boundary.
- **Fixtures:** 8 boards, 21 qualifications and 195 subjects, all labelled sample data.
- **Board terms** come from `data/curriculum.ts`, never hardcoded to CAIE.
- **Board context:** on `/boards/*` the URL decides the board (server-rendered, no switch after load). Storage remembers `pc_selected_board` and `pc_recent_qualifications`. Switching board keeps the qualification when offered. In the pickers, arrow keys only move the choice on board pages.
- **Search:** one shared index. An exact code ranks first (0610, 9709, 4BI1, 8461). ⌘K has "See all results" → `/search`.
- **Decisions (prototype):** no specimen papers, and no route-level loading UI. Loading and error states can be previewed in dev ("Preview states").
- **Not verified then:** screen readers, Safari/Firefox, physical touch devices, Lighthouse, slow networks.
- **Preview:** `pnpm install`, `pnpm dev` (or `pnpm build && pnpm start`), then http://localhost:3000.

## Earlier verification (7 Dec 2026, rejected UI v1)

Its visual QA, concept-art notes and page heights describe the rejected design; the full text is in the archive snapshot (`snapshot/docs/STATUS.md`) and in git at `edf3732`. Behaviour from that work that the replacement keeps:
- The hero search is a combobox (`aria-activedescendant`; Up/Down, Enter, Escape keeps the query), and the cart reads "Open cart (1 item)" (`hero-search-and-cart.test.tsx`).
- ⌘K opens a single dialog owned by `SearchProvider` (`search-shortcut.test.tsx`). Board, theme and filter pickers share `useRadioGroup` (`radio-groups.test.tsx`).
- Site-wide `noindex`. Reviewer-only controls render only outside production. No coverage, rights or Pro-inclusion claims. `packages/ui` is linted, and `typecheck` runs `next typegen` first.
- Lighthouse (desktop, before `noindex`) scored 100 for Accessibility, Best Practices and SEO on the old design; it has not been re-run on the replacement.

## Open blockers / decisions

Launch boards and content rights; the real board, qualification and subject catalogue (the fixtures are illustrative); legacy migration (accounts, orders, pre-orders, wallet, SEO redirects); Pro durations/pricing/inclusions; chat purpose/provider/minor safeguards; legal entity, policies and support contact; ad policy for free tier; owner approval of the neutral homepage and Pro copy.

Design-asset pack, open with the owner:
- The headline "Your exams. Your preparation." comes from the concepts and is not yet approved as final copy.
- The pack's `brand/papacambridge-original.png` is not the approved logo: same shape, but 5,711 pixels differ in colour. Keep `apps/web/public/brand/papacambridge-logo.png`.
- The AI-generated concept art was removed with the rejected UI. The replacement uses synthetic HTML sample previews; real product screenshots or licensed art are needed before launch.
- The concepts' wording for Pro inclusions, coverage, durations, lesson counts and social links is not used. `pnpm-workspace.yaml` contains a pnpm-added `minimumReleaseAgeExclude` entry for `@fontsource-variable/plus-jakarta-sans@5.3.1` (published 2026-12-06 13:29 UTC); drop it once that version clears pnpm's release-age window. A production fixture guard, CI and browser E2E/visual/a11y automation are Phase 2 items (DEVELOPMENT_PLAN).

## Releases and rollback

None. Keep only five latest actual releases here (date, environment, version/SHA, rollout, verification, rollback reference); never invent release records.
