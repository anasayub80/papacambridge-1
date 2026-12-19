import type { BoardSlug } from "@/data/boards";
import type { ResourceCategoryId } from "@/data/curriculum";

/**
 * Resources a student can choose before a subject (header, footer, study library). Each asks for
 * the level (`/boards/{board}/{resource}`), then the subject (`/boards/{board}/{qualification}/{resource}`),
 * then opens that subject's resource (owner, 12 Dec 2026). Pages: `components/discovery/resource-browse.tsx`.
 */
// No topical papers to read: Topical Past Papers are a product only (owner, 18 Dec 2026).
export const BROWSE_RESOURCES = ["past-papers", "syllabuses"] as const;
export type BrowseResource = (typeof BROWSE_RESOURCES)[number];
export const isBrowseResource = (value: string | undefined): value is BrowseResource =>
  (BROWSE_RESOURCES as readonly (string | undefined)[]).includes(value);

function withParams(path: string, params: Record<string, string | null | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) search.set(key, value);
  const query = search.toString();
  return query ? `${path}?${query}` : path;
}

/** Board context lives in the URL: these are the only builders for discovery routes. */
export const routes = {
  boards: () => "/boards",
  board: (board: BoardSlug) => `/boards/${board}`,
  qualification: (board: BoardSlug, qualification: string) => `/boards/${board}/${qualification}`,
  subject: (board: BoardSlug, qualification: string, subject: string) =>
    `/boards/${board}/${qualification}/${subject}`,
  /** Sample past-paper listing. `params` holds the filters (year, session, paper, …). */
  pastPapers: (
    board: BoardSlug,
    qualification: string,
    subject: string,
    params: Record<string, string | null | undefined> = {},
  ) => withParams(`/boards/${board}/${qualification}/${subject}/past-papers`, params),
  /**
   * Reading workspace for a paper (`2025-mj-42`) or a series document (`2025-mj-gt`). `watch`
   * opens the paper's solution panel (1B.6): "1" from the start, "q3" at question 3.
   */
  paper: (
    board: BoardSlug,
    qualification: string,
    subject: string,
    item: string,
    params: { doc?: string; view?: "split"; side?: string; watch?: string } = {},
  ) => withParams(`/boards/${board}/${qualification}/${subject}/past-papers/${item}`, params),
  /**
   * Answering a retyped paper online (option B prototype): `attempt` opens an earlier attempt,
   * `part` the part to show ("5a"), `from` the same-site page Back returns to.
   */
  paperAnswer: (
    board: BoardSlug,
    qualification: string,
    subject: string,
    item: string,
    params: { attempt?: string | null; part?: string | null; from?: string | null } = {},
  ) => withParams(`/boards/${board}/${qualification}/${subject}/past-papers/${item}/answer`, params),
  /** Available Yearly Solved Past Papers for one subject (actual JSON content integration). */
  yearlySolvedPapers: (board: BoardSlug, qualification: string, subject: string) =>
    `/boards/${board}/${qualification}/${subject}/yearly-solved-papers`,
  /**
   * Reading a Yearly Solved Past Paper online (questions with provided solutions underneath):
   * `part` opens at a specific question part id, `from` is the same-site page Back returns to.
   */
  yearlySolvedPaper: (
    board: BoardSlug,
    qualification: string,
    subject: string,
    item: string,
    params: { part?: string | null; from?: string | null } = {},
  ) => withParams(`/boards/${board}/${qualification}/${subject}/yearly-solved-papers/${item}`, params),
  /**
   * A topic's written sample note (Phase 1B.4). There is no standalone Revision Notes section (owner
   * brief, 14 Dec 2026): no list of notes by board, level or subject, and only written notes have a page.
   */
  note: (board: BoardSlug, qualification: string, subject: string, topic: string) =>
    `/boards/${board}/${qualification}/${subject}/revision-notes/${topic}`,
  /** The subject's syllabus (or specification, subject guide…) outline. */
  syllabus: (board: BoardSlug, qualification: string, subject: string) =>
    `/boards/${board}/${qualification}/${subject}/syllabus`,
  /** A board's study library: syllabuses, timetables and products in one place. */
  boardResources: (board: BoardSlug) => `/boards/${board}/resources`,
  boardSyllabuses: (board: BoardSlug) => `/boards/${board}/syllabuses`,
  /** A resource chosen first (`BROWSE_RESOURCES`): the board's levels, then one level's subjects. */
  boardResource: (board: BoardSlug, resource: BrowseResource) => `/boards/${board}/${resource}`,
  qualificationResource: (board: BoardSlug, qualification: string, resource: BrowseResource) =>
    `/boards/${board}/${qualification}/${resource}`,
  boardPastPapers: (board: BoardSlug) => `/boards/${board}/past-papers`,
  qualificationPastPapers: (board: BoardSlug, qualification: string) => `/boards/${board}/${qualification}/past-papers`,
  /** Sample exam timetable; `params` holds the filters (qualification, zone, q). */
  timetables: (board: BoardSlug, params: Record<string, string | null | undefined> = {}) =>
    withParams(`/boards/${board}/timetables`, params),
  /** Categories without a page of their own: placeholder routes. */
  subjectResource: (
    board: BoardSlug,
    qualification: string,
    subject: string,
    category: ResourceCategoryId,
  ) => `/preview/boards/${board}/${qualification}/${subject}/${category}`,
  /**
   * Imported content in local review mode (real-content integration, `PC_CONTENT_REVIEW=1 pnpm dev`):
   * the subject's overview, or one item (a paper, a note or a set of solved answers). For a paper,
   * `view` shows the questions ("questions"), the mark schemes ("schemes") or both (the default).
   */
  contentReview: (
    board: BoardSlug,
    qualification: string,
    subject: string,
    item?: string,
    params: { view?: "questions" | "schemes" | null } = {},
  ) => withParams(item ? `/review/${board}/${qualification}/${subject}/${item}` : `/review/${board}/${qualification}/${subject}`, params),
  /** Sample product catalog; `params` holds the filters (type, board, qualification, subject, q). */
  products: (params: Record<string, string | null | undefined> = {}) => withParams("/products", params),
  product: (slug: string) => `/products/${slug}`,
  cart: () => "/cart",
  /** Demo checkout and its demo confirmation (Phase 1A.7): no payment, order or entitlement. */
  checkout: () => "/checkout",
  checkoutConfirmation: () => "/checkout/confirmation",
  /** Saved study packs and courses, kept in this tab (Phase 1A.7). */
  wishlist: () => "/wishlist",
  /** Help centre (questions by category), contact form, about and policy layouts (Phase 1A.7). */
  help: (category?: string) => (category ? `/help#${category}` : "/help"),
  contact: (topic?: string) => withParams("/contact", { topic }),
  about: () => "/about",
  legal: (doc: "terms" | "privacy" | "refunds" | "cookies") => `/legal/${doc}`,
  /** Course catalog; `params` holds the filters (category, board, qualification, subject, code, q). */
  courses: (params: Record<string, string | null | undefined> = {}) => withParams("/courses", params),
  course: (slug: string) => `/courses/${slug}`,
  /** Lesson-player prototype (Phase 1A.5C). Not the learner area: no account, no real access. */
  coursePlayer: (slug: string, lesson?: string) => withParams(`/prototype/course-player/${slug}`, { lesson }),
  /** Pages the header lists that are not built yet: an honest placeholder (`/preview/…`). */
  notBuilt: (page: "grade-thresholds" | "exam-prep-guidance") =>
    `/preview/${page}`,
  /** Pro access and expiry states (Phase 1A.6 prototype): samples only, no real access. */
  proAccess: () => "/prototype/pro-access",
  /** Demo authentication screens (Phase 1A.7). `next` returns to the original page (same site only). */
  signIn: (next?: string | null) => withParams("/sign-in", { next: next && next !== "/" ? next : null }),
  signUp: (next?: string | null) => withParams("/sign-up", { next: next && next !== "/" ? next : null }),
  forgotPassword: (next?: string | null) => withParams("/forgot-password", { next: next && next !== "/" ? next : null }),
  resetPassword: (token?: string) => withParams("/reset-password", { token }),
  verifyEmail: (params: { status?: string; next?: string | null } = {}) =>
    withParams("/verify-email", { status: params.status, next: params.next && params.next !== "/" ? params.next : null }),
  /** Learner portal (Phase 1B.1): demo session only, no real account or authorization. */
  learn: () => "/learn",
  learnWelcome: (next?: string | null) => withParams("/learn/welcome", { next }),
  learnSubjects: () => "/learn/subjects",
  /** Learner hubs (1B.11B): the student's subjects with their past papers, MCQ practice, and courses and resources. */
  learnPapers: () => "/learn/papers",
  learnMcq: () => "/learn/mcq",
  learnResources: () => "/learn/resources",
  learnSubject: (board: BoardSlug, qualification: string, subject: string) => `/learn/subjects/${board}/${qualification}/${subject}`,
  /**
   * A topic in the learner's subject workspace; `view` is notes, video or questions, `sub` a
   * subtopic slug, `chapter` a chapter of the topic video (1B.6).
   */
  learnTopic: (
    board: BoardSlug,
    qualification: string,
    subject: string,
    topic: string,
    params: { view?: string | null; sub?: string | null; chapter?: string | null } = {},
  ) => withParams(`/learn/subjects/${board}/${qualification}/${subject}/topics/${topic}`, params),
  /** A subject's videos (1B.6): solved papers, topic videos and crash courses; `params` holds the filters. */
  learnVideos: (board: BoardSlug, qualification: string, subject: string, params: Record<string, string | null | undefined> = {}) =>
    withParams(`/learn/subjects/${board}/${qualification}/${subject}/videos`, params),
  /** Pro topical question practice (Phase 1B.4): full window; filters, `session` to resume, `q` a question id. */
  learnPractice: (
    board: BoardSlug,
    qualification: string,
    subject: string,
    topic: string,
    params: Record<string, string | null | undefined> = {},
  ) => withParams(`/learn/subjects/${board}/${qualification}/${subject}/topics/${topic}/practice`, params),
  /**
   * Flashcard study (Phase 1B.4): full window; `sub` a subtopic slug, `only=learning` for cards still
   * being learnt, `round=new` to start a new round even where the last one finished (17 Dec 2026).
   */
  learnFlashcards: (
    board: BoardSlug,
    qualification: string,
    subject: string,
    topic: string,
    params: { sub?: string | null; only?: "learning" | null; round?: "new" | null; from?: string | null } = {},
  ) => withParams(`/learn/subjects/${board}/${qualification}/${subject}/topics/${topic}/flashcards`, params),
  /**
   * Flashcards (owner brief, 17 Dec 2026): every subject with decks, by board and level, with the
   * student's progress. `board` and `qualification` choose the list; without them, the student's own.
   */
  learnFlashcardDecks: (params: { board?: string | null; qualification?: string | null } = {}) => withParams("/learn/flashcards", params),
  /** One subject's decks, a deck per topic, with the student's progress on each. */
  learnSubjectFlashcards: (board: BoardSlug, qualification: string, subject: string) => `/learn/subjects/${board}/${qualification}/${subject}/flashcards`,
  /** A subject's sample mock exams (1B.8); `params` holds the filters (set, paper, type, status). */
  learnMocks: (board: BoardSlug, qualification: string, subject: string, params: Record<string, string | null | undefined> = {}) =>
    withParams(`/learn/subjects/${board}/${qualification}/${subject}/mocks`, params),
  /** A mock's cover page: nothing starts until the student starts it. */
  learnMock: (board: BoardSlug, qualification: string, subject: string, mock: string, params: { from?: string | null } = {}) =>
    withParams(`/learn/subjects/${board}/${qualification}/${subject}/mocks/${mock}`, params),
  /**
   * The full-window assessment workspace for one attempt (mock, custom test or retry): the exam while
   * it is in progress, the review once submitted. `q` is the 1-based question, `filter` a review filter.
   */
  learnAssessment: (
    board: BoardSlug,
    qualification: string,
    subject: string,
    attempt: string,
    params: { q?: number | null; filter?: string | null } = {},
  ) => withParams(`/learn/subjects/${board}/${qualification}/${subject}/assessment`, { attempt, q: params.q ? String(params.q) : null, filter: params.filter }),
  learnAssessmentResults: (board: BoardSlug, qualification: string, subject: string, attempt: string) =>
    withParams(`/learn/subjects/${board}/${qualification}/${subject}/results`, { attempt }),
  /** The custom test builder and the student's tests (1B.8); `topic` preselects a topic, `like` copies a test's settings. */
  learnTests: (board: BoardSlug, qualification: string, subject: string, params: { topic?: string | null; like?: string | null } = {}) =>
    withParams(`/learn/subjects/${board}/${qualification}/${subject}/tests`, params),
  /** The study planner (1B.9): the week holding `week` (a Monday), `day` selected; `step` while setting up. */
  learnPlanner: (params: { week?: string | null; day?: string | null; step?: string | null } = {}) => withParams("/learn/planner", params),
  /** My Progress (1B.9): `view` is overview (default), topics or mistakes; `params` its filters. */
  learnProgress: (params: Record<string, string | null | undefined> = {}) => withParams("/learn/progress", params),
  /** One subject's past papers in the learner area (1B.11E): the public listing in the shell; `params` its filters. */
  learnSubjectPapers: (board: BoardSlug, qualification: string, subject: string, params: Record<string, string | null | undefined> = {}) =>
    withParams(`/learn/subjects/${board}/${qualification}/${subject}/papers`, params),
  /** One subject's MCQ practice in the learner area (1B.11E): the public picker in the shell. */
  learnSubjectMcq: (board: BoardSlug, qualification: string, subject: string) => `/learn/subjects/${board}/${qualification}/${subject}/mcq`,
  /** One subject's progress (1B.9), with the same views and filters. */
  learnSubjectProgress: (board: BoardSlug, qualification: string, subject: string, params: Record<string, string | null | undefined> = {}) =>
    withParams(`/learn/subjects/${board}/${qualification}/${subject}/progress`, params),
  /**
   * My Library (1B.5): `section` is products, courses, saved or history (the overview without one),
   * `params` its filters (q, type, board, qual, subject, topic, access, when, status). Older
   * `#products`/`#recent` links still land on the matching section.
   */
  learnLibrary: (section?: "overview" | "products" | "courses" | "saved" | "history" | null, params: Record<string, string | null | undefined> = {}) =>
    withParams("/learn/library", { section: section && section !== "overview" ? section : null, ...params }),
  learnPro: () => "/learn/pro",
  /**
   * Settings and account (1B.10): the overview, or one section (account = personal details,
   * security, study, appearance, orders, privacy). The 1B.1 anchors (#set-study, #set-appearance,
   * #set-account) still land on their section.
   */
  learnSettings: (section?: "account" | "security" | "study" | "appearance" | "orders" | "privacy" | null) =>
    section ? `/learn/settings/${section}` : "/learn/settings",
  /** Order history (1B.10C) with its filters (q, type, year, status) and one order's page and receipt. */
  learnOrders: (params: Record<string, string | null | undefined> = {}) => withParams("/learn/settings/orders", params),
  learnOrder: (order: string) => `/learn/settings/orders/${order}`,
  learnReceipt: (order: string) => `/learn/settings/orders/${order}/receipt`,
  /**
   * Parents and guardians (Phase 1B.12B, SG1–SG2): the section, Link with a code, one request and one
   * parent or guardian, by opaque id ("rq-…", "lk-…"). Built only with the Parent / Guardian prototype.
   */
  learnGuardians: () => "/learn/settings/guardians",
  learnGuardianLink: () => "/learn/settings/guardians/link",
  learnGuardianRequest: (id: string) => `/learn/settings/guardians/requests/${encodeURIComponent(id)}`,
  learnGuardian: (id: string) => `/learn/settings/guardians/${encodeURIComponent(id)}`,
  /** Free MCQ solver (Phase 1B.3): discovery, browse, start, workspace and results. */
  /** Free Features (owner, 18 Dec 2026): the free features, each opening its page on `?board=`. */
  freeFeatures: (params: { board?: string | null } = {}) => withParams("/free-features", params),
  mcq: (params: Record<string, string | null | undefined> = {}) => withParams("/mcq", params),
  mcqSubject: (board: BoardSlug, qualification: string, subject: string, params: Record<string, string | null | undefined> = {}) =>
    withParams(`/mcq/${board}/${qualification}/${subject}`, params),
  /** Start page of one paper; `from` is a same-site return path. */
  mcqPaper: (board: BoardSlug, qualification: string, subject: string, paper: string, params: { from?: string | null } = {}) =>
    withParams(`/mcq/${board}/${qualification}/${subject}/${paper}`, params),
  /** Start page of a question set: `set` is topic, mistakes or saved, with its filters. */
  mcqPractice: (board: BoardSlug, qualification: string, subject: string, params: Record<string, string | null | undefined>) =>
    withParams(`/mcq/${board}/${qualification}/${subject}/practice`, params),
  /** The full-window workspace for one attempt; `q` is the 1-based question to open. */
  mcqSolve: (board: BoardSlug, qualification: string, subject: string, attempt: string, params: { q?: number | null; from?: string | null } = {}) =>
    withParams(`/mcq/${board}/${qualification}/${subject}/solve`, { attempt, q: params.q ? String(params.q) : null, from: params.from }),
  mcqResults: (board: BoardSlug, qualification: string, subject: string, attempt: string) =>
    withParams(`/mcq/${board}/${qualification}/${subject}/results`, { attempt }),
  mcqHistory: () => "/mcq/history",
  mcqMistakes: (params: Record<string, string | null | undefined> = {}) => withParams("/mcq/mistakes", params),
  mcqSaved: () => "/mcq/saved",
  /** Full results page. `type` narrows the category; `board` limits results to one board. */
  search: (query?: string, options: { type?: string; board?: BoardSlug } = {}) => {
    const params = new URLSearchParams();
    const q = query?.trim();
    if (q) params.set("q", q);
    if (options.type && options.type !== "all") params.set("type", options.type);
    if (options.board) params.set("board", options.board);
    const search = params.toString();
    return search ? `/search?${search}` : "/search";
  },
} as const;
