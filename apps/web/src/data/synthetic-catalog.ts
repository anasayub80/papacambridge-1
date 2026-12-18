import { routes } from "@/lib/routes";
import { EXAM_BOARDS, type BoardSlug } from "./boards";
import { COMPILED_PAST_PAPERS_ID, COMPILED_PAST_PAPERS_TITLE } from "./compiled-past-papers";
import { getCourseSummaries } from "./course-list";
import { getCourseCategory } from "./course-model";
import { getBoardTerms, getQualifications, getSubjects } from "./curriculum";
import { hasMcqContent } from "./mcq/registry";
import {
  getPastPapers,
  paperDetail,
  paperHeading,
  resolvePaperQuery,
  type PaperQueryMatch,
} from "./past-papers";

export type SearchItemKind =
  | "board"
  | "qualification"
  | "subject"
  | "paper"
  | "resource"
  | "course";

export interface SearchableItem {
  readonly id: string;
  readonly kind: SearchItemKind;
  readonly title: string;
  readonly subtitle: string;
  readonly boardSlug: BoardSlug;
  readonly boardCode: string;
  readonly qualification?: string;
  readonly syllabusCode?: string;
  readonly aliasCodes?: readonly string[];
  readonly paperIdentifier?: string;
  readonly href: string;
  readonly accessLabel: "Free preview" | "Synthetic resource" | "Course preview" | "Board hub";
  readonly keywords: readonly string[];
}

export interface SyntheticProductCategory {
  readonly id: string;
  readonly title: string;
  readonly categoryTag: string;
  readonly description: string;
  readonly formatNote: string;
  readonly href: string;
}

/**
 * Board, qualification and subject results are generated from the curriculum fixtures, so search
 * and the discovery pages always agree on names, codes and URLs.
 */
function buildDiscoveryItems(): SearchableItem[] {
  const items: SearchableItem[] = [];
  for (const board of EXAM_BOARDS) {
    const terms = getBoardTerms(board.slug);
    const qualifications = getQualifications(board.slug);
    items.push({
      id: `board-${board.slug}`,
      kind: "board",
      title: terms.displayName,
      subtitle: qualifications.map((q) => q.name).join(" · "),
      boardSlug: board.slug,
      boardCode: board.code,
      href: routes.board(board.slug),
      accessLabel: "Board hub",
      keywords: [...terms.keywords, ...qualifications.map((q) => q.name), "exam board"],
    });

    for (const qualification of qualifications) {
      const subjects = getSubjects(board.slug, qualification.slug);
      items.push({
        id: `qual-${board.slug}-${qualification.slug}`,
        kind: "qualification",
        title: `${board.code} ${qualification.name}`,
        subtitle: subjects.length === 1 ? "1 subject" : `${subjects.length} subjects`,
        boardSlug: board.slug,
        boardCode: board.code,
        qualification: qualification.name,
        href: routes.qualification(board.slug, qualification.slug),
        accessLabel: "Free preview",
        keywords: [...terms.keywords, qualification.name, terms.qualificationTerm],
      });

      for (const subject of subjects) {
        const code = subject.code && terms.codeTerm ? `${terms.codeTerm} ${subject.code}` : null;
        items.push({
          id: `subj-${board.slug}-${subject.slug}`,
          kind: "subject",
          title: subject.name,
          subtitle: [`${board.code} ${qualification.name}`, code, subject.tiers]
            .filter(Boolean)
            .join(" · "),
          boardSlug: board.slug,
          boardCode: board.code,
          qualification: qualification.name,
          ...(subject.code ? { syllabusCode: subject.code } : {}),
          ...(subject.aliasCodes ? { aliasCodes: subject.aliasCodes } : {}),
          href: routes.subject(board.slug, qualification.slug, subject.slug),
          accessLabel: "Free preview",
          keywords: [...terms.keywords, subject.name, subject.tiers ?? "", "subject"].filter(Boolean),
        });

        // One "past papers" result per subject with a sample listing (never one per paper:
        // exact paper identifiers are resolved on demand by `paperSearchItems`).
        const papers = getPastPapers(subject);
        if (papers) {
          const years = papers.groups.map((group) => group.year);
          items.push({
            id: `papers-${board.slug}-${subject.slug}`,
            kind: "paper",
            title: `${subject.name} past papers`,
            subtitle: [`${board.code} ${qualification.name}`, code, `${Math.min(...years)}–${Math.max(...years)} samples`]
              .filter(Boolean)
              .join(" · "),
            boardSlug: board.slug,
            boardCode: board.code,
            qualification: qualification.name,
            ...(subject.code ? { syllabusCode: subject.code } : {}),
            ...(subject.aliasCodes ? { aliasCodes: subject.aliasCodes } : {}),
            href: routes.pastPapers(board.slug, qualification.slug, subject.slug),
            accessLabel: "Free preview",
            keywords: [...terms.keywords, subject.name, "past papers", "question papers", "mark schemes"],
          });
        }

        // Subjects with prepared multiple-choice papers (Phase 1B.3): one result each.
        if (hasMcqContent(`${board.slug}/${qualification.slug}/${subject.slug}`)) {
          items.push({
            id: `mcq-${board.slug}-${subject.slug}`,
            kind: "paper",
            title: `${subject.name} multiple-choice practice`,
            subtitle: [`${board.code} ${qualification.name}`, code, "Solve online and get marked"].filter(Boolean).join(" · "),
            boardSlug: board.slug,
            boardCode: board.code,
            qualification: qualification.name,
            ...(subject.code ? { syllabusCode: subject.code } : {}),
            ...(subject.aliasCodes ? { aliasCodes: subject.aliasCodes } : {}),
            href: routes.mcqSubject(board.slug, qualification.slug, subject.slug),
            accessLabel: "Free preview",
            keywords: [...terms.keywords, subject.name, "multiple choice", "mcq", "solver", "practice", "quiz"],
          });
        }
      }
    }
  }
  return items;
}

/**
 * Strictly synthetic preview catalog for frontend-only search and UI demos.
 * Does not represent verified launch inventory, approved pricing or live content rights.
 */
const CONTENT_ITEMS: readonly SearchableItem[] = [
  // Educational Resources & Products
  {
    id: "res-0580-topical",
    kind: "resource",
    title: "IGCSE Mathematics 0580 — Topical Past Papers (Synthetic)",
    subtitle: "Resource collection · Topic-grouped worked solutions",
    boardSlug: "caie",
    boardCode: "CAIE",
    qualification: "IGCSE",
    syllabusCode: "0580",
    href: routes.product("caie-igcse-mathematics-0580-topical-papers"),
    accessLabel: "Synthetic resource",
    keywords: ["topical", "solved", "pack", "0580", "mathematics", "notes"],
  },
  {
    id: "res-0625-predicted",
    kind: "resource",
    title: "IGCSE Physics 0625 — Predicted Papers (Synthetic)",
    subtitle: "Exam session preparation collection · Variant-aware preview",
    boardSlug: "caie",
    boardCode: "CAIE",
    qualification: "IGCSE",
    syllabusCode: "0625",
    href: routes.product("caie-igcse-physics-0625-predicted-papers"),
    accessLabel: "Synthetic resource",
    keywords: ["predicted", "guess papers", "0625", "physics", "mock"],
  },
  {
    id: "res-caie-timetable",
    kind: "resource",
    title: "CAIE Exam Timetables — Zones 1 to 6 & UK",
    subtitle: "Session schedules organized by administrative zone",
    boardSlug: "caie",
    boardCode: "CAIE",
    href: routes.timetables("caie"),
    accessLabel: "Free preview",
    keywords: ["timetable", "schedule", "zone", "exam dates", "caie"],
  },
];

/** Sample courses come from the course list, so search, cards and course pages always agree. */
function buildCourseItems(): SearchableItem[] {
  return getCourseSummaries().map((course) => {
    const category = getCourseCategory(course.category);
    const terms = getBoardTerms(course.board.slug);
    return {
      id: `course-${course.slug}`,
      kind: "course",
      title: course.title,
      subtitle: `${category.label} · ${course.board.code} ${course.qualification.name}`,
      boardSlug: course.board.slug,
      boardCode: course.board.code,
      qualification: course.qualification.name,
      ...(course.subject.code ? { syllabusCode: course.subject.code } : {}),
      ...(course.subject.aliasCodes ? { aliasCodes: course.subject.aliasCodes } : {}),
      href: routes.course(course.slug),
      accessLabel: "Course preview",
      keywords: [
        "course",
        "video",
        category.title,
        category.label,
        course.subject.name,
        course.qualification.name,
        ...terms.keywords,
      ],
    };
  });
}

export const SYNTHETIC_SEARCH_ITEMS: readonly SearchableItem[] = [
  ...buildDiscoveryItems(),
  ...CONTENT_ITEMS,
  ...buildCourseItems(),
];

function matchToItem(match: PaperQueryMatch): SearchableItem | null {
  const { subject, collection, paper, group, doc } = match;
  const board = EXAM_BOARDS.find((b) => b.slug === subject.boardSlug);
  const qualification = getQualifications(subject.boardSlug).find((q) => q.slug === subject.qualificationSlug);
  if (!board || !qualification || !group) return null;
  const base = {
    boardSlug: board.slug,
    boardCode: board.code,
    qualification: qualification.name,
    ...(subject.code ? { syllabusCode: subject.code } : {}),
    accessLabel: "Free preview" as const,
    keywords: [],
  };
  if (paper) {
    const yy = String(paper.year).slice(-2);
    const detail = paperDetail(paper);
    const docName = doc && doc !== "qp" ? collection.rules.docs[doc].label : null;
    return {
      ...base,
      id: `paper-${(subject.code ?? subject.slug).toLowerCase()}-${paper.component.toLowerCase()}-${paper.session.id}${yy}`,
      kind: "paper",
      title: `${paper.identifier ?? paperHeading(collection, paper)} — ${subject.name} ${paperHeading(collection, paper)}`,
      subtitle: [`${board.code} ${qualification.name}`, `${paper.session.label} ${paper.year}`, detail, docName]
        .filter(Boolean)
        .join(" · "),
      ...(paper.identifier ? { paperIdentifier: paper.identifier } : {}),
      href: routes.paper(board.slug, qualification.slug, subject.slug, paper.slug, doc && doc !== "qp" ? { doc } : {}),
    };
  }
  return {
    ...base,
    id: `series-${board.slug}-${subject.slug}-${group.key}`,
    kind: "paper",
    title: `${subject.name}${subject.code ? ` ${subject.code}` : ""} — ${group.session.label} ${group.year} papers`,
    subtitle: `${board.code} ${qualification.name} · ${group.papers.length} sample papers in this series`,
    href: routes.pastPapers(board.slug, qualification.slug, subject.slug, {
      year: String(group.year),
      session: group.session.id,
    }),
  };
}

/**
 * Results for a pasted paper identifier ("0580/42/M/J/25", "9709_w25_qp_12", "8461/1H/Jun/25"):
 * the exact paper, or the series when no component is given. Built on demand from the
 * generated fixtures, so search never ships an index of every paper.
 */
export function paperSearchItems(query: string): SearchableItem[] {
  return resolvePaperQuery(query)
    .map(matchToItem)
    .filter((item): item is SearchableItem => item !== null);
}

export const EDUCATIONAL_RESOURCES = [
  {
    id: "past-papers",
    title: "Past Papers",
    scope: "Question papers, mark schemes & thresholds",
  },
  {
    id: "syllabuses",
    title: "Syllabuses",
    scope: "Board specifications by exam year",
  },
  {
    id: "timetables",
    title: "Exam Timetables",
    scope: "Session dates & administrative zones",
  },
] as const;

export const EXISTING_PRODUCT_CATEGORIES: readonly SyntheticProductCategory[] = [
  {
    id: "predicted-papers",
    title: "Predicted Papers",
    categoryTag: "Upcoming series",
    description: "Exam-style practice papers tailored for upcoming sessions.",
    formatNote: "By session & variant",
    href: routes.products({ type: "predicted-papers" }),
  },
  {
    id: "solved-papers",
    title: "Solved Past Papers",
    categoryTag: "Worked answers",
    description: "Step-by-step solutions written to match mark-scheme method.",
    formatNote: "Yearly & topical",
    href: routes.products({ type: "solved-papers" }),
  },
  {
    id: "topical-papers",
    title: "Topical Past Papers",
    categoryTag: "By chapter",
    description: "Past questions sorted by syllabus topic for targeted revision.",
    formatNote: "Topic-indexed products",
    href: routes.products({ type: "topical-papers" }),
  },
  {
    id: "practice-papers",
    title: "Practice/Mock Papers",
    categoryTag: "Exam practice",
    description: "Full-length mock papers with structured answer guides.",
    formatNote: "Timed mock sets",
    href: routes.products({ type: "practice-papers" }),
  },
  {
    id: COMPILED_PAST_PAPERS_ID,
    title: COMPILED_PAST_PAPERS_TITLE,
    categoryTag: "Multi-year",
    description: "Multi-year paper bundles organized cleanly by component.",
    formatNote: "Ready-to-study bundles",
    href: routes.products({ type: COMPILED_PAST_PAPERS_ID }),
  },
  {
    id: "notes-and-books",
    title: "Premium Notes/Books",
    categoryTag: "Study guides",
    description: "Focused revision notes and recommended subject coursebooks.",
    formatNote: "Subject reference",
    href: routes.products({ type: "notes-and-books" }),
  },
] as const;
