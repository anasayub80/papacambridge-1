# PapaCambridge workspace — agent instructions

Repository: `bullbillion-dev/papacambridge`. Working project name: PapaCambridge. Status: greenfield redevelopment; product direction is defined in PRODUCT, detailed launch scope, brand, infrastructure and live deployment remain unapproved. This is an independent project. Do not import the reference project's product logic, identifiers, branding, credentials, data or infrastructure configuration. Exception (owner, 18 Dec 2026): papacambridge.com and papafy.com are the owner's own sites. Their public subject lists (board, level, subject name and code) are an approved catalogue source. Nothing else from them is approved.

## Read only what the task needs

| Task | Canonical document |
|---|---|
| Any UI, theme, layout, asset, animation or copy | [docs/UI_GUIDELINES.md](docs/UI_GUIDELINES.md) |
| Product scope, roles, learning flows and decisions | [docs/PRODUCT.md](docs/PRODUCT.md) |
| Architecture, data, APIs, security and folder boundaries | [docs/BLUEPRINT.md](docs/BLUEPRINT.md) |
| Implementation phases, QA and release gates | [docs/DEVELOPMENT_PLAN.md](docs/DEVELOPMENT_PLAN.md) |
| Current status, blockers, decisions, releases | [docs/STATUS.md](docs/STATUS.md) |
| Setup and actual commands | [README.md](README.md), then nearest app `AGENTS.md` if present |

Read this file, check status, then read the relevant section of the appropriate document. Inspect actual source and closest local instructions before editing. Never assume that a planned capability exists. Do not read archives or every file by default.

## Non-negotiable rules

- Keep one design system across public, learner, educator and administration surfaces that are actually approved. No glassmorphism, decorative icon containers, arbitrary gradients, UI-kit defaults or inconsistent dark palettes. Theme and brand are centrally replaceable.
- Treat Papafy as functional reference, PaperStack/Save My Exams as UX references, and the Tickring landing page as the authoritative visual template: selective reuse and adaptation of its presentation-layer code, styling, layouts, components, animations and interactions is permitted (owner decision 8 Dec 2026; see UI_GUIDELINES). Never reuse its backend, business logic, infrastructure, authentication, billing, product integrations, branding, credentials or data; PapaCambridge keeps its own brand, content, functionality and architecture. No Flutter, no recurring Pro billing; use PRODUCT for precise scope and unresolved rules. Verify latest stable supported technology and benchmark rather than claim speed multipliers.
- Implement only the agreed task. Do not silently decide business rules, curriculum, target ages, AI behavior, pricing, permissions, geography or payment models. Record unknowns; use reversible defaults only for prototypes, label them explicitly and keep them out of production.
- Never ship fictional courses, grades, testimonials, accreditation, prices, legal details, features, support details or placeholder text as real. Demo fixtures must be synthetic, labeled, and inaccessible in production.
- Protect learner privacy and education records. Enforce identity, role, organization and resource ownership on the server. Fail closed. No client-only permissions, public learner data or sensitive logs. Do not collect unnecessary data from minors or enable AI features for them without reviewed age-appropriate safeguards.
- Do not use secrets from other projects. Keep `.env`/local credentials out of Git; never put server secrets in a client bundle or screenshots. Use isolated dev/staging/prod environments.
- Prefer measured performance and accessible UI over cosmetic effects. Render a usable shell independently of slow cards. Never insert an artificial startup delay, fake progress, or call an outage a logout.

## Workflow (small phases, shared-agent safety)

1. Inspect `git status --short`, `git branch --show-current`, relevant diffs and current status. Identify your scope and existing work; do not overwrite someone else's changes.
2. State a short plan, affected paths, acceptance criteria and unresolved decisions. For a broad task, split into small independently testable phases. Work on one approved phase; do not consume context on unrelated tasks.
3. Use existing primitives and typed contracts. Add regression coverage. Do not duplicate shared UI, invent API behavior or add dependencies without justification. Maintain backward compatibility or document an approved migration.
4. Run relevant lint, type checks, tests and build using real repo scripts. UI changes require both themes, responsive screenshots and keyboard checks. For a QA-only request, record findings without fixing them.
5. Update the single authoritative document only. Report changed paths, behavior, tests actually run, failures, remaining blockers, assumptions and next phase. Never claim tests or deployment that did not happen.
6. Commit, push, merge, production deploy or remote migration only on explicit owner authorization for that action. Recheck branch before commit, stage only your paths, use explicit push refspec. Never use destructive resets, broad staging, force pushes or clean shared worktrees. No automated AI attribution in commits unless requested; honor configured Git identity.

## Security / release rules

Require environment validation, authenticated access, scoped authorization, input validation, safe upload/download, secure session handling, rate limits, audit trails and least privilege. For production changes, use reviewed clean-commit builds, verified environment bindings, staging smoke tests, rollback plan and explicit approval. Never edit applied migrations; use forward-only migrations and a tested restore path. Do not send real student records to third-party tools without authorization and reviewed data policy.

## Documentation governance

Single source of truth: UI → UI_GUIDELINES; scope → PRODUCT; architecture → BLUEPRINT; delivery/test strategy → DEVELOPMENT_PLAN; actual progress and latest releases → STATUS; actual setup → README. Update in place, not duplicated dated blogs. Keep root AGENTS under 8 KB, local AGENTS under 7 KB, each canonical doc around 16 KB or smaller. Archive superseded long notes only when necessary. A local AGENTS may narrow rules but must not weaken root security or approval rules. If documents conflict, flag it and use the approved product decision; do not silently rewrite requirements.

## Completion report

Scope completed | files changed | validation and evidence | unresolved blockers/assumptions | next action | approval needed. Keep it concise and factual.
