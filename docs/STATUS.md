# Project status — single source of truth

**Current stage:** **Phase 1A.2 (exam board and subject discovery UI) built locally 7 Dec 2026; awaiting owner visual approval** before past paper listings and the PDF workspace. Phase 1A.1, design-asset Phase A and the illustrations were committed and pushed to `main` at `028f8a6` on 7 Dec 2026 with owner approval; the homepage QA fix and Phase 1A.2 are committed and pushed on branch `phase-1a2-discovery-ui` (7 Dec 2026, owner approved), not merged into `main`. Approved sequence: public website UI/UX → approval → learner UI/UX → approval → admin UI → production engineering (see DEVELOPMENT_PLAN). No backend, auth, database, payments, AI, hosting or deployment exist.

| Workstream | State | Next action |
|---|---|---|
| Product direction | Confirmed; details open | See PRODUCT; open decisions in `docs/PHASE_0_DISCOVERY_PLAN.md` §7 |
| Reference audit | Phase 0 complete 7 Dec 2026 (public pages only) | Authorized Papafy Pro / `premium.papacambridge.com` walkthrough if owner provides access |
| Brand | Approved 7 Dec 2026: official supplied logo, red `#C41419`, navy `#14114D`, green `#005728`, `#FFFFFF` / `#000000` | Owner review of refined homepage & dark-mode logo plate |
| UI guidelines | v0.3; token block synced to `packages/theme/src/tokens.css` 7 Dec 2026 (text pairs AA-verified; hairline borders below 3:1 documented) | Trim to ~16 KB at next doc pass (currently ~19 KB) |
| Frontend workspace | `apps/web`, `packages/theme`, `packages/ui` (pnpm 11.25.0, Node 26) | Owner visual approval of Phase 1A.2 |
| Phase 1A.2 (board & subject discovery) | Homepage QA done; board list, board hubs, subject directories, subject hubs, `/search` and persistent board switching built on synthetic fixtures for the 8 candidate boards | **Owner visual approval**, then past paper listings, resource pages and the PDF workspace |
| Phase 1A.1 screens | Refined 7-part public homepage + `/preview/*` placeholders | Owner visual approval |
| Design-asset refinement (`PapaCambridge-Design-Assets/`) | Owner approved concept 02 layout, 01 light palette, 02 dark palette, 03 on phones. Phase A + the pack's illustrations (prototype concept art) committed | Owner visual review; then Phase B (resources + courses), Phase C (Pro, footer, header) |
| Production release | None | No deployment or migration |

## Phase 1A.2 — board and subject discovery (7 Dec 2026, branch `phase-1a2-discovery-ui`)

- **Routes (all statically generated except `/search`; 231 pages):**
  - `/boards`: the 8 candidate boards. After a board has been chosen it shows a "Your board" badge.
  - `/boards/[board]`: the hub, with a board-scoped subject search, a qualification list ("Programmes" for IB, "Levels" for SQA) and a "Last viewed" badge.
  - `/boards/[board]/[qualification]`: the subject directory and a qualification switcher.
    - Search covers name, code, alias code and short forms (maths, ICT). Enter opens the best match.
    - Group chips appear only when there are 9 or more subjects in more than one group.
    - Layout: one column on phones, 2 columns from 640px, 3 from 1024px.
  - `/boards/[board]/[qualification]/[subject]`:
    - Facts use the board's own terms.
    - Only the resource categories that apply are listed, in a fixed order: Yearly Past Papers, Topical Past Papers, Revision Notes, Courses, Study Packs, Syllabus.
    - Category links go to `/preview/*` placeholders.
  - `/search`: full results with type filters and counts, an "Only {board}" scope, examples for an empty query and an empty state with ways out.
  - A custom 404 and a boards error boundary.
  - 8 boards, 21 qualifications and 195 subjects. Unknown slugs return 404 (`dynamicParams = false`).
- **Board terms** come from `apps/web/src/data/curriculum.ts`, never hardcoded to CAIE: the code term (syllabus, specification or course code, or none), tiers vs levels (IB) and the syllabus term.
- **Every discovery page states that its boards, subjects and codes are sample data.**
- **Board context:**
  - On `/boards/*` the URL decides the board, so the server renders the right board and nothing switches after load.
  - Storage remembers the last board (`pc_selected_board`) and the last qualification per board (`pc_recent_qualifications`). Header Past Papers, the mobile drawer and the footer link go straight there.
  - Switching board on a board page keeps the qualification when the new board offers it; otherwise it opens the new board's hub.
  - On board pages, arrow keys in the header and drawer pickers only move the choice; a click or Enter navigates.
- **Search:**
  - The shared index now holds every fixture board, qualification and subject.
  - An exact code ranks the subject first (tested with 0610, 9709, 4BI1 and 8461).
  - The ⌘K dialog has "See all results", which opens `/search` with its filters.
  - Directory search and group are kept in the URL (`?q=&group=`), so refresh and back restore them.
- **Decisions (reversible, prototype only):**
  - Specimen papers are not listed, following the brief's category list.
  - There is no route-level loading UI: on static pages it flashed a skeleton for about 300ms on every hard load. The loading and error states exist and can be previewed in dev ("Preview states" under the directory).
  - `/search` renders per request because it reads the query.
- **Changed:**
  - New:
    - Pages: `apps/web/src/app/{boards/**,search/page.tsx,not-found.tsx}`.
    - Components: `components/discovery/*`, `components/search/{search-results,search-shared}.tsx`.
    - Data and helpers: `data/curriculum.ts`, `lib/{routes,url-state}.ts`.
    - Tests: `test/discovery-{pages,interactions}.test.tsx`.
  - Updated:
    - `context/board-provider.tsx` and `data/synthetic-catalog.ts`.
    - `components/search/{global-search,search-engine,search-engine.test}.ts(x)`.
    - `components/header/{public-header,board-selector,mobile-nav-drawer}.tsx`, `components/footer/public-footer.tsx`, `components/home/board-discovery.tsx`.
    - `app/preview/[...slug]/page.tsx`.
  - No dependencies added.
- **Checks:** `pnpm lint`, `pnpm typecheck`, `pnpm test` (7 files, 47 tests, 28 of them new) and `pnpm build` (231 pages) all pass.
- **Browser QA** used a local production build, plus the dev server for the dev-only states:
  - **Scripted audit:** 110 runs, covering 11 routes at 320/375/768/1024/1440 in light and dark. It found:
    - no horizontal overflow
    - no text below AA contrast against its solid background
    - no unnamed controls or duplicate ids
    - one `h1` per page
    - no target smaller than 24px on the new pages
  - Search placeholders fit at 320px on all 29 hubs and directories.
  - **Verified with real clicks and keys:**
    - Homepage level pill → directory → search "bio" → Enter → subject. Back restores `?q=bio`, and a direct URL with `?q=chem&group=sciences` restores both.
    - Header picker on `/boards/edexcel/gcse`: an arrow key doesn't navigate, and clicking AQA opens `/boards/aqa/gcse`. Back returns to Edexcel, refresh keeps it, and the homepage then defaults to Edexcel with Past Papers → `/boards/edexcel/gcse`.
    - Mobile drawer: clicking OCR opens `/boards/ocr/gcse` and closes the drawer.
    - The ⌘K "4BI1" search, then See all results, opens `/search?q=4BI1` with counts.
    - Hub search "9709" opens `/search?board=caie&q=9709` with "Only CAIE" checked and the subject first.
    - Tab order on the directory is logical, and every stop shows the 2px focus ring.
    - The dev-only loading skeleton ("Loading subjects" status) shows, and the error alert's "Try again" works.
- **JS** (gzip, summed from the script tags in the built HTML):

  | Page | Size |
  |---|---|
  | Home | 240.2 KB (baseline 242.6; 236.1 before 1A.2) |
  | Boards | 235.6 KB |
  | Hub | 236.9 KB |
  | Directory | 237.7 KB |
  | Subject | 234.6 KB |

  The homepage increase is the curriculum fixtures in the shared search index.
- **Screenshots:** `qa/phase-1a2-screenshots/` (untracked).
  - 8 screens at 375 and 1440, light and dark (32 PNG): boards, CAIE hub, CAIE IGCSE directory, Biology 0610, search "0610", empty directory, 404 and the IB DP directory (no codes).
  - The dev-only error and loading states, at 1440 dark.
- **Not verified:** real screen readers, Safari/Firefox, physical touch devices, Lighthouse, tablet screenshots (768 and 1024 were audited, not captured), and slow-network route changes.
- **Preview:** `pnpm install`, then `pnpm dev` and open http://localhost:3000/boards. For a production build, run `pnpm build && pnpm start`. The dev server also shows "Preview states" controls.

## Earlier verification (7 Dec 2026, local only)

- Phase 1A.2 homepage QA at 320/375/768/1024/1440, light and dark:
  - Scripted checks: no overflow, no AA text-contrast failures on solid backgrounds, no unnamed controls, images without `alt` or duplicate ids, correct landmarks and headings, and a working skip link.
  - **Fixed (P2):** the hero search field's only focus cue was a 1px border change (2.52:1). It now shows the 2px `--focus` ring on `:focus-visible`.
  - **Open (P3):**
    - Footer and inline text links, and the homepage "All {board} resources" and "Browse catalog" links, are 17–20px tall. They are likely covered by the WCAG 2.5.8 inline and spacing exceptions; check when restyling.
    - The 375px homepage is 4,914px tall; compact it in design-asset Phase B.
    - The selected board looks different on the homepage picker than in the drawer and header picker; align it in Phase C.
    - The hero fades in over 360ms on every load.
    - The mobile menu button lacks `aria-haspopup` and `aria-expanded`.
    - Study-pack meta text wraps at 375px.
- Design-asset Phase A:
  - Centered two-line "Your exams. / Your preparation." hero, with the `--display-ink` token.
  - The search stacks above a full-width button below 640px.
  - The compact 8-board picker sits under the search (8 / 4×2 / 2 columns), with level shortcuts below.
  - Keyboard: the picker is one Tab stop with Arrow/Home/End, ⌘K opens a single dialog, and Escape returns focus.
- Illustrations: **prototype concept art, to be replaced before launch.**
  - The art is AI-generated and 1× only, never shown above native width: 8 images in `apps/web/public/concept-art/` as AVIF plus WebP.
  - Where it appears:
    - the desktop hero (1024px and wider only)
    - the course card strips
    - the Pro laptop and pixel motif
  - In dark mode it sits on dimmed plates (`--art-filter`).
  - Markup is `<picture>`, not `next/image`. Only the active theme's AVIF is fetched.
  - Not used:
    - the student hero (rejected by the owner)
    - the logo-redrawing emblems
    - `sections/*` (baked copy)
    - the pack's logo files
    - the pack's icon SVGs (the site keeps Lucide)
- Approval-pack fixes:
  - The hero search is a combobox (`aria-activedescendant`): Up/Down, Enter, and Escape (which keeps the query).
  - The cart reads "Open cart (1 item)".
  - Tests: `hero-search-and-cart.test.tsx`.
- Analysis fixes:
  - No coverage, rights or Pro-inclusion claims.
  - Site-wide `noindex`.
  - Reviewer-only controls render only outside production.
  - Board, theme and filter pickers share `useRadioGroup`.
  - `packages/ui` is linted.
  - Typeface tokens renamed to `--typeface-sans` / `--typeface-mono`.
  - ⌘K opened two dialogs; `SearchProvider` now owns the shortcut (`search-shortcut.test.tsx`).
  - `typecheck` runs `next typegen` first.
- Homepage refinement cut page height by about 57%:

  | Width | Before | After |
  |---|---|---|
  | 1440px | 7,265px | 3,069px |
  | 375px | 13,373px | 5,844px |

  Lighthouse desktop scored Accessibility, Best Practices and SEO 100, measured before `noindex` was added, so SEO now intentionally flags indexing as blocked.

## Open blockers / decisions

Launch boards and content rights; the real board, qualification and subject catalogue (the fixtures are illustrative); legacy migration (accounts, orders, pre-orders, wallet, SEO redirects); Pro durations/pricing/inclusions; chat purpose/provider/minor safeguards; legal entity, policies and support contact; ad policy for free tier; owner approval of the neutral homepage and Pro copy.

Design-asset pack, open with the owner:
- The headline "Your exams. Your preparation." comes from the concepts and is not yet approved as final copy.
- The pack's `brand/papacambridge-original.png` is not the approved logo: same shape, but 5,711 pixels differ in colour. Keep `apps/web/public/brand/papacambridge-logo.png`.
- The artwork shown is AI-generated prototype concept art at 1× (course strips are 186–297px wide). Commission clean, licensed artwork at 2× before launch, and confirm whether the art-led desktop hero stays.
- The concepts' wording for Pro inclusions, coverage, durations, lesson counts and social links is not used. `pnpm-workspace.yaml` contains a pnpm-added `minimumReleaseAgeExclude` entry for `@fontsource-variable/plus-jakarta-sans@5.3.1` (published 2026-12-06 13:29 UTC); drop it once that version clears pnpm's release-age window. A production fixture guard, CI and browser E2E/visual/a11y automation are Phase 2 items (DEVELOPMENT_PLAN).

## Releases and rollback

None. Keep only five latest actual releases here (date, environment, version/SHA, rollout, verification, rollback reference); never invent release records.
