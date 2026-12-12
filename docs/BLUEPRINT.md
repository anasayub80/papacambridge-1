# Technical blueprint — proposed architecture

Status: greenfield architecture recommendation, not implemented. Owner requires latest stable, fast technology and excludes Flutter. Next.js web-first is the recommended baseline pending compatibility review. Validate stack, data residency, tenancy and scale with the owner before binding infrastructure. Avoid coupling to any existing product's production account, database or secrets.

## 1. Architecture principles and topology

Start with a modular monolith and shared packages. Separate UI, business rules, persistence and provider integrations; use typed contracts. Scale out only for a measured need. Keep a single identity source and one authoritative learning data store. Prefer independently loadable UI sections and minimal network waterfalls. Use private service credentials only server-side.

```text
Browser / later desktop and mobile apps
      | HTTPS
      v
Public site + authenticated web shell (shared UI/theme)
      | same-origin API or reviewed gateway
      v
Application API / modular domain services
  identity | boards/catalog | resources | orders/entitlements | courses | learning | chat | admin
      |                 |                        |
Relational DB       private object storage    optional queue/jobs
      |                 |                        |
      +----- audited access, metrics, alerts -----+
                     |
       approved external integrations (optional)
```

Recommended web stack: latest supported stable Next.js App Router + compatible React/TypeScript, supported Node.js LTS, one package manager/lockfile (pnpm proposed), centralized theme and accessible shared React UI. Verify official support policy, registry versions, security patches and compatibility at bootstrap; pin exact versions in lockfile, no canary or prerelease in production. Turbopack where stable; server components by default and client components only for interaction. Do not promise blanket 8x speed: measure real user navigation, PDF rendering, cold starts and Web Vitals. A modular monolith with Next route handlers for initial API is proposed; separate Hono or other API only if measured requirements justify it. PostgreSQL, private object storage/CDN and managed identity are recommendations pending hosting, rights, residency and cost approval; no vendor provisioned. React Native/Expo for iOS/Android and Tauri or Electron for macOS/Windows are later evaluation candidates; Flutter excluded. Shared contracts/domain/tokens, platform-specific UI where needed; do not assume a server-rendered Next app can be bundled unchanged as a native app.

## 2. Proposed repository layout

```text
edtech/
├── AGENTS.md                   # root agent policy + progressive doc router
├── CLAUDE.md / GEMINI.md        # thin agent entrypoints
├── README.md                   # actual setup and commands
├── .github/                    # CI, review templates, Copilot pointer
├── docs/
│   ├── UI_GUIDELINES.md         # single design/copy source
│   ├── PRODUCT.md               # product decisions and scope
│   ├── BLUEPRINT.md             # contracts and system design
│   ├── DEVELOPMENT_PLAN.md      # phased acceptance and QA
│   └── STATUS.md                # current factual state
├── apps/
│   ├── web/                    # public site + learner routes initially
│   │   ├── AGENTS.md           # local commands, routes, boundaries
│   │   └── src/                # routes, feature modules, app composition
│   ├── api/                    # HTTP transport, domain composition
│   │   ├── AGENTS.md
│   │   └── src/                # modules, middleware, adapters
│   ├── educator/               # only if separately approved/deployed
│   └── admin/                  # only if separately approved/deployed
├── packages/
│   ├── theme/                  # tokens, brand manifest, motion, theme boot
│   ├── ui/                     # accessible cross-app primitives
│   ├── contracts/              # validation schemas, DTOs, API errors
│   ├── domain/                 # pure learning rules (no HTTP/UI dependencies)
│   ├── db/                     # migrations, repositories, synthetic fixtures
│   └── config/                 # shared lint/type/build config
├── infra/                      # environment declarations, deploy/restore docs
├── tests/                      # cross-surface E2E, fixtures, visual baselines
└── scripts/                    # repeatable dev/QA/release commands
```

Create only directories needed by the first phase. A monorepo package import is preferable to byte-for-byte copies of theme/UI files. App → domain/contracts/UI; API → domain/contracts/DB; DB adapters implement interfaces; domain never imports React, routing, vendor SDK or storage. Browser never imports DB, private config or admin internals. Use lint boundary checks. Root docs remain in the new repo only; local agents explain real paths/commands. If independent repos later become necessary, version shared packages and maintain explicit compatibility contracts.

## 3. Board, resource, commerce and learning domains (proposed)

- Board → qualification → syllabus/subject → topic where applicable; stable identifiers, versions and aliases. Papers carry board/subject, year, session, component/variant, document kind, source/right status and related document links. Avoid CAIE-specific assumptions in generic schema. Board context saved per learner; authorization independently checked.
- Syllabus topics (1B.2 prototype: `data/syllabus.ts` server-side, `data/topic-resources.ts` client-safe): one `SyllabusVersion` per subject (id, label, source, `official`, board, `validFrom` session) with ordered topics and subtopics under stable ids (`family.topic`, `family.topic.subtopic`). Every resource (notes, videos, topical papers and questions, mark schemes, worked answers, flashcards, crash-course lessons, MCQ practice), progress and the AI context refer to a topic by id (`TopicRef`), never their own tree. Board versions plug in per subject and keep ids of carried-over topics. Prototype trees are synthetic, `official: false`; only the sample student's topic pages are prerendered.
- Resource catalog supports existing product formats, free/paid access and published versions; separate Product/Offer/Order/OrderItem/PaymentEvent/Entitlement from content. Pro is sold as configured exam-session packages (1B.2 prototype: `data/pro-sessions.ts`): id (never reused), name, session and year, inclusive sales window, access end as an ISO calendar day, optional price and currency, features, coverage, status; validated strictly (real days only, never 31 June; invalid or duplicate packages fail closed). A grant records package, purchase day, status, scope and source order; its end always comes from the package, never from the purchase date or added months, with no proration. The final day is included; the cut-off time zone is configuration awaiting approval; checks use the server clock (the prototype a fixed sample today). Carts and orders carry the package id; a line without one, or for a package no longer on sale, is never converted and must be reselected. Validate active entitlement on server per resource/tool. No recurring charge or auto-renewal. Define overlap, upgrade, early repurchase, stacking, refund and revocation policies before live billing. Idempotent verified payment webhooks and atomic grant changes. Never grant access from browser success alone.
- Courses support category, course/version, sections, ordered lessons, public demo asset, private lesson assets, enrollment/access and progress. Public DTO contains metadata and explicitly public previews only; signed video playback after entitlement checks; evaluate adaptive streaming and captions. No full lesson URLs in locked payloads. The 1A.5 lesson-workspace prototype opens every lesson, plays public synthetic clips and keeps progress in `sessionStorage`; production replaces this with entitlement checks, short-lived signed media and server progress (`PUT /lessons/:id/progress`).
- MCQ (1B.3 prototype, `data/mcq/`, `lib/mcq/`): question content (stem, options, topic ids, source page) is separate from keys and explanations, which only `marking-adapter.ts` returns and the client loads lazily for practice or after submit, never during an exam (a seam, not protection: the synthetic generator chunk can derive them). Attempts snapshot question ids and content version; a submitted attempt and its result are immutable; mistakes and history derive from attempts. Production: content and keys from the API, server-side marking (`POST /mcq/attempts/:id/submit`, idempotent), attempts scoped to the owner.
- Topic learning (1B.4 prototype, `data/learning/`, `lib/learning/`): notes, written questions, mark schemes and flashcard decks are typed content (no HTML) tied to syllabus topic and subtopic ids and a content version. Question payloads carry no marking data; mark schemes are a separate module the client loads only when the student reviews an answer or asks for a hint (a seam, not protection). Records (`records.ts`: note progress, practice sessions with answers, self-awarded marks and history, flashcard ratings and the round in progress) are keyed by owner, item id and version, so one store feeds Home, Library and the workspaces; tab-only in the prototype. Study screens (`app/learn/(study)/…/practice`, `…/flashcards`) are a route group outside the portal shell. Production: schemes served only to entitled students after an answer is saved, Pro enforced on the server, records owned per learner, self-marks stored as the student's own and never shown as examiner marks.
- My Library (1B.5 prototype, `lib/library/`, `data/library-catalog.ts`, `components/my-library/`): a read-only presentation model. The server builds a plain-data catalog (products, courses, subjects, topics) and passes it to the page; the client joins it with the existing tab stores (saved items, course progress, MCQ attempts, topic-learning records) into typed `LibraryEntry` rows (type, context ids, access source and status, one action, activity time). No new store: the page only removes or restores saved items. Ownership comes from labelled sample fixtures (`data/library-fixtures.ts`); a course's `pro-included` source is an unused seam until Pro's course coverage is decided. Course progress is keyed per owner (`pc_course_proto_v1:<slug>` for guests, `…@<owner>` for accounts). The page loads no PDFs, video or question bank. Production: an owner-scoped `GET /me/library` built from orders, entitlements and server progress, with saved items and history kept in the account.
- Video learning (1B.6 prototype, `data/video/`, `lib/video/`, `components/video-learning/`, `components/workspace/solution/`): one `VideoResource` (id, version, kind: paper solution, question explanation or topic revision; board context; media; chapters with start times and optional question, topic, subtopic and note-section ids; availability; access routes: a Pro feature and/or a course lesson; related decks and questions) that every surface reads. Questions map to videos by stable question ids only; `validate.ts` checks ids, chapter order and that chapters end within the real media length (test reads the MP4 header). `videoAccess` decides open, locked (guest, free, ended Pro, course not bought) or unavailable; a bought course opens its lessons without Pro and keeps them after Pro ends. Progress (`pc_video_progress_v1`, tab only) is one record per owner, video and version: resume position, watched ranges measured from continuous playback (seeks never count), chapters watched, complete at 90%. Pages carry metadata only; the player and media load on Play. Production: entitlement checks and short-lived signed media on the server, server-side progress (`PUT /videos/:id/progress`), and the same access rule for every surface.
- Study assistant (1B.7 prototype, `lib/assistant/`, `components/workspace/assistant/`; approved 10 Dec 2026): each surface builds a typed `AssistSession` (a `StudyContext` of kind, mode and references such as subject, syllabus version, topic, question, part, note section, document or video chapter; the material the reply may use; offered actions; optional marking) and passes it to one `AssistantHost`. Capabilities follow the mode (`exam` allows none, so no session is built); answer keys reach the material only after the page has shown the answer. Conversations live in memory per `contextKey` (mode excluded, so practice continues into review) and are cleared when the synthetic account changes or signs out; nothing is stored or sent. Replies come from a deterministic responder over written samples and page material (`lib/assistant/samples/`). `requestPayload` defines the smallest future request (references, action, mode and, only for marking or explaining a mistake, that one response; never name, email, history or the conversation); it is sent nowhere. Marking goes through `MarkingAdapter` (`markAndCheck` validates and caps every result against the scheme; a failed check becomes "unable"); `feedbackOutcome` records an estimate as `source: "ai-estimate"`, which `countsTowardProgress` rejects (only MCQ keys and self-marks count), kept apart from self-marks and any future examiner mark for 1B.9. Production: a server route behind the PRODUCT safety approval, with identity, Pro entitlement, rate and cost limits, untrusted-output handling and the same payload limits.
- Assessments (1B.8 prototype, `data/assessment/`, `lib/assessment/`, `components/assessment/`): an `AssessmentDefinition` (id, version, type mock, custom or retry, subject and syllabus version, component, tier, ordered question refs with source, id, version, marks and topic, total marks, minutes or null for untimed, instructions, equipment, calculator) is separate from an `ExamAttempt`, which copies the questions and version it started with, keeps a timestamp timer, and freezes answers, flags and rough work on submission. Marks stay by source: the MCQ key's (`AutoMark`), the student's own against the mark scheme (`SelfMark`), and assistant estimates filed apart that never count. The server builds mock definitions and a compact builder bank of existing written questions and de-duplicated MCQs (`bank.ts`); the client assembles a custom test by seeded selection (`builder.ts`) and stores its definition apart from attempts (`test-store.ts`) so reopening asks the same questions. Tab-only, per owner: `pc_exam_attempts_v1`, `pc_custom_tests_v1`. Production boundary: definitions, keys and mark schemes on the server; start, time limit and submission on the server clock (routes in §4); eligibility, resit and attempt limits, result release and marking sources enforced server-side. The browser timer and lazily loaded keys are seams, not protection.
- Progress and planner (1B.9 prototype, `lib/progress/`, `lib/planner/`, `components/progress/`, `components/planner/`): nothing derived is stored. `evidence.ts` turns the existing records (MCQ attempts, topical sets, exam and test attempts, notes, flashcards, videos, lessons) into one owner-scoped answer list (subject, syllabus version, topic, subtopic, question, content version, marking source, pending or unanswered) plus activity and sittings; `aggregate.ts` and `mistakes.ts` are pure functions over it, so My Progress, subject pages, Home, the builder and the planner always agree. Content facts (syllabus trees, which topics have notes, cards, questions and videos, exam sessions) come from a static same-origin `/learn/progress-catalog` built at build time, with no learner data. The plan (`pc_study_plan_v1`, tab only, per owner, separate per sample scenario) stores only the student's choices and tasks: subjects, exam dates they entered, weekly free time, and tasks with origin, reason and tick; `generate.ts` is deterministic, and `verify.ts` derives record-based completion at read time. Sample progress (`sample-scenarios.ts`) is loaded only behind the literal production check and is absent from production builds. Production: evidence from server attempts and records, server plans scoped to the owner, the same pure rules.
- Account, orders and receipts (1B.10 prototype, `lib/account/`, `components/account/`, `data/sample-orders.ts`): the demo account keeps one synthetic owner id (`lib/owner.ts`) across display-name and email changes through a tab identity list (`pc_demo_identities_v1`); every record stays keyed by that id, never an address. Orders are read-only sample snapshots (id never reused, reference, receipt reference, day, status, currency, lines with kind, title, variation, subject, session, quantity and the unit amount as ordered, or none for a legacy record); `sampleOrderHistory` derives what each line gives today from the records that already decide it (My Library fixtures, the sample Pro passes) and never grants, extends or removes access; totals come only from the snapshot. Receipts render the same snapshot with a fixed disclaimer and no seller, tax or payment data. The demo checkout's order stays separate and is never listed. The local reset removes only this owner's records through each store's API (never clearing storage). The sample student's activity, purchases, passes and orders, the learner fixture switch, reviewer menus and sample assistant replies exist only with `PC_FIXTURES=1` (inlined by `next.config` and checked at each use with that literal); elsewhere every account starts empty. Production: orders, payment events, receipts and entitlements are server records (Order/OrderItem/PaymentEvent/Entitlement above) with server-side ownership checks; identity changes, passwords, factors and sessions belong to the reviewed auth provider (§6).
- Administration (1C.1A approved 12 Dec 2026, "Approve as recommended"; the prototype was built in 1C.1B–E, see STATUS; full proposal in `qa/phase-1c1/phase-1c1a-report.md`):
  - **Hosting and isolation:**
    - An `/admin` route group in `apps/web` (`app/admin/`, `components/admin/`, synthetic `data/admin/`) on the shared theme and UI packages; no separate app or deployable.
    - 404 in production builds unless built with `PC_ADMIN_PROTOTYPE=1` for local QA: `next.config` inlines the flag as "1" or "0", and each admin import in `app/admin` sits behind the literal `process.env.NODE_ENV !== "production" || process.env.PC_ADMIN_PROTOTYPE === "1"` check (Turbopack does not fold imported constants), so the default build drops the admin code. `lib/admin-paths.ts` is the only admin module other code imports (to hide the site chrome).
    - `admin-boundary.test.ts`: public and learner code never import admin modules; admin code imports only shell plumbing from outside its folders, reads no learner, cart or account state and calls no network.
    - The sample staff member and the role preview are presentation only, never authorization.
    - A production admin on its own origin is a Phase 2–3 decision.
  - **Staff roles** (Owner, Content editor, Content reviewer, Customer support, Commerce operator; approved as the prototype's role set, production permissions still to be built):
    - Least privilege, server-enforced.
    - Editing kept apart from review and publishing; nobody approves their own work (whether that binds the owner, and who publishes at launch, are open).
    - MFA, with step-up for publishing, prices, access grants and roles; every write audited.
    - Support sees no answers, progress, notes or assistant conversations by default.
  - **Content lifecycle:**
    - Per resource version: Draft → In review → Changes requested → Approved → Published → Archived; an older published version becomes Superseded.
    - Approval needs an independent key check and proofread (retyped papers, PRODUCT §2) and a rights record cleared for the use.
    - Publishing creates an immutable version, and attempts keep theirs.
    - Candidate entities: Resource and ResourceVersion, SourceDocument, RightsRecord, QuestionVersion, ReviewRecord, PublishEvent. They extend the `Editorial` and `VideoEditorial` seams.
  - **Plans:**
    - A Plan with versioned Offers: price in minor units, currency, sales window, fixed access-until day (inclusive), subject ids, and cumulative feature ids from `data/pricing.ts`.
    - A published offer is immutable; orders snapshot the offer version; entitlements are features × subjects until the access day, checked on the server clock.
    - `/pro` session packages, plans and study packs stay separate catalogues until the owner reconciles them.
- PDF.js or equivalent is a candidate; lazy-load viewer worker, range requests where supported, virtualize pages, cap memory, cancel off-screen rendering. Annotation records tied to user, asset/version and page with normalized coordinates and revision checks; never overwrite master PDFs. Multi-view uses authorized assets independently, isolates loading/failure. Rights, export and annotation sync policies TBD.
- Chat panel is confirmed UX; service/provider and purpose TBD. Gate backend separately; scoped conversation/resource context, redaction, rate/cost limits and student safeguards. No provider integration until approved.
- Legacy migration: inventory store and resource subdomains, canonical URLs, SEO redirects, content rights, product IDs, existing orders and grants. Dry-run reconciliation, backups, access continuity, rollback and staged cutover; no production changes until approval.

## 4. Candidate route and API contract map

Names are illustrative; implement only approved scope. Web routes: `/`, `/boards/:board`, `/boards/:board/:qualification/:subject`, `/resources/:id`, `/papers/:id`, `/products/:id`, `/pro`, `/account/orders`, `/courses`, `/courses/:id`, `/sign-in`, `/learn`, `/learn/courses/:courseId`, `/learn/lessons/:lessonId`, `/learn/assessments/:assessmentId`, `/settings`; protected `/educator/*` and `/admin/*` only if approved. Central session/role guards plus server-side policy checks on every protected API. Never infer role from URL or front-end state.

| API candidate | Purpose / guard |
|---|---|
| `GET /api/v1/me` | Current identity and permitted capabilities, private cache policy |
| `GET /api/v1/courses` | Only published/entitled catalog, cursor pagination |
| `GET /api/v1/lessons/:id` | Course entitlement and content version check |
| `PUT /api/v1/lessons/:id/progress` | Own enrollment, versioned/idempotent progress update |
| `POST /api/v1/assessments/:id/attempts` | Eligibility, attempt limits, idempotency |
| `PUT /api/v1/attempts/:id/answers/:questionId` | Own open attempt, valid question/version, concurrency check |
| `POST /api/v1/attempts/:id/submit` | Server clock/rules, one atomic submission, receipt |
| `GET /api/v1/attempts/:id/result` | Own/authorized reviewer; release policy enforced |

Use shared request/response schemas and contract tests. Server derives actor identity and tenant; never trust submitted role/owner IDs. Use appropriate HTTP statuses (401, 403 or non-disclosing 404, 409, 422, 429, 503), consistent safe error payload `{code, message, requestId, fieldErrors?}`; no stack traces. Version breaking changes; validate at trust boundaries. Idempotency keys scoped to actor/action, persisted with payload fingerprint and outcome for retry; use transactions/unique constraints for irreversible writes. Use server timestamps UTC, display localized time. Bound pagination, query size, upload sizes, and rate limits. Avoid returning internal IDs/fields unless necessary.

## 5. Additional data model (candidate)

| Entity | Ownership / invariant |
|---|---|
| User, Identity, Session | Unique identity mapping; revocable sessions; minimal profile |
| Organization, Membership | Only if tenant model approved; role scoped to organization |
| Course, CourseVersion, Module, Lesson | Draft vs published; immutable published version or revision history |
| Enrollment | User/course entitlement; unique active relation according to approved business rules |
| LessonProgress | Own enrollment + lesson/version; validated completion; revision to prevent lost update |
| AssessmentVersion, QuestionVersion | Immutable version for attempts; answer keys server-only |
| Attempt, AttemptAnswer, Result | Own learner, server-controlled deadlines/status; uniqueness and transactional submission |
| Asset | Private object key, type, size, ownership and scan status; no permanent public learner URLs |
| AuditEvent | Actor, purpose, action, resource, outcome, timestamp, request ID; restricted access and no sensitive payloads |

Use foreign keys and uniqueness, indexes for scoped lookup, timestamps and migration tests. If multi-tenancy is approved, include tenant IDs in relevant keys/queries and test cross-tenant reads/writes, including exports and object access. Derive progress from authoritative events or validated progress records; support reconciliation across clients. Define retention/deletion policy and legal holds before launch; backups must follow approved policy too. Separate assessment content, scoring rules and learner-visible DTOs. Use additive migrations, review data changes, create backup/restore evidence and explicit production approval before apply.

## 6. Identity, privacy and security

- Use a reviewed auth provider/protocol; secure HttpOnly, Secure, appropriate SameSite session cookies for web, vetted token storage for native, session revocation/rotation, CSRF defense for cookie-authenticated writes, strict CORS and redirect allowlist. Staff MFA and step-up for high-risk mutations. Apply rate limits and abuse protection without locking legitimate users out permanently.
- Server-side resource authorization on all routes, least privilege, default deny, explicit roles and audit. Test broken object authorization, tenant isolation, privilege escalation, direct file access, ID tampering and stale permissions. Avoid unrestricted staff impersonation; if approved, time-limited reasoned audited sessions with explicit controls.
- Validate input, parameterize queries, sanitize rich content, use safe rendering, CSP/security headers, SSRF protections on URL import, MIME/magic-byte checks, size limits and scanning for files. Private object storage; short-lived scoped download URLs only after authorization. Never store credentials in source, URLs, logs or frontend variables.
- Classify data, map collection/purpose/retention, protect student data in transit and at rest, redact observability, no production records in fixtures or model prompts without approved basis. Review age and jurisdiction-specific obligations with qualified counsel before collection/launch. Implement verified access/deletion/export workflows as required; don't claim FERPA/GDPR/COPPA compliance without applicable review.
- Any AI integration is behind an explicit feature gate; isolate untrusted lesson/user text from system instructions, treat generated outputs as untrusted, scope tools, redact identifiers, meter cost and rate-limit, review prompt injection and data leakage, provide opt-out/reporting and human escalation. No privileged tools for student-facing models by default.

## 7. Reliability, performance and observability

Ship static assets with caching; user-specific and exam data private/no-store as appropriate; never cache one user's data for another. Route-level code splitting, lazy heavy editors/video/math where useful, parallel independent requests, cancel stale fetches, pagination and indexed queries. Persist drafts and progress with revision checks; reconcile online/offline only if approved. Queues for slow noncritical tasks with retries, deduplication, dead-letter handling; durable outbox if a committed event must be delivered. Do not make successful core writes depend on analytics/email. Support structured logs with request IDs, sanitized server timing, p50/p95 latency, error rates and availability; no grades/answers/tokens in logs. Document expected SLOs after baseline. Proposed web goals: LCP ≤2.5s, INP ≤200ms, CLS ≤0.1 at p75 of real visits; measure on target devices/networks and record results, not claims.

## 8. Environment and deployment contract

Separate local, staging and production credentials, identity tenants, databases, storage and domains. Commit `.env.example` with variable names/placeholders only after stack selection; validate required variables at startup. CI: reproducible lockfile install, lint, typecheck, unit/integration/contract tests, production build, secret/dependency scan, selected E2E and accessibility. Production: build from reviewed commit in clean workspace; compare configuration and migration impact; smoke test staging and authorized preview/canary if supported, then explicit promotion approval; monitor errors and critical flows; rollback artifact/config and restore data using tested plan (code rollback alone cannot undo incompatible migration). Record actual release SHA, version, rollback and blockers in STATUS. Never deploy anything from the reference project.
