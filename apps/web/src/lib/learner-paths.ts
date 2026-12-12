/** The learner portal (Phase 1B): its own application shell, never the public header and footer. */
export const LEARNER_ROOT = "/learn";

export function isLearnerPath(pathname: string | null): boolean {
  const path = pathname ?? "";
  return path === LEARNER_ROOT || path.startsWith(`${LEARNER_ROOT}/`);
}

/** Full-window study screens (Phase 1B.4): topical practice and flashcards, outside the shell. */
export function isLearnerStudyPath(pathname: string | null): boolean {
  return /^\/learn\/subjects\/[^/]+\/[^/]+\/[^/]+\/topics\/[^/]+\/(practice|flashcards)\/?$/.test(pathname ?? "");
}

/**
 * Topic workspaces (1B.11F): the main sidebar folds to the icon rail on its own here, so the topic
 * list and the note get the room. A student who expands it keeps it open until they reload.
 */
export function isFoldPath(pathname: string | null): boolean {
  return /^\/learn\/subjects\/[^/]+\/[^/]+\/[^/]+\/topics\/[^/]+\/?$/.test(pathname ?? "");
}

/** Learner pages inside the application shell (which renders its own `<main>`); onboarding and study screens are not. */
export function isLearnerShellPath(pathname: string | null): boolean {
  const path = pathname ?? "";
  const welcome = `${LEARNER_ROOT}/welcome`;
  return isLearnerPath(path) && path !== welcome && !path.startsWith(`${welcome}/`) && !isLearnerStudyPath(path);
}

/* ---------- Sidebar rail preference (read by a pre-paint script, so it cannot live in a client module) ---------- */

export const SIDEBAR_KEY = "pc_learn_sidebar";
/** Set on <html> before the first paint (see SIDEBAR_BOOT_SCRIPT), so a collapsed rail never flashes open. */
export const RAIL_ATTRIBUTE = "data-learn-rail";

/** Runs before paint on learner pages: restores the collapsed rail from the last visit. */
export const SIDEBAR_BOOT_SCRIPT = `try{if(localStorage.getItem(${JSON.stringify(SIDEBAR_KEY)})==="rail")document.documentElement.setAttribute(${JSON.stringify(RAIL_ATTRIBUTE)},"")}catch(e){}`;
