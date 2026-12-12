/**
 * The fixture environment. Synthetic fixtures and reviewer-only controls appear only when the app
 * runs with `PC_FIXTURES=1` (`pnpm dev:fixtures`, or Vitest, which sets it). Examples are the sample
 * student, the learner state menu, "Preview states" menus, cart scenarios and sample assistant
 * replies. The ordinary dev server and every default local build leave them out. The owner's Vercel
 * test deployment includes them (owner request, 12 Dec 2026; see next.config.ts).
 *
 * Guard each use at the call site with the literal expression `process.env.PC_FIXTURES === "1"`.
 * next.config.ts inlines PC_FIXTURES as "1" or "0" at build time, and the minifier then drops the
 * branch. Turbopack does not fold a constant imported from another module, so an imported flag left
 * the dev-only markup in production chunks (found in Phase 1A.6, fixed in 1A.7). Read it inside
 * functions, never in a module-level constant, so a test can stub it.
 *
 * `scripts/check-fixtures-bundle.mjs` checks a finished build for reviewer labels and fixture keys,
 * and `fixtures-boundary.test.tsx` checks the guards and the ordinary experience.
 */
export {};
