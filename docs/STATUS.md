# Project status — single source of truth

**Current stage:** **Phase 1A.6 (Pro access and the study assistant) was visually approved by the owner and committed and pushed to `main` on 8 Dec 2026 with owner authorization (below).** Phases 1A.4 and 1A.5 were visually approved by the owner on 8 Dec 2026 and are committed and pushed to `main` with owner authorization (`f8fae49`, `81c4068`). Phase 1A.3 (past papers and reader, with the brand logo, font and book-illustration changes) is on `main` and still awaits owner visual approval, as does the homepage. The UI replacement through 1A.2 (`a858715`) and the homepage refinements and course cards (`34cc73e`) are on `main`; earlier phases are at `028f8a6` (1A.1) and `edf3732` (1A.2). The owner rejected the previous UI on 8 Dec 2026 and made the Tickring landing page the visual template (UI_GUIDELINES). Approved sequence: public website UI/UX → approval → learner UI/UX → approval → admin UI → production engineering (see DEVELOPMENT_PLAN). No backend, auth, database, payments, AI, hosting or deployment exist.

| Workstream | State | Next action |
|---|---|---|
| Product direction | Confirmed; details open | See PRODUCT; open decisions in `docs/PHASE_0_DISCOVERY_PLAN.md` §7 |
| Reference audit | Phase 0 complete 7 Dec 2026 (public pages only) | Authorized Papafy Pro / `premium.papacambridge.com` walkthrough if owner provides access |
| Brand | Approved 7 Dec 2026: official supplied logo, red `#C41419`, navy `#14114D`, green `#005728`, `#FFFFFF` / `#000000`. Site accent: the reference's blue (owner, 8 Dec 2026); the logo keeps its red | Owner review of refined homepage & white dark-mode logo |
| UI guidelines | v1.3 (8 Dec 2026): reference landing page is the visual template, with the refinements, reader, courses, Pro and study assistant rules; tokens in `packages/theme/src/tokens.css` | Owner approval of the homepage and 1A.3 |
| Frontend workspace | `apps/web`, `packages/theme`, `packages/ui` (pnpm 11.25.0, Node 26); `pdfjs-dist` added for 1A.3; no dependency added since | Owner review of 1A.3 |
| UI replacement (through 1A.2) | Rebuilt on the reference design (`a858715`), then refined 8 Dec 2026 (on `main`): asset-pack artwork, course row and course cards, blank-space and header fixes | Owner visual approval (homepage pending) |
| Phase 1A.6 (Pro access & study assistant) | Built, visually approved by the owner, and committed and pushed to `main` 8 Dec 2026 (below) | None; 1A.7 not started |
| Phase 1A.5 (courses & video learning) | Built, visually approved by the owner, and committed and pushed to `main` 8 Dec 2026 (below) | None |
| Phase 1A.4 (study library, packs, Pro, sign-in) | Built, visually approved by the owner, and committed and pushed to `main` 8 Dec 2026 (below). The owner started it before approving the UI replacement and 1A.3; that is not approval of either | None |
| Phase 1A.3 (past papers & reader) | Committed and pushed to `main` 8 Dec 2026 (below) | Owner visual approval (still pending) |
| Phase 1A.2 (board & subject discovery) | Functionality unchanged; presentation replaced 8 Dec 2026 | Covered by the replacement approval |
| Rejected UI v1 (Phase 1A.1 + 1A.2 design, design-asset Phase A, concept art) | Rejected by the owner 8 Dec 2026; archived locally (below) | None. Its layout directions (design-asset Phases B and C) are superseded; the pack's brand assets and artwork stay in use (owner, 8 Dec 2026) |
| Production release | None | No deployment or migration |

## Phase 1A.6 — Pro access and the study assistant (8 Dec 2026, on `main`)

Owner brief "Phase 1A.6", relayed by the coordinating session. Frontend only, synthetic and labelled: no payment, taxes, entitlement checks, AI provider or stored conversations. **Owner visual approval: 8 Dec 2026** (1A.6 only; the open decisions below stay open). Committed and pushed to `main` the same day with owner authorization. The student dashboard (1B) and 1A.7 were not started. UI rules: UI_GUIDELINES §9.
- **`/pro`** (static, adapted from the reference pricing page; `components/pro/`, `pro.css`, `data/pro.ts`): hero "Pro for a fixed period. Never a subscription.", three sample durations (1, 3 and 12 months, configured in `DURATIONS`; "Price not set", one-time, never renews), benefit explorer, a Free/Pro comparison from one `COMPARISON` config (proposed rules labelled; nothing open today is restricted; cards on phones), "How Pro access works", FAQ and a closing CTA. No prices, stats, testimonials or countdowns.
- **Interactions:** the duration is kept in `?duration=` (unknown values ignored). The CTA opens "Review your Pro access", a prototype summary: starts when payment is confirmed (proposed), sample end date, "Never automatic", payment disabled with its reason, no form fields and no success state. Feature dialogs explain each row. `?from=` (`safeReturnPath`: this site's study paths only) adds "Back to your paper/course/study packs".
- **`/prototype/pro-access`** (noindex): Free, Active, Ending soon and Expired from fixed sample dates (`SAMPLE_TODAY` 8 Dec 2026, never the device clock), state in the URL; status card, compact status line, extend or buy again dialog ("Would end … · proposed rule") and display-only locks with an info dialog.
- **Study assistant** (`components/workspace/assistant/`): opened only by its reader button. Docked at 380px while the document keeps ≥520px (≥812px in split view), otherwise a non-modal overlay; on phones (≤720px) a full-screen dialog with Back to paper, its scroll kept, safe area and keyboard inset handled. Context line, suggested questions, a labelled sample conversation, New conversation, loading, error and Retry. Replies are prewritten and labelled "Sample reply · Written in advance, not AI"; nothing is sent anywhere (no `fetch`, tested); conversations stay in memory per paper until reload. Works with split view, full screen (dialogs open in the full-screen element), Annotate, light or dark pages and Ctrl/⌘+F (the browser's own find while the phone dialog is open). Lazy chunk (5.5 KB gzip) with a skeleton and a load error with Retry. Dev-only "Preview states" (slow, failed reply) are behind `SHOW_PROTOTYPE_QA_CONTROLS`.
- **Links:** header and footer Pro, the homepage Pro band, a "Study assistant" sample preview, a pack's "With Pro" (`/pro?from=…#compare`) and the assistant's About (`/pro?from=<paper>#plans`).
- **Shared code:** `packages/ui` `ModalDialog` gains `initialFocus`/`finalFocus`; `routes.ts` gains `proAccess`; dialog and `.facts` link styles in `site.css`. Tokens only: no hex in `pro.css` or `workspace.css` (tested).
- **Checks (rerun at the end):** lint, typecheck and build (293 pages) pass; 280 tests in 24 files (new: `pro-access`, `study-assistant`; the Pro test now allows labelled sample durations and still forbids money and buy buttons; none weakened). No dependency changes; no reference names in `.next`. JS gzip: /pro 253.2 KB, pro-access 250.9, pack page 245.1, reader 282.3 (274.6 at 1A.3); the summary and feature dialogs load on demand (1.4 and 1.9 KB).
- **QA:** 79 screenshots in `qa/phase-1a6/` (untracked): /pro, access states and the reader with the assistant at 320/375/390/768/1024/1280/1440 in both themes, plus dialogs at 375 and 1440, split (overlay and dock), Annotate, dark pages, full screen, closed, slow and failed replies. No horizontal overflow. Measured modes: dialog on phones; overlay at 768 and in split view with the index open; dock from 1024 (document 644px at 1024, 620 at 1280 with the index, 780 at 1440; split dock 524px per pane). In the browser: the page stays in place when the panel docks; Escape in find or the About dialog leaves the panel open; focus returns to the button; the assistant makes no requests; production keyboard checks of /pro and the reader pass.
- **Finding (not changed):** Turbopack does not fold `SHOW_PROTOTYPE_QA_CONTROLS` imported from `lib/prototype-qa.ts`, so dev-only labels ship in production chunks but never render (the reader's older Preview states too). `apps/web/AGENTS.md` says production builds drop them; that is inaccurate. Fix with the Phase 2 fixture guard.
- **Not verified:** Safari/iOS (on-screen keyboard, `visualViewport`), Firefox, real phones, screen readers, 200% zoom, real full screen (headless Chrome refuses it).

## Phase 1A.5 — courses and video learning (8 Dec 2026, `main` at `81c4068`)

Full notes: `git show 81c4068:docs/STATUS.md`. Owner brief "Phase 1A.5"; frontend only: 12 synthetic courses and three locally generated clips (no downloads). **Owner visual approval: 8 Dec 2026** (1A.5 only); committed and pushed with owner authorization.
- **Routes:** `/courses` (search, category pills with counts, Board → Qualification → Subject → code filters, all in the URL; loading, error and empty states; "Show only X courses" is offered, never applied unasked); `/courses/[course]` (12 static pages: a preview dialog that plays only after a click, expandable curriculum, display-only locks, Get access disabled with the reason, related courses); `/prototype/course-player/[course]?lesson=` (noindex; Overview, Notes, Resources and Transcript tabs; progress, resume points and notes in the tab, `pc_course_proto_v1:<slug>`). Header, footer, homepage, search, hubs, directories and subject pages link to courses; old placeholder course URLs redirect (`lib/preview-redirects.ts`).
- **Data:** `data/course-list.ts` (light, client) and `data/courses.ts` (curricula, server only). Lesson titles, counts and durations are labelled samples; no instructors, ratings, prices, enrolment or learner counts. Clips: `public/samples/video/` from `scripts/generate-sample-videos.swift`.
- **Security honesty:** the prototype opens every lesson; its locks protect nothing. Real lessons need server entitlement checks and short-lived signed media (BLUEPRINT); no private lesson URL is in any fixture.
- **Fixed during QA:** cached clips skipped play, resume and captions (the metadata event is replayed); keyboard focus was lost on lesson start and Previous/Next at the ends; 1px overflow at 320px; the clip clock sat under the controls; the big Play button covered captions; the resume notice now leaves after 8 s unless focused; category pills read "Crash Courses, 6".
- **Checks:** lint, typecheck, build (292 pages); 246 tests in 22 files; no dependency changes; no reference names in `.next`. JS gzip: Home 255.2 KB (254.0 at 1A.4), course page 246.5 KB; the player loads on Play. **QA:** 62 screenshots in `qa/phase-1a5/` at 320–1440px in both themes, no overflow (the dark workspace shots show a "Resume from" state left by an earlier shot). Not checked: Safari, real devices, screen readers.

## Phase 1A.4 — study library, study packs, Pro and sign-in (8 Dec 2026, `main` at `f8fae49`)

Full notes: `git show f8fae49:docs/STATUS.md`. **Owner visual approval: 8 Dec 2026** (1A.4 only; the UI replacement and 1A.3 approvals are separate). Courses moved to 1A.5; the Pro chat mockup was left out (1A.6 adds the study assistant).
- **Routes:** subject `topical-papers[/topic]`, `revision-notes[/topic]` and `syllabus` (topic filters in the URL; the reader's Back returns to the topic); board `resources`, `syllabuses`, `revision-notes`, `topical-papers` (static) and `timetables`; `/products` (URL filters), `/products/[slug]`, `/cart`, `/pro` (rebuilt in 1A.6) and `/sign-in`. Old `/preview/…` URLs redirect; legal and support stay placeholders.
- **Sample data:** `data/topics.ts`; `data/timetables.ts` (made-up 2026 dates, already passed; CAIE zones; no durations); `data/products.ts` (258 packs; price, format and delivery `null`).
- **Honesty:** unknowns read "Not set" or "Not decided"; checkout is disabled with the reason; the cart is tab-only (`pc_cart_v1`); sign-in has no fields.
- **Fixes:** a `/pro` 500 (a server page read a client module); disabled `.btn` uses `--disabled-*`; focus stays in the cart after removing a line; `.pp__groups` is `minmax(0, 1fr)` (skipped `content-visibility` groups had widened timetables to 656px on phones); lists renamed `.olist` (Tailwind's `.outline` drew a border).
- **Checks:** lint, typecheck, build (267 pages); 204 tests in 20 files; no reference names in `.next`; JS gzip Home 254.0 KB (253.2 at 1A.3), new pages 241.9–243.2 KB. **QA:** 15 pages at 320–1440px in both themes, `qa/phase-1a4/`, no overflow; keyboard checks of filters, Add to cart, the drawer and cart removal. Not checked: Safari, real devices, screen readers.

## Phase 1A.3 — past papers and reader workspace (8 Dec 2026, on `main`)

Full notes: `git show 81c4068:docs/STATUS.md`. Owner brief "Phase 1A.3": built while the homepage approval is pending; on `main` with owner authorization; **owner visual approval still pending**. Reader rules: UI_GUIDELINES §9.
- **Routes** (dynamic; unknown slugs 404): `…/[subject]/past-papers` (filters `year`, `session`, `paper`, `variant`, `tier`, `doc`, `q` in the URL, replaced in place) and `…/past-papers/[item]` (a paper `2025-mj-42` or a series document `2025-mj-gt`/`2025-mj-er`; `?doc=`, `?view=split`, `?side=`; no site header or footer, `SiteChrome`). **Route decision (reversible):** nested under the subject instead of Phase 0's flat `/papers/[slug]`; the owner may change it before production URLs exist.
- **Data** (`data/past-papers.ts`): generated from per-board rules, never a CAIE template: 19 qualification plans across 8 boards (session names and codes, component term, CAIE-only variants, tiers, inserts, examiner reports per paper or series, thresholds, identifiers in each board's format such as `0580/42/M/J/25` and `8461/1H/Jun/25`). 179 of 195 sample subjects, 6,446 sample papers 2022–2026, none after Sept 2026, some mark schemes missing on purpose; all labelled samples.
- **Sample PDFs:** 9 synthetic files (1.0 MB) in `public/samples/papers/` from `scripts/generate-sample-pdfs.mjs` (Chrome print); every page says "Synthetic sample · Not an examination paper"; no board named; nothing downloaded.
- **Search:** ⌘K and `/search` send a pasted identifier (`0580/42/M/J/25`, `9709_w25_qp_12`, `8461/1H/Jun/25`) straight to the paper; `0580 m/j 2025` opens the filtered listing.
- **Reader:** pdf.js canvas and text layer (no iframe); only pages near the view are drawn (pixel ratio ≤2, ≤16 MP per canvas, off-screen bitmaps freed); Fit width by default (owner), Fit page, 50–400%, Ctrl/⌘ + wheel and pinch; find, full screen, Dim pages, local-sample download; the series index (owner request, from screenshots of a third-party reader); split view with independent panes (up to 3 documents kept per pane), offered only for two available documents (`?view=split` otherwise falls back). Pages follow the theme unless More options → Pages chooses (owner).
- **Annotations (prototype default):** PDF points per page in `sessionStorage` (`pc_annotations_v1:<board>/<qualification>/<subject>/<item>/<doc>`), surviving refresh and Back in the tab; undo history in memory; the PDF is never modified. Saving to an account needs Phases 3–4.
- **Dependency:** `pdfjs-dist` 6.5.438 (Apache-2.0; Node ≥22.13; module worker under Turbopack), reader only (134 KB gzip plus a worker); `@napi-rs/canvas` is skipped (`ignoredOptionalDependencies`). `packages/ui` gained `@papacambridge/ui/menu`; `layout.tsx` wraps the chrome in `SiteChrome`.
- **Fixed on `main`** (after `8e9c4c1` and `736498c`): menus and dialogs open inside the full-screen element (`useOverlayContainer`); a pane stuck on "Loading … 100%"; split-view switches tore down the shared PDF.js worker; measured full or short pane names; phone toolbar previous/next; keyboard notes (Add note, arrows, Delete, Escape) and Highlight this match; note text ≥13px; find no longer reopens in the other pane.
- **Checks:** lint (0 warnings), typecheck, build (231 pages); 141 tests at the last fix. JS gzip: Home 253.2, Subject 241.6, Listing 245.3, Reader 274.6 KB plus pdf.js on demand (including the logo and font changes). **QA:** 88 screenshots in `qa/phase-1a3/` (+ `qa-report.json`) at 320–1440px in both themes plus states; no overflow, external requests or app errors; in-browser checks of drawing, notes, find, split, the phone dock and Back to the filtered listing.
- **Not verified:** Safari/iOS, Firefox, real phones and notches, on-screen keyboards, stylus and palm rejection, screen readers, 200% zoom, Lighthouse, slow networks, large real PDFs.
- **Open:** freehand pen, highlighter and eraser need a pointer (keyboard routes: notes, Highlight this match, Undo, Clear); Fit width makes pages very large on wide single panes (334% at 2300px), so the owner may want a cap; no AI, grading, calculators or MCQ.

## Brand logo, font and book illustration (8 Dec 2026, on `main`)

Owner request. The book illustration was removed: the hero tile is the "Study resources" preview again, Mathematics 9709 uses the maths strip and the `studyBooks` art is gone (recoverable from git); with 3 strips for 7 courses a 4-card view shows one repeat. The official text logo (`BRAND_MANIFEST.wordmark`, 632×120 PNG, from `Papacambridge-logos/New Logo.png`) and the owner's white transparent logo for dark mode (`wordmarkDark`, 623×120 PNG) replace the typed name, with no plate; the 1180px header collapse still clears. Code, kbd and form controls use Plus Jakarta Sans. The accent is the reference's blue (`#0070f3` light, `#38a3ff` dark with dark button text; first applied the wrong way round); the logo keeps its red, and navy stays in selected states and labels. Checks passed with 1A.3; screenshots in `qa/ui-refinements/no-books/` and `dark-logo/`.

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

Full notes: `git show a858715:docs/STATUS.md`.
- **Archive of the rejected UI:** `/Users/bullbillion/Desktop/Codes/papacambridge-archives/papacambridge-ui-v1-rejected/` (local only; no remote branch, tag or push): a git bundle of all refs (HEAD `edf3732`), the uncommitted patch, untracked files, a working-tree snapshot, 40 "before" screenshots, the before JS sizes and a SHA-256 manifest. Recovery tested 8 Dec 2026 (steps in its `README.md`); `git show edf3732:<path>` recovers any single file.
- **Reference:** Tickring landing page, worktree `tickring-worktrees/vonka-landingpage`, branch `tickring`, commit `34c241e`; only read (its git status stayed clean; the local screenshot server was stopped). Mapping: UI_GUIDELINES §8.
- **Isolation:** no reference backend, routes, copy, assets, legal text, analytics or identifiers; own storage keys (`pc_*`, no cookies); no reference names in `apps/web/src` (except the test's leakage regex), the built HTML or `.next/static`.
- **Checks and QA:** lint, typecheck, build (231 pages); 47 tests (only the homepage test rewritten, still checking the h1, board radios, sample labelling, lightbox focus and leakage); 56 screenshots in `qa/ui-replacement/after/` with reference comparisons in `qa/ui-replacement/compare/`, no overflow; real clicks and keys on the lightbox, carousel, drawers, ⌘K, board persistence, discovery, the phone menu and theme. JS gzip: Home 240.2 → 246.0 KB; discovery pages +0.5 to +1.0 KB. The headline is owner-approved; the subtitle and Pro copy still need approval. Not verified: screen readers, Safari/Firefox, touch devices, Lighthouse, slow networks.

## Phase 1A.2 — board and subject discovery (7 Dec 2026, `main` at `edf3732`)

Full notes: `git show edf3732:docs/STATUS.md`. What still holds (functionality unchanged by the UI replacement):
- **Routes:** static except `/search` (and the 1A.3 paper routes); unknown slugs 404 (`dynamicParams = false`). `/boards` (the 8 candidate boards); `/boards/[board]` (hub, board-scoped search, qualifications, "Last viewed"); `/boards/[board]/[qualification]` (subject directory: search over name, code, alias and short forms, Enter opens the best match, group chips at 9 or more subjects, `?q=&group=` in the URL); `/boards/[board]/[qualification]/[subject]` (board-specific facts, only the applicable resource categories); `/search` (type filters with counts, "Only {board}", empty states); a custom 404 and an error boundary.
- **Fixtures:** 8 boards, 21 qualifications and 195 subjects, labelled sample data; board terms come from `data/curriculum.ts`, never hardcoded to CAIE.
- **Board context:** on `/boards/*` the URL decides the board (server-rendered); storage remembers the last board and qualifications, and switching board keeps the qualification when offered.
- **Search:** one shared index; an exact code ranks first (0610, 9709, 4BI1, 8461); ⌘K has "See all results" → `/search`.
- **Decisions (prototype):** no specimen papers and no route-level loading UI; loading and error states can be previewed in dev ("Preview states").
- **Preview:** `pnpm install`, `pnpm dev` (or `pnpm build && pnpm start`), then http://localhost:3000.

## Earlier verification (7 Dec 2026, rejected UI v1)

Full text: archive snapshot `snapshot/docs/STATUS.md` and git `edf3732`. Kept behaviour:
- **Hero search:** the combobox (`hero-search-and-cart.test.tsx`).
- **Search dialog:** the single ⌘K dialog (`search-shortcut.test.tsx`).
- **Pickers:** the shared `useRadioGroup` (`radio-groups.test.tsx`).
- **Site-wide rules:** `noindex`, and reviewer-only controls outside production.
- **Lighthouse:** 100 for Accessibility, Best Practices and SEO on the old design only.

## Open blockers / decisions

- **Launch and content:** launch boards and content rights; the real board, qualification and subject catalogue (the fixtures are illustrative); legacy migration (accounts, orders, pre-orders, wallet, SEO redirects); legal entity, policies and support contact; ad policy for the free tier; owner approval of the homepage and Pro copy; the final accent (blue site, red logo).
- **Papers (1A.3):** paper URL shape (nested under the subject for now), real paper rights and storage, which documents may be downloaded, and where annotations are kept beyond the tab.
- **Library and packs (1A.4):** which pack types exist and how they are split, their prices, formats and delivery; real syllabus documents, notes, topic lists and timetables; how sign-in works.
- **Courses (1A.5):** which courses exist and who teaches them; course prices, access and enrolment; real lesson media, hosting and signed delivery; course and player URL shapes (`/courses/[slug]` and the prototype route are reversible); licensed course art.
- **Pro (1A.6):** durations and prices (1, 3 and 12 months are samples), currency and taxes; board coverage; entitlements (every "Proposed" cell in the comparison); whether Pro includes courses and packs; when access starts (proposed: when payment is confirmed); the extension rule (proposed: the new period starts after the current end); the ending-soon notice (proposed: 7 days); what happens on expiry (annotations, downloads, progress); refunds.
- **Study assistant (1A.6):** what it may do (explain, hint, mark), AI or human support, provider, limits and costs; minimum age and parental consent; privacy, retention and safeguarding for minors (no AI for minors without reviewed safeguards); whether and where conversations are kept.

Design-asset pack, open with the owner:
- The headline "Your exams. Your preparation." comes from the concepts and is not yet approved as final copy.
- The pack's `brand/papacambridge-original.png` is not the approved logo: same shape, but 5,711 pixels differ in colour. Keep `apps/web/public/brand/papacambridge-logo.png`.
- The AI-generated concept art was removed with the rejected UI. The replacement uses synthetic HTML sample previews; real product screenshots or licensed art are needed before launch.
- The concepts' wording for Pro inclusions, coverage, durations, lesson counts and social links is not used. `pnpm-workspace.yaml` contains a pnpm-added `minimumReleaseAgeExclude` entry for `@fontsource-variable/plus-jakarta-sans@5.3.1` (published 2026-12-06 13:29 UTC); drop it once that version clears pnpm's release-age window. A production fixture guard, CI and browser E2E/visual/a11y automation are Phase 2 items (DEVELOPMENT_PLAN).

## Releases and rollback

None. Keep only five latest actual releases here (date, environment, version/SHA, rollout, verification, rollback reference); never invent release records.
