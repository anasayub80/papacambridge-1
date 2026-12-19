import { paperAnswerDemoBase, type PaperAnswerDemoBase } from "./paper-answer-demo";

/*
 * The Write Papers Online page's live demonstration: an empty attempt at the first questions of the
 * synthetic sample paper, answered in the workspace's own question and navigator components, in
 * memory only (never the attempts store, so nothing is saved, resumed or counted in progress).
 */

/** Three questions: several kinds of answer box, an answer line with a unit and a figure to read. */
const DEMO_QUESTIONS = 3;

export type WritePapersOnlineDemoSetup = PaperAnswerDemoBase;

export function writePapersOnlineDemoSetup(): WritePapersOnlineDemoSetup | null {
  return paperAnswerDemoBase(DEMO_QUESTIONS);
}
