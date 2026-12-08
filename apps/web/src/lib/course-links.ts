import { coursesForSubject, subjectKey } from "@/data/course-list";
import type { Subject } from "@/data/curriculum";
import { routes } from "./routes";

/**
 * Where a subject's "Courses" link goes: its only sample course, or the catalog filtered to the
 * subject when it has several; null when it has none (the subject page then shows no Courses card).
 */
export function subjectCoursesHref(subject: Subject): string | null {
  const courses = coursesForSubject(subject);
  const [first] = courses;
  if (!first) return null;
  if (courses.length === 1) return routes.course(first.slug);
  return routes.courses({
    board: first.board.slug,
    qualification: first.qualification.slug,
    subject: subjectKey(first),
    code: first.subject.code,
  });
}
