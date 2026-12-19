import type { BoardSlug, ExamBoardCandidate } from "@/data/boards";
import { COMPILED_PAST_PAPERS_ID, COMPILED_PAST_PAPERS_TITLE } from "@/data/compiled-past-papers";
import { COURSE_MENU_ORDER, getCourseCategory } from "@/data/course-model";
import { getQualifications, getSubjects } from "@/data/curriculum";
import { freeFeatureHref, freeFeatures, type FreeFeatureId } from "@/data/free-features";
import { TOPICAL_SOLVED_ID, TOPICAL_SOLVED_TITLE, YEARLY_SOLVED_ID, YEARLY_SOLVED_TITLE } from "@/data/solved-past-papers";
import { COMPARE_ID, featurePageHref, planComparison } from "@/data/plan-comparison";
import { PRICING_PATH } from "@/data/pricing";
import { REVISION_NOTES_ID, REVISION_NOTES_TITLE } from "@/data/revision-notes-product";
import { BULK_DOWNLOAD_BENEFIT, FULL_SYLLABUS_BENEFIT, planLevels, TOPICAL_VIDEO_BENEFIT, YEARLY_VIDEO_BENEFIT } from "@/data/student-plans";
import { routes } from "@/lib/routes";

/**
 * The bare icons of the Features menu's rows (`menu-link-text.tsx` draws them; owner, 19 Dec 2026).
 * Each is the icon the site already gives that feature (the Free Features page, the shop's category
 * glyphs, the plans page's course icons), told apart where two would match inside one menu.
 */
export type MenuIconId =
  | "file-text"
  | "files"
  | "file-check"
  | "pen-line"
  | "list-tree"
  | "clipboard-check"
  | "monitor-play"
  | "circle-play"
  | "list-video"
  | "list-checks"
  | "layers"
  | "book-marked";

/**
 * `sub` is a muted line under the label. `premium` marks a premium destination with the bare crown
 * (owner brief, 18 Dec 2026), in the header drawer and the phone menu alike; access stays the access
 * rule's job, never the menu's. `icon` draws a bare icon before the label in the header drawer (the
 * Features menu, owner 19 Dec 2026); the phone sheet shows names only.
 */
export type NavLink = { label: string; href: string; sub?: string; premium?: true; icon?: MenuIconId };
/**
 * A column: an optional heading (a link when `href` is set), its links and an "All …" link.
 * `premium` puts the crown beside the heading.
 */
export type NavGroup = { label?: string; href?: string; premium?: true; items: NavLink[]; more?: NavLink };
export type NavMenuId = "papers" | "predicted" | "courses" | "features" | "resources" | "plans";
/** `footer`: "All …" links for the whole menu, under its columns (Features: its two overview pages). */
export type NavMenu = { id: NavMenuId; label: string; groups: NavGroup[]; footer?: NavLink[] };

/**
 * The header's order (owner, 14 Dec 2026): Past Papers, Predicted Papers, Courses, More, then Plans
 * last, in the header and the phone menu alike, with the gradient plans icon; "More" replaces
 * "Others" (12 Dec 2026 label). Plans is a menu of the chosen board's levels (owner, 15 Dec 2026: the
 * level is chosen here, no longer on the plans page). The rest of the site still says Student Plans.
 * Features joins between Courses and More (owner, 19 Dec 2026, `qa/briefs/features-menu-brief.md`).
 */
export const NAV_ORDER = ["papers", "predicted", "courses", "features", "resources", "plans"] as const;
export type NavEntryId = (typeof NAV_ORDER)[number];
export const STUDENT_PLANS_LINK = { id: "plans", label: "Plans", href: PRICING_PATH } as const;

/** The plans page for one board and level: the header's Plans menu links here. */
export function plansLevelHref(board: BoardSlug, level: string): string {
  return `${PRICING_PATH}?${new URLSearchParams({ board, level }).toString()}`;
}

/** The owner's order for CAIE's predicted-paper levels (owner's menu, 12 Dec 2026). */
const PREDICTED_ORDER: Partial<Record<BoardSlug, readonly string[]>> = { caie: ["as-a-level", "o-level", "igcse"] };

/**
 * The Plans page's "Compare Student Plans" table (`COMPARE_ID`): every Student Plan benefit, Go to
 * Ultra. The Premium Features page (owner brief, 18 Dec 2026), on the chosen board: Features › "All
 * premium features" opens it (19 Dec 2026).
 */
export function premiumFeaturesHref(board: BoardSlug | null): string {
  return `${PRICING_PATH}${board ? `?${new URLSearchParams({ board }).toString()}` : ""}#${COMPARE_ID}`;
}

/**
 * The Free Features page (owner, 18 Dec 2026, approving a small page): the free features from the
 * approved classification (`data/free-features.ts`): Past Papers, MCQ Practice and Flashcards, each
 * opening its page on the chosen board. Features › "All free features" opens it (19 Dec 2026).
 */
export function freeFeaturesHref(board: BoardSlug | null): string {
  return routes.freeFeatures({ board });
}

/**
 * The Features menu's rows (owner, 19 Dec 2026): each feature the site has with a page of its own, in
 * the categories of the plans page's "Compare Student Plans" (the Premium Features page), free ones
 * first in each. Free: an entry of the Free Features page (`freeFeatures()`, `FEATURE_RULES`' free
 * tier), shown only while it is free. Premium, with the crown: a Student Plan benefit, by its name in
 * the comparison, opening the page its row there opens (`featurePageHref`).
 *
 * Left out until the owner decides: Write Papers Online, Full Featured Annotation and Mark My Answers
 * (used inside a paper, with no page of their own: their row opens the board's past papers) and Track
 * Your Progress (a plan benefit whose free rule is only proposed); Study Assistant, AI Instructor
 * 24/7 Calling, the AI usage levels, Ad-Free and the Parent / Guardian Dashboard have no public page.
 */
type FeatureRow =
  | { readonly free: FreeFeatureId; readonly icon: MenuIconId }
  | { readonly benefit: string; readonly label?: string; readonly icon: MenuIconId };
const FEATURE_COLUMNS: readonly { readonly category: string; readonly rows: readonly FeatureRow[] }[] = [
  {
    category: "papers",
    // The Past Papers menu's order, then the mock papers.
    rows: [
      { free: "past-papers", icon: "file-text" },
      // Bulk Downloading is the plans' name for Compiled Past Papers; menus keep the product's name.
      { benefit: BULK_DOWNLOAD_BENEFIT, label: COMPILED_PAST_PAPERS_TITLE, icon: "files" },
      { benefit: YEARLY_SOLVED_TITLE, icon: "file-check" },
      { benefit: TOPICAL_SOLVED_TITLE, icon: "pen-line" },
      { benefit: "Topical Past Papers", icon: "list-tree" },
      { benefit: "Practice/Mock Papers", icon: "clipboard-check" },
    ],
  },
  {
    category: "video",
    // The Courses menu's order.
    rows: [
      { benefit: FULL_SYLLABUS_BENEFIT, icon: "monitor-play" },
      { benefit: YEARLY_VIDEO_BENEFIT, icon: "circle-play" },
      { benefit: TOPICAL_VIDEO_BENEFIT, icon: "list-video" },
    ],
  },
  {
    category: "study",
    rows: [
      { free: "mcq-solver", icon: "list-checks" },
      { free: "flashcards", icon: "layers" },
      { benefit: REVISION_NOTES_TITLE, icon: "book-marked" },
    ],
  },
];

function featuresMenu(board: ExamBoardCandidate | null, pastPapersHref: string | undefined): NavMenu {
  const slug = board?.slug ?? null;
  const comparison = planComparison().categories;
  const rows = new Map(comparison.flatMap((category) => category.rows).map((row) => [row.name, row]));
  const free = new Map(freeFeatures().map((feature) => [feature.id, feature]));
  const link = (row: FeatureRow): NavLink[] => {
    if ("free" in row) {
      const feature = free.get(row.free);
      if (!feature) return [];
      // Past Papers opens where the Past Papers menu's does (the board's levels, or the level's subjects).
      const href = row.free === "past-papers" && pastPapersHref ? pastPapersHref : freeFeatureHref(row.free, slug);
      return [{ label: feature.title, href, icon: row.icon }];
    }
    const benefit = rows.get(row.benefit);
    if (!benefit?.page) return [];
    return [{ label: row.label ?? benefit.name, href: featurePageHref(benefit.page, slug), premium: true, icon: row.icon }];
  };
  return {
    id: "features",
    label: "Features",
    groups: FEATURE_COLUMNS.map((column) => {
      const title = comparison.find((category) => category.id === column.category)!.title;
      return { label: board ? `${title} · ${board.code}` : title, items: column.rows.flatMap(link) };
    }).filter((group) => group.items.length > 0),
    footer: [
      { label: "All free features", href: freeFeaturesHref(slug) },
      { label: "All premium features", href: premiumFeaturesHref(slug), premium: true },
    ],
  };
}

/**
 * The chosen board's levels that have products (predicted papers are sold per subject at those
 * levels): CAIE's in the owner's order, other boards' in their own order. Another board's levels are
 * never listed (owner brief, 14 Dec 2026).
 */
function predictedLevels(board: BoardSlug) {
  const order = PREDICTED_ORDER[board] ?? [];
  const rank = (slug: string) => (order.includes(slug) ? order.indexOf(slug) : order.length);
  return getQualifications(board)
    .filter((qualification) => getSubjects(board, qualification.slug).some((subject) => subject.resources.includes("study-packs")))
    .sort((a, b) => rank(a.slug) - rank(b.slug));
}

/**
 * Destinations shared by the header menus and the phone menu: the owner's menus (12 Dec 2026),
 * in the owner's order with the owner's labels. Every item opens a real page, a real catalog
 * filter, or an honest "not available yet" page (`routes.notBuilt`).
 *
 * `pastPapersHref` is where Past Papers starts: the board's levels, then the level's subjects
 * (`useBoardPastPapersHref`). Like Topical Past Papers and Syllabus, a subject chosen there opens
 * that resource, never the subject page that asks for it again.
 *
 * There is no standalone Revision Notes section or page (owner brief, 14 Dec 2026). Revision Notes,
 * under More › Study resources, is the notes product (once Premium Notes/Books; owner brief, 18 Dec 2026).
 *
 * Past Papers lists the resource categories (owner brief, 14 Dec 2026, "Unified catalogue"), in two
 * columns side by side since the owner's brief of 18 Dec 2026 (which replaces the 14 Dec "no Free
 * group" rule): Free resources, the papers everyone can read online; Premium resources, with the crown,
 * the catalogue's Compiled Past Papers (owner, 15 Dec 2026), Yearly and Topical Solved Past Papers (two
 * categories since 18 Dec 2026) and Topical Past Papers (a product only, owner 18 Dec 2026), then
 * "All {board} products". The split follows the approved classification (`FEATURE_RULES`: past papers
 * free, products sold separately); what a student can open stays the access rule's job
 * (lib/access/resource-access.ts), never the menu's.
 *
 * More (owner brief, 18 Dec 2026): Exam information unchanged; Study resources is Practice/Mock Papers,
 * Revision Notes and "All {board} resources" (MCQ Practice and Flashcards left it, and More products is
 * gone). Its Features column (Free Features, Premium Features) became the top-level Features menu
 * (owner, 19 Dec 2026, `featuresMenu`), so More has two columns.
 */
export function navMenus(board: ExamBoardCandidate | null, pastPapersHref?: string): NavMenu[] {
  // Until a board is chosen, every board-specific link opens the board list first (never a
  // silent default board), and no group names a board.
  const slug = board?.slug ?? null;
  const at = (label: string) => (board ? `${label} · ${board.code}` : label);
  const forBoard = (href: (slug: BoardSlug) => string) => (slug ? href(slug) : routes.boards());
  const predicted = slug ? predictedLevels(slug) : [];
  return [
    {
      id: "papers",
      label: "Past Papers",
      groups: [
        {
          label: at("Free resources"),
          items: [{ label: "Past Papers", sub: "Question papers and mark schemes by year", href: pastPapersHref ?? forBoard(routes.boardPastPapers) }],
        },
        {
          label: at("Premium resources"),
          premium: true,
          items: [
            // The catalogue's Compiled Past Papers category: each subject's years in one product.
            { label: COMPILED_PAST_PAPERS_TITLE, sub: "Several years of a subject's papers in one product", href: routes.products({ type: COMPILED_PAST_PAPERS_ID, board: slug }) },
            // Yearly and topical solutions: two categories, each its own products (owner brief, 18 Dec 2026).
            { label: YEARLY_SOLVED_TITLE, sub: "Step-by-step solutions to whole papers, year by year", href: routes.products({ type: YEARLY_SOLVED_ID, board: slug }) },
            { label: TOPICAL_SOLVED_TITLE, sub: "Step-by-step solutions to questions, by topic", href: routes.products({ type: TOPICAL_SOLVED_ID, board: slug }) },
            // Sold only as products (owner, 18 Dec 2026): there are no free topical papers pages.
            { label: "Topical Past Papers", sub: "Past-paper questions by topic", href: routes.products({ type: "topical-papers", board: slug }) },
          ],
          more: { label: board ? `All ${board.code} products` : "All products", href: routes.products({ board: slug }) },
        },
      ],
    },
    {
      id: "predicted",
      label: "Predicted Papers",
      groups: [
        {
          label: at("By level"),
          items: slug
            ? predicted.map((qualification) => ({
              label: qualification.name,
              href: routes.products({ type: "predicted-papers", board: slug, qualification: qualification.slug }),
            }))
            : [{ label: "Choose your exam board", sub: "Predicted papers are listed by board", href: routes.boards() }],
          ...(slug ? { more: { label: `All ${board!.code} predicted papers`, href: routes.products({ type: "predicted-papers", board: slug }) } } : {}),
        },
      ],
    },
    {
      id: "courses",
      label: "Courses",
      groups: [
        {
          // One label set with the catalogue's filters and the footer: the course model's titles (D5).
          items: COURSE_MENU_ORDER.map((id) => ({ label: getCourseCategory(id).title, href: routes.courses({ category: id, board: slug }) })),
          more: { label: board ? `All ${board.code} courses` : "All courses", href: routes.courses({ board: slug }) },
        },
      ],
    },
    featuresMenu(board, pastPapersHref),
    {
      id: "resources",
      label: "More",
      groups: [
        {
          label: at("Exam information"),
          items: [
            { label: "Syllabus", href: forBoard(routes.boardSyllabuses) },
            { label: "Timetable", href: forBoard(routes.timetables) },
            { label: "Grade Thresholds", href: routes.notBuilt("grade-thresholds") },
            { label: "Exam Prep Guidance", href: routes.notBuilt("exam-prep-guidance") },
          ],
        },
        {
          // Owner brief, 18 Dec 2026: the two products from the removed More products group, then the
          // board's study library. MCQ Practice and Flashcards moved out (Free Features below).
          label: at("Study resources"),
          items: [
            { label: "Practice/Mock Papers", sub: "Full-length mock papers", href: routes.products({ type: "practice-papers", board: slug }) },
            { label: REVISION_NOTES_TITLE, sub: "Focused notes for the current syllabus", href: routes.products({ type: REVISION_NOTES_ID, board: slug }) },
          ],
          more: { label: board ? `All ${board.code} resources` : "All resources", href: forBoard(routes.boardResources) },
        },
      ],
    },
    {
      // Student Plans are sold by board and level, and the level is chosen here (owner, 15 Dec 2026):
      // the board's plan levels (CAIE: O Level, IGCSE, AS Level, A Level, Both AS & A Level), each opening
      // the plans for that level. Without a board, the plans page asks for one first.
      id: "plans",
      label: STUDENT_PLANS_LINK.label,
      groups: [
        {
          label: at("By level"),
          items: slug
            ? planLevels(slug).map((level) => ({ label: level.name, href: plansLevelHref(slug, level.id) }))
            : [{ label: "Choose your exam board", sub: "Plans are sold for one board and level", href: PRICING_PATH }],
        },
      ],
    },
  ];
}

/**
 * Which menu a public path belongs to, for the header's current state. Board routes split in two:
 * a board's past papers (its qualification, subject and past-paper pages) belong to Past
 * Papers; its syllabuses, timetables, notes and resource library to Others. The study-pack
 * catalog belongs to no single menu, so nothing is underlined there.
 */
export type PublicSection = NavEntryId | null;
const BOARD_RESOURCES = new Set(["resources", "syllabuses", "timetables"]);
const LEVEL_RESOURCES = new Set(["syllabuses"]);
// A topic's written note (Phase 1B.4) stays under More: it is a study resource, not a paper.
const SUBJECT_RESOURCES = new Set(["revision-notes", "syllabus"]);
const PREVIEW_SECTIONS: Readonly<Record<string, PublicSection>> = {
  "grade-thresholds": "resources",
  "exam-prep-guidance": "resources",
};

export function publicSection(pathname: string | null): PublicSection {
  if (!pathname) return null;
  const parts = pathname.split("/").filter(Boolean);
  const [root] = parts;
  if (root === "pricing" || root === "pro") return "plans";
  if (root === "courses") return "courses";
  // MCQ Practice and the Free Features page: both in the Features menu (owner, 19 Dec 2026; under More before).
  if (root === "mcq" || root === "free-features") return "features";
  if (root === "preview") return parts.length === 2 ? (PREVIEW_SECTIONS[parts[1]!] ?? null) : null;
  if (root !== "boards") return null;
  // /boards/{board}/{resource}
  if (parts.length >= 3 && BOARD_RESOURCES.has(parts[2]!)) return "resources";
  // /boards/{board}/{qualification}/{resource}: a level's syllabuses
  if (parts.length === 4 && LEVEL_RESOURCES.has(parts[3]!)) return "resources";
  // /boards/{board}/{qualification}/{subject}/{resource}
  if (parts.length >= 5 && SUBJECT_RESOURCES.has(parts[4]!)) return "resources";
  return "papers";
}

export const SIGN_IN_HREF = routes.signIn();
