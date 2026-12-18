import type { PaperCoverage } from "@/lib/access/ai-marking-access";
import type { SolvedType } from "@/lib/commerce/solved-type";
import { routes } from "@/lib/routes";
import type { ProductType } from "./products";
import { courseCategoryName, type CourseCategoryId } from "./course-model";

/*
 * Synthetic ownership fixtures for My Library (Phase 1B.5), shown only to the sample student
 * (activity "sample") and tagged "Sample" wherever they appear. Nothing here is a real purchase,
 * order, entitlement or access term: PRODUCT §4 leaves product formats, fulfilment, download rights
 * and access lengths open, so every term below says it is a sample. Pro never adds anything here:
 * these are bought separately and stay after a Pro pass ends (OWNERSHIP_RULES).
 *
 * Kept light (titles, labels and links only, no catalog import), so Home and the library can show
 * them without loading the product or course catalogs. Tests check every slug, title, label and
 * link against the real fixtures.
 */

/** Whether the sample purchase is usable today. "withdrawn": the product left the catalog. */
export type OwnedStatus = "available" | "expired" | "withdrawn";

export interface OwnedProduct {
  readonly id: string;
  /** Catalog slug; a withdrawn product's slug no longer resolves (tested). */
  readonly productSlug: string;
  readonly type: ProductType | null;
  readonly title: string;
  readonly subjectKey: string;
  /** The product type's title ("Topical Past Papers"), or what the withdrawn product was called. */
  readonly category: string;
  /** A Solved Past Papers purchase's type (the Type chosen at purchase): its cover's colour and name. */
  readonly solvedType?: SolvedType;
  /** The papers chosen at purchase (sample configuration). */
  readonly variations: readonly string[];
  /** The examination session or years it covers. */
  readonly session: string;
  /**
   * The same papers and years as data, for products that hold whole papers: what AI marking in
   * Answer Online reads (lib/access/ai-marking-access.ts). Absent: it holds no whole papers.
   */
  readonly paperCoverage?: PaperCoverage;
  readonly status: OwnedStatus;
  /** Sample access terms: real terms are not decided. */
  readonly terms: string;
  /** Whether this sample's (synthetic) rights allow downloads. Nothing is ever delivered. */
  readonly download: boolean;
  /** Sample purchase day (ISO). */
  readonly purchasedOn: string;
  /** The page it opens with today, or null when there is nothing to open. */
  readonly open: { readonly label: string; readonly href: string } | null;
}

/**
 * How a course is held. Only "purchase" exists today. "pro-included" is the seam for Pro-included
 * video content (1B.6): which crash courses Pro includes is not decided, so no fixture uses it.
 */
export type CourseAccessSource = "purchase" | "pro-included";

export interface OwnedCourse {
  readonly id: string;
  readonly courseSlug: string;
  readonly title: string;
  readonly subjectKey: string;
  /** Null: the course is not in a category yet (`course-model.ts`). */
  readonly category: CourseCategoryId | null;
  /** The category's name, from the course model (never written here). */
  readonly categoryLabel: string;
  readonly source: CourseAccessSource;
  readonly terms: string;
  readonly purchasedOn: string;
  /**
   * Sample progress, used only when this tab has no real progress for the course. "all" = every
   * lesson finished. Null = not started.
   */
  readonly sampleProgress: { readonly completed: readonly string[] | "all"; readonly last: string | null } | null;
}

const TERMS_OPEN = "Sample terms · access length not decided";

export const OWNED_PRODUCTS: readonly OwnedProduct[] = [
  {
    id: "owned-pack",
    productSlug: "caie-igcse-physics-0625-topical-papers",
    type: "topical-papers",
    title: "Physics 0625 Topical Past Papers",
    subjectKey: "caie/igcse/physics-0625",
    category: "Topical Past Papers",
    variations: ["Paper 2", "Paper 4"],
    session: "2022–2026 papers",
    status: "available",
    terms: TERMS_OPEN,
    download: false,
    purchasedOn: "2026-11-20",
    open: { label: "Open topics", href: routes.topical("caie", "igcse", "physics-0625") },
  },
  {
    id: "owned-solved",
    productSlug: "caie-igcse-mathematics-0580-solved-papers",
    type: "solved-papers",
    title: "Mathematics 0580 Solved Past Papers",
    subjectKey: "caie/igcse/mathematics-0580",
    category: "Solved Past Papers",
    // Whole papers by year, as its paper coverage (and AI marking's sample purchase) has it.
    solvedType: "yearly",
    variations: ["Paper 2", "Paper 4"],
    session: "2022–2026 papers",
    paperCoverage: { papers: [2, 4], variants: "all", years: { from: 2022, to: 2026 } },
    status: "available",
    terms: TERMS_OPEN,
    download: true,
    purchasedOn: "2026-10-14",
    open: { label: "Open papers", href: routes.pastPapers("caie", "igcse", "mathematics-0580") },
  },
  {
    id: "owned-practice",
    productSlug: "caie-igcse-physics-0625-practice-papers",
    type: "practice-papers",
    title: "Physics 0625 Practice/Mock Papers",
    subjectKey: "caie/igcse/physics-0625",
    category: "Practice/Mock Papers",
    variations: ["Paper 4"],
    session: "Exam-style mocks",
    status: "available",
    terms: TERMS_OPEN,
    download: true,
    purchasedOn: "2026-09-30",
    open: { label: "View product", href: routes.product("caie-igcse-physics-0625-practice-papers") },
  },
  {
    id: "owned-notes-ib",
    productSlug: "ib-dp-biology-notes-and-books",
    type: "notes-and-books",
    title: "Biology Premium Notes/Books",
    subjectKey: "ib/dp/biology",
    category: "Premium Notes/Books",
    variations: [],
    session: "Current syllabus",
    status: "available",
    terms: TERMS_OPEN,
    download: false,
    purchasedOn: "2026-09-12",
    // There is no standalone Revision Notes section to open (owner brief, 14 Dec 2026), and the
    // product's notes have no reader in the prototype: it opens the product, like the other packs.
    open: { label: "View product", href: routes.product("ib-dp-biology-notes-and-books") },
  },
  {
    id: "owned-compiled-al",
    productSlug: "caie-as-a-level-physics-9702-compiled-past-papers",
    type: "compiled-past-papers",
    title: "Physics 9702 Compiled Past Papers",
    subjectKey: "caie/as-a-level/physics-9702",
    category: "Compiled Past Papers",
    variations: ["Paper 1", "Paper 2", "Paper 4"],
    session: "2022–2026 papers",
    paperCoverage: { papers: [1, 2, 4], variants: "all", years: { from: 2022, to: 2026 } },
    status: "available",
    terms: TERMS_OPEN,
    download: true,
    purchasedOn: "2026-08-21",
    open: { label: "Open papers", href: routes.pastPapers("caie", "as-a-level", "physics-9702") },
  },
  {
    id: "owned-predicted",
    productSlug: "caie-igcse-biology-0610-predicted-papers",
    type: "predicted-papers",
    title: "Biology 0610 Predicted Papers",
    subjectKey: "caie/igcse/biology-0610",
    category: "Predicted Papers",
    variations: ["Paper 2", "Paper 4"],
    session: "May/June 2026 session",
    status: "expired",
    terms: "Sample terms · access ended with the May/June 2026 session",
    download: false,
    purchasedOn: "2026-03-05",
    open: { label: "View product", href: routes.product("caie-igcse-biology-0610-predicted-papers") },
  },
  {
    id: "owned-withdrawn",
    productSlug: "caie-igcse-chemistry-0620-revision-cards",
    type: null,
    title: "Chemistry 0620 Revision Cards",
    subjectKey: "caie/igcse/chemistry-0620",
    category: "Revision cards",
    variations: [],
    session: "2025 edition",
    status: "withdrawn",
    terms: "No longer offered · what happens to access is not decided",
    download: false,
    purchasedOn: "2025-11-02",
    open: null,
  },
];

export const OWNED_COURSES: readonly OwnedCourse[] = [
  {
    id: "owned-course",
    courseSlug: "caie-igcse-mathematics-0580-yearly-solved-past-papers",
    title: "Mathematics 0580",
    subjectKey: "caie/igcse/mathematics-0580",
    category: "yearly-solved-past-papers",
    categoryLabel: courseCategoryName("yearly-solved-past-papers"),
    source: "purchase",
    terms: "Sample terms · course access length not decided",
    purchasedOn: "2026-11-02",
    sampleProgress: { completed: ["l1", "l2"], last: "l3" },
  },
  {
    id: "owned-crash",
    courseSlug: "caie-igcse-physics-0625-crash-course",
    title: "Physics 0625",
    subjectKey: "caie/igcse/physics-0625",
    category: null,
    categoryLabel: courseCategoryName(null),
    source: "purchase",
    terms: "Sample terms · course access length not decided",
    purchasedOn: "2026-12-01",
    sampleProgress: null,
  },
  {
    id: "owned-crash-edexcel",
    courseSlug: "edexcel-international-gcse-biology-4bi1-crash-course",
    title: "Biology 4BI1",
    subjectKey: "edexcel/international-gcse/biology-4bi1",
    category: null,
    categoryLabel: courseCategoryName(null),
    source: "purchase",
    terms: "Sample terms · course access length not decided",
    purchasedOn: "2026-04-18",
    sampleProgress: { completed: "all", last: "l21" },
  },
];

/** A sample purchase as Home's "From your library" lists it: what it is and how it opens today. */
export interface OwnedShortcut {
  readonly id: string;
  readonly kind: "product" | "course";
  readonly title: string;
  readonly subjectKey: string;
  readonly category: string;
  readonly openLabel: string;
  readonly openHref: string;
  readonly terms: string;
}

/** The sample purchases that open today (packs, then courses), for Home's shortcuts. */
export const OPEN_OWNED: readonly OwnedShortcut[] = [
  ...OWNED_PRODUCTS.flatMap((product) =>
    product.status === "available" && product.open
      ? [{ id: product.id, kind: "product" as const, title: product.title, subjectKey: product.subjectKey, category: product.category, openLabel: product.open.label, openHref: product.open.href, terms: product.terms }]
      : [],
  ),
  ...OWNED_COURSES.map((course) => ({
    id: course.id,
    kind: "course" as const,
    title: course.title,
    subjectKey: course.subjectKey,
    category: course.categoryLabel,
    openLabel: !course.sampleProgress ? "Start course" : course.sampleProgress.completed === "all" ? "Watch again" : "Continue course",
    openHref: routes.coursePlayer(course.courseSlug, course.sampleProgress?.last ?? undefined),
    terms: course.terms,
  })),
];

/** The sample owned course whose lesson the sample "Continue studying" item resumes. */
export const SAMPLE_RESUME_COURSE = OWNED_COURSES[0]!;
