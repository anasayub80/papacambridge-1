import { isBoardSlug } from "@/data/boards";
import { routes } from "@/lib/routes";

export type McqReviewKind = "history" | "mistakes" | "saved";

/**
 * Where MCQ review links go (1B.11E, owner decision Q6): a signed-in student goes to the
 * learner area (Study history, My progress › Mistakes filtered to MCQ, Saved in My Library);
 * a guest keeps the public pages, which stay available. Plain module so server components
 * (the learner MCQ page) can call it too.
 */
export function mcqReviewHref(kind: McqReviewKind, signedIn: boolean, subjectKey?: string | null): string {
  if (!signedIn) {
    if (kind === "history") return routes.mcqHistory();
    if (kind === "saved") return routes.mcqSaved();
    return routes.mcqMistakes(subjectKey ? { subject: subjectKey } : {});
  }
  if (kind === "history") return routes.learnLibrary("history");
  if (kind === "saved") return routes.learnLibrary("saved");
  const [board, qualification, subject] = subjectKey?.split("/") ?? [];
  return board && isBoardSlug(board) && qualification && subject
    ? routes.learnSubjectProgress(board, qualification, subject, { view: "mistakes", type: "mcq" })
    : routes.learnProgress({ view: "mistakes", type: "mcq" });
}
