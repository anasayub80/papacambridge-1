# Project status — single source of truth

**Current stage:** **Complete UI/UX replacement through Phase 1A.2 committed on branch `phase-1a-ui-replacement` and pushed 8 Dec 2026 with owner authorization (not merged into `main`); awaiting explicit owner visual approval.** The owner rejected the previous UI on 8 Dec 2026 and made the Tickring landing page the visual template (UI_GUIDELINES v1.0). Phase 1A.3 has not started. Phase 1A.1, design-asset Phase A and the illustrations were committed and pushed to `main` at `028f8a6` on 7 Dec 2026 with owner approval; the homepage QA fix and Phase 1A.2 were committed as `edf3732` on branch `phase-1a2-discovery-ui` and fast-forwarded and pushed to `main` on 7 Dec 2026 with owner approval. Approved sequence: public website UI/UX → approval → learner UI/UX → approval → admin UI → production engineering (see DEVELOPMENT_PLAN). No backend, auth, database, payments, AI, hosting or deployment exist.

| Workstream | State | Next action |
|---|---|---|
| Product direction | Confirmed; details open | See PRODUCT; open decisions in `docs/PHASE_0_DISCOVERY_PLAN.md` §7 |
| Reference audit | Phase 0 complete 7 Dec 2026 (public pages only) | Authorized Papafy Pro / `premium.papacambridge.com` walkthrough if owner provides access |
| Brand | Approved 7 Dec 2026: official supplied logo, red `#C41419`, navy `#14114D`, green `#005728`, `#FFFFFF` / `#000000` | Owner review of refined homepage & dark-mode logo plate |
| UI guidelines | v1.0 (8 Dec 2026): reference landing page is the visual template; tokens in `packages/theme/src/tokens.css` | Owner approval of the replacement |
| Frontend workspace | `apps/web`, `packages/theme`, `packages/ui` (pnpm 11.25.0, Node 26) | Owner visual approval of the UI replacement |
| UI replacement (through 1A.2) | Homepage, header, footer and every 1A.1/1A.2 page and state rebuilt on the reference design; functionality and all 47 tests kept | **Owner visual approval**; then merge into `main` (on approval) and Phase 1A.3 |
| Phase 1A.2 (board & subject discovery) | Functionality unchanged; presentation replaced 8 Dec 2026 | Covered by the replacement approval |
| Rejected UI v1 (Phase 1A.1 + 1A.2 design, design-asset Phase A, concept art) | Rejected by the owner 8 Dec 2026; archived locally (below) | None. Design-asset Phases B and C refined the rejected design, so treat them as superseded unless the owner says otherwise |
| Production release | None | No deployment or migration |

## UI replacement on the reference design (8 Dec 2026, branch `phase-1a-ui-replacement`)

- **Archive of the rejected UI:** `/Users/bullbillion/Desktop/Codes/papacambridge-archives/papacambridge-ui-v1-rejected/` (local only; no remote branch, tag or push).
  - It holds a git bundle of all refs (HEAD `edf3732`), the uncommitted patch, untracked files, a working-tree snapshot, 40 "before" screenshots, the before JS sizes and a SHA-256 manifest.
  - Recovery was tested on 8 Dec 2026. The restore steps are in its `README.md`. `git show edf3732:<path>` also recovers any single file.
- **Reference:** Tickring landing page, worktree `tickring-worktrees/vonka-landingpage`, branch `tickring`, commit `34c241e`. Only read; its git status stayed clean and the local server used for screenshots was stopped. Component mapping: UI_GUIDELINES §8.
- **Isolation:** no reference code, backend, routes, copy, assets, legal text, analytics or identifiers were copied.
  - Storage keys stay `pc_theme_preference`, `pc_selected_board` and `pc_recent_qualifications`; no cookies.
  - Pages request only `localhost:3000`.
  - A grep finds no reference or company names in `apps/web/src` (except the test's leakage regex) or in the built HTML and `.next/static`. The only matches in `.next` are the local checkout path in server-side build metadata.
- **Changed:**
  - New:
    - `app/site.css` (page patterns)
    - `components/header/{nav-data.ts,theme-toggle.tsx}`
    - `components/home/{product-preview,resources-overview,study-packs-carousel,home-bands}.tsx`
    - `components/reveal-observer.tsx`
  - Rewritten: header, phone menu, board picker, cart, footer, hero, board discovery, all discovery and search components, every 1A.1/1A.2 page, 404, error boundary, preview placeholders, `globals.css`, `layout.tsx`, `packages/theme` tokens and `packages/ui` primitives.
  - Removed: the concept-art component, the old course, Pro and resource sections, and `public/concept-art/*` (16 files; all in the archive and in git history).
  - No dependencies added.
- **Homepage:**
  - hero with search combobox, Popular chips, the 8-board picker and level links
  - five floating sample previews, each opening a keyboard- and touch-accessible lightbox
  - study resources, the pinned study-packs carousel, jump row
  - courses (past-paper solving and crash courses), Pro (fixed period, no price)
  - closing board list and footer
  - On phones the search and board picker come first and the previews follow.
- **Checks:**
  - `pnpm lint` (0 warnings), `pnpm typecheck` and `pnpm build` (231 pages) pass.
  - `pnpm test` passes: 7 files, 47 tests, the same count as before. The homepage test was rewritten for the new sections; it still checks the h1, board radios, sample labelling, lightbox keyboard and focus return, and no reference-brand leakage. No other test was changed.
- **Browser QA**, on a local production build:
  - **Screenshots:** 56 under `qa/ui-replacement/after/`: home at 320/375/390/768/1024/1280/1440, plus boards, hub, directory, subject, search, 404 and placeholder at 375 and 1440, all in both themes. There are also 28 reference captures and 14 side-by-side fold sheets (`qa/ui-replacement/compare/`). The `qa/` folder is untracked.
  - No horizontal overflow in any of the 56.
  - **Verified with real clicks and keys:**
    - lightbox focus, arrows, Escape, focus return and scroll unlock
    - carousel pinning and buttons
    - header drawers and Escape
    - ⌘K search
    - board switching persistence
    - homepage → hub → directory → `?q=` refresh and back → subject
    - phone menu
    - theme persistence
- **JS** (gzip, summed from the built HTML's script tags):

  | Page | Before | After |
  |---|---|---|
  | Home | 240.2 KB | 246.0 KB (+5.8) |
  | Boards | 235.6 KB | 236.3 KB |
  | Hub | 236.9 KB | 237.6 KB |
  | Directory | 237.7 KB | 238.2 KB |
  | Subject | 234.6 KB | 235.6 KB |
- **Known issues (P3, open):**
  - In the phone menu the selected board has tint and weight but no check icon.
  - The page is 4px wider than a 375px window while the phone menu is open.
  - Full-page captures show an empty band where the pinned carousel sits; the reference shows the same. It is a capture artifact, not visible when scrolling.
  - The headline, subtitle and Pro copy are drafts and need owner approval.
- **Not verified:** real screen readers, Safari/Firefox, physical touch devices, Lighthouse, slow networks.

## Phase 1A.2 — board and subject discovery (7 Dec 2026, `main` at `edf3732`)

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
