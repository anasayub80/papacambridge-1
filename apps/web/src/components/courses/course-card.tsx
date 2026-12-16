import { CourseCover, courseCoverOf } from "@/components/courses/course-cover";
import { getCourseCategory, type CourseSummary } from "@/data/course-model";
import { getBoardTerms } from "@/data/curriculum";
import { routes } from "@/lib/routes";
import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Keeps hyphenated words ("Past-Paper", "Pre-Exam") whole, so titles only break between words.
 * The rest stays in as few text nodes as possible, spaces included: Chrome leaves whitespace-only
 * text nodes out of an accessible name, which would run the link's words together.
 */
export function keepWordsWhole(title: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let text = "";
  title.split(/(\s+)/).forEach((part, i) => {
    if (!part.includes("-")) {
      text += part;
      return;
    }
    if (text) nodes.push(text);
    text = "";
    nodes.push(
      <span className="cc__nb" key={i}>
        {part}
      </span>,
    );
  });
  if (text) nodes.push(text);
  return nodes;
}

/**
 * The course card (homepage row, catalog grid, board pages, related courses): one link named by the
 * title, the shared 16:9 course cover (`CourseCover`), then the category, a two-line title and one
 * row of board · qualification · code.
 * No description, badge, rating, price or count (UI_GUIDELINES §5).
 */
export function CourseCard({ course, headingLevel = 3 }: { course: CourseSummary; headingLevel?: 2 | 3 }) {
  const codeTerm = getBoardTerms(course.board.slug).codeTerm;
  const showCode = Boolean(codeTerm && course.subject.code);
  const titleId = `${course.slug}-title`;
  const catId = `${course.slug}-cat`;
  const metaId = `${course.slug}-meta`;
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <li className="cc">
      <Link
        className="cc__link"
        href={routes.course(course.slug)}
        aria-labelledby={titleId}
        aria-describedby={`${catId} ${metaId}`}
      >
        <CourseCover cover={courseCoverOf(course)} />
        <div className="cc__body">
          <p className={`cc__cat${course.category === "crash-courses" ? " cc__cat--crash" : ""}`} id={catId}>
            {getCourseCategory(course.category).label}
          </p>
          <Heading className="cc__title" id={titleId}>
            {keepWordsWhole(course.title)}
          </Heading>
          <p className="cc__meta" id={metaId}>
            {course.board.code} · {course.qualification.name}
            {showCode ? (
              <>
                {" · "}
                <span className="sr-only">{codeTerm}</span> {course.subject.code}
              </>
            ) : null}
          </p>
        </div>
      </Link>
    </li>
  );
}
