/**
 * The ids of Pro's four core benefits, in the owner's order (Phase 1B.2). Their titles and rules are
 * `PRO_BENEFITS` in `learner-access.ts`; the ids live here so session packages (and the cart, which
 * every page loads) don't carry the benefit copy.
 */
export const PRO_BENEFIT_IDS = ["solving-videos", "notes-and-crash-courses", "ai-study-tools", "topical-questions"] as const;
export type ProBenefitId = (typeof PRO_BENEFIT_IDS)[number];
