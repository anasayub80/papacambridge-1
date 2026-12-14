/** The learner portal (Phase 1B); since 14 Dec 2026 under the site header and footer like every other page. */
export const LEARNER_ROOT = "/learn";

export function isLearnerPath(pathname: string | null): boolean {
  const path = pathname ?? "";
  return path === LEARNER_ROOT || path.startsWith(`${LEARNER_ROOT}/`);
}

/** Full-window study screens (Phase 1B.4): topical practice and flashcards, outside the shell. */
export function isLearnerStudyPath(pathname: string | null): boolean {
  return /^\/learn\/subjects\/[^/]+\/[^/]+\/[^/]+\/topics\/[^/]+\/(practice|flashcards)\/?$/.test(pathname ?? "");
}

/** Learner pages inside the learner shell (trail, session gate, study context); onboarding and study screens are not. */
export function isLearnerShellPath(pathname: string | null): boolean {
  const path = pathname ?? "";
  const welcome = `${LEARNER_ROOT}/welcome`;
  return isLearnerPath(path) && path !== welcome && !path.startsWith(`${welcome}/`) && !isLearnerStudyPath(path);
}
