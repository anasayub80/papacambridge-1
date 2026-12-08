# Project status — single source of truth

**Current stage:** **Phase 1A.5 (courses and video learning) was visually approved by the owner and committed and pushed to `main` on 8 Dec 2026 with owner authorization (below).** **Phase 1A.3 (past papers and reader workspace) committed and pushed to `main` on 8 Dec 2026 with owner authorization, together with the brand logo, font and book-illustration changes; awaiting owner visual approval; the homepage approval is also still pending.** **Phase 1A.4 was visually approved by the owner and committed and pushed to `main` on 8 Dec 2026 with owner authorization (below).** The UI replacement through 1A.2 (`a858715`) and the homepage refinements and course cards (`34cc73e`) were committed and pushed to `main` on 8 Dec 2026 with owner authorization; earlier phases are at `028f8a6` (1A.1) and `edf3732` (1A.2). The owner rejected the previous UI on 8 Dec 2026 and made the Tickring landing page the visual template (UI_GUIDELINES v1.1). Approved sequence: public website UI/UX → approval → learner UI/UX → approval → admin UI → production engineering (see DEVELOPMENT_PLAN). No backend, auth, database, payments, AI, hosting or deployment exist.

| Workstream | State | Next action |
|---|---|---|
| Product direction | Confirmed; details open | See PRODUCT; open decisions in `docs/PHASE_0_DISCOVERY_PLAN.md` §7 |
| Reference audit | Phase 0 complete 7 Dec 2026 (public pages only) | Authorized Papafy Pro / `premium.papacambridge.com` walkthrough if owner provides access |
| Brand | Approved 7 Dec 2026: official supplied logo, red `#C41419`, navy `#14114D`, green `#005728`, `#FFFFFF` / `#000000`. Site accent: the reference's blue (owner, 8 Dec 2026); the logo keeps its red | Owner review of refined homepage & white dark-mode logo |
| UI guidelines | v1.1 (8 Dec 2026): reference landing page is the visual template, with the refinements below; tokens in `packages/theme/src/tokens.css` | Owner approval of the refined homepage |
| Frontend workspace | `apps/web`, `packages/theme`, `packages/ui` (pnpm 11.25.0, Node 26); `pdfjs-dist` added for 1A.3 | Owner review of 1A.3 |
| UI replacement (through 1A.2) | Rebuilt on the reference design (`a858715`), then refined 8 Dec 2026 (on `main`): asset-pack artwork, course row and course cards, blank-space and header fixes | Owner visual approval (homepage pending) |
| Phase 1A.5 (courses & video learning) | Built, visually approved by the owner, and committed and pushed to `main` 8 Dec 2026 (below) | None; 1A.6 not started |
| Phase 1A.4 (study library, packs, Pro, sign-in) | Built, visually approved by the owner, and committed and pushed to `main` 8 Dec 2026 (below). The owner started it before approving the UI replacement and 1A.3; that is not approval of either | None |
| Phase 1A.3 (past papers & reader) | Committed and pushed to `main` 8 Dec 2026 (below) | Owner visual approval before 1A.4 |
| Phase 1A.2 (board & subject discovery) | Functionality unchanged; presentation replaced 8 Dec 2026 | Covered by the replacement approval |
| Rejected UI v1 (Phase 1A.1 + 1A.2 design, design-asset Phase A, concept art) | Rejected by the owner 8 Dec 2026; archived locally (below) | None. Its layout directions (design-asset Phases B and C) are superseded; the pack's brand assets and artwork stay in use (owner, 8 Dec 2026) |
| Production release | None | No deployment or migration |

## Phase 1A.5 — courses and video learning (8 Dec 2026, on `main`)

Owner brief "Phase 1A.5", relayed by the coordinating session. Frontend only: 12 synthetic courses and three synthetic clips generated locally (no downloads). **Owner visual approval: 8 Dec 2026** (1A.5 only); committed and pushed to `main` the same day with owner authorization. Do not start 1A.6 until the owner schedules it.
- **Routes:**
  - **`/courses`:** search, category pills with counts, Board → Qualification → Subject → code filters, a count and Clear. All are held in the URL, replaced in place. The page has loading, error and empty states, and results are grouped by category. Students who chose a board are offered "Show only X courses"; the filter is never applied unasked.
  - **`/courses/[course]`** (12 static pages): context, a cover with "Preview this course", objectives, requirements and facts marked "sample". The curriculum expands; free previews play, and locked lessons are rows with no link. Get access is disabled with the reason. Related courses follow, and the panel is sticky on desktop. The preview dialog is lazy and plays only after a click; focus returns to the opener.
  - **`/prototype/course-player/[course]?lesson=`** (noindex, full window): the player, collapsible course content (a tab below 1024px), Lesson complete, Previous/Next and progress, plus four tabs:
    - Overview;
    - Notes (timestamped);
    - Resources (links to the subject's papers, topics and notes);
    - Transcript (built from the captions; a line seeks the video).
    Progress, resume points and notes stay in the tab (`pc_course_proto_v1:<slug>`).
  - **Links:** header, footer, homepage, search, board hubs, qualification directories and subject resource pages link to courses. Old placeholder course URLs redirect (`lib/preview-redirects.ts`); unknown ones keep the placeholder with "Browse all courses".
- **Data:**
  - `data/course-list.ts` holds light summaries for client bundles; `data/courses.ts` holds curricula and is imported by server pages only.
  - Lesson titles, counts and durations are labelled samples.
  - There are no instructors, ratings, prices, enrolment or learner counts.
- **Player** (`components/video/`):
  - Custom controls over native `<video>`, with Space/K, J/L, arrows, Home/End, M, C and F.
  - Speed, and captions drawn above the bar. Preferences stay in the tab (`pc_player_prefs`).
  - Loading, error and ended states. It never autoplays.
  - Clips: `public/samples/video/`, from `scripts/generate-sample-videos.swift`.
- **Security honesty:** the prototype opens every lesson. The course page's locks are display only and protect nothing. Real lessons need server entitlement checks and short-lived signed media (BLUEPRINT). No private lesson URL is in any fixture.
- **Fixed during QA:**
  - **Cached clips:** a clip that loaded before React attached the player skipped play, resume and captions. The player now replays the metadata event.
  - **Focus:** starting a lesson and Previous/Next at either end lost keyboard focus. The player now takes focus when it replaces the focused control, and the step buttons use `aria-disabled`.
  - **320px overflow:** the long category pill widened the page by 1px; it now wraps.
  - **Clips:** the clock moved from the bottom to under the top band, where the controls no longer cover it.
  - **Small frames:** after the first play, the big Play button is hidden so it never covers captions.
  - **Resume notice:** it now leaves after 8 s, unless it has focus.
  - **Screen readers:** category pills read "Crash Courses, 6".
- **Checks:**
  - Lint, typecheck and build (292 pages) pass. 246 tests pass in 22 files; the new files are `courses` and `courses-ui`.
  - No dependency changes. No reference names in `.next`.
  - JS gzip: Home 255.2 KB (254.0 at 1A.4), course page 246.5 KB. The player's code loads only on Play.
- **QA:**
  - 62 screenshots in `qa/phase-1a5/`: catalog, course page, preview dialog and workspace at 320/375/390/768/1024/1280/1440 in both themes, plus the playing workspace at 375/768/1440. No horizontal overflow.
  - The dark workspace shots show the "Resume from" state left by an earlier shot in the same tab.
  - In-browser checks of URL filters, the dialog's Escape and focus return, playback, captions, keyboard shortcuts and resume after refresh.
  - Safari, real devices and screen readers are not checked.

## Phase 1A.4 — study library, study packs, Pro and sign-in (8 Dec 2026, on `main`)

Owner brief "Phase 1A.4", relayed by the coordinating session. Frontend only, synthetic data. **Owner visual approval: 8 Dec 2026** (1A.4 only; the UI replacement and 1A.3 approvals are still separate). Courses moved to 1A.5; the optional Pro chat mockup is left out.
- **Routes:**
  - **Subject:** `…/[subject]/topical-papers[/topic]`, `revision-notes[/topic]` and `syllabus`. Topic filters are kept in the URL, and the reader's Back returns to the topic.
  - **Board** (static): `/boards/[board]/resources`, `syllabuses`, `revision-notes` and `topical-papers`, plus `timetables` (per request).
  - **Other:** `/products` (URL filters), `/products/[slug]`, `/cart`, `/pro` and `/sign-in`.
  - **Links:** header, footer, homepage and hubs link to them. Old `/preview/…` URLs redirect (`lib/preview-redirects.ts`); courses, legal and support stay placeholders.
- **Sample data:**
  - `data/topics.ts`: topics, with questions tagged per paper.
  - `data/timetables.ts`: made-up 2026 dates (already passed), CAIE zones, no durations.
  - `data/products.ts`: 258 packs, with price, format and delivery `null`.
- **Honesty:** unknowns read "Not set" or "Not decided". Checkout and Get Pro are disabled, with the reason shown. The cart is tab-only (`pc_cart_v1`). Sign-in has no fields.
- **Fixes:**
  - `/pro` 500: a server page read values from a client module, so they moved to `home/pro-visual.tsx`.
  - Disabled `.btn` uses the `--disabled-*` tokens.
  - Removing a cart line keeps keyboard focus in the cart.
  - `.pp__groups` is now `minmax(0, 1fr)`: with `content-visibility`, skipped groups had widened the timetable to 656px on phones.
  - The syllabus and Pro lists are renamed `.olist`, because Tailwind's `.outline` utility drew a border.
- **Checks:**
  - Lint, typecheck and build (267 pages) pass.
  - 204 tests pass in 20 files. The new files are `study-library`, `board-library` and `products-and-pro`; the discovery test was updated for the new links.
  - No reference names appear in `.next`.
  - JS gzip: Home 254.0 KB (253.2 at 1A.3); new static pages 241.9–243.2 KB.
- **QA:**
  - 15 pages at 320–1440px in both themes, in `qa/phase-1a4/`, with no horizontal overflow.
  - Keyboard checks of the filters, Add to cart, the drawer and cart removal.
  - Safari, real devices and screen readers are not checked.

## Phase 1A.3 — past papers and reader workspace (8 Dec 2026, on `main`)

Owner brief "Phase 1A.3", relayed by the coordinating session: build it while the homepage approval is pending. Frontend only, synthetic data, nothing committed.
- **Routes** (dynamic; unknown slugs 404):
  - `/boards/[board]/[qualification]/[subject]/past-papers`: the listing. Filters `year`, `session`, `paper`, `variant`, `tier`, `doc` and `q` live in the URL (replaced in place, so refresh, Back and shared links keep them). A filter shows only when it has more than one value; variants (CAIE only) and document filters sit under More filters.
  - `…/past-papers/[item]`: the reader. `item` is a paper (`2025-mj-42`) or a series document (`2025-mj-gt`, `2025-mj-er`); `?doc=`, `?view=split` and `?side=` pick the documents. The site header and footer are hidden here (`SiteChrome`).
  - **Route decision (reversible):** nested under the subject, which keeps the board, qualification and breadcrumbs, instead of Phase 0's flat `/papers/[slug]`. The owner may change it before production URLs exist.
- **Data** (`data/past-papers.ts`): generated from per-board rules, never a CAIE template. There are 19 qualification plans across the 8 boards, covering:
  - session names and codes;
  - the component term;
  - variants (CAIE only), tiers and inserts;
  - examiner reports per paper or per series, and thresholds per series or per qualification;
  - identifiers in each board's format (`0580/42/M/J/25`, `8461/1H/Jun/25`).

  That gives 179 of 195 sample subjects and 6,446 sample papers, 2022–2026. Sessions after Sept 2026 are left out, and some mark schemes are missing on purpose to show the unavailable state. All of it is labelled sample data.
- **Sample PDFs:** 9 synthetic files (1.0 MB) in `public/samples/papers/`, written from scratch by `apps/web/scripts/generate-sample-pdfs.mjs` (Chrome print). Every page has a "Synthetic sample · Not an examination paper" band, no board is named and nothing was downloaded. One file per document and subject type, so every paper of a subject shows the same sample.
- **Search:** ⌘K and `/search` send a pasted identifier (`0580/42/M/J/25`, `9709_w25_qp_12`, `8461/1H/Jun/25`) straight to that paper, ranked first; `0580 m/j 2025` opens the filtered listing. Enter on an exact identifier in the listing opens it. Subject pages link to the listing.
- **Reader** (`components/workspace/`):
  - **Rendering:** pdf.js canvas and text layer, no iframe. Only pages within a screen of the view are drawn (pixel ratio capped at 2, at most 16 MP per canvas); off-screen bitmaps are freed and render tasks cancelled.
  - **Zoom:** Automatic (fit width, at most 125%), Fit width, Fit page and 50–400%; Ctrl/⌘ + wheel and pinch zoom at the pointer.
  - **Controls:** page field, Find (⌘/Ctrl+F) with count and highlights, Full screen where supported, Dim pages, and download of the local sample only.
  - **States:** loading with progress, error with retry, and "No mark scheme for this paper".
  - **Series index** (owner request, 8 Dec 2026, from screenshots of a third-party reader; `paper-index.tsx`):
    - **Placement:** a left column, open by default from 1061px. On tablets and phones it is a toggle that opens over the document; Escape closes it.
    - **Contents:** the series picker, "All papers in {series}", and the series' documents grouped by type in board terms.
    - **Only what exists:** missing mark schemes are not listed, and AQA shows a report per paper where CAIE shows one per series.
    - **Navigation:** same-paper entries switch in place. Other papers and series replace the history entry, so Back still reaches the listing. In split view each pane keeps its type.
- **Split view:**
  - On desktop the documents sit side by side with a draggable, keyboard-operable divider (20–80%). Each pane has its own document, page, zoom and scroll, and pages are never paired.
  - Phones show one pane with a QP/MS dock, plus an optional top/bottom split.
  - Each pane keeps up to 3 documents loaded, so switching keeps the position.
  - Only offered with two available documents. Series documents and papers without a mark scheme get no switch and no split, and `?view=split` falls back to single view.
- **Annotations:** pen, highlighter, eraser and text notes (5 colours, 3 widths), undo/redo (⌘Z, ⌘⇧Z), clear with confirmation, and a save status.
  - **Storage (prototype default):** stored in PDF points per page in `sessionStorage` (`pc_annotations_v1:<board>/<qualification>/<subject>/<item>/<doc>`). They survive refresh and Back in the same tab, and go when the tab closes; undo history is memory only. Saving to an account needs Phase 3–4.
  - **Behaviour:** the PDF is never modified, and touch scrolls unless a drawing tool is on.
- **Theme:** the reader chrome follows System/Light/Dark, and pages follow it unless More options → Pages keeps them light or dark (`pc_reader_pages`). Stored ink never changes; dark pages show it lightened.
- **Dependency:** `pdfjs-dist` 6.5.438 (Mozilla, Apache-2.0), the Phase 0 choice: Node ≥ 22.13 (we run 26.13), no React peer, a module worker under Next 16.5 Turbopack. Only the reader loads it (134 KB gzip plus a worker); the Node-only `@napi-rs/canvas` is skipped (`ignoredOptionalDependencies`).
- **Shared code:**
  - `packages/ui` gains Base UI `Menu` primitives under the `@papacambridge/ui/menu` subpath, so other pages don't ship them.
  - `layout.tsx` wraps the header and footer in `SiteChrome`.
  - This phase changed no homepage file.
- **Checks:** lint (0 warnings), typecheck and build (231 pages) pass. Tests: 14 files, 118 passing (62 before). The new files are `past-papers`, `paper-listing`, `paper-workspace` and `paper-index`, and the discovery test was updated for the listing link. No assertion was weakened.
- **JS** (gzip, initial scripts, production build):

  | Page | Gzip |
  |---|---|
  | Home | 253.2 KB |
  | Subject | 241.6 KB |
  | Listing | 245.3 KB |
  | Reader | 274.6 KB (+1.6 for the index), plus pdf.js on demand |

  The measurement includes the logo and typeface changes committed with 1A.3, so the difference from 247.8 KB is not 1A.3 alone.
- **Browser QA:**
  - **Screenshots:** `qa/phase-1a3/` (88 + `qa-report.json`, re-run with the index). The listing, reader and split view at 320/375/390/768/1024/1280/1440 in both themes, plus states (More filters, empty, annotate, find, mark scheme, grade thresholds, menu, AQA and SQA terms, unavailable mark scheme) at 375 and 1280, and the index (20–22: overlay at 375 and 768, AQA split at 1280, SQA at 1440).
  - **Matrix results:** no overflow, no external requests, no app errors.
  - **In-app browser:** drawing, eraser, notes, find, split, the phone dock, Back to the filtered listing at its scroll position, ⌘K identifier → reader, and a styled reader after client-side navigation in production.
- **Fixed after `8e9c4c1` (8 Dec 2026, on `main`):**
  - In full screen the ⋯ menu (and dialogs) opened out of sight. Menus, popovers and dialogs now open inside the full-screen element (`packages/ui` `useOverlayContainer`).
  - A pane could stay on "Loading … 100%": PDF.js reports progress after the document opens, which reset it to loading.
  - Switching papers in split view often showed "didn't load": closing one document tore down the PDF.js worker shared by all. Each document now gets the shared worker without owning it.
  - Regression tests were added for all three. Checked in Chrome with stress runs; real full screen was simulated with the top layer, because headless Chrome refuses it.
- **Fixed after `736498c` (8 Dec 2026, on `main`):**
  - **Pane names:** a pane shows the full document name while it fits beside the controls, else the short one (QP, MS, MI). This is measured, because names differ by board.
  - **Phone toolbar:** when the tools overflow, previous and next buttons show and are disabled at each end. A focused tool scrolls fully into view.
  - **Keyboard annotation:**
    - With the note tool, Add note puts a note in view and opens it.
    - Notes move with the arrow keys (one undo step per run), and Delete removes them.
    - Escape returns focus to the note.
    - While annotating, find offers Highlight this match.
  - **Note text:** at least 13px.
  - **Find in split view:** activating the other pane no longer reopens find there.
  - **Default zoom (owner request):** Fit width. Pages fill each pane with an 8px margin (95–99% of the pane at 320–2300px). Automatic, which stopped at 125%, was removed.
  - **Dark pages (owner request):** the dark theme shows dark pages and the light theme light ones. More options → Pages chooses Match theme, Light or Dark. The PDF is inverted with its hues kept, and ink is lightened on dark pages only.
  - **Checks:** lint, typecheck, 141 tests and the build pass. Checked in Chrome at 320–1440px (and 2300px) in both themes, with no page overflow. The keyboard flows were run in the in-app browser.
- **Not verified:** Safari/iOS, Firefox, real phones and notches, on-screen keyboards, real stylus and palm rejection, screen readers, 200% zoom, Lighthouse, slow networks, large real PDFs.
- **Open:**
  - Freehand pen, highlighter and eraser still need a pointer. The keyboard routes are notes, Highlight this match, Undo and Clear.
  - Fit width makes pages very large on wide single panes (334% at 2300px); the owner may want a cap.
  - The optional Pro chat mockup was not built.
  - There is no AI, grading, calculators or MCQ.

## Brand logo, font and book illustration (8 Dec 2026, on `main`)

Owner request.
- **Book illustration removed:** the hero tile is the "Study resources" sample preview again (5 sample tiles, no artwork), and the Mathematics 9709 course uses the maths strip. The `studyBooks` art and its 4 files were removed (recoverable from git). With 3 strips for 7 courses, a strip repeats every third card, so a 4-card desktop view shows one repeat.
- **Logo:** the official text logo (`BRAND_MANIFEST.wordmark`, 632×120 PNG, 8.9 KB, from `Papacambridge-logos/New Logo.png`) replaces the typed name in the header, phone menu, footer and sample previews. Dark mode uses the owner's white transparent logo (`wordmarkDark`, 623×120 PNG, 8.2 KB, from `website-logo-wite-transparent-background.webp`), with no plate. The 1180px header collapse still clears (nav 23px from its neighbours at 1281px).
- **Font and colour:** code, kbd, form controls and `font-mono` use Plus Jakarta Sans. The accent request was first applied the wrong way round (red kept); since 8 Dec 2026 the accent is the reference's blue, `#0070f3` light and `#38a3ff` dark with dark button text. The global `accent-color` and tap highlight follow it. The logo keeps its red; navy remains in selected states and labels.
- **Checks:** lint, typecheck, 118 tests and the production build pass with 1A.3 (no reference-brand names in `.next`). Screenshots: `qa/ui-refinements/no-books/` and `dark-logo/` (untracked).

## Homepage refinements and course cards (8 Dec 2026, `main` at `34cc73e`)

Full notes: `git show 34cc73e:docs/STATUS.md`. Still relevant:
- **Artwork and courses:** asset-pack artwork in `apps/web/public/art/` via `ThemeArt`. 7 synthetic courses labelled "Sample", with no prices, ratings or counts.
- **Page behaviour:** `.reveal` content is visible by default, and the pinned study-packs carousel always reserves its travel.
- **Flagged to the owner:** the header collapses at 1180px instead of 1060px, an unrequested change.
- **Screenshots:** `qa/ui-refinements/` (untracked).
- **Open:**
  - Course thumbnails are low-resolution strips; licensed 2× art is needed.
  - At 375px the homepage is 7,594px tall.
  - The worktrees `.claude/worktrees/ui-refine-homepage-709288` and `ui-refine-nav-f3b611` still hold the sessions' copies.

## UI replacement on the reference design (8 Dec 2026, `main` at `a858715`)

- **Archive of the rejected UI:** `/Users/bullbillion/Desktop/Codes/papacambridge-archives/papacambridge-ui-v1-rejected/` (local only; no remote branch, tag or push).
  - It holds a git bundle of all refs (HEAD `edf3732`), the uncommitted patch, untracked files, a working-tree snapshot, 40 "before" screenshots, the before JS sizes and a SHA-256 manifest.
  - Recovery was tested on 8 Dec 2026. The restore steps are in its `README.md`. `git show edf3732:<path>` also recovers any single file.
- **Reference:** Tickring landing page, worktree `tickring-worktrees/vonka-landingpage`, branch `tickring`, commit `34c241e`. Only read; its git status stayed clean and the local server used for screenshots was stopped. Component mapping: UI_GUIDELINES §8.
- **Isolation:** no reference backend, routes, copy, assets, legal text, analytics or identifiers; own storage keys (`pc_*`, no cookies); a grep finds no reference names in `apps/web/src` (except the test's leakage regex), the built HTML or `.next/static`.
- **Changed** (full list: `git show a858715:docs/STATUS.md`): new `site.css`, header nav data and theme toggle, home previews, resources, study-packs carousel, home bands and reveal observer. Every header, discovery and 1A.1/1A.2 page component, the tokens and `packages/ui` primitives were rewritten; the concept-art component and `public/concept-art/*` were removed. No dependencies were added.
- **Checks:** lint, typecheck and build (231 pages) passed. 47 tests passed; only the homepage test was rewritten, still checking the h1, board radios, sample labelling, lightbox focus and no reference-brand leakage.
- **Browser QA** (local production build): 56 screenshots in `qa/ui-replacement/after/` (home at 7 widths, plus discovery pages, search, 404 and placeholder at 375 and 1440, both themes), with reference fold comparisons in `qa/ui-replacement/compare/`; no overflow. The lightbox, carousel, header drawers, ⌘K, board persistence, the discovery journey, the phone menu and theme persistence were verified with real clicks and keys.
- **JS** (gzip, from the built HTML's script tags): Home 240.2 → 246.0 KB (+5.8); Boards, Hub, Directory and Subject +0.5 to +1.0 KB.
- **Known issues:** resolved by the refinements below (phone-menu check mark, 375px overflow, full-page blank band). The headline is owner-approved; the subtitle and Pro copy still need approval.
- **Not verified:** real screen readers, Safari/Firefox, physical touch devices, Lighthouse, slow networks.

## Phase 1A.2 — board and subject discovery (7 Dec 2026, `main` at `edf3732`)

Full notes: `git show edf3732:docs/STATUS.md`. What still holds (functionality unchanged by the UI replacement):
- **Routes:** static except `/search` (and the 1A.3 paper routes). Unknown slugs return 404 (`dynamicParams = false`).
  - `/boards`: the 8 candidate boards.
  - `/boards/[board]`: a hub with board-scoped search, a qualification list and a "Last viewed" badge.
  - `/boards/[board]/[qualification]`: a subject directory. Search covers name, code, alias and short forms, and Enter opens the best match. Group chips show at 9 or more subjects; `?q=&group=` is kept in the URL.
  - `/boards/[board]/[qualification]/[subject]`: board-specific facts and only the applicable resource categories (to `/preview/*`).
  - `/search`: type filters with counts, an "Only {board}" scope, and empty states.
  - A custom 404 and an error boundary.
- **Fixtures:** 8 boards, 21 qualifications and 195 subjects, all labelled sample data.
- **Board terms** come from `data/curriculum.ts`, never hardcoded to CAIE.
- **Board context:** on `/boards/*` the URL decides the board (server-rendered); storage remembers the last board and qualifications, and switching board keeps the qualification when offered.
- **Search:** one shared index. An exact code ranks first (0610, 9709, 4BI1, 8461). ⌘K has "See all results" → `/search`.
- **Decisions (prototype):** no specimen papers, and no route-level loading UI. Loading and error states can be previewed in dev ("Preview states").
- **Preview:** `pnpm install`, `pnpm dev` (or `pnpm build && pnpm start`), then http://localhost:3000.

## Earlier verification (7 Dec 2026, rejected UI v1)

Full text: archive snapshot `snapshot/docs/STATUS.md` and git `edf3732`. Kept behaviour:
- **Hero search:** the combobox (`hero-search-and-cart.test.tsx`).
- **Search dialog:** the single ⌘K dialog (`search-shortcut.test.tsx`).
- **Pickers:** the shared `useRadioGroup` (`radio-groups.test.tsx`).
- **Site-wide rules:** `noindex`, and reviewer-only controls outside production.
- **Lighthouse:** 100 for Accessibility, Best Practices and SEO on the old design only.

## Open blockers / decisions

Launch boards and content rights; the real board, qualification and subject catalogue (the fixtures are illustrative); legacy migration (accounts, orders, pre-orders, wallet, SEO redirects); Pro durations/pricing/inclusions; chat purpose/provider/minor safeguards; legal entity, policies and support contact; ad policy for free tier; owner approval of the neutral homepage and Pro copy; paper URL shape (nested under the subject for now), real paper rights and storage, which documents may be downloaded, and where annotations are kept beyond the tab. From 1A.4: which pack types exist and how they are split, their prices, formats and delivery; whether Pro includes packs; real syllabus documents, notes, topic lists and timetables; and how sign-in works. From 1A.5: which courses exist and who teaches them; course prices, access, enrolment and whether Pro includes courses; real lesson media, hosting and signed delivery; course and player URL shapes (`/courses/[slug]` and the prototype route are reversible); licensed course art; the accent (blue site, red logo) still awaits final sign-off.

Design-asset pack, open with the owner:
- The headline "Your exams. Your preparation." comes from the concepts and is not yet approved as final copy.
- The pack's `brand/papacambridge-original.png` is not the approved logo: same shape, but 5,711 pixels differ in colour. Keep `apps/web/public/brand/papacambridge-logo.png`.
- The AI-generated concept art was removed with the rejected UI. The replacement uses synthetic HTML sample previews; real product screenshots or licensed art are needed before launch.
- The concepts' wording for Pro inclusions, coverage, durations, lesson counts and social links is not used. `pnpm-workspace.yaml` contains a pnpm-added `minimumReleaseAgeExclude` entry for `@fontsource-variable/plus-jakarta-sans@5.3.1` (published 2026-12-06 13:29 UTC); drop it once that version clears pnpm's release-age window. A production fixture guard, CI and browser E2E/visual/a11y automation are Phase 2 items (DEVELOPMENT_PLAN).

## Releases and rollback

None. Keep only five latest actual releases here (date, environment, version/SHA, rollout, verification, rollback reference); never invent release records.
