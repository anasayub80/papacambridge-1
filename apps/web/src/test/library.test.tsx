import { LearnerShell } from "@/components/learner/learner-shell";
import { subjectLine } from "@/components/my-library/entry-row";
import { MyLibrary } from "@/components/my-library/my-library";
import { AppProviders } from "@/components/providers";
import { progressKey, type CourseProgress } from "@/components/course-player/progress-store";
import { getCourse } from "@/data/courses";
import { courseLessons, getCourseCategory } from "@/data/course-model";
import { SAMPLE_CONTINUE } from "@/data/learner";
import { buildLibraryCatalog } from "@/data/library-catalog";
import { OPEN_OWNED, OWNED_COURSES, OWNED_PRODUCTS, SAMPLE_RESUME_COURSE } from "@/data/library-fixtures";
import { deckFor, learningContentIndex, LEARNING_SUBJECT_KEYS, noteFor, topicsWithNotes } from "@/data/learning/registry";
import { allMcqPapers } from "@/data/mcq/catalog";
import { getProduct, PRODUCT_TYPES } from "@/data/products";
import { DEMO_ACCOUNT_KEY, SAMPLE_STUDENT } from "@/lib/demo-state";
import { LEARNER_FIXTURES_KEY, LEARNER_PROFILES_KEY } from "@/lib/learner-state";
import {
  boardFirst,
  dedupeEntries,
  filterEntries,
  groupByDay,
  LEGACY_HASHES,
  NO_FILTERS,
  readFilters,
  readSection,
  whenText,
  type LibraryEntry,
} from "@/lib/library/model";
import { courseState, ownedCourses, ownedProducts, savedEntries, sampleHistory, type LibraryContext } from "@/lib/library/sources";
import { GUEST, ownerForEmail } from "@/lib/owner";
import { routes } from "@/lib/routes";
import { WISHLIST_STORAGE_KEY, type SavedItem } from "@/lib/wishlist";
import { getVideo } from "@/data/video/catalog";
import { videoRecords } from "@/lib/video/progress";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), search: new URLSearchParams(), pathname: "/learn/library" }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => nav.search,
  usePathname: () => nav.pathname,
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const SRC = resolve(import.meta.dirname, "..");
const read = (path: string) => readFileSync(resolve(SRC, path), "utf8");
const MONEY = /[$£€₹]|\b(USD|GBP|EUR|PKR|price|pay now|subscribe|subscription|refund|invoice)\b/i;

const CATALOG = buildLibraryCatalog();
const SAMPLE_OWNER = ownerForEmail(SAMPLE_STUDENT.email);
const NEW_STUDENT = { name: "New Student", email: "new.student@example.com", verified: true };
const NOW = new Date("2026-12-09T15:00:00").getTime();

function signIn(account: { name: string; email: string; verified: boolean } = SAMPLE_STUDENT) {
  window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(account));
}
function setFixtures(value: object) {
  window.sessionStorage.setItem(LEARNER_FIXTURES_KEY, JSON.stringify(value));
}
function setSaved(items: readonly SavedItem[]) {
  window.sessionStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(items));
}
function renderLibrary(search = "") {
  nav.search = new URLSearchParams(search);
  return render(
    <AppProviders>
      <LearnerShell>
        <MyLibrary catalog={CATALOG} />
      </LearnerShell>
    </AppProviders>,
  );
}
function ctx(partial: Partial<LibraryContext> = {}): LibraryContext {
  return { owner: SAMPLE_OWNER, sample: true, accessState: "active", catalog: CATALOG, from: "/learn/library", ...partial };
}

/* ---------- Real content ids for saved items ---------- */

const LEARN_KEY = LEARNING_SUBJECT_KEYS[0]!;
const LEARN_TOPIC = topicsWithNotes(LEARN_KEY)[0]!;
const NOTE = noteFor(LEARN_KEY, LEARN_TOPIC)!;
const CARD = deckFor(LEARN_KEY, LEARN_TOPIC)!.cards[0]!;
const QUESTION_ID = Object.keys(learningContentIndex().questions)[0]!;
const MCQ_PAPER = allMcqPapers()[0]!;

function savedItem(partial: Partial<SavedItem> & Pick<SavedItem, "id" | "kind" | "title" | "href">): SavedItem {
  return { board: "caie", boardCode: "CAIE", context: "IGCSE", category: "Saved", ...partial };
}
const SAVED_PRODUCT = savedItem({ id: "product:caie-igcse-physics-0625-practice-papers", kind: "product", title: "Physics 0625 Practice & Mock Papers", category: "Practice & Mock Papers", href: routes.product("caie-igcse-physics-0625-practice-papers"), savedAt: NOW - 3_600_000 });
const SAVED_NOTE = (owner: string) =>
  savedItem({ id: `note:${owner}:${NOTE.id}`, kind: "note", title: NOTE.title, category: "Revision note", href: "/learn/subjects", owner, subjectKey: LEARN_KEY, topicId: LEARN_TOPIC, itemId: NOTE.id, savedAt: NOW - 7_200_000 });
const SAVED_CARD = (owner: string) =>
  savedItem({ id: `flashcard:${owner}:${CARD.id}`, kind: "flashcard", title: "A saved card", category: "Flashcard", href: "/learn/subjects", owner, subjectKey: LEARN_KEY, topicId: LEARN_TOPIC, itemId: CARD.id });
const SAVED_TOPICAL = (owner: string) =>
  savedItem({ id: `topic-question:${owner}:${QUESTION_ID}`, kind: "topic-question", title: "A saved topical question", category: "Topical question", href: "/learn/subjects", owner, subjectKey: LEARN_KEY, topicId: LEARN_TOPIC, itemId: QUESTION_ID });
const SAVED_MCQ = (owner: string) =>
  savedItem({ id: `q:${owner}:${MCQ_PAPER.id}#1`, kind: "question", title: "Question 1", category: "Multiple choice", href: routes.mcqSaved(), owner, subjectKey: MCQ_PAPER.subjectKey, topicId: CATALOG.topics[MCQ_PAPER.subjectKey]![0]!.id, questionId: `${MCQ_PAPER.id}#1` });

let fetchSpy: ReturnType<typeof vi.fn>;
beforeEach(() => {
  nav.push.mockClear();
  nav.replace.mockClear();
  nav.search = new URLSearchParams();
  fetchSpy = vi.fn(() => Promise.reject(new Error("network disabled in tests")));
  vi.stubGlobal("fetch", fetchSpy);
});
afterEach(() => {
  expect(fetchSpy).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.history.replaceState(null, "", "/");
});

/* ---------- Sample ownership fixtures match the catalogs ---------- */

describe("My Library sample fixtures", () => {
  it("names real products with their catalog titles, types and paper labels, and one withdrawn product", () => {
    for (const owned of OWNED_PRODUCTS) {
      const product = getProduct(owned.productSlug);
      if (owned.status === "withdrawn") {
        expect(product, owned.id).toBeUndefined();
        expect(owned.open, owned.id).toBeNull();
        continue;
      }
      expect(product, owned.id).toBeDefined();
      expect(owned.title, owned.id).toBe(product!.title);
      expect(owned.type, owned.id).toBe(product!.type);
      expect(owned.category, owned.id).toBe(PRODUCT_TYPES.find((type) => type.id === product!.type)!.title);
      expect(owned.subjectKey, owned.id).toBe(`${product!.board}/${product!.qualification.slug}/${product!.subject.slug}`);
      // Bought before variations were recorded: the papers are a label only ("Paper 2").
      for (const variation of owned.variations) expect(variation, owned.id).toMatch(/^Paper \d$/);
      expect(owned.terms, owned.id).toMatch(/^Sample terms/);
    }
    expect(OWNED_PRODUCTS.filter((owned) => owned.status === "withdrawn")).toHaveLength(1);
    expect(OWNED_PRODUCTS.filter((owned) => owned.status === "expired")).toHaveLength(1);
    // Packs from another board and qualification are included, so "current board first" is visible.
    expect(OWNED_PRODUCTS.some((owned) => !owned.subjectKey.startsWith("caie/igcse/"))).toBe(true);
  });

  it("names real courses with their titles and categories, and sample progress that exists", () => {
    for (const owned of OWNED_COURSES) {
      const course = getCourse(owned.courseSlug)!;
      expect(course, owned.id).toBeDefined();
      expect(owned.title).toBe(course.title);
      expect(owned.category).toBe(course.category);
      expect(owned.categoryLabel).toBe(getCourseCategory(course.category).label);
      expect(owned.subjectKey).toBe(`${course.board.slug}/${course.qualification.slug}/${course.subject.slug}`);
      expect(owned.source).toBe("purchase");
      const ids = courseLessons(course).map((lesson) => lesson.id);
      if (owned.sampleProgress) {
        if (owned.sampleProgress.completed !== "all") for (const id of owned.sampleProgress.completed) expect(ids).toContain(id);
        if (owned.sampleProgress.last) expect(ids).toContain(owned.sampleProgress.last);
      }
    }
  });

  it("keeps Home's sample lesson in step with the owned course it resumes", () => {
    const lesson = SAMPLE_CONTINUE.find((item) => item.kind === "lesson")!;
    const course = CATALOG.courses.find((item) => item.slug === SAMPLE_RESUME_COURSE.courseSlug)!;
    const view = courseState(course, null, SAMPLE_RESUME_COURSE.sampleProgress);
    expect(lesson.title).toBe(SAMPLE_RESUME_COURSE.title);
    expect(lesson.href).toBe(routes.coursePlayer(course.slug, view.next!.id));
    expect(lesson.progress).toBeCloseTo(view.done / view.total);
    expect(lesson.detail).toBe(`${view.done} of ${view.total} lessons finished · lesson ${view.next!.number} next`);
  });

  it("gives Home only purchases that open today", () => {
    const open = new Set(OWNED_PRODUCTS.filter((owned) => owned.status === "available").map((owned) => owned.id));
    for (const item of OPEN_OWNED) if (item.kind === "product") expect(open.has(item.id), item.id).toBe(true);
    expect(OPEN_OWNED.filter((item) => item.kind === "course")).toHaveLength(OWNED_COURSES.length);
  });
});

/* ---------- Presentation model ---------- */

function entry(partial: Partial<LibraryEntry> & Pick<LibraryEntry, "key">): LibraryEntry {
  return {
    type: "note",
    title: "Entry",
    kindLabel: "Revision note",
    subjectKey: null,
    topicId: null,
    subtopicId: null,
    access: { source: "free", status: "open", label: "Free" },
    version: null,
    savedAt: null,
    activityAt: null,
    progress: null,
    action: { label: "Open", href: "/learn" },
    secondary: null,
    done: false,
    sample: false,
    savedId: null,
    search: "",
    ...partial,
  };
}

describe("My Library model", () => {
  it("reads sections and filters from the address bar and drops anything malformed", () => {
    expect(readSection(new URLSearchParams("section=saved"))).toBe("saved");
    expect(readSection(new URLSearchParams("section=../admin"))).toBe("overview");
    expect(readSection(new URLSearchParams(""))).toBe("overview");
    const filters = readFilters(new URLSearchParams(`type=mcq&board=<script>&subject=caie/igcse/physics-0625&q=${"x".repeat(200)}&when=7d`));
    expect(filters.type).toBe("mcq");
    expect(filters.board).toBe("");
    expect(filters.subject).toBe("caie/igcse/physics-0625");
    expect(filters.q).toHaveLength(80);
    expect(filters.when).toBe("7d");
    expect(LEGACY_HASHES).toEqual({ products: "products", courses: "courses", saved: "saved", recent: "history" });
  });

  it("filters by type, board, subject, access, time, status and every search word", () => {
    const entries = [
      entry({ key: "a", type: "mcq", subjectKey: "caie/igcse/physics-0625", search: "forces physics 0625", activityAt: NOW - 1_000, done: true }),
      entry({ key: "b", type: "note", subjectKey: "edexcel/international-gcse/biology-4bi1", search: "cells biology", activityAt: NOW - 10 * 86_400_000 }),
      entry({ key: "c", type: "topical", subjectKey: "caie/igcse/physics-0625", access: { source: "pro", status: "pro-locked", label: "Pro" }, search: "forces questions" }),
    ];
    const keys = (filters: Partial<typeof NO_FILTERS>) => filterEntries(entries, { ...NO_FILTERS, ...filters }, NOW, { statusOf: (e) => (e.done ? "finished" : "unfinished") }).map((e) => e.key);
    expect(keys({ type: "mcq" })).toEqual(["a"]);
    expect(keys({ board: "caie" })).toEqual(["a", "c"]);
    expect(keys({ subject: "edexcel/international-gcse/biology-4bi1" })).toEqual(["b"]);
    expect(keys({ access: "pro" })).toEqual(["c"]);
    expect(keys({ when: "7d" })).toEqual(["a"]);
    expect(keys({ status: "unfinished" })).toEqual(["b", "c"]);
    expect(keys({ q: "Forces  QUESTIONS" })).toEqual(["c"]);
  });

  it("removes duplicates by resource, keeps the first, and lists the study context first without hiding the rest", () => {
    expect(dedupeEntries([entry({ key: "x", title: "new" }), entry({ key: "x", title: "old" }), entry({ key: "y" })]).map((e) => e.title)).toEqual(["new", "Entry"]);
    const items = [{ subjectKey: "ib/dp/biology" }, { subjectKey: "caie/as-a-level/physics-9702" }, { subjectKey: "caie/igcse/physics-0625" }, { subjectKey: null }];
    expect(boardFirst(items, "caie", "igcse").map((item) => item.subjectKey)).toEqual(["caie/igcse/physics-0625", "caie/as-a-level/physics-9702", "ib/dp/biology", null]);
  });

  it("groups history by calendar day and words times plainly", () => {
    const at = (days: number) => entry({ key: `d${days}`, activityAt: NOW - days * 86_400_000 });
    const groups = groupByDay([at(0), at(1), at(3), at(12), entry({ key: "none" })], NOW);
    expect(groups.map((group) => [group.label, group.items.length])).toEqual([
      ["Today", 1],
      ["Yesterday", 1],
      ["Earlier this week", 1],
      ["Earlier", 2],
    ]);
    expect(whenText(NOW - 20_000, NOW)).toBe("Just now");
    expect(whenText(NOW - 5 * 60_000, NOW)).toBe("5 min ago");
    expect(whenText(NOW - 86_400_000, NOW)).toBe("Yesterday");
  });
});

/* ---------- Sources ---------- */

describe("My Library sources", () => {
  it("shows sample purchases only to the sample student, with expired and withdrawn ones explained", () => {
    expect(ownedProducts(ctx({ sample: false }))).toEqual([]);
    expect(ownedCourses(ctx({ sample: false }), () => null)).toEqual([]);
    const views = ownedProducts(ctx());
    const withdrawn = views.find((view) => view.product.status === "withdrawn")!;
    expect(withdrawn.entry.access).toMatchObject({ status: "unavailable", label: "No longer available" });
    expect(withdrawn.entry.action).toBeNull();
    expect(withdrawn.entry.secondary?.href).toBe(routes.help("study-packs"));
    expect(views.find((view) => view.product.status === "expired")!.entry.access).toMatchObject({ status: "expired", label: "Access ended" });
    // Every purchase says it's a sample once: in its access tag, or with the "Sample" tag.
    for (const view of views) expect(view.entry.sample || /sample/.test(view.entry.access.label)).toBe(true);
    for (const view of views) expect(view.entry.sample && /sample/.test(view.entry.access.label)).toBe(false);
  });

  it("keeps purchases under their own terms in every Pro state", () => {
    for (const accessState of ["free", "active", "expiring", "expired"] as const) {
      const views = ownedProducts(ctx({ accessState }));
      expect(views.filter((view) => view.entry.access.status === "open")).toHaveLength(OWNED_PRODUCTS.filter((p) => p.status === "available").length);
      for (const view of views) expect(view.entry.access.source).toBe("purchase");
    }
  });

  it("resumes a course from this tab's progress (last lesson, saved place) and otherwise from the sample", () => {
    const course = CATALOG.courses.find((item) => item.slug === SAMPLE_RESUME_COURSE.courseSlug)!;
    const real: CourseProgress = { completed: ["l1"], last: "l4", positions: { l4: 95 }, notes: {}, updatedAt: NOW };
    const views = ownedCourses(ctx(), (slug) => (slug === course.slug ? real : null));
    const mine = views.find((view) => view.owned.courseSlug === course.slug)!;
    expect(mine.progressSource).toBe("real");
    expect(mine.next).toMatchObject({ id: "l4", number: 4 });
    expect(mine.resumeAt).toBe(95);
    expect(mine.entry.action).toEqual({ label: "Continue lesson 4", href: routes.coursePlayer(course.slug) });
    expect(mine.entry.progress?.text).toBe(`1 of ${mine.total} lessons · Next: lesson 4 at 1:35`);

    const sample = ownedCourses(ctx(), () => null);
    const sampleView = sample.find((view) => view.owned.courseSlug === course.slug)!;
    expect(sampleView.progressSource).toBe("sample");
    expect(sampleView.entry.action?.href).toBe(routes.coursePlayer(course.slug, "l3"));
    expect(sample.find((view) => view.owned.sampleProgress === null)!.state).toBe("not-started");
    expect(sample.find((view) => view.owned.sampleProgress?.completed === "all")!.entry.action?.label).toBe("Watch again");
  });

  it("lists saved items once each, only the owner's questions and notes, and marks removed content", () => {
    const other = ownerForEmail("someone.else@example.com");
    const gone = savedItem({ id: `note:${SAMPLE_OWNER}:gone`, kind: "note", title: "Removed note", href: "/learn/subjects", owner: SAMPLE_OWNER, itemId: "no-such-note" });
    const items = [SAVED_PRODUCT, { ...SAVED_PRODUCT, id: "product:dupe" }, SAVED_NOTE(SAMPLE_OWNER), SAVED_NOTE(other), SAVED_MCQ(GUEST), SAVED_MCQ(SAMPLE_OWNER), gone];
    const entries = savedEntries(ctx(), items, { products: ownedProducts(ctx()), courses: [] });
    expect(entries.map((e) => e.key)).toEqual([
      "product:caie-igcse-physics-0625-practice-papers",
      `note:${NOTE.id}`,
      `mcq:${MCQ_PAPER.id}#1`,
      "note:no-such-note",
    ]);
    // A saved pack the sample student owns shows the purchase, and opens like the purchase.
    expect(entries[0]!.access.label).toBe("Bought · sample");
    expect(entries[2]!.secondary?.label).toBe("Practise saved");
    expect(entries[2]!.secondary?.href).toContain("set=saved");
    expect(entries[3]!.access.status).toBe("unavailable");
    expect(entries[3]!.action).toBeNull();
  });

  it("labels Pro-only saved questions by the Pro state, never hiding them", () => {
    const labels = (accessState: LibraryContext["accessState"]) => savedEntries(ctx({ accessState }), [SAVED_TOPICAL(SAMPLE_OWNER)], { products: [], courses: [] })[0]!;
    // No plan is named while the plans' inclusions are unconfirmed (owner brief, 14 Dec 2026).
    expect(labels("free").access).toMatchObject({ status: "pro-locked", label: "Student Plan" });
    expect(labels("free").secondary).toMatchObject({ label: "See Student Plans", href: "/pricing#plans" });
    expect(labels("expired").access.label).toBe("Plan ended");
    expect(labels("active").access).toMatchObject({ status: "open", label: "Included with your plan" });
    expect(labels("expiring").access.status).toBe("open");
    expect(labels("active").secondary).toBeNull();
  });

  it("never invents history for anyone but the sample student", () => {
    expect(sampleHistory(ctx({ sample: false }))).toEqual([]);
    for (const item of sampleHistory(ctx())) expect(item.sample).toBe(true);
  });
});

/* ---------- The page ---------- */

describe("My Library page", () => {
  it("opens on Overview with five URL-held sections and the sample student's library", async () => {
    signIn();
    renderLibrary();
    expect(await screen.findByRole("heading", { level: 1, name: "My Library" })).toBeInTheDocument();
    const sections = screen.getByRole("navigation", { name: "Library sections" });
    const links = within(sections).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/learn/library",
      "/learn/library?section=products",
      "/learn/library?section=courses",
      "/learn/library?section=saved",
      "/learn/library?section=history",
    ]);
    expect(links[0]).toHaveAttribute("aria-current", "page");
    expect(within(sections).getByRole("link", { name: /My products/ })).toHaveTextContent(String(OWNED_PRODUCTS.length));
    const resume = screen.getByRole("region", { name: "Pick up where you left off" });
    // The owned course is listed once, as the course, not again as its last lesson.
    expect(within(resume).getAllByRole("listitem").filter((row) => row.textContent?.includes("Past-Paper Solving"))).toHaveLength(1);
    expect(screen.getByRole("link", { name: /Continue lesson 3/ })).toHaveAttribute("href", routes.coursePlayer(SAMPLE_RESUME_COURSE.courseSlug, "l3"));
    expect(document.body.textContent).not.toMatch(MONEY);
  });

  it("sends links from before 1B.5 (#recent and friends) to their section", async () => {
    signIn();
    window.history.replaceState(null, "", "/learn/library#recent");
    renderLibrary();
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/learn/library?section=history", { scroll: false }));
  });

  it("shows a new student an empty library with ways to start, and no sample anything", async () => {
    signIn(NEW_STUDENT);
    window.sessionStorage.setItem(
      LEARNER_PROFILES_KEY,
      JSON.stringify([{ email: NEW_STUDENT.email, onboarding: "done", board: "caie", qualification: "igcse", subjects: ["caie/igcse/physics-0625"] }]),
    );
    const overview = renderLibrary();
    expect(await screen.findByText("Nothing bought, saved or studied yet")).toBeInTheDocument();
    expect(screen.queryByRole("searchbox")).toBeNull();
    expect(screen.getByRole("link", { name: "Browse products" })).toHaveAttribute("href", "/products");
    expect(screen.queryByText("Sample")).toBeNull();
    overview.unmount();
    for (const [section, empty] of [
      ["products", "No products yet"],
      ["courses", "No courses yet"],
      ["saved", "Nothing saved yet"],
      ["history", "No study history yet"],
    ] as const) {
      const view = renderLibrary(`section=${section}`);
      expect(await screen.findByText(empty)).toBeInTheDocument();
      expect(screen.queryByText("Sample")).toBeNull();
      view.unmount();
    }
  });

  it("lists owned packs with the study context first, switched-off downloads only where allowed, and honest states", async () => {
    signIn();
    renderLibrary("section=products");
    const groups = await screen.findAllByRole("list", { name: /study context|Other boards/ });
    expect(groups[0]).toHaveAccessibleName("CAIE · IGCSE · your study context");
    expect(within(groups[1]!).getByRole("heading", { name: "Biology Premium Notes & Books" })).toBeInTheDocument();
    const downloads = screen.getAllByRole("button", { name: "Download" });
    expect(downloads).toHaveLength(OWNED_PRODUCTS.filter((p) => p.download && p.status === "available").length);
    for (const button of downloads) {
      expect(button).toBeDisabled();
      expect(button).toHaveAccessibleDescription(/Downloads aren.t connected in this prototype/);
    }
    const withdrawn = screen.getByRole("heading", { name: "Chemistry 0620 Revision Cards" }).closest("li")!;
    expect(within(withdrawn).getByText("No longer available")).toBeInTheDocument();
    expect(within(withdrawn).getByRole("link", { name: "Product help" })).toHaveAttribute("href", routes.help("study-packs"));
    const expired = screen.getByRole("heading", { name: "Biology 0610 Predicted Papers" }).closest("li")!;
    expect(within(expired).getByText("Access ended")).toBeInTheDocument();
    expect(within(expired).queryByRole("button", { name: "Download" })).toBeNull();
    expect(document.body.textContent).not.toMatch(MONEY);
  });

  it("filters owned courses by progress from the address bar and keeps real progress over the sample", async () => {
    signIn();
    const course = SAMPLE_RESUME_COURSE.courseSlug;
    const total = CATALOG.courses.find((item) => item.slug === course)!.lessons.length;
    window.sessionStorage.setItem(progressKey(course, SAMPLE_OWNER), JSON.stringify({ completed: ["l1", "l2", "l3"], last: "l4", positions: { l4: 61 }, notes: {}, updatedAt: Date.now() }));
    renderLibrary("section=courses&status=in-progress");
    const card = (await screen.findByRole("heading", { name: SAMPLE_RESUME_COURSE.title })).closest("li")!;
    expect(within(card).queryByText("Sample progress")).toBeNull();
    expect(within(card).getByText(`3 of ${total} lessons · Next: lesson 4 at 1:01`)).toBeInTheDocument();
    expect(within(card).getByRole("link", { name: "Continue lesson 4" })).toHaveAttribute("href", routes.coursePlayer(course));
    expect(screen.getByRole("radio", { name: /In progress/ })).toHaveAttribute("aria-checked", "true");
    expect(screen.queryByRole("heading", { name: "Physics 0625 — Intensive Crash Course" })).toBeNull();
  });

  it("does not show a guest's course progress as the account's", async () => {
    signIn();
    window.sessionStorage.setItem(progressKey(SAMPLE_RESUME_COURSE.courseSlug, GUEST), JSON.stringify({ completed: ["l1", "l2", "l3", "l4", "l5"], last: "l6", positions: {}, notes: {} }));
    renderLibrary("section=courses");
    const card = (await screen.findByRole("heading", { name: SAMPLE_RESUME_COURSE.title })).closest("li")!;
    expect(within(card).getByText("Sample progress")).toBeInTheDocument();
  });

  it("removes a saved item at once with Undo, and offers practice for saved questions and cards", async () => {
    signIn();
    setSaved([SAVED_PRODUCT, SAVED_NOTE(SAMPLE_OWNER), SAVED_CARD(SAMPLE_OWNER), SAVED_MCQ(SAMPLE_OWNER)]);
    renderLibrary("section=saved");
    const list = await screen.findByRole("list", { name: "Saved items" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(4);
    expect(within(list).getByRole("link", { name: /Practise saved/ })).toBeInTheDocument();
    fireEvent.click(within(list).getByRole("button", { name: `Remove ${NOTE.title} from saved` }));
    expect(await screen.findByText(`Removed “${NOTE.title}” from saved.`)).toBeInTheDocument();
    expect(within(list).getAllByRole("listitem")).toHaveLength(3);
    const undo = screen.getByRole("button", { name: /Undo/ });
    expect(undo).toHaveFocus();
    fireEvent.click(undo);
    await waitFor(() => expect(within(list).getAllByRole("listitem")).toHaveLength(4));
    // Focus returns to the restored item rather than falling to the page.
    expect(within(list).getByRole("button", { name: `Remove ${NOTE.title} from saved` })).toHaveFocus();
    const stored = JSON.parse(window.sessionStorage.getItem(WISHLIST_STORAGE_KEY)!) as SavedItem[];
    expect(stored.map((item) => item.id)).toEqual([SAVED_PRODUCT, SAVED_NOTE(SAMPLE_OWNER), SAVED_CARD(SAMPLE_OWNER), SAVED_MCQ(SAMPLE_OWNER)].map((item) => item.id));
  });

  it("narrows saved items by type chip and search, with a polite count", async () => {
    signIn();
    setSaved([SAVED_PRODUCT, SAVED_NOTE(SAMPLE_OWNER), SAVED_CARD(SAMPLE_OWNER), SAVED_MCQ(SAMPLE_OWNER)]);
    renderLibrary("section=saved&type=mcq");
    const list = await screen.findByRole("list", { name: "Saved items" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByText("Showing 1 of 4 saved items")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: /^All/ }));
    fireEvent.change(screen.getByRole("searchbox", { name: "Search what you saved" }), { target: { value: "mock papers" } });
    expect(within(list).getAllByRole("listitem")).toHaveLength(1);
    expect(within(list).getByRole("link", { name: /Physics 0625 Practice & Mock Papers/ })).toBeInTheDocument();
  });

  it("labels the Pro state on saved Pro items and says purchases stay when Pro ends", async () => {
    signIn();
    setSaved([SAVED_TOPICAL(SAMPLE_OWNER)]);
    setFixtures({ access: "expired" });
    renderLibrary("section=saved");
    expect(await screen.findByText(/everything you bought separately is still here/)).toBeInTheDocument();
    const row = screen.getByRole("link", { name: /^A saved topical question\./ }).closest("li")!;
    expect(within(row).getByText("Plan ended")).toBeInTheDocument();
    expect(within(row).getByRole("link", { name: /See Student Plans/ })).toHaveAttribute("href", "/pricing#plans");
  });

  it("groups the sample student's history by day with Resume and Review actions, labelled as sample", async () => {
    signIn();
    renderLibrary("section=history");
    const region = await screen.findByRole("region", { name: "History" });
    expect(within(region).getAllByText("Sample").length).toBeGreaterThan(0);
    expect(within(region).getAllByRole("heading", { level: 3 }).length).toBeGreaterThan(0);
    expect(within(region).getByText(/Past papers you read aren.t listed/)).toBeInTheDocument();
    // Paper reading and pack-page visits aren't recorded, so no sample of them is shown either.
    expect(within(region).queryByText("Paper 4 (Extended), May/June 2025")).toBeNull();
  });

  it("names the board only for another board's subjects and tags only what isn't simply open (1B.11G)", async () => {
    const physics = "caie/igcse/physics-0625";
    expect(subjectLine(physics, { board: "caie", qualification: "igcse" })).toBe("Physics 0625");
    expect(subjectLine(physics, { board: "edexcel", qualification: "international-gcse" })).toBe("Physics 0625 · CAIE · IGCSE");
    expect(subjectLine(physics, null)).toBe("Physics 0625 · CAIE · IGCSE");
    signIn();
    for (const section of ["", "section=history"]) {
      const view = renderLibrary(section);
      await screen.findByRole("heading", { level: 1, name: "My Library" });
      const rows = await waitFor(() => {
        const found = [...document.querySelectorAll(".mlib-row")];
        expect(found.length).toBeGreaterThan(0);
        return found;
      });
      for (const row of rows) {
        expect(row.querySelector(".mlib-row__ctx")?.textContent ?? "").not.toMatch(/CAIE · IGCSE/);
        for (const tag of row.querySelectorAll(".mlib-tag")) expect(tag.textContent).not.toMatch(/^(Free|Open today)$/);
      }
      view.unmount();
    }
  });

  it("lists watched videos in History with their own type chip (1B.6)", async () => {
    signIn();
    const video = getVideo("vid:caie/igcse/physics-0625:2025-mj-22")!;
    const href = "/boards/caie/igcse/physics-0625/past-papers/2025-mj-22?watch=q3";
    videoRecords.update(SAMPLE_OWNER, video.id, () => ({
      owner: SAMPLE_OWNER, id: video.id, updatedAt: Date.now() - 60_000, version: video.version, subjectKey: video.subjectKey, kind: video.kind, title: video.title,
      position: 14, duration: 30, watched: [[12, 20]], chapters: ["q3"], chapter: "q3", complete: false, source: "pro", surface: "question", href,
    }));
    renderLibrary("section=history&type=video");
    const region = await screen.findByRole("region", { name: "History" });
    expect(await within(region).findByRole("radio", { name: /^Videos/ })).toHaveAttribute("aria-checked", "true");
    expect(within(region).getByRole("link", { name: /Resume explanation/ })).toHaveAttribute("href", href);
    expect(within(region).getByText("1 of 5 chapters watched · stopped at 0:14")).toBeInTheDocument();
  });

  it("says when storage is blocked instead of failing", async () => {
    signIn();
    vi.spyOn(Storage.prototype, "length", "get").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    renderLibrary();
    expect(await screen.findByText(/This browser is blocking site storage/)).toBeInTheDocument();
  });

  it("shows the reviewer's simulated failure with Try again", async () => {
    signIn();
    setFixtures({ sections: "error" });
    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderLibrary("section=products");
    expect(await screen.findByRole("alert")).toHaveTextContent("Your products didn’t load. Everything else in My Library still works. This failure is simulated.");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await act(async () => {
      vi.advanceTimersByTime(800);
    });
    expect(await screen.findByRole("heading", { name: OWNED_PRODUCTS[0]!.title })).toBeInTheDocument();
    vi.useRealTimers();
  });
});

/* ---------- Hygiene ---------- */

describe("My Library hygiene", () => {
  it("adds no storage keys, reviewer controls, colours or heavy imports", () => {
    const dir = resolve(SRC, "components/my-library");
    const files = [...readdirSync(dir).map((name) => `components/my-library/${name}`), "lib/library/model.ts", "lib/library/sources.ts", "data/library-fixtures.ts"];
    for (const file of files) {
      const source = read(file);
      expect(source, file).not.toMatch(/["'`]pc_/);
      expect(source, file).not.toMatch(/Prototype states|NODE_ENV/);
      // The page never loads the catalogs, question banks, PDF engine or video player in the browser.
      expect(source, file).not.toMatch(/from "@\/data\/(products|courses|mcq\/catalog|learning\/registry)"|pdfjs|hls|course-player\/player/);
    }
    const css = read("app/learn/library.css");
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(css).not.toMatch(/gradient\(/);
    expect(css).not.toMatch(/backdrop-filter/);
  });
});
