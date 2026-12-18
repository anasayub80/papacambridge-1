import type { BoardSlug } from "./boards";

/**
 * The subject catalogue: board → qualification → subject, with board-specific terminology.
 *
 * Source (owner, 18 Dec 2026: papacambridge.com and papafy.com are the owner's own sites, and their
 * subject lists are approved as PapaCambridge's catalogue): CAIE from pastpapers.papacambridge.com,
 * cross-checked with papafy.com; every other board from papafy.com's past-paper lists (IB from its
 * flash-card SL and HL pages). Only board, level, subject name and code are taken. Clean-up rules,
 * the generator (`qa/real-content/subjects-survey/build-catalogue.py`, local) and what awaits review
 * (`qa/real-content/subjects-survey/review-list.md`) are in STATUS, "Real subject catalogue". IB MYP
 * is still the earlier sample: Papafy lists no MYP.
 *
 * Codes are kept only for the boards that show them (`BOARD_TERMS.codeTerm`); IB stays names only.
 * Same-name subjects in one level are told apart by their codes. A subject's slug never changes
 * once published: where a cleaner name would change it, the raw entry keeps the old `slug`.
 * The subject list is real; the resource categories below and everything shown behind them
 * (papers, packs, topics) are still prototype structure, not a statement of coverage or rights.
 */

/** A subject's resource categories. There is no standalone Revision Notes category (owner brief, 14 Dec 2026); the notes product is Revision Notes (data/revision-notes-product.ts). */
export type ResourceCategoryId =
  | "yearly-papers"
  | "topical-papers"
  | "courses"
  | "study-packs"
  | "syllabus";

/** Display order on the subject hub. */
export const RESOURCE_CATEGORY_ORDER: readonly ResourceCategoryId[] = [
  "yearly-papers",
  "topical-papers",
  "courses",
  "study-packs",
  "syllabus",
];

export type SubjectGroupId =
  | "mathematics"
  | "sciences"
  | "languages"
  | "humanities"
  | "business-computing"
  | "arts-technology";

export const SUBJECT_GROUPS: ReadonlyArray<{ id: SubjectGroupId; label: string }> = [
  { id: "mathematics", label: "Mathematics" },
  { id: "sciences", label: "Sciences" },
  { id: "languages", label: "Languages" },
  { id: "humanities", label: "Humanities & social sciences" },
  { id: "business-computing", label: "Business, economics & computing" },
  // Added with the real catalogue (18 Dec 2026): art, music, drama, media, design and technology,
  // food, PE and sport, which fit none of the five above.
  { id: "arts-technology", label: "Arts, technology & sport" },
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
// Raw catalogue (compact form). [name, code | null, group, extras?], sorted by name, then code.
// ---------------------------------------------------------------------------

interface RawExtras {
  readonly tiers?: string;
  /** Other codes for the same subject, e.g. the AS code of a merged AS & A Level subject. */
  readonly aliases?: readonly string[];
  /** The subject's established slug, where its name has changed since the slug was published. */
  readonly slug?: string;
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
  "study-packs",
  "syllabus",
];
const UK_RESOURCES: readonly ResourceCategoryId[] = ["yearly-papers", "syllabus"];
const UK_STEM_TOPICAL = {
  groups: ["mathematics", "sciences"] as const,
  add: ["topical-papers"] as const,
};
const BASIC_RESOURCES: readonly ResourceCategoryId[] = ["yearly-papers", "syllabus"];

const CE = { tiers: "Core & Extended" } as const;
const FH = { tiers: "Foundation & Higher" } as const;
const SLHL = { tiers: "SL & HL" } as const;
/** IB subjects Papafy lists on its SL page only. */
const SL_ONLY = { tiers: "SL" } as const;

const MATHS: SubjectGroupId = "mathematics";
const SCIENCES: SubjectGroupId = "sciences";
const LANGUAGES: SubjectGroupId = "languages";
const HUMANITIES: SubjectGroupId = "humanities";
const BUSINESS: SubjectGroupId = "business-computing";
const ARTS: SubjectGroupId = "arts-technology";

const RAW_CURRICULUM: Readonly<Record<BoardSlug, readonly RawQualification[]>> = {
  caie: [
    {
      slug: "igcse",
      name: "IGCSE",
      resources: CAIE_RESOURCES,
      // 148 subjects: pastpapers.papacambridge.com, cross-checked with papafy.com
      subjects: [
        ["Accounting", "0452", BUSINESS],
        ["Accounting", "0985", BUSINESS],
        ["Additional Mathematics", "0459", MATHS],
        ["Additional Mathematics", "0606", MATHS],
        ["Afrikaans", "0512", LANGUAGES],
        ["Afrikaans", "0548", LANGUAGES],
        ["Agriculture", "0600", SCIENCES],
        ["American History", "0409", HUMANITIES],
        ["Arabic (UK)", "7180", LANGUAGES],
        ["Arabic First Language", "0508", LANGUAGES],
        ["Arabic First Language", "7184", LANGUAGES],
        ["Arabic Foreign Language", "0527", LANGUAGES],
        ["Arabic Foreign Language", "0544", LANGUAGES],
        ["Art and Design", "0400", ARTS],
        ["Art and Design", "0415", ARTS],
        ["Art and Design (UK)", "0989", ARTS],
        ["Bahasa Indonesia", "0538", LANGUAGES],
        ["Bangladesh Studies", "0449", HUMANITIES],
        ["Biology", "0438", SCIENCES],
        ["Biology", "0610", SCIENCES, { ...CE }],
        ["Biology (UK)", "0970", SCIENCES],
        ["Business Studies", "0450", BUSINESS],
        ["Business Studies (UK)", "0986", BUSINESS],
        ["Chemistry", "0439", SCIENCES],
        ["Chemistry", "0620", SCIENCES, { ...CE }],
        ["Chemistry (UK)", "0971", SCIENCES],
        ["Child Development", "0637", HUMANITIES],
        ["Chinese (Mandarin) Foreign Language", "0534", LANGUAGES],
        ["Chinese (Mandarin) Foreign Language", "0547", LANGUAGES],
        ["Chinese First Language", "0509", LANGUAGES],
        ["Chinese Second Language", "0523", LANGUAGES],
        ["Co-ordinated Sciences", "0442", SCIENCES],
        ["Co-ordinated Sciences", "0654", SCIENCES, { ...CE }],
        ["Co-ordinated Sciences (UK)", "0973", SCIENCES],
        ["Combined Science", "0653", SCIENCES, { ...CE }],
        ["Computer Science", "0478", BUSINESS],
        ["Computer Science (UK)", "0984", BUSINESS],
        ["Computer Studies", "0420", BUSINESS],
        ["Computer Studies", "0441", BUSINESS],
        ["Czech First Language", "0514", LANGUAGES],
        ["Design and Technology", "0445", ARTS],
        ["Design and Technology (UK)", "0979", ARTS],
        ["Development Studies", "0453", HUMANITIES],
        ["Drama", "0411", ARTS],
        ["Drama", "0428", ARTS],
        ["Drama (UK)", "0994", ARTS],
        ["Dutch First Language", "0503", LANGUAGES],
        ["Dutch Foreign Language", "0515", LANGUAGES],
        ["Economics", "0437", BUSINESS],
        ["Economics", "0455", BUSINESS],
        ["Economics", "0987", BUSINESS],
        ["English as a Second Language", "0465", LANGUAGES],
        ["English as a Second Language", "0510", LANGUAGES],
        ["English as a Second Language", "0526", LANGUAGES],
        ["English as a Second Language (Count-in Oral)", "0511", LANGUAGES],
        ["English as a Second Language (Speaking Endorsement)", "0993", LANGUAGES],
        ["English as a Second Language (UK)", "0991", LANGUAGES],
        ["English as an Additional Language", "0472", LANGUAGES],
        ["English as an Additional Language (9–1)", "0772", LANGUAGES],
        ["Enterprise", "0454", BUSINESS],
        ["Environmental Management", "0680", SCIENCES],
        ["First Language English", "0500", LANGUAGES],
        ["First Language English", "0524", LANGUAGES],
        ["First Language English (UK)", "0522", LANGUAGES],
        ["First Language English (UK)", "0627", LANGUAGES],
        ["First Language English (UK)", "0990", LANGUAGES],
        ["Food and Nutrition", "0648", ARTS],
        ["French (UK)", "7156", LANGUAGES],
        ["French First Language", "0501", LANGUAGES],
        ["French Foreign Language", "0520", LANGUAGES],
        ["French Foreign Language", "0528", LANGUAGES],
        ["French Foreign Language (UK)", "0685", LANGUAGES],
        ["Geography", "0460", HUMANITIES],
        ["Geography (UK)", "0976", HUMANITIES],
        ["German (UK)", "7159", LANGUAGES],
        ["German First Language", "0505", LANGUAGES],
        ["German Foreign Language", "0525", LANGUAGES],
        ["German Foreign Language", "0529", LANGUAGES],
        ["German Foreign Language (UK)", "0677", LANGUAGES],
        ["Global Perspectives", "0426", HUMANITIES],
        ["Global Perspectives", "0457", HUMANITIES],
        ["Greek Foreign Language", "0536", LANGUAGES],
        ["Greek Foreign Language", "0543", LANGUAGES],
        ["Hindi Second Language", "0549", LANGUAGES],
        ["History", "0416", HUMANITIES],
        ["History", "0470", HUMANITIES],
        ["History (UK)", "0977", HUMANITIES],
        ["India Studies", "0447", HUMANITIES],
        ["Indonesian Foreign Language", "0545", LANGUAGES],
        ["Information and Communication Technology", "0417", BUSINESS],
        ["Information and Communication Technology (9–1)", "0983", BUSINESS],
        ["International Mathematics", "0607", MATHS],
        ["IsiZulu Second Language", "0531", LANGUAGES],
        ["Islamiyat", "0493", HUMANITIES],
        ["Italian (UK)", "7164", LANGUAGES],
        ["Italian Foreign Language", "0535", LANGUAGES],
        ["Japanese First Language", "0507", LANGUAGES],
        ["Japanese Foreign Language", "0519", LANGUAGES],
        ["Kazakh Second Language", "0532", LANGUAGES],
        ["Korean First Language", "0521", LANGUAGES],
        ["Latin", "0480", LANGUAGES],
        ["Literature in English", "0427", LANGUAGES],
        ["Literature in English", "0475", LANGUAGES],
        ["Literature in English", "0486", LANGUAGES],
        ["Literature in English (UK)", "0476", LANGUAGES],
        ["Literature in English (UK)", "0477", LANGUAGES],
        ["Literature in English (UK)", "0992", LANGUAGES],
        ["Malay First Language", "0696", LANGUAGES],
        ["Malay Foreign Language", "0546", LANGUAGES],
        ["Marine Science (Maldives only)", "0697", SCIENCES],
        ["Mathematics", "0444", MATHS],
        ["Mathematics", "0580", MATHS, { ...CE }],
        ["Mathematics (UK)", "0626", MATHS],
        ["Mathematics (UK)", "0980", MATHS],
        ["Mathematics with Coursework", "0581", MATHS],
        ["Music", "0410", ARTS],
        ["Music", "0429", ARTS],
        ["Music (UK)", "0978", ARTS],
        ["Pakistan Studies", "0448", HUMANITIES],
        ["Physical Education", "0413", ARTS],
        ["Physical Education (UK)", "0995", ARTS],
        ["Physical Science", "0652", SCIENCES],
        ["Physics", "0443", SCIENCES],
        ["Physics", "0625", SCIENCES, { ...CE }],
        ["Physics (UK)", "0972", SCIENCES],
        ["Portuguese First Language", "0504", LANGUAGES],
        ["Portuguese Foreign Language", "0540", LANGUAGES],
        ["Religious Studies", "0490", HUMANITIES],
        ["Russian First Language", "0516", LANGUAGES],
        ["Sanskrit", "0499", LANGUAGES],
        ["Setswana First Language", "0698", LANGUAGES],
        ["Sociology", "0495", HUMANITIES],
        ["Spanish", "0474", LANGUAGES],
        ["Spanish (UK)", "7160", LANGUAGES],
        ["Spanish First Language", "0502", LANGUAGES],
        ["Spanish First Language", "0537", LANGUAGES],
        ["Spanish Foreign Language", "0530", LANGUAGES],
        ["Spanish Foreign Language", "0533", LANGUAGES],
        ["Spanish Foreign Language (UK)", "0678", LANGUAGES],
        ["Spanish Literature", "0488", LANGUAGES],
        ["Swahili", "0262", LANGUAGES],
        ["Thai First Language", "0518", LANGUAGES],
        ["Travel and Tourism", "0471", BUSINESS],
        ["Turkish First Language", "0513", LANGUAGES],
        ["Twenty First Century Science", "0608", SCIENCES],
        ["Urdu Second Language", "0539", LANGUAGES],
        ["Vietnamese First Language", "0695", LANGUAGES],
        ["World Literature", "0408", LANGUAGES],
      ],
    },
    {
      slug: "o-level",
      name: "O Level",
      resources: CAIE_RESOURCES,
      // 57 subjects: pastpapers.papacambridge.com, cross-checked with papafy.com
      subjects: [
        ["Accounting", "7707", BUSINESS],
        ["Additional Mathematics", "4037", MATHS],
        ["Agriculture", "5038", SCIENCES],
        ["Arabic", "3180", LANGUAGES],
        ["Art", "6010", ARTS],
        ["Art and Design", "6090", ARTS],
        ["Bangladesh Studies", "7094", HUMANITIES],
        ["Bengali", "3204", LANGUAGES],
        ["Biblical Studies", "2035", HUMANITIES],
        ["Biology", "5090", SCIENCES],
        ["Business Studies", "7115", BUSINESS],
        ["CDT: Design and Communication", "7048", ARTS],
        ["Chemistry", "5070", SCIENCES],
        ["Combined Science", "5129", SCIENCES],
        ["Commerce", "7100", BUSINESS],
        ["Commercial Studies", "7101", BUSINESS],
        ["Computer Science", "2210", BUSINESS],
        ["Computer Studies", "7010", BUSINESS],
        ["Design and Technology", "6043", ARTS],
        ["Economics", "2281", BUSINESS],
        ["English Language", "1123", LANGUAGES],
        ["Environmental Management", "5014", SCIENCES],
        ["Fashion and Fabrics", "6050", ARTS],
        ["Fashion and Textiles", "6130", ARTS],
        ["Food and Nutrition", "6065", ARTS],
        ["French", "3015", LANGUAGES],
        ["Geography", "2217", HUMANITIES],
        ["German", "3025", LANGUAGES],
        ["Global Perspectives", "2069", HUMANITIES],
        ["Hindi", "3195", LANGUAGES],
        ["Hinduism", "2055", HUMANITIES],
        ["History", "2147", HUMANITIES],
        ["History (Modern World Affairs)", "2134", HUMANITIES],
        ["History: World Affairs, 1917–1991", "2158", HUMANITIES],
        ["Human and Social Biology", "5096", SCIENCES],
        ["Islamic Religion and Culture", "2056", HUMANITIES],
        ["Islamic Studies", "2068", HUMANITIES],
        ["Islamiyat", "2058", HUMANITIES],
        ["Literature in English", "2010", LANGUAGES],
        ["Marine Science", "5180", SCIENCES],
        ["Mathematics (Syllabus D)", "4024", MATHS],
        ["Nepali", "3202", LANGUAGES],
        ["Pakistan Studies", "2059", HUMANITIES],
        ["Physics", "5054", SCIENCES],
        ["Principles of Accounts", "7110", BUSINESS],
        ["Religious Studies", "2048", HUMANITIES],
        ["Setswana", "3158", LANGUAGES],
        ["Sinhala", "3205", LANGUAGES],
        ["Sociology", "2251", HUMANITIES],
        ["Spanish", "3035", LANGUAGES],
        ["Statistics", "4040", MATHS],
        ["Swahili", "3162", LANGUAGES],
        ["Tamil", "3206", LANGUAGES],
        ["Tamil", "3226", LANGUAGES],
        ["Travel and Tourism", "7096", BUSINESS],
        ["Urdu First Language", "3247", LANGUAGES],
        ["Urdu Second Language", "3248", LANGUAGES],
      ],
    },
    {
      slug: "as-a-level",
      name: "AS & A Level",
      resources: CAIE_RESOURCES,
      // 117 subjects: pastpapers.papacambridge.com, cross-checked with papafy.com; one page for an A Level and its AS code is one subject
      subjects: [
        ["Accounting", "9706", BUSINESS],
        ["Afrikaans", "8679", LANGUAGES],
        ["Afrikaans", "8779", LANGUAGES],
        ["Afrikaans", "9679", LANGUAGES],
        ["Applied ICT", "9713", BUSINESS],
        ["Arabic", "8680", LANGUAGES],
        ["Arabic", "9680", LANGUAGES],
        ["Art and Design", "9479", ARTS],
        ["Art and Design", "9704", ARTS],
        ["Biblical Studies", "9484", HUMANITIES],
        ["Biology", "9184", SCIENCES],
        ["Biology", "9700", SCIENCES],
        ["Business", "9609", BUSINESS],
        ["Business Studies", "9707", BUSINESS],
        ["Cambridge International Project Qualification", "9980", HUMANITIES],
        ["Chemistry", "9185", SCIENCES],
        ["Chemistry", "9701", SCIENCES],
        ["Chinese", "8238", LANGUAGES],
        ["Chinese", "8669", LANGUAGES],
        ["Chinese", "8681", LANGUAGES],
        ["Chinese", "9715", LANGUAGES],
        ["Chinese", "9868", LANGUAGES],
        ["Classical Studies", "9274", HUMANITIES],
        ["Computer Science", "9608", BUSINESS],
        ["Computer Science", "9618", BUSINESS],
        ["Computing", "9691", BUSINESS],
        ["Design and Technology", "9705", ARTS],
        ["Design and Textiles", "9631", ARTS],
        ["Digital Media & Design", "9481", ARTS],
        ["Divinity", "9011", HUMANITIES, { aliases: ["8041"] }],
        ["Drama", "9482", ARTS],
        ["Economics", "9275", BUSINESS],
        ["Economics", "9708", BUSINESS],
        ["English", "8274", LANGUAGES],
        ["English", "8287", LANGUAGES],
        ["English General Paper", "8021", LANGUAGES],
        ["English Language", "8693", LANGUAGES],
        ["English Language", "9093", LANGUAGES],
        ["English Literature", "9276", LANGUAGES],
        ["Environmental Management", "8291", SCIENCES],
        ["Food Studies", "9336", ARTS],
        ["French", "8276", LANGUAGES],
        ["French", "8277", LANGUAGES],
        ["French", "9281", LANGUAGES],
        ["French", "9716", LANGUAGES],
        ["French Language", "8682", LANGUAGES],
        ["French Language & Literature", "9898", LANGUAGES],
        ["French Language (AS Level only)", "8028", LANGUAGES],
        ["French Literature", "8670", LANGUAGES],
        ["Further Mathematics", "9231", MATHS],
        ["General Paper", "8001", LANGUAGES],
        ["General Paper", "8004", LANGUAGES],
        ["Geography", "9278", HUMANITIES],
        ["Geography", "9696", HUMANITIES],
        ["German", "8027", LANGUAGES],
        ["German", "8683", LANGUAGES],
        ["German", "9717", LANGUAGES],
        ["German Language & Literature", "9897", LANGUAGES],
        ["Global Perspectives", "8275", HUMANITIES],
        ["Global Perspectives", "8987", HUMANITIES],
        ["Global Perspectives and Research", "9239", HUMANITIES],
        ["Hindi", "9687", LANGUAGES],
        ["Hindi Language", "8687", LANGUAGES],
        ["Hindi Literature", "8675", LANGUAGES],
        ["Hinduism", "8058", HUMANITIES],
        ["Hinduism", "9014", HUMANITIES],
        ["Hinduism", "9487", HUMANITIES],
        ["History", "9279", HUMANITIES],
        ["History", "9389", HUMANITIES],
        ["History", "9489", HUMANITIES],
        ["History", "9697", HUMANITIES],
        ["Information Technology", "9626", BUSINESS],
        ["Islamic Studies", "9013", HUMANITIES, { aliases: ["8053"] }],
        ["Islamic Studies", "9488", HUMANITIES],
        ["Japanese Language", "8281", LANGUAGES],
        ["Language and Literature in English", "8695", LANGUAGES],
        ["Law", "9084", HUMANITIES],
        ["Literature in English", "9695", LANGUAGES],
        ["Marathi", "9688", LANGUAGES],
        ["Marathi Language", "8688", LANGUAGES],
        ["Marine Science", "9693", SCIENCES],
        ["Mathematics", "9280", MATHS],
        ["Mathematics", "9709", MATHS],
        ["Media Studies", "9607", ARTS],
        ["Music", "9385", ARTS],
        ["Music", "9483", ARTS],
        ["Music", "9703", ARTS, { aliases: ["8663"] }],
        ["Nepal Studies", "8024", HUMANITIES],
        ["Physical Education", "9396", ARTS],
        ["Physical Science", "8780", SCIENCES],
        ["Physics", "9277", SCIENCES],
        ["Physics", "9702", SCIENCES],
        ["Portuguese", "8684", LANGUAGES],
        ["Portuguese", "9718", LANGUAGES],
        ["Portuguese Literature", "8672", LANGUAGES],
        ["Psychology", "9698", HUMANITIES],
        ["Psychology", "9990", HUMANITIES],
        ["Sociology", "9699", HUMANITIES],
        ["Spanish", "8022", LANGUAGES],
        ["Spanish", "8278", LANGUAGES],
        ["Spanish", "8279", LANGUAGES],
        ["Spanish", "8665", LANGUAGES],
        ["Spanish", "8673", LANGUAGES],
        ["Spanish", "8685", LANGUAGES],
        ["Spanish", "9282", LANGUAGES],
        ["Spanish", "9719", LANGUAGES],
        ["Spanish", "9844", LANGUAGES],
        ["Sport and Physical Education", "8386", ARTS],
        ["Tamil", "8689", LANGUAGES],
        ["Tamil", "9689", LANGUAGES],
        ["Telugu", "9690", LANGUAGES],
        ["Telugu Language", "8690", LANGUAGES],
        ["Thinking Skills", "9694", HUMANITIES],
        ["Travel and Tourism", "9395", BUSINESS],
        ["Urdu", "8686", LANGUAGES],
        ["Urdu", "9676", LANGUAGES],
        ["Urdu", "9686", LANGUAGES],
      ],
    },
    {
      slug: "pre-u",
      name: "Pre-U",
      resources: ["yearly-papers", "syllabus"],
      // 37 subjects: pastpapers.papacambridge.com (Papafy lists no Pre-U; withdrawn by Cambridge: review list)
      subjects: [
        ["Art and Design", "9837", ARTS],
        ["Art History", "9799", ARTS],
        ["Biology", "9790", SCIENCES],
        ["Business and Management", "9771", BUSINESS],
        ["Chemistry", "9791", SCIENCES],
        ["Classical Greek", "9787", LANGUAGES],
        ["Classical Heritage", "9786", HUMANITIES],
        ["Comparative Government and Politics", "9770", HUMANITIES],
        ["Drama and Theatre", "9801", ARTS],
        ["Economics", "9772", BUSINESS],
        ["English", "9765", LANGUAGES],
        ["French", "9779", LANGUAGES],
        ["French (Short Course)", "1342", LANGUAGES],
        ["Further Mathematics", "9795", MATHS],
        ["Further Mathematics (Short Course)", "1348", MATHS],
        ["Geography", "9768", HUMANITIES],
        ["German", "9780", LANGUAGES],
        ["German (Short Course)", "1343", LANGUAGES],
        ["Global Perspectives (Short Course) (UK only)", "1340", HUMANITIES],
        ["Global Perspectives and Research", "9766", HUMANITIES],
        ["Global Perspectives and Research", "9777", HUMANITIES],
        ["History", "9769", HUMANITIES],
        ["Italian", "9783", LANGUAGES],
        ["Italian (Short Course)", "1346", LANGUAGES],
        ["Latin", "9788", LANGUAGES],
        ["Mandarin Chinese", "9778", LANGUAGES],
        ["Mandarin Chinese (Short Course)", "1341", LANGUAGES],
        ["Mathematics", "9794", MATHS],
        ["Mathematics (Statistics with Pure Mathematics) (Short Course)", "1347", MATHS],
        ["Music", "9800", ARTS],
        ["Philosophy and Theology", "9774", HUMANITIES],
        ["Physics", "9792", SCIENCES],
        ["Psychology", "9773", HUMANITIES],
        ["Russian", "9782", LANGUAGES],
        ["Russian (Short Course)", "1345", LANGUAGES],
        ["Spanish", "9781", LANGUAGES],
        ["Spanish (Short Course)", "1344", LANGUAGES],
      ],
    },
  ],
  edexcel: [
    {
      slug: "gcse",
      name: "GCSE",
      resources: UK_RESOURCES,
      groupExtras: UK_STEM_TOPICAL,
      // 38 subjects: papafy.com past papers
      subjects: [
        ["Arabic", "1AA0", LANGUAGES],
        ["Astronomy", "1AS0", SCIENCES],
        ["Biblical Hebrew", "1BH0", LANGUAGES],
        ["Biology", "1BI0", SCIENCES, { ...FH }],
        ["Business", "1BS0", BUSINESS],
        ["Chemistry", "1CH0", SCIENCES, { ...FH }],
        ["Chinese", "1CN0", LANGUAGES],
        ["Citizenship Studies", "1CS0", HUMANITIES],
        ["Combined Science", "1SC0", SCIENCES, { ...FH }],
        ["Computer Science", "1CP2", BUSINESS],
        ["Design and Technology", "1DT0", ARTS],
        ["Drama", "1DR0", ARTS],
        ["English Language", "1EN0", LANGUAGES],
        ["English Language 2.0", "1EN2", LANGUAGES],
        ["English Literature", "1ET0", LANGUAGES],
        ["French", "1FR1", LANGUAGES],
        ["Geography A", "1GA0", HUMANITIES],
        ["Geography B", "1GB0", HUMANITIES],
        ["German", "1GN1", LANGUAGES],
        ["Greek", "1GK0", LANGUAGES],
        ["Gujarati", "1GU0", LANGUAGES],
        ["History", "1HI0", HUMANITIES],
        ["Italian", "1IN0", LANGUAGES],
        ["Japanese", "1JA0", LANGUAGES],
        ["Mathematics", "1MA1", MATHS, { ...FH }],
        ["Music", "1MU0", ARTS],
        ["Persian", "1PN0", LANGUAGES],
        ["Physical Education", "1PE0", ARTS],
        ["Physics", "1PH0", SCIENCES, { ...FH }],
        ["Portuguese", "1PG0", LANGUAGES],
        ["Psychology", "1PS0", HUMANITIES],
        ["Religious Studies A", "1RA0", HUMANITIES],
        ["Religious Studies B", "1RB0", HUMANITIES],
        ["Russian", "1RU0", LANGUAGES],
        ["Spanish", "1SP1", LANGUAGES],
        ["Statistics", "1ST0", MATHS],
        ["Turkish", "1TU0", LANGUAGES],
        ["Urdu", "1UR0", LANGUAGES],
      ],
    },
    {
      slug: "international-gcse",
      name: "International GCSE",
      resources: ["yearly-papers", "topical-papers", "syllabus"],
      // 44 subjects: papafy.com past papers
      subjects: [
        ["Accounting", "4AC1", BUSINESS],
        ["Accounting (Modular)", "4XAC1", BUSINESS],
        ["Arabic", "4AA1", LANGUAGES],
        ["Bangla", "4BA0", LANGUAGES],
        ["Bangladesh Studies", "4BN1", HUMANITIES],
        ["Biology", "4BI1", SCIENCES],
        ["Business", "4BS1", BUSINESS],
        ["Chemistry", "4CH1", SCIENCES],
        ["Chemistry (Modular)", "4XCH1", SCIENCES],
        ["Chinese", "4CN1", LANGUAGES],
        ["Commerce", "4CM1", BUSINESS],
        ["Commerce (Modular)", "4XCM1", BUSINESS],
        ["Computer Science", "4CP0", BUSINESS],
        ["Economics", "4EC1", BUSINESS],
        ["Economics (Modular)", "4XEC1", BUSINESS],
        ["English as a Second Language", "4ES1", LANGUAGES],
        ["English Language (Modular)", "4XEA1", LANGUAGES],
        ["English Language B", "4EB1", LANGUAGES],
        ["English Literature", "4ET1", LANGUAGES],
        ["English Literature (Modular)", "4XET1", LANGUAGES],
        ["French", "4FR1", LANGUAGES],
        ["Further Pure Mathematics", "4PM1", MATHS],
        ["Geography", "4GE1", HUMANITIES],
        ["German", "4GN1", LANGUAGES],
        ["Global Citizenship", "4GL1", HUMANITIES],
        ["Greek as a First Language", "4GK1", LANGUAGES],
        ["History (Modular)", "4XHI1", HUMANITIES],
        ["Human Biology", "4HB1", SCIENCES],
        ["Information and Communication Technology", "4IT1", BUSINESS],
        ["Islamic Studies", "4IS1", HUMANITIES],
        ["Mathematics A", "4MA1", MATHS, { ...FH }],
        ["Mathematics A (Modular)", "4XMAH", MATHS],
        ["Mathematics B", "4MB1", MATHS],
        ["Pakistan Studies", "4PA1", HUMANITIES],
        ["Physics", "4PH1", SCIENCES],
        ["Physics (Modular)", "4XPH1", SCIENCES],
        ["Religious Studies", "4RS1", HUMANITIES],
        ["Religious Studies (Modular)", "4XRS1", HUMANITIES],
        ["Science (Double Award)", "4SD0", SCIENCES],
        ["Science (Single Award)", "4SS0", SCIENCES],
        ["Sinhala", "4SI1", LANGUAGES],
        ["Spanish", "4SP1", LANGUAGES],
        ["Swahili", "4SW1", LANGUAGES],
        ["Tamil", "4TA1", LANGUAGES],
      ],
    },
    {
      slug: "a-level",
      name: "A Level",
      resources: UK_RESOURCES,
      groupExtras: UK_STEM_TOPICAL,
      // 37 subjects: papafy.com past papers
      subjects: [
        ["Arabic", "9AA0", LANGUAGES],
        ["Biology A (Salters-Nuffield)", "9BN0", SCIENCES],
        ["Biology B", "9BI0", SCIENCES],
        ["Business", "9BS0", BUSINESS],
        ["Chemistry", "9CH0", SCIENCES],
        ["Chinese", "9CN0", LANGUAGES],
        ["Design and Technology", "9DT0", ARTS],
        ["Drama and Theatre", "9DR0", ARTS],
        ["Economics A", "9EC0", BUSINESS],
        ["Economics B", "9EB0", BUSINESS],
        ["English Language", "9EN0", LANGUAGES],
        ["English Language and Literature", "9EL0", LANGUAGES],
        ["English Literature", "9ET0", LANGUAGES],
        ["French", "9FR0", LANGUAGES],
        ["Geography", "9GE0", HUMANITIES],
        ["German", "9GN0", LANGUAGES],
        ["Greek", "9GK0", LANGUAGES],
        ["Gujarati", "9GU0", LANGUAGES],
        ["History", "9HI0", HUMANITIES],
        ["History of Art", "9HT0", ARTS],
        ["Italian", "9IN0", LANGUAGES],
        ["Japanese", "9JA0", LANGUAGES],
        ["Mathematics", "9MA0", MATHS],
        ["Music", "9MU0", ARTS],
        ["Music Technology", "9MT0", ARTS],
        ["Persian", "9PN0", LANGUAGES],
        ["Physical Education", "9PE0", ARTS],
        ["Physics", "9PH0", SCIENCES],
        ["Politics", "9PL0", HUMANITIES],
        ["Portuguese", "9PG0", LANGUAGES],
        ["Psychology", "9PS0", HUMANITIES],
        ["Religious Studies", "9RS0", HUMANITIES],
        ["Russian", "9RU0", LANGUAGES],
        ["Spanish", "9SP0", LANGUAGES],
        ["Statistics", "9ST0", MATHS],
        ["Turkish", "9TU0", LANGUAGES],
        ["Urdu", "9UR0", LANGUAGES],
      ],
    },
    {
      slug: "international-a-level",
      name: "International A Level",
      resources: ["yearly-papers", "topical-papers", "syllabus"],
      // 19 subjects: papafy.com past papers
      subjects: [
        ["Accounting", "YAC11", BUSINESS],
        ["Arabic", "YAA01", LANGUAGES],
        ["Biology", "YBI11", SCIENCES],
        ["Business", "YBS11", BUSINESS],
        ["Chemistry", "YCH11", SCIENCES],
        ["Economics", "YEC11", BUSINESS],
        ["English Language", "YEN01", LANGUAGES],
        ["English Literature", "XET01", LANGUAGES],
        ["French", "YFR01", LANGUAGES],
        ["Geography", "YGE01", HUMANITIES],
        ["German", "YGN01", LANGUAGES],
        ["Greek", "YGK01", LANGUAGES],
        ["History", "WHI01", HUMANITIES],
        ["Information Technology", "YIT11", BUSINESS],
        ["Law", "YLA1", HUMANITIES],
        ["Mathematics", "YMA01", MATHS],
        ["Physics", "YPH11", SCIENCES],
        ["Psychology", "YPS01", HUMANITIES],
        ["Spanish", "YSP01", LANGUAGES],
      ],
    },
  ],
  aqa: [
    {
      slug: "gcse",
      name: "GCSE",
      resources: UK_RESOURCES,
      groupExtras: UK_STEM_TOPICAL,
      // 41 subjects: papafy.com past papers
      subjects: [
        ["Bengali", "8638", LANGUAGES],
        ["Biology", "8461", SCIENCES, { ...FH }],
        ["Business", "8132", BUSINESS],
        ["Chemistry", "8462", SCIENCES, { ...FH }],
        ["Chinese (Mandarin)", "8673", LANGUAGES],
        ["Citizenship Studies", "8100", HUMANITIES],
        ["Combined Science: Synergy", "8465", SCIENCES],
        ["Combined Science: Trilogy", "8464", SCIENCES, { ...FH }],
        ["Computer Science", "8525", BUSINESS],
        ["Dance", "8236", ARTS],
        ["Design and Technology", "8552", ARTS],
        ["Drama", "8261", ARTS],
        ["Economics", "8136", BUSINESS],
        ["Engineering", "8852", ARTS],
        ["English Language", "8700", LANGUAGES],
        ["English Literature", "8702", LANGUAGES],
        ["Food Preparation and Nutrition", "8585", ARTS],
        ["French", "8652", LANGUAGES],
        ["French", "8658", LANGUAGES, { ...FH }],
        ["Geography", "8035", HUMANITIES],
        ["German", "8662", LANGUAGES],
        ["German", "8668", LANGUAGES],
        ["Hebrew (Modern)", "8678", LANGUAGES],
        ["History", "8145", HUMANITIES],
        ["Italian", "8633", LANGUAGES],
        ["Mathematics", "8300", MATHS, { ...FH }],
        ["Media Studies", "8572", ARTS],
        ["Music", "8271", ARTS],
        ["Panjabi", "8683", LANGUAGES],
        ["Physical Education", "8582", ARTS],
        ["Physics", "8463", SCIENCES, { ...FH }],
        ["Polish", "8688", LANGUAGES],
        ["Psychology", "8182", HUMANITIES],
        ["Religious Studies", "8061", HUMANITIES],
        ["Religious Studies", "8062", HUMANITIES],
        ["Religious Studies", "8063", HUMANITIES],
        ["Sociology", "8192", HUMANITIES],
        ["Spanish", "8692", LANGUAGES],
        ["Spanish", "8698", LANGUAGES, { ...FH }],
        ["Statistics", "8382", MATHS],
        ["Urdu", "8648", LANGUAGES],
      ],
    },
    {
      slug: "as-a-level",
      name: "AS & A Level",
      resources: UK_RESOURCES,
      groupExtras: UK_STEM_TOPICAL,
      // 36 subjects: papafy.com A Level and AS lists, merged by name; the AS code is an alias
      subjects: [
        ["Accounting", "7127", BUSINESS],
        ["Bengali", "7637", LANGUAGES],
        ["Biology", "7402", SCIENCES, { aliases: ["7401"] }],
        ["Chemistry", "7405", SCIENCES, { aliases: ["7404"] }],
        ["Computer Science", "7517", BUSINESS, { aliases: ["7516"] }],
        ["Dance", "7237", ARTS],
        ["Design and Technology", "7552", ARTS],
        ["Design and Technology", "7562", ARTS],
        ["Drama", "7262", ARTS],
        ["Economics", "7136", BUSINESS, { aliases: ["7135"] }],
        ["English Language", "7702", LANGUAGES, { aliases: ["7701"] }],
        ["English Language and Literature", "7707", LANGUAGES],
        ["English Literature A", "7712", LANGUAGES, { aliases: ["7711"] }],
        ["English Literature B", "7717", LANGUAGES, { aliases: ["7716"] }],
        ["Environmental Science", "7447", SCIENCES],
        ["French", "7652", LANGUAGES, { aliases: ["7651"] }],
        ["Further Mathematics", "7367", MATHS, { aliases: ["7366"] }],
        ["Geography", "7037", HUMANITIES, { aliases: ["7036"] }],
        ["German", "7662", LANGUAGES, { aliases: ["7661"] }],
        ["Hebrew (Biblical)", "7677", LANGUAGES],
        ["Hebrew (Modern)", "7672", LANGUAGES],
        ["History", "7042", HUMANITIES, { aliases: ["7041"] }],
        ["Law", "7162", HUMANITIES],
        ["Mathematics", "7357", MATHS, { aliases: ["7356"] }],
        ["Media Studies", "7572", ARTS],
        ["Music", "7272", ARTS],
        ["Panjabi", "7682", LANGUAGES],
        ["Philosophy", "7172", HUMANITIES],
        ["Physical Education", "7582", ARTS],
        ["Physics", "7408", SCIENCES, { aliases: ["7407"] }],
        ["Polish", "7687", LANGUAGES],
        ["Politics", "7152", HUMANITIES],
        ["Psychology", "7182", HUMANITIES, { aliases: ["7181"] }],
        ["Religious Studies", "7062", HUMANITIES, { aliases: ["7061"] }],
        ["Sociology", "7192", HUMANITIES, { aliases: ["7191"] }],
        ["Spanish", "7692", LANGUAGES, { aliases: ["7691"] }],
      ],
    },
  ],
  ocr: [
    {
      slug: "gcse",
      name: "GCSE",
      resources: UK_RESOURCES,
      groupExtras: UK_STEM_TOPICAL,
      // 33 subjects: papafy.com past papers
      subjects: [
        ["Ancient History", "J198", HUMANITIES],
        ["Art and Design", "J170", ARTS],
        ["Biology A (Gateway Science)", "J247", SCIENCES, { ...FH }],
        ["Biology B (Twenty First Century Science)", "J257", SCIENCES],
        ["Business", "J204", BUSINESS],
        ["Chemistry A (Gateway Science)", "J248", SCIENCES, { ...FH }],
        ["Chemistry B (Twenty First Century Science)", "J258", SCIENCES],
        ["Citizenship Studies", "J270", HUMANITIES],
        ["Classical Civilisation", "J199", HUMANITIES],
        ["Classical Greek", "J292", LANGUAGES],
        ["Combined Science A (Gateway Science)", "J250", SCIENCES, { ...FH }],
        ["Combined Science B (Twenty First Century Science)", "J260", SCIENCES],
        ["Computer Science", "J277", BUSINESS],
        ["Design and Technology", "J310", ARTS],
        ["Drama", "J316", ARTS],
        ["Economics", "J205", BUSINESS],
        ["English Language", "J351", LANGUAGES],
        ["English Literature", "J352", LANGUAGES],
        ["Food Preparation and Nutrition", "J309", ARTS],
        ["Geography A (Geographical Themes)", "J383", HUMANITIES],
        ["Geography B", "J384", HUMANITIES],
        ["History A (Explaining the Modern World)", "J410", HUMANITIES],
        ["History B", "J411", HUMANITIES],
        ["Latin", "J282", LANGUAGES],
        ["Mathematics", "J560", MATHS, { ...FH }],
        ["Media Studies", "J200", ARTS],
        ["Music", "J536", ARTS],
        ["Physical Education", "J587", ARTS],
        ["Physics A (Gateway Science)", "J249", SCIENCES, { ...FH }],
        ["Physics B (Twenty First Century Science)", "J259", SCIENCES],
        ["Psychology", "J203", HUMANITIES],
        ["Religious Studies", "J125", HUMANITIES],
        ["Religious Studies", "J625", HUMANITIES],
      ],
    },
    {
      slug: "as-a-level",
      name: "AS & A Level",
      resources: UK_RESOURCES,
      groupExtras: UK_STEM_TOPICAL,
      // 36 subjects: papafy.com A Level and AS lists, merged by name; the AS code is an alias
      subjects: [
        ["Ancient History", "H407", HUMANITIES, { aliases: ["H007"] }],
        ["Art and Design", "H600", ARTS],
        ["Biology A", "H420", SCIENCES, { aliases: ["H020"] }],
        ["Biology B (Twenty First Century Science)", "H422", SCIENCES, { aliases: ["H022"] }],
        ["Business", "H431", BUSINESS, { aliases: ["H031"] }],
        ["Business", "H436", BUSINESS],
        ["Chemistry A", "H432", SCIENCES, { aliases: ["H032"] }],
        ["Chemistry B (Salters)", "H433", SCIENCES, { aliases: ["H033"] }],
        ["Classical Civilisation", "H408", HUMANITIES, { aliases: ["H008"] }],
        ["Classical Greek", "H444", LANGUAGES, { aliases: ["H044"] }],
        ["Computer Science", "H446", BUSINESS, { aliases: ["H046"] }],
        ["Design and Technology", "H404", ARTS, { aliases: ["H004"] }],
        ["Drama and Theatre", "H459", ARTS, { aliases: ["H059"] }],
        ["Economics", "H460", BUSINESS, { aliases: ["H060"] }],
        ["English Language", "H470", LANGUAGES, { aliases: ["H070"] }],
        ["English Language and Literature (EMC)", "H474", LANGUAGES, { aliases: ["H074"] }],
        ["English Literature", "H472", LANGUAGES, { aliases: ["H072"] }],
        ["Film Studies", "H410", ARTS, { aliases: ["H010"] }],
        ["Further Mathematics A", "H245", MATHS, { aliases: ["H235"] }],
        ["Further Mathematics B (MEI)", "H645", MATHS, { aliases: ["H635"] }],
        ["Geography", "H481", HUMANITIES, { aliases: ["H081"] }],
        ["Geology", "H414", SCIENCES, { aliases: ["H014"] }],
        ["History A", "H505", HUMANITIES, { aliases: ["H105"] }],
        ["Latin", "H443", LANGUAGES, { aliases: ["H043"] }],
        ["Law", "H418", HUMANITIES, { aliases: ["H018"] }],
        ["Mathematics A", "H240", MATHS],
        ["Mathematics B (MEI)", "H640", MATHS, { aliases: ["H630"] }],
        ["Media Studies", "H409", ARTS, { aliases: ["H009"] }],
        ["Music", "H543", ARTS, { aliases: ["H143"] }],
        ["Physical Education", "H555", ARTS, { aliases: ["H155"] }],
        ["Physics A", "H556", SCIENCES, { aliases: ["H156"] }],
        ["Physics B (Advancing Physics)", "H557", SCIENCES, { aliases: ["H157"] }],
        ["Psychology", "H567", HUMANITIES, { aliases: ["H167"] }],
        ["Psychology", "H569", HUMANITIES],
        ["Religious Studies", "H573", HUMANITIES, { aliases: ["H173"] }],
        ["Sociology", "H580", HUMANITIES, { aliases: ["H180"] }],
      ],
    },
  ],
  ib: [
    {
      slug: "dp",
      name: "Diploma Programme",
      resources: ["study-packs", "syllabus"],
      // 25 subjects: papafy.com IB flash cards, SL and HL pages; names only (Papafy's IB numbers are not IB codes)
      subjects: [
        ["Biology", null, SCIENCES, { ...SLHL }],
        ["Business Management", null, BUSINESS, { ...SLHL }],
        ["Chemistry", null, SCIENCES, { ...SLHL }],
        ["Classical Languages", null, LANGUAGES, { ...SLHL }],
        ["Computer Science", null, BUSINESS, { ...SLHL }],
        ["Design Technology", null, ARTS, { ...SLHL }],
        ["Digital Society", null, HUMANITIES, { ...SLHL }],
        ["Economics", null, BUSINESS, { ...SLHL }],
        ["Environmental Systems and Societies", null, SCIENCES, { ...SLHL }],
        ["Geography", null, HUMANITIES, { ...SLHL }],
        ["Global Politics", null, HUMANITIES, { ...SLHL }],
        ["History", null, HUMANITIES, { ...SLHL }],
        ["Language A: Language and Literature", null, LANGUAGES, { ...SLHL, slug: "english-a-language-and-literature" }],
        ["Language A: Literature", null, LANGUAGES, { ...SLHL }],
        ["Language ab initio", null, LANGUAGES, { ...SL_ONLY }],
        ["Language B", null, LANGUAGES, { ...SLHL }],
        ["Literature and Performance", null, LANGUAGES, { ...SL_ONLY }],
        ["Mathematics: Analysis and Approaches", null, MATHS, { ...SLHL }],
        ["Mathematics: Applications and Interpretation", null, MATHS, { ...SLHL }],
        ["Philosophy", null, HUMANITIES, { ...SLHL }],
        ["Physics", null, SCIENCES, { ...SLHL }],
        ["Psychology", null, HUMANITIES, { ...SLHL }],
        ["Social and Cultural Anthropology", null, HUMANITIES, { ...SLHL }],
        ["Sports, Exercise and Health Science", null, SCIENCES, { ...SLHL }],
        ["World Religions", null, HUMANITIES, { ...SL_ONLY }],
      ],
    },
    {
      slug: "myp",
      name: "MYP",
      resources: ["syllabus"],
      // 4 subjects: the earlier sample, kept until the owner decides (Papafy lists no MYP: review list)
      subjects: [
        ["Mathematics", null, MATHS],
        ["Sciences", null, SCIENCES],
        ["Language and Literature", null, LANGUAGES],
        ["Individuals and Societies", null, HUMANITIES],
      ],
    },
  ],
  wjec: [
    {
      slug: "gcse",
      name: "GCSE",
      resources: BASIC_RESOURCES,
      // 39 subjects: papafy.com past papers
      subjects: [
        ["Applied Science (Double Award)", null, SCIENCES],
        ["Applied Science (Single Award)", null, SCIENCES],
        ["Art and Design", null, ARTS],
        ["Biology", null, SCIENCES],
        ["Built Environment", null, ARTS],
        ["Business", null, BUSINESS],
        ["Chemistry", null, SCIENCES],
        ["Computer Science", null, BUSINESS],
        ["Design and Technology", null, ARTS],
        ["Digital Media and Film", null, ARTS],
        ["Digital Technology", null, BUSINESS],
        ["Drama", null, ARTS],
        ["Electronics", null, ARTS],
        ["English Language", null, LANGUAGES],
        ["English Language and Literature (Double Award)", null, LANGUAGES],
        ["English Language and Literature (Single Award)", null, LANGUAGES],
        ["English Literature", null, LANGUAGES],
        ["Film Studies", null, ARTS],
        ["Food and Nutrition", null, ARTS],
        ["French", null, LANGUAGES],
        ["Geography", null, HUMANITIES],
        ["Geology", null, SCIENCES],
        ["German", null, LANGUAGES],
        ["Health and Social Care, and Childcare", null, HUMANITIES],
        ["History", null, HUMANITIES],
        ["Iaith a Llenyddiaeth Gymraeg (Single Award)", null, LANGUAGES],
        ["Latin", null, LANGUAGES],
        ["Mathematics and Mathematics – Numeracy", null, MATHS, { slug: "mathematics" }],
        ["Media Studies", null, ARTS],
        ["Music", null, ARTS],
        ["Physical Education", null, ARTS],
        ["Physical Education (Short Course)", null, ARTS],
        ["Physics", null, SCIENCES],
        ["Religious Studies (Short Course)", null, HUMANITIES],
        ["Science (Double Award)", null, SCIENCES],
        ["Sociology", null, HUMANITIES],
        ["Spanish", null, LANGUAGES],
        ["Welsh Language", null, LANGUAGES],
        ["Welsh Literature", null, LANGUAGES],
      ],
    },
    {
      slug: "as-a-level",
      name: "AS & A Level",
      resources: BASIC_RESOURCES,
      // 34 subjects: papafy.com A Level and AS lists, merged by name
      subjects: [
        ["Art and Design", null, ARTS],
        ["Biology", null, SCIENCES],
        ["Built Environment", null, ARTS],
        ["Business", null, BUSINESS],
        ["Chemistry", null, SCIENCES],
        ["Computer Science", null, BUSINESS],
        ["Design and Technology", null, ARTS],
        ["Digital Technology", null, BUSINESS],
        ["Drama", null, ARTS],
        ["Economics", null, BUSINESS],
        ["Electronics", null, ARTS],
        ["English Language", null, LANGUAGES],
        ["English Language and Literature", null, LANGUAGES],
        ["English Literature", null, LANGUAGES],
        ["Film Studies", null, ARTS],
        ["French", null, LANGUAGES],
        ["Further Mathematics", null, MATHS],
        ["Geography", null, HUMANITIES],
        ["Geology", null, SCIENCES],
        ["German", null, LANGUAGES],
        ["Government and Politics", null, HUMANITIES],
        ["History", null, HUMANITIES],
        ["Law", null, HUMANITIES],
        ["Mathematics", null, MATHS],
        ["Media Studies", null, ARTS],
        ["Music", null, ARTS],
        ["Physical Education", null, ARTS],
        ["Physics", null, SCIENCES],
        ["Psychology", null, HUMANITIES],
        ["Religious Studies", null, HUMANITIES],
        ["Sociology", null, HUMANITIES],
        ["Spanish", null, LANGUAGES],
        ["Welsh Language", null, LANGUAGES],
        ["Welsh Second Language", null, LANGUAGES],
      ],
    },
  ],
  ccea: [
    {
      slug: "gcse",
      name: "GCSE",
      resources: BASIC_RESOURCES,
      // 37 subjects: papafy.com past papers
      subjects: [
        ["Agriculture and Land Use", null, SCIENCES],
        ["Biology", null, SCIENCES],
        ["Business and Communication Systems", null, BUSINESS],
        ["Business Studies", null, BUSINESS],
        ["Chemistry", null, SCIENCES],
        ["Construction and the Built Environment", null, ARTS],
        ["Digital Technology", null, BUSINESS],
        ["Drama", null, ARTS],
        ["Economics", null, BUSINESS],
        ["Engineering and Manufacturing", null, ARTS],
        ["English Language", null, LANGUAGES],
        ["English Literature", null, LANGUAGES],
        ["French", null, LANGUAGES],
        ["Further Mathematics", null, MATHS],
        ["Gaeilge", null, LANGUAGES],
        ["Geography", null, HUMANITIES],
        ["German", null, LANGUAGES],
        ["Government and Politics", null, HUMANITIES],
        ["Health and Social Care", null, HUMANITIES],
        ["History", null, HUMANITIES],
        ["Home Economics: Child Development", null, ARTS],
        ["Home Economics: Food and Nutrition", null, ARTS],
        ["Hospitality", null, ARTS],
        ["Irish", null, LANGUAGES],
        ["Learning for Life and Work", null, HUMANITIES],
        ["Leisure, Travel and Tourism", null, BUSINESS],
        ["Mathematics", null, MATHS],
        ["Motor Vehicle and Road User Studies", null, ARTS],
        ["Moving Image Arts", null, ARTS],
        ["Physical Education", null, ARTS],
        ["Physics", null, SCIENCES],
        ["Religious Studies", null, HUMANITIES],
        ["Science Double Award", null, SCIENCES],
        ["Science Single Award", null, SCIENCES],
        ["Spanish", null, LANGUAGES],
        ["Statistics", null, MATHS],
        ["Technology and Design", null, ARTS],
      ],
    },
    {
      slug: "as-a-level",
      name: "GCE AS & A Level",
      resources: BASIC_RESOURCES,
      // 29 subjects: papafy.com A Level and AS lists, merged by name
      subjects: [
        ["Art and Design", null, ARTS],
        ["Biology", null, SCIENCES],
        ["Business Studies", null, BUSINESS],
        ["Chemistry", null, SCIENCES],
        ["Digital Technology", null, BUSINESS],
        ["Economics", null, BUSINESS],
        ["English Literature", null, LANGUAGES],
        ["Environmental Technology", null, SCIENCES],
        ["French", null, LANGUAGES],
        ["Further Mathematics", null, MATHS],
        ["Geography", null, HUMANITIES],
        ["German", null, LANGUAGES],
        ["Government and Politics", null, HUMANITIES],
        ["Health and Social Care", null, HUMANITIES],
        ["History", null, HUMANITIES],
        ["Irish", null, LANGUAGES],
        ["Life and Health Sciences", null, SCIENCES],
        ["Mathematics", null, MATHS],
        ["Moving Image Arts", null, ARTS],
        ["Music", null, ARTS],
        ["Nutrition and Food Science", null, ARTS],
        ["Performing Arts", null, ARTS],
        ["Physics", null, SCIENCES],
        ["Professional Business Services", null, BUSINESS],
        ["Religious Studies", null, HUMANITIES],
        ["Software Systems Development", null, BUSINESS],
        ["Spanish", null, LANGUAGES],
        ["Sports Science and the Active Leisure Industry", null, ARTS],
        ["Technology and Design", null, ARTS],
      ],
    },
  ],
  sqa: [
    {
      slug: "national-5",
      name: "National 5",
      resources: BASIC_RESOURCES,
      // 45 subjects: papafy.com past papers
      subjects: [
        ["Accounting", null, BUSINESS],
        ["Administration and IT", null, BUSINESS],
        ["Applications of Mathematics", null, MATHS],
        ["Art and Design", null, ARTS],
        ["Biology", null, SCIENCES],
        ["Business Management", null, BUSINESS],
        ["Cantonese", null, LANGUAGES],
        ["Care", null, HUMANITIES],
        ["Chemistry", null, SCIENCES],
        ["Classical Studies", null, HUMANITIES],
        ["Computing Science", null, BUSINESS],
        ["Dance", null, ARTS],
        ["Design and Manufacture", null, ARTS],
        ["Drama", null, ARTS],
        ["Economics", null, BUSINESS],
        ["Engineering Science", null, SCIENCES],
        ["English", null, LANGUAGES],
        ["Environmental Science", null, SCIENCES],
        ["ESOL", null, LANGUAGES],
        ["Fashion and Textile Technology", null, ARTS],
        ["French", null, LANGUAGES],
        ["Gaelic (Learners)", null, LANGUAGES],
        ["Geography", null, HUMANITIES],
        ["German", null, LANGUAGES],
        ["Graphic Communication", null, ARTS],
        ["Gàidhlig", null, LANGUAGES],
        ["Health and Food Technology", null, ARTS],
        ["History", null, HUMANITIES],
        ["Italian", null, LANGUAGES],
        ["Latin", null, LANGUAGES],
        ["Mandarin", null, LANGUAGES],
        ["Mathematics", null, MATHS],
        ["Media", null, ARTS],
        ["Modern Studies", null, HUMANITIES],
        ["Music", null, ARTS],
        ["Music Technology", null, ARTS],
        ["Philosophy", null, HUMANITIES],
        ["Physics", null, SCIENCES],
        ["Practical Cookery", null, ARTS],
        ["Practical Electronics", null, ARTS],
        ["Psychology", null, HUMANITIES],
        ["Religious, Moral and Philosophical Studies", null, HUMANITIES],
        ["Sociology", null, HUMANITIES],
        ["Spanish", null, LANGUAGES],
        ["Urdu", null, LANGUAGES],
      ],
    },
    {
      slug: "higher",
      name: "Higher",
      resources: BASIC_RESOURCES,
      // 48 subjects: papafy.com past papers
      subjects: [
        ["Accounting", null, BUSINESS],
        ["Administration and IT", null, BUSINESS],
        ["Applications of Mathematics", null, MATHS],
        ["Art and Design", null, ARTS],
        ["Biology", null, SCIENCES],
        ["Business Management", null, BUSINESS],
        ["Cantonese", null, LANGUAGES],
        ["Care", null, HUMANITIES],
        ["Chemistry", null, SCIENCES],
        ["Childcare and Development", null, HUMANITIES],
        ["Classical Studies", null, HUMANITIES],
        ["Computing Science", null, BUSINESS],
        ["Dance", null, ARTS],
        ["Design and Manufacture", null, ARTS],
        ["Drama", null, ARTS],
        ["Economics", null, BUSINESS],
        ["Engineering Science", null, SCIENCES],
        ["English", null, LANGUAGES],
        ["Environmental Science", null, SCIENCES],
        ["ESOL", null, LANGUAGES],
        ["Fashion and Textile Technology", null, ARTS],
        ["French", null, LANGUAGES],
        ["Gaelic (Learners)", null, LANGUAGES],
        ["Geography", null, HUMANITIES],
        ["German", null, LANGUAGES],
        ["Graphic Communication", null, ARTS],
        ["Gàidhlig", null, LANGUAGES],
        ["Health and Food Technology", null, ARTS],
        ["History", null, HUMANITIES],
        ["Human Biology", null, SCIENCES],
        ["Italian", null, LANGUAGES],
        ["Latin", null, LANGUAGES],
        ["Mandarin", null, LANGUAGES],
        ["Mathematics", null, MATHS],
        ["Media", null, ARTS],
        ["Modern Studies", null, HUMANITIES],
        ["Music", null, ARTS],
        ["Music Technology", null, ARTS],
        ["Philosophy", null, HUMANITIES],
        ["Photography", null, ARTS],
        ["Physical Education", null, ARTS],
        ["Physics", null, SCIENCES],
        ["Politics", null, HUMANITIES],
        ["Psychology", null, HUMANITIES],
        ["Religious, Moral and Philosophical Studies", null, HUMANITIES],
        ["Sociology", null, HUMANITIES],
        ["Spanish", null, LANGUAGES],
        ["Urdu", null, LANGUAGES],
      ],
    },
    {
      slug: "advanced-higher",
      name: "Advanced Higher",
      resources: BASIC_RESOURCES,
      // 28 subjects: papafy.com past papers
      subjects: [
        ["Accounting", null, BUSINESS],
        ["Biology", null, SCIENCES],
        ["Business Management", null, BUSINESS],
        ["Cantonese", null, LANGUAGES],
        ["Chemistry", null, SCIENCES],
        ["Classical Studies", null, HUMANITIES],
        ["Computing Science", null, BUSINESS],
        ["Design and Manufacture", null, ARTS],
        ["Economics", null, BUSINESS],
        ["Engineering Science", null, SCIENCES],
        ["English", null, LANGUAGES],
        ["French", null, LANGUAGES],
        ["Gaelic (Learners)", null, LANGUAGES],
        ["Geography", null, HUMANITIES],
        ["German", null, LANGUAGES],
        ["Graphic Communication", null, ARTS],
        ["Gàidhlig", null, LANGUAGES],
        ["Health and Food Technology", null, ARTS],
        ["History", null, HUMANITIES],
        ["Latin", null, LANGUAGES],
        ["Mandarin", null, LANGUAGES],
        ["Mathematics", null, MATHS],
        ["Mathematics of Mechanics", null, MATHS],
        ["Modern Studies", null, HUMANITIES],
        ["Music", null, ARTS],
        ["Physics", null, SCIENCES],
        ["Religious, Moral and Philosophical Studies", null, HUMANITIES],
        ["Statistics", null, MATHS],
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// Normalized catalogue and lookups
// ---------------------------------------------------------------------------

export function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // "Gàidhlig" → "gaidhlig"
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
        slug: extras?.slug ?? (code ? `${slugify(name)}-${code.toLowerCase()}` : slugify(name)),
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
