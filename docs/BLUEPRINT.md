# Technical blueprint — proposed architecture

Status: greenfield architecture recommendation, not implemented. Validate stack, data residency, tenancy and scale with the owner before binding infrastructure. Avoid coupling to any existing product's production account, database or secrets.

## 1. Architecture principles and topology

Start with a modular monolith and shared packages. Separate UI, business rules, persistence and provider integrations; use typed contracts. Scale out only for a measured need. Keep a single identity source and one authoritative learning data store. Prefer independently loadable UI sections and minimal network waterfalls. Use private service credentials only server-side.

```text
Browser / optional native app
      | HTTPS
      v
Public site + authenticated web shell (shared UI/theme)
      | same-origin API or reviewed gateway
      v
Application API / modular domain services
  identity | catalog | enrollment | learning | assessments | administration
      |                 |                        |
Relational DB       private object storage    optional queue/jobs
      |                 |                        |
      +----- audited access, metrics, alerts -----+
                     |
       approved external integrations (optional)
```

Proposed stack: TypeScript, React, Next.js for public/learning web or React/Vite if a separate SPA is justified; a typed HTTP API (Hono is one option); managed relational database (PostgreSQL or evaluate Cloudflare D1 against transactions, concurrency and regional needs), private object storage, mature managed identity provider. Cloudflare Workers/R2 may be evaluated given the reference architecture, not provisioned by default. Choose one package manager, lockfile, supported runtime and migration tool. Native Flutter or React Native is a separate decision; share API contracts/tokens, not duplicate business logic. No fixed vendor or dependency versions yet.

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

## 3. Candidate route and API contract map

Names are illustrative; implement only approved scope. Web routes: `/`, `/courses`, `/sign-in`, `/learn`, `/learn/courses/:courseId`, `/learn/lessons/:lessonId`, `/learn/assessments/:assessmentId`, `/settings`; protected `/educator/*` and `/admin/*` only if approved. Central session/role guards plus server-side policy checks on every protected API. Never infer role from URL or front-end state.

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

## 4. Data model (candidate)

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

## 5. Identity, privacy and security

- Use a reviewed auth provider/protocol; secure HttpOnly, Secure, appropriate SameSite session cookies for web, vetted token storage for native, session revocation/rotation, CSRF defense for cookie-authenticated writes, strict CORS and redirect allowlist. Staff MFA and step-up for high-risk mutations. Apply rate limits and abuse protection without locking legitimate users out permanently.
- Server-side resource authorization on all routes, least privilege, default deny, explicit roles and audit. Test broken object authorization, tenant isolation, privilege escalation, direct file access, ID tampering and stale permissions. Avoid unrestricted staff impersonation; if approved, time-limited reasoned audited sessions with explicit controls.
- Validate input, parameterize queries, sanitize rich content, use safe rendering, CSP/security headers, SSRF protections on URL import, MIME/magic-byte checks, size limits and scanning for files. Private object storage; short-lived scoped download URLs only after authorization. Never store credentials in source, URLs, logs or frontend variables.
- Classify data, map collection/purpose/retention, protect student data in transit and at rest, redact observability, no production records in fixtures or model prompts without approved basis. Review age and jurisdiction-specific obligations with qualified counsel before collection/launch. Implement verified access/deletion/export workflows as required; don't claim FERPA/GDPR/COPPA compliance without applicable review.
- Any AI integration is behind an explicit feature gate; isolate untrusted lesson/user text from system instructions, treat generated outputs as untrusted, scope tools, redact identifiers, meter cost and rate-limit, review prompt injection and data leakage, provide opt-out/reporting and human escalation. No privileged tools for student-facing models by default.

## 6. Reliability, performance and observability

Ship static assets with caching; user-specific and exam data private/no-store as appropriate; never cache one user's data for another. Route-level code splitting, lazy heavy editors/video/math where useful, parallel independent requests, cancel stale fetches, pagination and indexed queries. Persist drafts and progress with revision checks; reconcile online/offline only if approved. Queues for slow noncritical tasks with retries, deduplication, dead-letter handling; durable outbox if a committed event must be delivered. Do not make successful core writes depend on analytics/email. Support structured logs with request IDs, sanitized server timing, p50/p95 latency, error rates and availability; no grades/answers/tokens in logs. Document expected SLOs after baseline. Proposed web goals: LCP ≤2.5s, INP ≤200ms, CLS ≤0.1 at p75 of real visits; measure on target devices/networks and record results, not claims.

## 7. Environment and deployment contract

Separate local, staging and production credentials, identity tenants, databases, storage and domains. Commit `.env.example` with variable names/placeholders only after stack selection; validate required variables at startup. CI: reproducible lockfile install, lint, typecheck, unit/integration/contract tests, production build, secret/dependency scan, selected E2E and accessibility. Production: build from reviewed commit in clean workspace; compare configuration and migration impact; smoke test staging and authorized preview/canary if supported, then explicit promotion approval; monitor errors and critical flows; rollback artifact/config and restore data using tested plan (code rollback alone cannot undo incompatible migration). Record actual release SHA, version, rollback and blockers in STATUS. Never deploy anything from the reference project.
