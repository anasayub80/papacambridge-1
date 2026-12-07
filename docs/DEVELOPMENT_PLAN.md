# Phased development and QA

Status: proposed sequence. Do not treat this document as authorization to implement all phases. Obtain owner approval for product scope and external changes. Each phase ends with a concise report and a review gate before starting the next. Use synthetic data in prototype/test environments.

| Phase | Deliverables | Acceptance gate |
|---|---|---|
| 0 — Reference and legacy audit | Public and authorized private reference flows, actual legacy resource/product/URL inventory, board taxonomy, launch scope, role/access matrix, brand and privacy decisions; sitemap and prioritized journeys | Owner reviews gaps, candidate launch boards and first UI slice; no production build or service provisioning |
| 1A — Design system and navigation | Synthetic responsive Next.js prototype, shared theme/tokens, app shell, board selection/switching, learner home, public navigation and component states | Approve both themes at mobile/tablet/desktop, original brand direction, accessible navigation and performance |
| 1B — Resources and paper UX | Board/qualification/subject listing, filters/search, product/resource detail, paper viewer mock, annotation and multi-view prototypes | Approve simple discovery and reader workflows; mobile single-pane alternative; no live content or entitlement |
| 1C — Commerce, course and Pro UX | Product/cart/account, course demo/detail/locked curriculum/player, fixed-duration Pro/expiry and responsive chat UI, synthetic fixtures | Owner approves end-to-end UI and states; no payments, AI or real learner data |
| 2 — Engineering foundation | Verify latest supported stable stack; modular workspace, README/scripts, CI, isolated config, typed boundaries, local migrations | Reproducible install/build/test; no secrets, import boundaries, local health checks |
| 3 — Identity + board catalog | Secure account/session, board preferences, rights-aware catalog and scoped resource access; staff permissions as needed | Board switching, filters/deep links, authorization, stale sessions, private data isolation |
| 4 — Paper learning slice | Authorized PDF rendering, resource relationships, approved annotation/multi-view and save/resume | Large files, independent viewer failures, mobile touch, persistence and entitlement tests |
| 5 — Commerce and Pro | Approved product formats, orders, payment integration, fixed-duration grants and manual repurchase; migrate legacy grants only after approved dry-run | Server clock expiry, no auto-renewal, payment webhook idempotency, refund policy, owned access continuity |
| 6 — Courses | Category management, course versions, preview vs entitled video, lesson navigation and progress, staff publishing | Unauthorized direct playback denied, captions, progress persistence, slow/offline UX |
| 7 — Additional study tools and chat | Prioritized MCQ/flashcards and other audited tools; contextual Pro chat backend only after scope/provider/safety approval | Content fidelity, permissions, age safeguards, cost limits, abuse and failure tests |
| 8 — Web release and migration readiness | Full QA, accessibility, SEO redirects, rights, legacy inventory/grants reconciliation, backups, staging cutover and rollback | No P0/P1 blockers; owner explicitly approves web launch |
| 9 — Native clients | Later macOS/Windows and iOS/Android using shared contracts/tokens; technology spike, store/privacy review, platform QA | Independent native release gates; no Flutter, no automatic deployment |

Do not start all phases together. Claude Code starts with Phase 0, then Phase 1A after owner review; use one narrow prompt per phase. Phase 1 prototypes may use a minimal local web scaffold; no production auth, DB, payments, external AI or native packaging until approved.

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
