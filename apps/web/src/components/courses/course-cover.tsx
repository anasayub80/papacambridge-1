import { COURSE_CATEGORIES, getCourseCategory, UNCATEGORISED_COURSE_LABEL, type CourseCategoryId, type CourseSummary } from "@/data/course-model";
import { currentCourseSlug, formerCourseCategory } from "@/data/former-course-categories";
import { getBoardTerms } from "@/data/curriculum";
import type { CatalogCourse } from "@/data/library-catalog";
import { BRAND_MANIFEST } from "@papacambridge/theme";
import { BookOpen, ListTree, PenLine, Play, type LucideIcon } from "lucide-react";

/**
 * One icon per course category (owner brief, 16 Dec 2026; the owner's three categories, 17 Dec 2026).
 * The yearly and topical solved categories take the icons of the study packs they match (Solved
 * Papers, Topical Papers), so the shop and the courses use one icon for one idea. Keyed by category
 * id, so a new category needs its icon here.
 */
export const COURSE_ICONS: Readonly<Record<CourseCategoryId, LucideIcon>> = {
  "full-syllabus": BookOpen,
  "yearly-solved-past-papers": PenLine,
  "topical-solved-past-papers": ListTree,
};

/** What a course cover prints, all of it from the course's own data. */
export interface CourseCoverSource {
  /** Null: not in a category yet, so the cover prints no type (and keeps that course's earlier colour). */
  readonly category: CourseCategoryId | null;
  /** "CAIE". */
  readonly boardCode: string;
  /** "IGCSE". */
  readonly qualification: string;
  /** "Mathematics". */
  readonly subject: string;
  /** "0580", only where the board shows a code; null or absent otherwise. */
  readonly code?: string | null;
}

/** A course's cover, from the course list (cards, the catalogue, the course page). */
export function courseCoverOf(course: Pick<CourseSummary, "category" | "board" | "qualification" | "subject">): CourseCoverSource {
  const showCode = Boolean(getBoardTerms(course.board.slug).codeTerm && course.subject.code);
  return {
    category: course.category,
    boardCode: course.board.code,
    qualification: course.qualification.name,
    subject: course.subject.name,
    code: showCode ? course.subject.code : null,
  };
}

/** An owned course's cover in My Library, from the light copy the server sends (its code is already null where the board shows none). */
export function libraryCourseCover(
  course: Pick<CatalogCourse, "category" | "boardCode" | "qualificationName" | "subjectName" | "code">,
): CourseCoverSource {
  return {
    category: course.category,
    boardCode: course.boardCode,
    qualification: course.qualificationName,
    subject: course.subjectName,
    code: course.code,
  };
}

/**
 * The cover of a course line in the cart, checkout or wishlist, from what the line keeps: its id is
 * the course slug, which ends with the category's slug suffix (older lines: the category's name, or
 * a name from before the owner's three categories), and its context starts with the level
 * ("IGCSE · Mathematics 0580"). A line for a course with no category yet gets a cover with no type.
 * Null when the rest is missing, so the line keeps its plain tile.
 */
export function courseLineCover(line: {
  readonly id?: string;
  readonly category: string;
  readonly boardCode?: string;
  readonly context?: string;
  readonly subject?: string;
  readonly code?: string;
}): CourseCoverSource | null {
  const slug = currentCourseSlug(line.id ?? "");
  const found =
    COURSE_CATEGORIES.find((entry) => slug.endsWith(`-${entry.slugSuffix}`)) ??
    COURSE_CATEGORIES.find((entry) => entry.title === line.category);
  const category = found ? found.id : line.category === UNCATEGORISED_COURSE_LABEL ? null : formerCourseCategory(line.category);
  const level = line.context?.split(" · ")[0];
  if (category === undefined || !level || !line.subject || !line.boardCode) return null;
  return { category, boardCode: line.boardCode, qualification: level, subject: line.subject, code: line.code ?? null };
}

/** The brand's pixel motif (Design Assets pack, `illustrations/brand-pixel-motif.svg`), as on the study-pack cover. */
function PixelMotif() {
  return (
    <svg className="ccov__motif" viewBox="0 0 240 240" aria-hidden="true" focusable="false">
      <rect x="28" y="22" width="38" height="38" rx="5" opacity=".95" />
      <rect x="76" y="62" width="29" height="29" rx="4" opacity=".55" />
      <rect x="132" y="43" width="35" height="35" rx="5" opacity=".75" />
      <rect x="175" y="86" width="43" height="43" rx="5" opacity=".35" />
      <rect x="102" y="120" width="37" height="37" rx="5" opacity=".6" />
      <rect x="151" y="169" width="34" height="34" rx="5" opacity=".25" />
      <rect x="65" y="178" width="25" height="25" rx="4" opacity=".45" />
    </svg>
  );
}

/**
 * The course cover (owner brief, 16 Dec 2026): the 16:9 equal of the study-pack cover
 * (`ProductCover`), composed in type from the course's own data, so it is sharp at every size and
 * costs no image request beyond the shared logo. The official logo and the course type with its icon
 * along the top; board, subject (the largest line) and the code box with the level below; the
 * brand's pixel motif in the bottom-right corner. The bottom-left corner stays clear for the card's
 * play glyph and the course page's preview button. One printed colour per course type
 * (`--cover-course-*`), the same in both themes; the type is in words and an icon too, so colour is
 * never the only difference. No subject artwork, board logos, endorsements or contents.
 *
 * Every course surface draws this one component: course cards (homepage row, catalogue, board pages,
 * related courses), the course page, My Library, and cart, checkout and wishlist lines. Styles and
 * sizes are in `app/covers.css`; type is set in cqi, so a cover reads the same at any width, and
 * below 200px wide it keeps the logo, subject, code and type icon only.
 *
 * Decorative (`aria-hidden`): the card or line names the course.
 */
export function CourseCover({ cover, className = "" }: { cover: CourseCoverSource; className?: string }) {
  const Icon = cover.category ? COURSE_ICONS[cover.category] : null;
  const logo = BRAND_MANIFEST.wordmarkDark;
  const name = cover.subject;
  const long = name.length > 26 ? "xl" : name.length > 16 ? "l" : undefined;
  // The category's own name: never shortened (owner brief, 17 Dec 2026).
  const type = cover.category ? getCourseCategory(cover.category).title : null;
  return (
    <span className={`cc__cover ccov ccov--${cover.category ?? "uncategorised"} ${className}`} aria-hidden="true">
      <span className="ccov__face">
        <span className="ccov__top">
          {/* A plain img: the 8 KB wordmark is shared with the pack covers and cached after the first. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="ccov__logo" src={logo.src} alt="" width={logo.width} height={logo.height} loading="lazy" decoding="async" />
          {/* A long type ("Yearly Solved Past Papers Video Courses") is set a size smaller and may take two lines. */}
          {type && Icon ? (
            <span className="ccov__type" data-long={type.length > 18 ? "" : undefined}>
              <Icon width={16} height={16} strokeWidth={2} />
              <span>{type}</span>
            </span>
          ) : null}
        </span>
        <span className="ccov__level">{cover.boardCode}</span>
        <span className="ccov__subject" data-long={long}>
          {name}
        </span>
        <span className="ccov__code">
          {cover.code ? <span className="pc-tabular">{cover.code}</span> : null}
          <span>{cover.qualification}</span>
        </span>
        <PixelMotif />
      </span>
      <span className="cc__play">
        <Play width={16} height={16} strokeWidth={2.2} />
      </span>
    </span>
  );
}
