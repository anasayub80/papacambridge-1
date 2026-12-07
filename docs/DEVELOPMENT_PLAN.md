# Phased development and QA

Status: proposed sequence. Do not treat this document as authorization to implement all phases. Obtain owner approval for product scope and external changes. Each phase ends with a concise report and a review gate before starting the next. Use synthetic data in prototype/test environments.

| Phase | Deliverables | Acceptance gate |
|---|---|---|
| 0 — Discovery | Audience, learning journey, role matrix, MVP/non-goals, identity direction, privacy/hosting constraints | Owner approves PRODUCT decisions; no assumptions treated as requirements |
| 1 — UI/UX only | Theme tokens, component library, responsive prototype of approved public, learner and applicable educator/admin screens | Review both themes, all interaction states, mobile/desktop, accessibility; no real auth, payments or deployment |
| 2 — Engineering foundation | Approved stack, workspace layout, actual README/scripts, CI, isolated dev/staging config, API validation, migrations | Reproducible install/build/test; no secrets, import boundaries, local health checks |
| 3 — Identity + authorization | Session lifecycle, roles, scoped authorization, account settings, recovery, rate limits | Valid/invalid login, expired session, outage vs logout, unauthorized object/role tests, staff MFA if applicable |
| 4 — First learning slice | Catalog entitlement, lesson content, persisted progress, resume, accessible practice | End-to-end real local/staging flow; refresh and concurrent-tab consistency; no unreleased content |
| 5 — Additional approved modules | Assessment/authoring/organization features in separately reviewed increments | Server-enforced scoring and release policy, content versions, scoped permissions, export and audit tests |
| 6 — Optional integrations | AI, billing, native/offline, notifications only if separately approved | Provider failure, consent/privacy, abuse, cost, retries and feature-flag gates verified |
| 7 — Release readiness | Cross-surface QA, performance, security, accessibility, disaster recovery, content/legal review | All critical issues resolved or explicitly blocked; tested rollback; explicit release approval |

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
| Public content | No reference brand, fake claims, unapproved future features, internal details, placeholders, broken metadata or unlicensed media |

When asked for QA only, do not fix. Record ID, severity (P0 data loss/security or release-critical outage; P1 major flow; P2 degraded; P3 minor), affected role/page/device/theme, reproduction, expected vs actual, evidence, suspected cause labeled as such, and owner/next action. Use synthetic accounts; never attach private learner data. Mark untested surfaces explicitly. Do not use test pass counts as substitute for real flow verification.

## Release checklist

- Product/brand/legal/privacy decisions approved; features and policies match live behavior.
- Lint, typecheck, build, unit/integration/contract/E2E checks run and evidence recorded; manual visual/accessibility checks complete for changed areas.
- Staging or canary smoke checks on approved critical flows; no P0/P1 release blockers; any accepted residual issue explicitly recorded.
- Migration reviewed, backup/restore and rollback plan verified, environment differences checked, monitoring and alerts configured.
- Explicit owner approval obtained for promotion; release SHA/version and outcome recorded in STATUS. No automatic publish from agent completion.
