import type { BoardSlug } from "./boards";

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

export interface SyntheticPaperRow {
  readonly id: string;
  readonly boardSlug: BoardSlug;
  readonly qualification: string;
  readonly subject: string;
  readonly syllabusCode: string;
  readonly year: number;
  readonly series: string;
  readonly paperLabel: string;
  readonly paperCode: string;
  readonly availableDocs: readonly ("QP" | "MS" | "ER" | "GT")[];
}

export interface SyntheticCoursePreview {
  readonly id: string;
  readonly category: "Past-Paper Solving" | "Crash Course";
  readonly boardSlug: BoardSlug;
  readonly boardCode: string;
  readonly qualification: string;
  readonly syllabusCode: string;
  readonly title: string;
  readonly summary: string;
  readonly meta: string;
  readonly visualKind: "math" | "physics" | "biology";
  readonly href: string;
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
 * Strictly synthetic preview catalog for Phase 1A.1 frontend-only search & UI demos.
 * Does not represent verified launch inventory, approved pricing or live content rights.
 */
export const SYNTHETIC_SEARCH_ITEMS: readonly SearchableItem[] = [
  // Boards
  {
    id: "board-caie",
    kind: "board",
    title: "Cambridge International (CAIE)",
    subtitle: "IGCSE · O Level · AS & A Level · Pre-U",
    boardSlug: "caie",
    boardCode: "CAIE",
    href: "/preview/boards/caie",
    accessLabel: "Board hub",
    keywords: ["cambridge", "caie", "cie", "igcse", "o level", "a level"],
  },
  {
    id: "board-edexcel",
    kind: "board",
    title: "Pearson Edexcel",
    subtitle: "GCSE · International GCSE · A Level · IAL",
    boardSlug: "edexcel",
    boardCode: "Edexcel",
    href: "/preview/boards/edexcel",
    accessLabel: "Board hub",
    keywords: ["pearson", "edexcel", "ial", "igcse", "gcse"],
  },
  {
    id: "board-aqa",
    kind: "board",
    title: "AQA",
    subtitle: "GCSE · AS & A Level",
    boardSlug: "aqa",
    boardCode: "AQA",
    href: "/preview/boards/aqa",
    accessLabel: "Board hub",
    keywords: ["aqa", "gcse", "a level"],
  },
  {
    id: "board-ib",
    kind: "board",
    title: "International Baccalaureate (IB)",
    subtitle: "Diploma Programme (SL / HL) · MYP",
    boardSlug: "ib",
    boardCode: "IB",
    href: "/preview/boards/ib",
    accessLabel: "Board hub",
    keywords: ["ib", "diploma", "sl", "hl", "myp"],
  },

  // Qualifications
  {
    id: "qual-caie-igcse",
    kind: "qualification",
    title: "CAIE IGCSE",
    subtitle: "Subject directory, yearly past papers & syllabuses",
    boardSlug: "caie",
    boardCode: "CAIE",
    qualification: "IGCSE",
    href: "/preview/boards/caie/igcse",
    accessLabel: "Free preview",
    keywords: ["igcse", "caie", "cambridge", "qualification"],
  },
  {
    id: "qual-caie-alevel",
    kind: "qualification",
    title: "CAIE AS & A Level",
    subtitle: "Subject directory, yearly past papers & syllabuses",
    boardSlug: "caie",
    boardCode: "CAIE",
    qualification: "AS & A Level",
    href: "/preview/boards/caie/as-and-a-level",
    accessLabel: "Free preview",
    keywords: ["as", "a level", "caie", "cambridge", "qualification"],
  },
  {
    id: "qual-edexcel-igcse",
    kind: "qualification",
    title: "Edexcel International GCSE",
    subtitle: "Candidate board subject & paper structure preview",
    boardSlug: "edexcel",
    boardCode: "Edexcel",
    qualification: "International GCSE",
    href: "/preview/boards/edexcel/international-gcse",
    accessLabel: "Free preview",
    keywords: ["edexcel", "international gcse", "igcse", "pearson"],
  },
  {
    id: "qual-sqa-higher",
    kind: "qualification",
    title: "SQA Higher",
    subtitle: "Candidate Scottish qualification structure preview",
    boardSlug: "sqa",
    boardCode: "SQA",
    qualification: "Higher",
    href: "/preview/boards/sqa/higher",
    accessLabel: "Free preview",
    keywords: ["sqa", "higher", "scotland", "national 5"],
  },

  // Subjects & Syllabus Codes
  {
    id: "subj-caie-bio-0610",
    kind: "subject",
    title: "Biology",
    subtitle: "CAIE IGCSE · Syllabus 0610 (9-1 alias: 0970)",
    boardSlug: "caie",
    boardCode: "CAIE",
    qualification: "IGCSE",
    syllabusCode: "0610",
    aliasCodes: ["0970"],
    href: "/preview/boards/caie/igcse/biology-0610",
    accessLabel: "Free preview",
    keywords: ["biology", "0610", "0970", "igcse", "caie", "science"],
  },
  {
    id: "subj-caie-math-0580",
    kind: "subject",
    title: "Mathematics",
    subtitle: "CAIE IGCSE · Syllabus 0580 (Core & Extended · 0980)",
    boardSlug: "caie",
    boardCode: "CAIE",
    qualification: "IGCSE",
    syllabusCode: "0580",
    aliasCodes: ["0980"],
    href: "/preview/boards/caie/igcse/mathematics-0580",
    accessLabel: "Free preview",
    keywords: ["mathematics", "maths", "0580", "0980", "extended", "core", "igcse"],
  },
  {
    id: "subj-caie-phys-0625",
    kind: "subject",
    title: "Physics",
    subtitle: "CAIE IGCSE · Syllabus 0625 (9-1 alias: 0972)",
    boardSlug: "caie",
    boardCode: "CAIE",
    qualification: "IGCSE",
    syllabusCode: "0625",
    aliasCodes: ["0972"],
    href: "/preview/boards/caie/igcse/physics-0625",
    accessLabel: "Free preview",
    keywords: ["physics", "0625", "0972", "igcse", "caie"],
  },
  {
    id: "subj-caie-math-9709",
    kind: "subject",
    title: "Mathematics",
    subtitle: "CAIE AS & A Level · Syllabus 9709 (Pure, Mechanics, Stats)",
    boardSlug: "caie",
    boardCode: "CAIE",
    qualification: "AS & A Level",
    syllabusCode: "9709",
    href: "/preview/boards/caie/as-and-a-level/mathematics-9709",
    accessLabel: "Free preview",
    keywords: ["mathematics", "maths", "9709", "pure 1", "mechanics", "a level"],
  },
  {
    id: "subj-edexcel-bio-4bi1",
    kind: "subject",
    title: "Biology",
    subtitle: "Pearson Edexcel International GCSE · Spec 4BI1",
    boardSlug: "edexcel",
    boardCode: "Edexcel",
    qualification: "International GCSE",
    syllabusCode: "4BI1",
    href: "/preview/boards/edexcel/international-gcse/biology-4bi1",
    accessLabel: "Free preview",
    keywords: ["biology", "4bi1", "edexcel", "pearson", "igcse"],
  },
  {
    id: "subj-aqa-bio-8461",
    kind: "subject",
    title: "Biology",
    subtitle: "AQA GCSE · Specification 8461 (Foundation & Higher)",
    boardSlug: "aqa",
    boardCode: "AQA",
    qualification: "GCSE",
    syllabusCode: "8461",
    href: "/preview/boards/aqa/gcse/biology-8461",
    accessLabel: "Free preview",
    keywords: ["biology", "8461", "aqa", "gcse"],
  },
  {
    id: "subj-ocr-cs-h446",
    kind: "subject",
    title: "Computer Science",
    subtitle: "OCR A Level · Specification H446",
    boardSlug: "ocr",
    boardCode: "OCR",
    qualification: "AS & A Level",
    syllabusCode: "H446",
    href: "/preview/boards/ocr/a-level/computer-science-h446",
    accessLabel: "Free preview",
    keywords: ["computer science", "h446", "ocr", "a level"],
  },
  {
    id: "subj-ib-math-aa",
    kind: "subject",
    title: "Mathematics: Analysis & Approaches",
    subtitle: "IB Diploma Programme · SL & HL",
    boardSlug: "ib",
    boardCode: "IB",
    qualification: "Diploma Programme",
    syllabusCode: "AA HL",
    href: "/preview/boards/ib/dp/mathematics-aa",
    accessLabel: "Free preview",
    keywords: ["ib", "mathematics", "analysis", "approaches", "aa", "hl", "sl"],
  },

  // Paper Identifiers
  {
    id: "paper-0610-11-mj26",
    kind: "paper",
    title: "0610/11/M/J/26 — Biology Paper 1 (Core MCQ)",
    subtitle: "CAIE IGCSE · May/June 2026 · QP, MS, ER & GT paired",
    boardSlug: "caie",
    boardCode: "CAIE",
    qualification: "IGCSE",
    syllabusCode: "0610",
    paperIdentifier: "0610/11/M/J/26",
    href: "/preview/papers/0610-s26-qp-11",
    accessLabel: "Free preview",
    keywords: ["0610/11/m/j/26", "0610_s26_qp_11", "biology", "paper 1", "mcq", "2026"],
  },
  {
    id: "paper-0580-42-mj26",
    kind: "paper",
    title: "0580/42/M/J/26 — Mathematics Paper 4 (Extended)",
    subtitle: "CAIE IGCSE · May/June 2026 · QP & Mark Scheme split view",
    boardSlug: "caie",
    boardCode: "CAIE",
    qualification: "IGCSE",
    syllabusCode: "0580",
    paperIdentifier: "0580/42/M/J/26",
    href: "/preview/papers/0580-s26-qp-42",
    accessLabel: "Free preview",
    keywords: ["0580/42/m/j/26", "0580_s26_qp_42", "maths", "extended", "paper 4", "2026"],
  },
  {
    id: "paper-9709-12-on25",
    kind: "paper",
    title: "9709/12/O/N/25 — Pure Mathematics 1",
    subtitle: "CAIE AS & A Level · Oct/Nov 2025 · QP, MS & Thresholds",
    boardSlug: "caie",
    boardCode: "CAIE",
    qualification: "AS & A Level",
    syllabusCode: "9709",
    paperIdentifier: "9709/12/O/N/25",
    href: "/preview/papers/9709-w25-qp-12",
    accessLabel: "Free preview",
    keywords: ["9709/12/o/n/25", "9709_w25_qp_12", "pure math", "paper 1", "2025"],
  },
  {
    id: "paper-4bi1-1b-jun25",
    kind: "paper",
    title: "4BI1/1B/Jun/25 — Biology Paper 1B",
    subtitle: "Edexcel International GCSE · June 2025 · QP & Mark Scheme",
    boardSlug: "edexcel",
    boardCode: "Edexcel",
    qualification: "International GCSE",
    syllabusCode: "4BI1",
    paperIdentifier: "4BI1/1B/Jun/25",
    href: "/preview/papers/4bi1-1b-jun25",
    accessLabel: "Free preview",
    keywords: ["4bi1/1b", "4bi1", "edexcel", "biology", "june 2025"],
  },

  // Educational Resources & Products
  {
    id: "res-0580-topical",
    kind: "resource",
    title: "IGCSE Mathematics 0580 — Topical Solved Pack (Synthetic)",
    subtitle: "Resource pack · Topic-grouped worked solutions",
    boardSlug: "caie",
    boardCode: "CAIE",
    qualification: "IGCSE",
    syllabusCode: "0580",
    href: "/preview/products/igcse-math-0580-topical-solved",
    accessLabel: "Synthetic resource",
    keywords: ["topical", "solved", "pack", "0580", "mathematics", "notes"],
  },
  {
    id: "res-0625-predicted",
    kind: "resource",
    title: "IGCSE Physics 0625 — Predicted Papers (Synthetic)",
    subtitle: "Exam session preparation pack · Variant-aware preview",
    boardSlug: "caie",
    boardCode: "CAIE",
    qualification: "IGCSE",
    syllabusCode: "0625",
    href: "/preview/products/igcse-physics-0625-predicted",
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
    href: "/preview/resources/timetables",
    accessLabel: "Free preview",
    keywords: ["timetable", "schedule", "zone", "exam dates", "caie"],
  },

  // Courses
  {
    id: "course-0580-solving",
    kind: "course",
    title: "IGCSE Mathematics 0580 — Past-Paper Solving Course",
    subtitle: "Past-Paper Solving · Demo video & expandable curriculum preview",
    boardSlug: "caie",
    boardCode: "CAIE",
    qualification: "IGCSE",
    syllabusCode: "0580",
    href: "/preview/courses/igcse-math-0580-past-paper-solving",
    accessLabel: "Course preview",
    keywords: ["course", "past paper solving", "0580", "mathematics", "video"],
  },
  {
    id: "course-0625-crash",
    kind: "course",
    title: "IGCSE Physics 0625 — Intensive Crash Course",
    subtitle: "Crash Course · Core & Extended structured revision track",
    boardSlug: "caie",
    boardCode: "CAIE",
    qualification: "IGCSE",
    syllabusCode: "0625",
    href: "/preview/courses/igcse-physics-0625-crash-course",
    accessLabel: "Course preview",
    keywords: ["crash course", "revision", "0625", "physics", "video"],
  },
  {
    id: "course-9709-solving",
    kind: "course",
    title: "A Level Mathematics 9709 — Pure 1 & Mechanics Solving",
    subtitle: "Past-Paper Solving · Mark-scheme method walkthroughs",
    boardSlug: "caie",
    boardCode: "CAIE",
    qualification: "AS & A Level",
    syllabusCode: "9709",
    href: "/preview/courses/alevel-math-9709-solving",
    accessLabel: "Course preview",
    keywords: ["course", "solving", "9709", "pure 1", "mechanics", "a level"],
  },
  {
    id: "course-4bi1-crash",
    kind: "course",
    title: "Edexcel IGCSE Biology 4BI1 — Pre-Exam Crash Course",
    subtitle: "Crash Course · Specification-mapped revision preview",
    boardSlug: "edexcel",
    boardCode: "Edexcel",
    qualification: "International GCSE",
    syllabusCode: "4BI1",
    href: "/preview/courses/edexcel-bio-4bi1-crash",
    accessLabel: "Course preview",
    keywords: ["crash course", "edexcel", "4bi1", "biology", "revision"],
  },
] as const;

export const SYNTHETIC_PAPER_ROWS: readonly SyntheticPaperRow[] = [
  {
    id: "row-caie-0580-42",
    boardSlug: "caie",
    qualification: "IGCSE",
    subject: "Mathematics",
    syllabusCode: "0580",
    year: 2026,
    series: "May/June",
    paperLabel: "Paper 4 · Extended (v2)",
    paperCode: "0580/42/M/J/26",
    availableDocs: ["QP", "MS", "ER", "GT"],
  },
  {
    id: "row-caie-0610-11",
    boardSlug: "caie",
    qualification: "IGCSE",
    subject: "Biology",
    syllabusCode: "0610",
    year: 2026,
    series: "May/June",
    paperLabel: "Paper 1 · Multiple Choice (v1)",
    paperCode: "0610/11/M/J/26",
    availableDocs: ["QP", "MS", "GT"],
  },
  {
    id: "row-caie-9709-12",
    boardSlug: "caie",
    qualification: "AS & A Level",
    subject: "Mathematics",
    syllabusCode: "9709",
    year: 2025,
    series: "Oct/Nov",
    paperLabel: "Paper 1 · Pure Mathematics 1 (v2)",
    paperCode: "9709/12/O/N/25",
    availableDocs: ["QP", "MS", "ER", "GT"],
  },
  {
    id: "row-edexcel-4bi1-1b",
    boardSlug: "edexcel",
    qualification: "International GCSE",
    subject: "Biology",
    syllabusCode: "4BI1",
    year: 2025,
    series: "May/June",
    paperLabel: "Paper 1B · Core & Extended",
    paperCode: "4BI1/1B/Jun/25",
    availableDocs: ["QP", "MS", "ER", "GT"],
  },
  {
    id: "row-edexcel-4ma1-2h",
    boardSlug: "edexcel",
    qualification: "International GCSE",
    subject: "Mathematics A",
    syllabusCode: "4MA1",
    year: 2025,
    series: "May/June",
    paperLabel: "Paper 2H · Higher Tier",
    paperCode: "4MA1/2H/Jun/25",
    availableDocs: ["QP", "MS", "GT"],
  },
  {
    id: "row-aqa-8461-1h",
    boardSlug: "aqa",
    qualification: "GCSE",
    subject: "Biology",
    syllabusCode: "8461",
    year: 2025,
    series: "June",
    paperLabel: "Paper 1 · Higher Tier",
    paperCode: "8461/1H/Jun/25",
    availableDocs: ["QP", "MS", "ER"],
  },
  {
    id: "row-ocr-h446-01",
    boardSlug: "ocr",
    qualification: "A Level",
    subject: "Computer Science",
    syllabusCode: "H446",
    year: 2025,
    series: "June",
    paperLabel: "Component 01 · Computer Systems",
    paperCode: "H446/01/Jun/25",
    availableDocs: ["QP", "MS", "ER"],
  },
  {
    id: "row-ib-math-aa-p1",
    boardSlug: "ib",
    qualification: "Diploma Programme",
    subject: "Mathematics AA",
    syllabusCode: "AA HL",
    year: 2025,
    series: "May",
    paperLabel: "Paper 1 · Non-Calculator (TZ2)",
    paperCode: "M25/5/MATHY/HP1/TZ2",
    availableDocs: ["QP", "MS"],
  },
  {
    id: "row-wjec-3300-u1",
    boardSlug: "wjec",
    qualification: "GCSE",
    subject: "Mathematics",
    syllabusCode: "3300",
    year: 2025,
    series: "Summer",
    paperLabel: "Unit 1 · Higher Tier",
    paperCode: "3300U50-1",
    availableDocs: ["QP", "MS"],
  },
  {
    id: "row-ccea-g101-m4",
    boardSlug: "ccea",
    qualification: "GCSE",
    subject: "Mathematics",
    syllabusCode: "G101",
    year: 2025,
    series: "Summer",
    paperLabel: "Module M4 · Higher Tier",
    paperCode: "GMC41/Sum/25",
    availableDocs: ["QP", "MS"],
  },
  {
    id: "row-sqa-c847-p1",
    boardSlug: "sqa",
    qualification: "Higher",
    subject: "Mathematics",
    syllabusCode: "C847",
    year: 2025,
    series: "May",
    paperLabel: "Paper 1 · Non-Calculator",
    paperCode: "X847/76/01",
    availableDocs: ["QP", "MS", "ER"],
  },
] as const;

export const EDUCATIONAL_RESOURCES = [
  {
    id: "past-papers",
    title: "Past Papers",
    scope: "Question papers, mark schemes & thresholds",
    href: "/preview/past-papers",
  },
  {
    id: "syllabuses",
    title: "Syllabuses",
    scope: "Board specifications by exam year",
    href: "/preview/syllabuses",
  },
  {
    id: "notes",
    title: "Revision Notes",
    scope: "Concise topic-by-topic study guides",
    href: "/preview/notes",
  },
  {
    id: "timetables",
    title: "Exam Timetables",
    scope: "Session dates & administrative zones",
    href: "/preview/timetables",
  },
] as const;

export const EXISTING_PRODUCT_CATEGORIES: readonly SyntheticProductCategory[] = [
  {
    id: "predicted-papers",
    title: "Predicted Papers",
    categoryTag: "Upcoming series",
    description: "Exam-style practice papers tailored for upcoming sessions.",
    formatNote: "By session & variant",
    href: "/preview/products/predicted-papers",
  },
  {
    id: "solved-papers",
    title: "Solved Past Papers",
    categoryTag: "Worked answers",
    description: "Step-by-step solutions written to match mark-scheme method.",
    formatNote: "Yearly & topical",
    href: "/preview/products/solved-papers",
  },
  {
    id: "topical-papers",
    title: "Topical Past Papers",
    categoryTag: "By chapter",
    description: "Past questions sorted by syllabus topic for targeted revision.",
    formatNote: "Topic-indexed packs",
    href: "/preview/products/topical-papers",
  },
  {
    id: "practice-papers",
    title: "Practice & Mock Papers",
    categoryTag: "Exam practice",
    description: "Full-length mock papers with structured answer guides.",
    formatNote: "Timed mock sets",
    href: "/preview/products/practice-papers",
  },
  {
    id: "compiled-yearly",
    title: "Compiled Yearly Packs",
    categoryTag: "Multi-year",
    description: "Multi-year paper bundles organized cleanly by component.",
    formatNote: "Ready-to-study bundles",
    href: "/preview/products/compiled-yearly",
  },
  {
    id: "notes-and-books",
    title: "Premium Notes & Books",
    categoryTag: "Study guides",
    description: "Focused revision notes and recommended subject coursebooks.",
    formatNote: "Subject reference",
    href: "/preview/products/notes-and-books",
  },
] as const;

export const SYNTHETIC_COURSES: readonly SyntheticCoursePreview[] = [
  {
    id: "course-solving-0580",
    category: "Past-Paper Solving",
    boardSlug: "caie",
    boardCode: "CAIE",
    qualification: "IGCSE",
    syllabusCode: "0580",
    title: "Mathematics 0580 — Past-Paper Solving",
    summary: "Full Paper 2 & Paper 4 walkthroughs focused on method marks and exam pacing.",
    meta: "Demo video · Free preview lessons",
    visualKind: "math",
    href: "/preview/courses/igcse-math-0580-past-paper-solving",
  },
  {
    id: "course-crash-0625",
    category: "Crash Course",
    boardSlug: "caie",
    boardCode: "CAIE",
    qualification: "IGCSE",
    syllabusCode: "0625",
    title: "Physics 0625 — Intensive Crash Course",
    summary: "Fast, structured syllabus revision pairing core concepts with key exam questions.",
    meta: "Demo video · Free preview lessons",
    visualKind: "physics",
    href: "/preview/courses/igcse-physics-0625-crash-course",
  },
  {
    id: "course-crash-4bi1",
    category: "Crash Course",
    boardSlug: "edexcel",
    boardCode: "Edexcel",
    qualification: "IGCSE",
    syllabusCode: "4BI1",
    title: "Biology 4BI1 — Pre-Exam Crash Course",
    summary: "Topic recaps and structured data-question walkthroughs for Paper 1B & 2B.",
    meta: "Demo video · Free preview lessons",
    visualKind: "biology",
    href: "/preview/courses/edexcel-bio-4bi1-crash",
  },
] as const;
