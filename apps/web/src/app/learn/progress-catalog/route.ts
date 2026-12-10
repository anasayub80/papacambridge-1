import { buildProgressCatalog } from "@/data/progress-catalog";

/*
 * The content facts progress and the study planner need (syllabus trees, which topics have notes,
 * flashcards, questions and videos, each multiple-choice question's subtopic), built once at build
 * time and served as a static same-origin JSON file. It holds no learner data.
 */
export const dynamic = "force-static";

export async function GET() {
  return Response.json(await buildProgressCatalog());
}
