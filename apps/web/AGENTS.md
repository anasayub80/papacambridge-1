# PapaCambridge Web App — Local Agent Instructions

Scope: Public-facing Next.js App Router prototype (`@papacambridge/web`) implementing Phase 1A.1 UI/UX foundation. Inherits all root policies from [AGENTS.md](../../AGENTS.md) and [docs/UI_GUIDELINES.md](../../docs/UI_GUIDELINES.md); may not weaken root rules.

## Commands (run from repository root)

- `pnpm dev` — start local Next.js dev server on `http://localhost:3000`
- `pnpm lint` — ESLint (`eslint-config-next/core-web-vitals` + `typescript`) for `apps/web` and `packages/ui`
- `pnpm typecheck` — `next typegen`, then TypeScript strict check across all workspace packages
- `pnpm test` — Vitest + Testing Library suite
- `pnpm build` — production Next.js build verification

## Scope boundaries (Phase 1A.1)

- Public-facing website UI/UX only with clearly labeled synthetic fixtures.
- Consume all tokens and brand configuration from `@papacambridge/theme` and shared primitives from `@papacambridge/ui`. Do not hardcode raw brand hex colors in app components.
- Do not add production database drivers, real authentication, payment SDKs, AI providers or admin/learner dashboard code in this phase.
- Retain the untouched official PapaCambridge logo (`/brand/papacambridge-logo.png`); never recreate or distort the mark.
- Reviewer-only controls (simulated states, sample items) must be wrapped in `SHOW_PROTOTYPE_QA_CONTROLS` (`src/lib/prototype-qa.ts`) so production builds drop them. Keep the root layout's `robots: noindex` until launch approval.
- Open global search through `useSearch().openSearch()`; `PublicHeader` renders the only `GlobalSearchModal`.
- Public copy must not state coverage, rights, Pro inclusions or prices that `docs/PRODUCT.md` lists as open.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
