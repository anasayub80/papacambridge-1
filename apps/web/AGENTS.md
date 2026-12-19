# PapaCambridge Web App — Local Agent Instructions

Scope: Next.js App Router prototype (`@papacambridge/web`): the public website (Phase 1A), the learner portal under `/learn` (Phase 1B), the admin prototype under `/admin` (Phase 1C.1) and the Parent / Guardian prototype under `/parent` (Phases 1D.2–1D.6), all on synthetic fixtures. Check `docs/STATUS.md` for the current phase. Inherits all root policies from [AGENTS.md](../../AGENTS.md) and [docs/UI_GUIDELINES.md](../../docs/UI_GUIDELINES.md); may not weaken root rules.

## Commands (run from repository root)

- `pnpm dev` — start local Next.js dev server on `http://localhost:3000`
- `pnpm lint` — ESLint (`eslint-config-next/core-web-vitals` + `typescript`) for `apps/web` and `packages/ui`
- `pnpm typecheck` — `next typegen`, then TypeScript strict check across all workspace packages
- `pnpm test` — Vitest + Testing Library suite
- `pnpm build` — production Next.js build verification

## Scope boundaries

- UI/UX prototypes only, with clearly labeled synthetic fixtures.
- Consume all tokens and brand configuration from `@papacambridge/theme` and shared primitives from `@papacambridge/ui`. Do not hardcode raw brand hex colors in app components.
- Do not add production database drivers, real authentication, payment SDKs or AI providers.
- Admin prototype (`app/admin`, `components/admin`, `data/admin`): built only when `process.env.NODE_ENV !== "production" || process.env.PC_ADMIN_PROTOTYPE === "1"`, written as that literal at each import site so a default production build drops it and every `/admin` route returns 404. Public and learner code never import admin modules (`lib/admin-paths.ts` is the only shared helper); admin code never reads the learner demo account or identity stores. The staff identity and role preview are labelled samples, never authorization.
- Parent / Guardian prototype (`app/parent`, `components/parent`, `data/parent`): built only when `process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"`, written as that literal at each import site, so a default production build returns 404 for every `/parent` route. Public, learner and admin code never import parent modules (`lib/parent-paths.ts` is the only shared helper). Parent code never imports learner stores, the learner context or admin modules; besides the pure category rules, the form fields and `lib/guardian-invitation.ts`, it may reuse only the plans, pricing and demo checkout parts listed in `parent-boundary.test.ts` (1D.3C), and prices only through `planQuote`. The sample family, earlier weeks, codes, invitations and purchases load only with `PC_FIXTURES === "1"`; Progress, a subject, Activity, Results, a result and Reports take every figure from `overview-model.ts` (Reports through `report-model.ts`, which only composes it) on a record scoped by `sharing.ts`, and Reports print only with the browser (no files or exports); notifications are written when read by `notifications.ts` from the same scoped record and link state, never stored, and never name another guardian or who ended a link; scenario controls and the simulated student side appear only in non-production builds with fixtures. The sample guardian is never authorization, and nothing is sent, linked, bought or saved. Checks: `parent-boundary.test.ts`, `parent-linking.test.tsx`, `parent-plan.test.tsx`, `parent-progress.test.tsx`, `parent-results.test.tsx`, `parent-notifications.test.tsx`, `parent-settings.test.tsx`, `guardian-invitation.test.tsx` and `pnpm check:fixtures-bundle`.
- Student side of Parents and guardians (1B.12B: `app/learn/(guardians)/settings/guardians`, `components/account/guardians`, `lib/guardian-links`, `data/guardian-links`): routes and entry points behind the same prototype literal, checked in the group's layout (outside `(shell)/loading.tsx`, whose Suspense would turn a 404 into a 200); "Simulate the guardian's side" only behind `NODE_ENV !== "production" && PC_FIXTURES === "1"`, in `guardians/parts.tsx`; the sample only through `lib/guardian-links/sample.ts`. Parent code may import `lib/guardian-links/contract` and `lifecycle` only; student code never imports parent modules or fixtures. Every change goes through `lifecycle.ts`; `lib/guardian-invitation.ts` stays the only cross-portal channel. Checks: `guardian-links-*.test.*`.
- Retain the untouched official PapaCambridge logo (`/brand/papacambridge-logo.png`); never recreate or distort the mark.
- Synthetic student data and reviewer-only controls (the sample student, simulated states, sample items, cart scenarios, sample assistant replies) load only in the fixture environment: guard each with the literal `process.env.PC_FIXTURES === "1"` (`src/lib/prototype-qa.ts`). `pnpm dev` and default builds leave them out; `pnpm dev:fixtures` and tests include them. `fixtures-boundary.test.tsx` and `pnpm check:fixtures-bundle` check this. Keep the root layout's `robots: noindex` until launch approval.
- Imported study content (`scripts/content/`, `lib/content/`, `app/review/`, `app/content-review/`, `components/content-review/`) is read from the gitignored `content/` folder on the server only, and only with `PC_CONTENT_REVIEW=1` outside a production build (`pnpm dev:review`). Never import `lib/content` (except `model.ts` types) into a client component, never copy imported text or images into `src/`, `public/` or tests (tests use synthetic input), and run `pnpm check:content-bundle` after a build. Review mode is not access control.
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
