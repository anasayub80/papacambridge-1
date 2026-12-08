# Phased development and QA

Status: owner priority updated 7 December 2026; UI replacement added 8 December 2026; Phase 1A.3 narrowed by the owner's brief on 8 December 2026. Do not treat this document as authorization to implement all phases. Obtain owner approval for each gate and external change. Each phase ends with a concise report and a review gate before starting the next. Use synthetic data in UI prototype and test environments.

## Approved delivery sequence

1. Complete public-facing website UI/UX (Phases 1A.1–1A.4). On 8 Dec 2026 the owner rejected the first design and ordered a full UI replacement through 1A.2 on the reference landing page (UI_GUIDELINES). Later that day the owner's "Phase 1A.3" brief narrowed 1A.3 to past papers and the reader workspace and said to build it while the homepage approval is still pending.
2. Obtain explicit owner approval for the public-facing website UI/UX.
3. Complete authenticated learner UI/UX (Phase 1B).
4. Obtain explicit owner approval for the authenticated learner UI/UX.
5. Design approved administration interfaces (Phase 1C).
6. Begin production engineering, backend services, data migration and release (Phases 2–9).

| Phase | Deliverables | Acceptance gate |
|---|---|---|
| 0 — Reference and legacy audit | Complete (see `docs/PHASE_0_DISCOVERY_PLAN.md`): 5-site desktop/mobile audit, legacy inventory/URLs, multi-board IA, access matrix, verified stack | Owner approved transition to public website UI/UX first |
| 1A.1 — Public website UI/UX foundation | Minimal pnpm + Next.js App Router workspace, approved PapaCambridge brand/theme tokens (`#C41419` / `#14114D` / `#005728`, pure-black dark & clean light), shared UI primitives, responsive public header, interactive multi-board selector, global synthetic search, complete homepage and public footer | Owner visual/UX approval at 320–1440px in light, dark and system themes; lint/typecheck/test/build passing |
| 1A.2 — Public board & subject discovery UI | Board list, board hubs (`/boards/[board]`), qualification subject directory, subject hubs listing only the applicable resource categories, full search results page and persistent board switching (synthetic fixtures). Past paper listings and resource pages moved to 1A.3. Board context comes from the URL so the server renders the chosen board (browser storage only remembers the last choice); server components by default, client islands only for interaction | Approve clean multi-board browsing and mobile-first discovery before paper reader; board deep links render the correct board with no post-load switch; homepage JS measured against the 1A.1 baseline in STATUS |
| 1A.R — UI replacement (through 1A.2) | Rejected UI archived outside the repo; header, homepage, footer and every 1A.1/1A.2 page and state rebuilt on the reference landing page's layout, components, motion and responsive behaviour with PapaCambridge brand, copy and data; reference-to-PapaCambridge component mapping; functionality and tests kept (47 baseline, none weakened); owner-requested refinements (8 Dec 2026): Design Assets artwork, horizontal course row, blank-space fix, selected-board and header overflow fixes | Side-by-side screenshots against the reference at 320/375/390/768/1024/1280/1440 in both themes; lint/typecheck/test/build; journey, keyboard and leakage checks; JS change measured. **Explicit owner visual approval (still pending)** |
| **Gate — UI replacement approval** | Owner review of the local preview and the QA evidence | **Still pending.** The owner's 1A.3 brief started 1A.3 before it; **mandatory before 1A.4**. The owner's 1A.4 brief (8 Dec 2026) started 1A.4 before this gate and before 1A.3 approval; that is not approval of either |
| 1A.3 — Past papers and reader workspace (scope per owner brief, 8 Dec 2026) | **Delivered 8 Dec 2026, committed to `main` (STATUS).** Board-specific yearly past-paper listing with URL-held filters, grouped QP/MS/Insert/examiner report/thresholds and identifier search; pdf.js reader (lazy, find, zoom, full screen); split view; touch-safe annotation prototype kept per tab; synthetic sample PDFs only | Owner visual approval of listing, reader, split and annotations at 320–1440px in both themes (`qa/phase-1a3/`); lint/typecheck/test/build passing; Safari, real devices and screen readers still to verify |
| 1A.4 — Remaining public UI (scope per owner brief, 8 Dec 2026) | **Built, visually approved by the owner, and committed to `main` 8 Dec 2026 (STATUS).** Topical papers, revision notes and syllabus pages per subject; board resources, syllabuses, notes, topical and timetable pages; sample product catalog, product page and tab-only cart with checkout disabled; fixed-period Pro page; honest sign-in entry. Courses (catalog, detail, demo modal, locked curriculum) moved to 1A.5; the optional Pro chat mockup is left out | Owner visual approval at 320–1440px in both themes (`qa/phase-1a4/`); lint/typecheck/test/build passing; no live payments, auth or AI |
| 1A.5 — Courses and video learning (scope per owner brief, 8 Dec 2026) | **Built, visually approved by the owner, and committed to `main` 8 Dec 2026 (STATUS).** Course catalog with URL-held search and filters; course detail with demo dialog, expandable curriculum, free previews and display-only locks; accessible native-video player; lesson-workspace prototype (`/prototype/course-player/…`) with tab-only progress, notes, resources and transcript; discovery links | Owner visual approval at 320–1440px in both themes (`qa/phase-1a5/`); lint/typecheck/test/build passing; no real lesson media, enrolment, payments or persistence |
| **Gate — Public website UI/UX approval** | Full responsive visual, accessibility and copy review across all public routes | **Mandatory owner sign-off before learner UI** |
| 1B — Authenticated learner UI/UX | Collapsible learner AppShell, learner home, library/owned products, entitled course player, Pro expiry banner, responsive contextual chat panel mock, orders and account settings (synthetic) | **Mandatory owner sign-off before admin UI or backend** |
| 1C — Approved administration UI/UX | Scoped staff/admin catalog, board taxonomy, resource/course publishing and order/entitlement support interfaces (only approved screens) | Owner sign-off on operational workflows and role scopes |
| 2 — Engineering foundation | Verified stable stack hardening, modular API/domain/contracts/DB workspace, CI, isolated config, import boundaries and local migrations; deployment-environment guard that refuses a production build while synthetic fixtures are bundled; browser E2E, visual and automated accessibility checks | Reproducible install/build/test; no secrets, import boundaries, local health checks; fixture guard proven in a production-configured build |
| 3 — Identity + board catalog | Secure unified account/session, board preferences, rights-aware catalog and scoped resource access; staff RBAC + MFA + audit | Board switching, filters/deep links, authorization, stale sessions, private data isolation |
| 4 — Paper learning slice | Authorized `pdfjs-dist` rendering (building on the 1A.3 prototype), rights-cleared documents, resource relationships, approved annotation/multi-view and save/resume (from per-tab storage to the account) | Large files, independent viewer failures, mobile touch, persistence and entitlement tests |
| 5 — Commerce and Pro | Approved product formats, orders, payment integration, fixed-duration non-renewing Pro grants and manual repurchase; legacy grant dry-run | Server clock expiry, no auto-renewal, webhook idempotency, refund policy, owned access continuity |
| 6 — Courses | Extensible categories, course versions, preview vs entitled signed video playback, lesson navigation and progress, staff publishing | Unauthorized direct playback denied, captions, progress persistence, slow/offline UX |
| 7 — Additional study tools and chat | Prioritized MCQ/flashcards and audited tools; contextual Pro chat backend only after scope/provider/safety/minor-privacy approval | Content fidelity, permissions, age safeguards, cost limits, abuse and failure tests |
| 8 — Web release and migration readiness | Full QA, WCAG 2.2 AA audit, SEO 301 redirect matrix, rights ledger, legacy account/grant reconciliation, backups, staging cutover and rollback | No P0/P1 blockers; owner explicitly approves web launch |
| 9 — Native clients | Later macOS/Windows and iOS/Android using shared contracts/domain/tokens; technology spike, store/privacy review, platform QA | Independent native release gates; no Flutter, no automatic deployment |

Do not start multiple phases together or bypass the public website approval gate. Phase 1 prototypes use a minimal local Next.js web workspace with synthetic fixtures; no production auth, DB, payments, external AI or native packaging until Phase 2+ approval.

## QA matrix (repeat for each affected phase)

| Area | Required coverage |
|---|---|
| Visual | Light/dark/system, 320–1440px, no overflow, shared design tokens, consistent nav/profile, all component states, screenshot comparison |
| Accessibility | Keyboard, focus, screen readers, contrast, reduced motion, text scaling, captions, math, correct form errors, timer accommodations |
| Functional | Happy path + empty/error/retry/offline; direct/deep links; refresh/back; slow API; duplicate action; correct session/role and no cross-user data |
| Learning | Versioned content, eligibility, progress persistence, assessment save/submit atomicity, result release, answer confidentiality, learner-friendly feedback |
| Security | Authorization/IDOR, CSRF/XSS/injection, input validation, session handling, rate limits, private files, secret scans, sanitized logs |
| Performance | Cold/warm shell, large course lists, route latency, slow widgets isolated, bundle sizes, request waterfalls, target device/network metrics |
| Reliability | Integration failure, retry/idempotency, concurrent writes, interrupted uploads, backup/restore, migration rollback strategy |
| Board/resource/course/Pro | Board context and deep links; document range loading and two-pane failures; annotation version/ownership; locked preview vs playback; expiry boundary, manual renewal only, webhook duplicates, legacy entitlement reconciliation; desktop/mobile chat panel; no data leak across users |
| Public content | No reference brand, fake claims, unapproved future features, internal details, placeholders, broken metadata or unlicensed media |

When asked for QA only, do not fix. Record ID, severity (P0 data loss/security or release-critical outage; P1 major flow; P2 degraded; P3 minor), affected role/page/device/theme, reproduction, expected vs actual, evidence, suspected cause labeled as such, and owner/next action. Use synthetic accounts; never attach private learner data. Mark untested surfaces explicitly. Do not use test pass counts as substitute for real flow verification.

## Release checklist

- Product/brand/legal/privacy decisions approved; features and policies match live behavior.
- Lint, typecheck, build, unit/integration/contract/E2E checks run and evidence recorded; manual visual/accessibility checks complete for changed areas.
- Staging or canary smoke checks on approved critical flows; no P0/P1 release blockers; any accepted residual issue explicitly recorded.
- Migration reviewed, backup/restore and rollback plan verified, environment differences checked, monitoring and alerts configured.
- Explicit owner approval obtained for promotion; release SHA/version and outcome recorded in STATUS. No automatic publish from agent completion.
