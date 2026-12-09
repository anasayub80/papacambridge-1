import { ThemeArt, type ArtName } from "@/components/home/theme-art";
import { getCourseCategory, type CourseArt, type CourseSummary } from "@/data/course-model";
import { getBoardTerms } from "@/data/curriculum";
import { routes } from "@/lib/routes";
import { Play } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Course covers. The design-asset pack has no 16:9 course art: its course extracts are ~296×71px
 * strips (and two 188px frames with baked-in play buttons, not used). So each 16:9 cover is
 * composed: the code and subject set in type, and the subject's strip at about its native size
 * along the bottom edge (top and left edges feathered). No illustrations: the owner removed the
 * books illustration (8 Dec 2026).
 */
export const COURSE_ART: Record<CourseArt, ArtName> = {
  math: "courseMaths",
  physics: "coursePhysics",
  biology: "courseBiology",
};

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

/** What a cover needs: the course summary, or the light copy My Library gets from the server. */
export type CoverSource = Pick<CourseSummary, "art"> & {
  readonly board: Pick<CourseSummary["board"], "slug">;
  readonly subject: Pick<CourseSummary["subject"], "code" | "name">;
};

/** The 16:9 cover: code and subject in type over the subject's strip. Decorative. */
export function CourseCover({ course, className = "" }: { course: CoverSource; className?: string }) {
  const showCode = Boolean(getBoardTerms(course.board.slug).codeTerm && course.subject.code);
  return (
    <div className={`cc__cover ${className}`} aria-hidden="true">
      <span className="cc__code">{showCode ? course.subject.code : course.subject.name}</span>
      {showCode ? <span className="cc__subject">{course.subject.name}</span> : null}
      <span className="cc__art">
        <ThemeArt name={COURSE_ART[course.art]} className="cc__img" />
      </span>
      <span className="cc__play">
        <Play width={16} height={16} strokeWidth={2.2} />
      </span>
    </div>
  );
}

/**
 * The course card (homepage row, catalog grid, related courses): one link named by the title, a
 * 16:9 cover, then the category, a two-line title and one row of board · qualification · code.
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
        <CourseCover course={course} />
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
