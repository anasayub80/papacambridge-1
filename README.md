# PapaCambridge — project documentation

A greenfield, vendor-neutral planning kit adapted from the existing project's design and agent-workflow principles. This is documentation, not a running application, scaffold, or approved product spec. It contains no reference-project code, assets, customer data, or live configuration.

## Start here

1. This private repository (`bullbillion-dev/papacambridge`) is the independent PapaCambridge EdTech workspace. Do not merge it into the reference production project.
2. Read `AGENTS.md` for the agent policy and document router. Review `docs/PRODUCT.md` with the owner, then `docs/UI_GUIDELINES.md` for brand/design review.
3. Resolve Phase 0; approve a UI-only prototype or the next phase as appropriate. Record actual decisions in the canonical documents and progress in `docs/STATUS.md`.
4. Once stack is approved, create only required workspace folders described in `docs/BLUEPRINT.md`. Add real package scripts, `.env.example`, local setup, tests and CI. Do not invent commands that are not present.

For a new ChatGPT Project, copy [CHATGPT_PROJECT_INSTRUCTIONS.md](CHATGPT_PROJECT_INSTRUCTIONS.md) into its project instructions and connect this GitHub repository.

## Documentation tree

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
```

`AGENTS.md` is the canonical agent entrypoint; tool-specific files point to it. Keep UI and architecture rules centralized. Add scoped `AGENTS.md` files in implemented apps documenting local paths, real commands, tests and scope boundaries; they may not weaken the root rules.

## Setup and commands

Not implemented. After stack selection, document runtime/package-manager versions, installation, environment variables (names and purposes, no secrets), database setup, synthetic fixtures, local dev, lint/typecheck/test/build, E2E, staging and release commands here. Keep one lockfile and reproducible CI.

## Initial agent prompt

> Read AGENTS.md and docs/STATUS.md, then docs/PRODUCT.md and the relevant sections of docs/UI_GUIDELINES.md and docs/BLUEPRINT.md. This is a new independent EdTech project. Do not copy existing product identity, infrastructure or business logic. First produce Phase 0 decisions and a concise proposed MVP with non-goals. Do not implement live integrations or deploy. After approval, proceed one phase at a time, following the acceptance gates. Report assumptions and tests honestly and update the canonical docs in place.

## Source and adaptation notes

Reference documents reviewed: [workspace AGENTS](https://github.com/bullbillion-dev/web-applications/blob/main/AGENTS.md), [README](https://github.com/bullbillion-dev/web-applications/blob/main/README.md), [Brand and UI](https://github.com/bullbillion-dev/web-applications/blob/main/docs/BRAND_AND_COPY.md), [Blueprint](https://github.com/bullbillion-dev/web-applications/blob/main/docs/BLUEPRINT.md), [Claude entrypoint](https://github.com/bullbillion-dev/web-applications/blob/main/CLAUDE.md), [Performance](https://github.com/bullbillion-dev/web-applications/blob/main/docs/PERFORMANCE.md), main branch, reviewed 7 Dec 2026. Access to the private reference repository may be required to open those links. They are provenance only, not a runtime dependency or new project policy. The new design keeps the neutral dark mode, font, flat surfaces, bare icons, shared UI, navigation and loader conventions, progressive-disclosure agent rules and phased approvals. Deliberately changes: no artificial startup hold (performance), educational code/math may use appropriate typography, new brand accent independent, architecture/vendor and education features only proposals. No underlying app source audit was performed; reference workspace documents, not application-level repos, were reviewed.
