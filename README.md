# PapaCambridge — project documentation
     
A greenfield rebuild of the existing PapaCambridge exam preparation and education commerce platform, expanding to multiple exam boards, board-aware study areas, fixed-duration PapaCambridge Pro and video courses. The owner has confirmed the product direction. The repository holds the canonical documentation plus a local Phase 1A.1 public-website UI prototype built on synthetic fixtures; there is no backend, authentication, database, payments, AI or deployment, and detailed launch scope is not yet approved. It contains no reference-project code, assets, customer data, or live configuration.
  
## Start here

1. This private repository (`bullbillion-dev/papacambridge`) is the independent PapaCambridge EdTech workspace. Do not merge it into the reference production project.
2. Read `AGENTS.md` for the agent policy and document router. Review `docs/PRODUCT.md` with the owner, then `docs/UI_GUIDELINES.md` for brand/design review.
3. Phase 0 (reference and legacy audit) is complete; see `docs/PHASE_0_DISCOVERY_PLAN.md`. Phase 1A.1 (public website UI foundation) is built locally and awaits owner visual approval; check `docs/STATUS.md` for the current phase before starting work. Record actual decisions in the canonical documents and progress in `docs/STATUS.md`.
4. Add only the workspace folders a phase needs (see `docs/BLUEPRINT.md`), with real package scripts, tests and, once services exist, `.env.example` and CI. Do not invent commands that are not present.

For a new ChatGPT Project, copy [CHATGPT_PROJECT_INSTRUCTIONS.md](CHATGPT_PROJECT_INSTRUCTIONS.md) into its project instructions and connect this GitHub repository.

## Repository tree

```text
AGENTS.md
CLAUDE.md
GEMINI.md
CHATGPT_PROJECT_INSTRUCTIONS.md
README.md
.github/copilot-instructions.md
docs/
  UI_GUIDELINES.md
  PRODUCT.md
  BLUEPRINT.md
  DEVELOPMENT_PLAN.md
  STATUS.md
  PHASE_0_DISCOVERY_PLAN.md     # completed Phase 0 audit (reference)
apps/
  web/                          # Next.js public website prototype (has its own AGENTS.md)
packages/
  theme/                        # design tokens, brand manifest, theme boot script
  ui/                           # shared accessible UI primitives
```

`AGENTS.md` is the canonical agent entrypoint; tool-specific files point to it. Keep UI and architecture rules centralized. Add scoped `AGENTS.md` files in implemented apps documenting local paths, real commands, tests and scope boundaries; they may not weaken the root rules.

## Setup and commands

Phase 1A.1 public website UI/UX foundation (`apps/web`, `packages/theme`, `packages/ui`) runs on **Node.js 26 LTS (`>=22.0.0`)** and **pnpm `11.25.0`** (single lockfile at `pnpm-lock.yaml`). No database, authentication, payment gateway or AI environment variables are required in Phase 1A.1.

```bash
pnpm install       # install workspace dependencies
pnpm dev           # start local preview at http://localhost:3000 (no sample student or reviewer controls)
pnpm dev:fixtures  # the same with synthetic fixtures and reviewer controls (PC_FIXTURES=1) at http://localhost:3001
pnpm lint          # run ESLint (eslint-config-next) for apps/web and packages/ui
pnpm typecheck     # generate Next.js types (next typegen), then strict tsc across all packages
pnpm test          # run Vitest + Testing Library suite
pnpm build         # run production Next.js build verification
pnpm check:fixtures-bundle  # after a default build: fail if reviewer controls shipped
pnpm --filter @papacambridge/web content:inventory  # hash and check the owner's files in papacambridge-content/ into content/manifest.json
pnpm --filter @papacambridge/web content:import     # convert them into content/build/ (both folders gitignored)
pnpm --filter @papacambridge/web dev:review         # local review of imported content (PC_CONTENT_REVIEW=1) at http://localhost:3002
pnpm --filter @papacambridge/web check:content-bundle  # after a build: fail if imported content shipped
```

The admin prototype (`/admin`, Phase 1C.1) runs in `pnpm dev` only; a default production build leaves it out and `/admin` returns 404. For local QA of a production bundle that includes it (never deploy this build):

```bash
PC_ADMIN_PROTOTYPE=1 pnpm build
```

## Initial agent prompt

> Read AGENTS.md and docs/STATUS.md, then PRODUCT, UI_GUIDELINES, BLUEPRINT and DEVELOPMENT_PLAN. Execute Phase 0 only in plan mode: audit authorized references and legacy catalog/URLs, map multi-board information architecture, define proposed MVP and non-goals, identify missing access/rights/business rules, verify latest supported stable Next.js web stack and propose Phase 1A screen/component plan. Do not scaffold production, add live integrations, commit, push or deploy. Present findings for owner approval and update canonical docs only when asked.

## Source and adaptation notes

Reference documents reviewed: [workspace AGENTS](https://github.com/bullbillion-dev/web-applications/blob/main/AGENTS.md), [README](https://github.com/bullbillion-dev/web-applications/blob/main/README.md), [Brand and UI](https://github.com/bullbillion-dev/web-applications/blob/main/docs/BRAND_AND_COPY.md), [Blueprint](https://github.com/bullbillion-dev/web-applications/blob/main/docs/BLUEPRINT.md), [Claude entrypoint](https://github.com/bullbillion-dev/web-applications/blob/main/CLAUDE.md), [Performance](https://github.com/bullbillion-dev/web-applications/blob/main/docs/PERFORMANCE.md), main branch, reviewed 7 Dec 2026. Access to the private reference repository may be required to open those links. They are provenance only, not a runtime dependency or new project policy. The new design keeps the neutral dark mode, font, flat surfaces, bare icons, shared UI, navigation and loader conventions, progressive-disclosure agent rules and phased approvals. Deliberately changes: no artificial startup hold (performance), educational code/math may use appropriate typography, new brand accent independent, architecture/vendor selection and detailed education feature behavior remain proposals; confirmed product direction is in PRODUCT. No underlying app source audit was performed; reference workspace documents, not application-level repos, were reviewed.
