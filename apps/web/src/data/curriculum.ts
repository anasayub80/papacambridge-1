import type { BoardSlug } from "./boards";

/**
 * Synthetic curriculum fixtures for the Phase 1A.2 discovery prototype.
 *
 * Board → qualification → subject structure, with board-specific terminology. Subject names and
 * codes are sample data for UI review only: they do not describe launch coverage, content rights
 * or availability. A code is left out wherever the prototype has no verified public code, so the
 * UI must work without one.
 */

export type ResourceCategoryId =
  | "yearly-papers"
  | "topical-papers"
  | "revision-notes"
  | "courses"
  | "study-packs"
  | "syllabus";

/** Display order on the subject hub. */
export const RESOURCE_CATEGORY_ORDER: readonly ResourceCategoryId[] = [
  "yearly-papers",
  "topical-papers",
  "revision-notes",
  "courses",
  "study-packs",
  "syllabus",
];

export type SubjectGroupId =
  | "mathematics"
  | "sciences"
  | "languages"
  | "humanities"
  | "business-computing";

export const SUBJECT_GROUPS: ReadonlyArray<{ id: SubjectGroupId; label: string }> = [
  { id: "mathematics", label: "Mathematics" },
  { id: "sciences", label: "Sciences" },
  { id: "languages", label: "Languages" },
  { id: "humanities", label: "Humanities & social sciences" },
  { id: "business-computing", label: "Business, economics & computing" },
];

export interface BoardTerms {
  /** Name shown in page titles, e.g. "Cambridge International (CAIE)". */
  readonly displayName: string;
  /** What the board calls a subject's governing document. */
  readonly syllabusTerm: string;
  /** Label for subject codes; absent when the prototype shows no codes for the board. */
  readonly codeTerm?: string;
  /** What the board's levels are called: qualification, programme or level. */
  readonly qualificationTerm: string;
  /** What a split inside a subject is called, e.g. tiers (Core & Extended) or levels (SL & HL). */
  readonly tierTerm: string;
  readonly keywords: readonly string[];
}

export interface Qualification {
  readonly slug: string;
  readonly name: string;
  readonly boardSlug: BoardSlug;
}

export interface Subject {
  readonly slug: string;
  readonly name: string;
  readonly code?: string;
  readonly aliasCodes?: readonly string[];
  /** Optional tier or level split inside the subject, e.g. "Core & Extended". */
  readonly tiers?: string;
  readonly group: SubjectGroupId;
  readonly boardSlug: BoardSlug;
  readonly qualificationSlug: string;
  /** Applicable categories, excluding courses (derived from the course fixtures). */
  readonly resources: readonly ResourceCategoryId[];
}

export const BOARD_TERMS: Readonly<Record<BoardSlug, BoardTerms>> = {
  caie: {
    displayName: "Cambridge International (CAIE)",
    syllabusTerm: "Syllabus",
    codeTerm: "Syllabus code",
    qualificationTerm: "Qualification",
    tierTerm: "Tiers",
    keywords: ["cambridge", "cie", "caie", "cambridge international"],
  },
  edexcel: {
    displayName: "Pearson Edexcel",
    syllabusTerm: "Specification",
    codeTerm: "Specification code",
    qualificationTerm: "Qualification",
    tierTerm: "Tiers",
    keywords: ["pearson", "edexcel"],
  },
  aqa: {
    displayName: "AQA",
    syllabusTerm: "Specification",
    codeTerm: "Specification code",
    qualificationTerm: "Qualification",
    tierTerm: "Tiers",
    keywords: ["aqa"],
  },
  ocr: {
    displayName: "OCR",
    syllabusTerm: "Specification",
    codeTerm: "Specification code",
    qualificationTerm: "Qualification",
    tierTerm: "Tiers",
    keywords: ["ocr"],
  },
  ib: {
    displayName: "International Baccalaureate (IB)",
    syllabusTerm: "Subject guide",
    qualificationTerm: "Programme",
    tierTerm: "Levels",
    keywords: ["ib", "international baccalaureate", "diploma"],
  },
  wjec: {
    displayName: "WJEC / Eduqas",
    syllabusTerm: "Specification",
    qualificationTerm: "Qualification",
    tierTerm: "Tiers",
    keywords: ["wjec", "eduqas", "wales"],
  },
  ccea: {
    displayName: "CCEA",
    syllabusTerm: "Specification",
    qualificationTerm: "Qualification",
    tierTerm: "Tiers",
    keywords: ["ccea", "northern ireland"],
  },
  sqa: {
    displayName: "SQA",
    syllabusTerm: "Course specification",
    qualificationTerm: "Level",
    tierTerm: "Tiers",
    keywords: ["sqa", "scotland", "scottish"],
  },
};

// ---------------------------------------------------------------------------
// Raw fixtures (compact form). [name, code | null, group, extras?]
// ---------------------------------------------------------------------------

interface RawExtras {
  readonly tiers?: string;
  readonly aliases?: readonly string[];
}

type RawSubject = readonly [string, string | null, SubjectGroupId, RawExtras?];

interface RawQualification {
  readonly slug: string;
  readonly name: string;
  readonly resources: readonly ResourceCategoryId[];
  /** Extra categories for subjects in these groups. */
  readonly groupExtras?: {
    readonly groups: readonly SubjectGroupId[];
    readonly add: readonly ResourceCategoryId[];
  };
  readonly subjects: readonly RawSubject[];
}

const CAIE_RESOURCES: readonly ResourceCategoryId[] = [
  "yearly-papers",
  "topical-papers",
  "revision-notes",
  "study-packs",
  "syllabus",
];
const UK_RESOURCES: readonly ResourceCategoryId[] = ["yearly-papers", "revision-notes", "syllabus"];
const UK_STEM_TOPICAL = {
  groups: ["mathematics", "sciences"] as const,
  add: ["topical-papers"] as const,
};
const BASIC_RESOURCES: readonly ResourceCategoryId[] = ["yearly-papers", "revision-notes", "syllabus"];

const CE = { tiers: "Core & Extended" } as const;
const FH = { tiers: "Foundation & Higher" } as const;
const SLHL = { tiers: "SL & HL" } as const;

const RAW_CURRICULUM: Readonly<Record<BoardSlug, readonly RawQualification[]>> = {
  caie: [
    {
      slug: "igcse",
      name: "IGCSE",
      resources: CAIE_RESOURCES,
      subjects: [
        ["Mathematics", "0580", "mathematics", { ...CE, aliases: ["0980"] }],
        ["Additional Mathematics", "0606", "mathematics"],
        ["Biology", "0610", "sciences", { ...CE, aliases: ["0970"] }],
        ["Chemistry", "0620", "sciences", { ...CE, aliases: ["0971"] }],
        ["Physics", "0625", "sciences", { ...CE, aliases: ["0972"] }],
        ["Combined Science", "0653", "sciences", CE],
        ["Co-ordinated Sciences", "0654", "sciences", CE],
        ["First Language English", "0500", "languages"],
        ["English as a Second Language", "0510", "languages"],
        ["Literature in English", "0475", "languages"],
        ["Computer Science", "0478", "business-computing"],
        ["Information and Communication Technology", "0417", "business-computing"],
        ["Economics", "0455", "business-computing"],
        ["Business Studies", "0450", "business-computing"],
        ["Accounting", "0452", "business-computing"],
        ["Geography", "0460", "humanities"],
        ["History", "0470", "humanities"],
      ],
    },
    {
      slug: "o-level",
      name: "O Level",
      resources: CAIE_RESOURCES,
      subjects: [
        ["Mathematics (Syllabus D)", "4024", "mathematics"],
        ["Additional Mathematics", "4037", "mathematics"],
        ["Biology", "5090", "sciences"],
        ["Chemistry", "5070", "sciences"],
        ["Physics", "5054", "sciences"],
        ["English Language", "1123", "languages"],
        ["Computer Science", "2210", "business-computing"],
        ["Economics", "2281", "business-computing"],
        ["Accounting", "7707", "business-computing"],
        ["Business Studies", "7115", "business-computing"],
        ["Islamiyat", "2058", "humanities"],
        ["Pakistan Studies", "2059", "humanities"],
      ],
    },
    {
      slug: "as-a-level",
      name: "AS & A Level",
      resources: CAIE_RESOURCES,
      subjects: [
        ["Mathematics", "9709", "mathematics"],
        ["Further Mathematics", "9231", "mathematics"],
        ["Biology", "9700", "sciences"],
        ["Chemistry", "9701", "sciences"],
        ["Physics", "9702", "sciences"],
        ["English Language", "9093", "languages"],
        ["Computer Science", "9618", "business-computing"],
        ["Economics", "9708", "business-computing"],
        ["Business", "9609", "business-computing"],
        ["Accounting", "9706", "business-computing"],
        ["Psychology", "9990", "humanities"],
        ["Sociology", "9699", "humanities"],
      ],
    },
    {
      slug: "pre-u",
      name: "Pre-U",
      resources: ["yearly-papers", "syllabus"],
      subjects: [
        ["Mathematics", "9794", "mathematics"],
        ["Further Mathematics", "9795", "mathematics"],
        ["Biology", "9790", "sciences"],
        ["Chemistry", "9791", "sciences"],
        ["Physics", "9792", "sciences"],
      ],
    },
  ],
  edexcel: [
    {
      slug: "gcse",
      name: "GCSE",
      resources: UK_RESOURCES,
      groupExtras: UK_STEM_TOPICAL,
      subjects: [
        ["Mathematics", "1MA1", "mathematics", FH],
        ["Biology", "1BI0", "sciences", FH],
        ["Chemistry", "1CH0", "sciences", FH],
        ["Physics", "1PH0", "sciences", FH],
        ["Combined Science", "1SC0", "sciences", FH],
        ["English Language", "1EN0", "languages"],
        ["Computer Science", "1CP2", "business-computing"],
        ["Business", "1BS0", "business-computing"],
        ["History", "1HI0", "humanities"],
        ["Geography A", "1GA0", "humanities"],
      ],
    },
    {
      slug: "international-gcse",
      name: "International GCSE",
      resources: ["yearly-papers", "topical-papers", "revision-notes", "syllabus"],
      subjects: [
        ["Mathematics A", "4MA1", "mathematics", FH],
        ["Further Pure Mathematics", "4PM1", "mathematics"],
        ["Biology", "4BI1", "sciences"],
        ["Chemistry", "4CH1", "sciences"],
        ["Physics", "4PH1", "sciences"],
        ["Human Biology", "4HB1", "sciences"],
        ["English Language A", "4EA1", "languages"],
        ["Computer Science", "4CP0", "business-computing"],
        ["Information and Communication Technology", "4IT1", "business-computing"],
        ["Economics", "4EC1", "business-computing"],
        ["Business", "4BS1", "business-computing"],
        ["Accounting", "4AC1", "business-computing"],
      ],
    },
    {
      slug: "a-level",
      name: "A Level",
      resources: UK_RESOURCES,
      groupExtras: UK_STEM_TOPICAL,
      subjects: [
        ["Mathematics", "9MA0", "mathematics"],
        ["Further Mathematics", "9FM0", "mathematics"],
        ["Biology A (Salters-Nuffield)", "9BN0", "sciences"],
        ["Biology B", "9BI0", "sciences"],
        ["Chemistry", "9CH0", "sciences"],
        ["Physics", "9PH0", "sciences"],
        ["Economics A", "9EC0", "business-computing"],
        ["Business", "9BS0", "business-computing"],
        ["Psychology", "9PS0", "humanities"],
        ["History", "9HI0", "humanities"],
      ],
    },
    {
      slug: "international-a-level",
      name: "International A Level",
      resources: ["yearly-papers", "topical-papers", "revision-notes", "syllabus"],
      subjects: [
        ["Mathematics", "YMA01", "mathematics"],
        ["Further Mathematics", "YFM01", "mathematics"],
        ["Biology", "YBI11", "sciences"],
        ["Chemistry", "YCH11", "sciences"],
        ["Physics", "YPH11", "sciences"],
        ["Economics", "YEC11", "business-computing"],
        ["Business", "YBS11", "business-computing"],
        ["Accounting", "YAC11", "business-computing"],
      ],
    },
  ],
  aqa: [
    {
      slug: "gcse",
      name: "GCSE",
      resources: UK_RESOURCES,
      groupExtras: UK_STEM_TOPICAL,
      subjects: [
        ["Mathematics", "8300", "mathematics", FH],
        ["Biology", "8461", "sciences", FH],
        ["Chemistry", "8462", "sciences", FH],
        ["Physics", "8463", "sciences", FH],
        ["Combined Science: Trilogy", "8464", "sciences", FH],
        ["English Language", "8700", "languages"],
        ["English Literature", "8702", "languages"],
        ["French", "8658", "languages", FH],
        ["Spanish", "8698", "languages", FH],
        ["Computer Science", "8525", "business-computing"],
        ["Business", "8132", "business-computing"],
        ["Geography", "8035", "humanities"],
        ["History", "8145", "humanities"],
        ["Psychology", "8182", "humanities"],
      ],
    },
    {
      slug: "as-a-level",
      name: "AS & A Level",
      resources: UK_RESOURCES,
      groupExtras: UK_STEM_TOPICAL,
      subjects: [
        ["Mathematics", "7357", "mathematics"],
        ["Further Mathematics", "7367", "mathematics"],
        ["Biology", "7402", "sciences"],
        ["Chemistry", "7405", "sciences"],
        ["Physics", "7408", "sciences"],
        ["English Language", "7702", "languages"],
        ["Computer Science", "7517", "business-computing"],
        ["Economics", "7136", "business-computing"],
        ["Business", "7132", "business-computing"],
        ["Psychology", "7182", "humanities"],
        ["Sociology", "7192", "humanities"],
        ["Geography", "7037", "humanities"],
        ["History", "7042", "humanities"],
      ],
    },
  ],
  ocr: [
    {
      slug: "gcse",
      name: "GCSE",
      resources: UK_RESOURCES,
      groupExtras: UK_STEM_TOPICAL,
      subjects: [
        ["Mathematics", "J560", "mathematics", FH],
        ["Biology A (Gateway Science)", "J247", "sciences", FH],
        ["Chemistry A (Gateway Science)", "J248", "sciences", FH],
        ["Physics A (Gateway Science)", "J249", "sciences", FH],
        ["Combined Science A (Gateway Science)", "J250", "sciences", FH],
        ["English Language", "J351", "languages"],
        ["Computer Science", "J277", "business-computing"],
        ["Religious Studies", "J625", "humanities"],
        ["Classical Civilisation", "J199", "humanities"],
      ],
    },
    {
      slug: "as-a-level",
      name: "AS & A Level",
      resources: UK_RESOURCES,
      groupExtras: UK_STEM_TOPICAL,
      subjects: [
        ["Mathematics A", "H240", "mathematics"],
        ["Further Mathematics A", "H245", "mathematics"],
        ["Biology A", "H420", "sciences"],
        ["Chemistry A", "H432", "sciences"],
        ["Physics A", "H556", "sciences"],
        ["English Language", "H470", "languages"],
        ["Computer Science", "H446", "business-computing"],
        ["Economics", "H460", "business-computing"],
        ["Psychology", "H567", "humanities"],
        ["Classical Civilisation", "H408", "humanities"],
      ],
    },
  ],
  ib: [
    {
      slug: "dp",
      name: "Diploma Programme",
      resources: ["revision-notes", "study-packs", "syllabus"],
      subjects: [
        ["Mathematics: Analysis and Approaches", null, "mathematics", SLHL],
        ["Mathematics: Applications and Interpretation", null, "mathematics", SLHL],
        ["Biology", null, "sciences", SLHL],
        ["Chemistry", null, "sciences", SLHL],
        ["Physics", null, "sciences", SLHL],
        ["English A: Language and Literature", null, "languages", SLHL],
        ["Computer Science", null, "business-computing", SLHL],
        ["Economics", null, "business-computing", SLHL],
        ["Business Management", null, "business-computing", SLHL],
        ["Psychology", null, "humanities", SLHL],
        ["History", null, "humanities", SLHL],
        ["Geography", null, "humanities", SLHL],
      ],
    },
    {
      slug: "myp",
      name: "MYP",
      resources: ["revision-notes", "syllabus"],
      subjects: [
        ["Mathematics", null, "mathematics"],
        ["Sciences", null, "sciences"],
        ["Language and Literature", null, "languages"],
        ["Individuals and Societies", null, "humanities"],
      ],
    },
  ],
  wjec: [
    {
      slug: "gcse",
      name: "GCSE",
      resources: BASIC_RESOURCES,
      subjects: [
        ["Mathematics", null, "mathematics"],
        ["Biology", null, "sciences"],
        ["Chemistry", null, "sciences"],
        ["Physics", null, "sciences"],
        ["English Language", null, "languages"],
        ["Welsh Language", null, "languages"],
        ["History", null, "humanities"],
        ["Geography", null, "humanities"],
      ],
    },
    {
      slug: "as-a-level",
      name: "AS & A Level",
      resources: BASIC_RESOURCES,
      subjects: [
        ["Mathematics", null, "mathematics"],
        ["Biology", null, "sciences"],
        ["Chemistry", null, "sciences"],
        ["Physics", null, "sciences"],
        ["Psychology", null, "humanities"],
        ["Welsh", null, "languages"],
      ],
    },
  ],
  ccea: [
    {
      slug: "gcse",
      name: "GCSE",
      resources: BASIC_RESOURCES,
      subjects: [
        ["Mathematics", null, "mathematics"],
        ["Biology", null, "sciences"],
        ["Chemistry", null, "sciences"],
        ["Physics", null, "sciences"],
        ["English Language", null, "languages"],
        ["Irish", null, "languages"],
        ["History", null, "humanities"],
        ["Geography", null, "humanities"],
      ],
    },
    {
      slug: "as-a-level",
      name: "GCE AS & A Level",
      resources: BASIC_RESOURCES,
      subjects: [
        ["Mathematics", null, "mathematics"],
        ["Biology", null, "sciences"],
        ["Chemistry", null, "sciences"],
        ["Physics", null, "sciences"],
        ["History", null, "humanities"],
        ["Geography", null, "humanities"],
      ],
    },
  ],
  sqa: [
    {
      slug: "national-5",
      name: "National 5",
      resources: BASIC_RESOURCES,
      subjects: [
        ["Mathematics", null, "mathematics"],
        ["Applications of Mathematics", null, "mathematics"],
        ["Biology", null, "sciences"],
        ["Chemistry", null, "sciences"],
        ["Physics", null, "sciences"],
        ["English", null, "languages"],
        ["Computing Science", null, "business-computing"],
        ["Geography", null, "humanities"],
      ],
    },
    {
      slug: "higher",
      name: "Higher",
      resources: BASIC_RESOURCES,
      subjects: [
        ["Mathematics", null, "mathematics"],
        ["Biology", null, "sciences"],
        ["Chemistry", null, "sciences"],
        ["Physics", null, "sciences"],
        ["English", null, "languages"],
        ["Computing Science", null, "business-computing"],
        ["Business Management", null, "business-computing"],
      ],
    },
    {
      slug: "advanced-higher",
      name: "Advanced Higher",
      resources: BASIC_RESOURCES,
      subjects: [
        ["Mathematics", null, "mathematics"],
        ["Biology", null, "sciences"],
        ["Chemistry", null, "sciences"],
        ["Physics", null, "sciences"],
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// Normalized fixtures and lookups
// ---------------------------------------------------------------------------

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function sortResources(list: readonly ResourceCategoryId[]): ResourceCategoryId[] {
  return RESOURCE_CATEGORY_ORDER.filter((id) => list.includes(id));
}

const QUALIFICATIONS_BY_BOARD = new Map<BoardSlug, Qualification[]>();
const SUBJECTS_BY_QUALIFICATION = new Map<string, Subject[]>();

for (const [boardSlug, rawQualifications] of Object.entries(RAW_CURRICULUM) as Array<
  [BoardSlug, readonly RawQualification[]]
>) {
  const qualifications: Qualification[] = [];
  for (const rawQual of rawQualifications) {
    qualifications.push({ slug: rawQual.slug, name: rawQual.name, boardSlug });
    const subjects = rawQual.subjects.map(([name, code, group, extras]): Subject => {
      const extra =
        rawQual.groupExtras && rawQual.groupExtras.groups.includes(group)
          ? rawQual.groupExtras.add
          : [];
      return {
        slug: code ? `${slugify(name)}-${code.toLowerCase()}` : slugify(name),
        name,
        ...(code ? { code } : {}),
        ...(extras?.aliases ? { aliasCodes: extras.aliases } : {}),
        ...(extras?.tiers ? { tiers: extras.tiers } : {}),
        group,
        boardSlug,
        qualificationSlug: rawQual.slug,
        resources: sortResources([...rawQual.resources, ...extra]),
      };
    });
    SUBJECTS_BY_QUALIFICATION.set(`${boardSlug}/${rawQual.slug}`, subjects);
  }
  QUALIFICATIONS_BY_BOARD.set(boardSlug, qualifications);
}

export function getBoardTerms(board: BoardSlug): BoardTerms {
  return BOARD_TERMS[board];
}

export function getQualifications(board: BoardSlug): readonly Qualification[] {
  return QUALIFICATIONS_BY_BOARD.get(board) ?? [];
}

export function getQualification(board: BoardSlug, slug: string): Qualification | undefined {
  return getQualifications(board).find((q) => q.slug === slug);
}

export function getSubjects(board: BoardSlug, qualificationSlug: string): readonly Subject[] {
  return SUBJECTS_BY_QUALIFICATION.get(`${board}/${qualificationSlug}`) ?? [];
}

export function getSubject(
  board: BoardSlug,
  qualificationSlug: string,
  subjectSlug: string,
): Subject | undefined {
  return getSubjects(board, qualificationSlug).find((s) => s.slug === subjectSlug);
}

export function getAllSubjects(): readonly Subject[] {
  return [...SUBJECTS_BY_QUALIFICATION.values()].flat();
}

/** A short search hint: a subject code where the board shows codes, else the shortest name. */
export function searchExample(subjects: readonly Subject[]): string {
  const coded = subjects.find((s) => s.code);
  if (coded?.code) return coded.code;
  return subjects.reduce<string>(
    (shortest, s) => (!shortest || s.name.length < shortest.length ? s.name : shortest),
    "",
  );
}

/** Short label for a subject's code and tier, e.g. "0610 · Core & Extended". */
export function describeSubject(subject: Subject): string {
  return [subject.code, subject.tiers].filter(Boolean).join(" · ");
}
