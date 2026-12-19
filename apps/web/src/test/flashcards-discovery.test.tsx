/**
 * Flashcards: discoverability, demo decks and progress (owner brief, 17 Dec 2026). The twelve demo
 * subjects' decks and their integrity, the production gate, the Flashcards pages, every entry point,
 * the reviewers' sample progress, and the study screen's note links and new rounds.
 */
import FlashcardsPage from "@/app/learn/(shell)/flashcards/page";
import SubjectFlashcardsPage from "@/app/learn/(shell)/subjects/[board]/[qualification]/[subject]/flashcards/page";
import TopicFlashcardsPage from "@/app/learn/(study)/subjects/[board]/[qualification]/[subject]/topics/[topic]/flashcards/page";
import { navMenus } from "@/components/header/nav-data";
import { PROFILE_GROUPS } from "@/components/header/profile-menu";
import { LearnerShell } from "@/components/learner/learner-shell";
import { StudyShell } from "@/components/learning/study-shell";
import { AppProviders } from "@/components/providers";
import { runSyntheticSearch } from "@/components/search/search-engine";
import { getBoardBySlug } from "@/data/boards";
import { resolveSubject } from "@/data/learner";
import { demoFlashcardDecks } from "@/data/learning/demo";
import { boardHasFlashcards, flashcardCatalog, hasFlashcards, subjectFlashcards } from "@/data/learning/flashcard-catalog";
import { CORE_FLASHCARD_SUBJECTS, DEMO_FLASHCARD_SUBJECTS, flashcardSubjectKeys } from "@/data/learning/flashcard-subjects";
import type { Flashcard } from "@/data/learning/model";
import { SYNTHETIC } from "@/data/learning/model";
import { decksForSubject, deckFor, flashcardSubjects, noteFor } from "@/data/learning/registry";
import { syllabusFor } from "@/data/syllabus";
import { DEMO_ACCOUNT_KEY, SAMPLE_STUDENT } from "@/lib/demo-state";
import { deckProgress, deckStateLabel, flashcardTotals, studiedWhen } from "@/lib/learning/flashcard-progress";
import { clearFlashcardProgress, FLASHCARD_SAMPLE_PLAN, loadSampleFlashcardProgress, sampleDeckRecord } from "@/lib/learning/flashcard-samples";
import { rate, startRun, writeAnswer } from "@/lib/learning/flashcards";
import { deckRecords, FLASHCARD_ANSWER_MAX, FLASHCARDS_KEY, type DeckRecord } from "@/lib/learning/records";
import { ownerForEmail } from "@/lib/owner";
import { returnLabel } from "@/lib/pro-links";
import { routes } from "@/lib/routes";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), search: new URLSearchParams(), pathname: "/learn" }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn(), prefetch: vi.fn(), refresh: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => nav.search,
  usePathname: () => nav.pathname,
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const SRC = resolve(import.meta.dirname, "..");
const read = (path: string) => readFileSync(resolve(SRC, path), "utf8");
const PHYSICS = "caie/igcse/physics-0625";
const PHYSICS_DECKS_HREF = "/learn/subjects/caie/igcse/physics-0625/flashcards";
const OWNER = ownerForEmail(SAMPLE_STUDENT.email);

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

function topicTree(key: string) {
  const subject = resolveSubject(key)!;
  return syllabusFor(subject.subject, key);
}

/** Every word a card shows or reads out (its faces, maths readings and figure descriptions). */
function cardText(card: Flashcard): string {
  return JSON.stringify([card.front, card.back]);
}

function renderShell(page: ReactNode, pathname: string, search = "") {
  nav.pathname = pathname;
  nav.search = new URLSearchParams(search);
  return render(
    <AppProviders>
      <main id="main-content">
        <LearnerShell>{page}</LearnerShell>
      </main>
    </AppProviders>,
  );
}

function renderStudy(page: ReactNode, pathname: string, search = "") {
  nav.pathname = pathname;
  nav.search = new URLSearchParams(search);
  return render(
    <AppProviders>
      <StudyShell>{page}</StudyShell>
    </AppProviders>,
  );
}

const subjectPage = (board: string, qualification: string, subject: string) =>
  SubjectFlashcardsPage({ params: Promise.resolve({ board, qualification, subject }) } as Parameters<typeof SubjectFlashcardsPage>[0]);
const topicPage = (topic: string) =>
  TopicFlashcardsPage({ params: Promise.resolve({ board: "caie", qualification: "igcse", subject: "physics-0625", topic }) } as Parameters<typeof TopicFlashcardsPage>[0]);

beforeEach(() => {
  nav.push.mockClear();
  nav.replace.mockClear();
  nav.search = new URLSearchParams();
  nav.pathname = "/learn";
  vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("network disabled in tests"))));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

/* ---------- Demo decks ---------- */

describe("demo decks", () => {
  it("covers the brief's twelve subjects, each in the catalogue, with about five topics of 10 to 15 cards", () => {
    expect(DEMO_FLASHCARD_SUBJECTS).toHaveLength(12);
    for (const key of DEMO_FLASHCARD_SUBJECTS) {
      expect(resolveSubject(key), key).not.toBeNull();
      const decks = decksForSubject(key, []);
      expect(decks.length, key).toBeGreaterThanOrEqual(5);
      for (const deck of decks) {
        expect(deck.cards.length, deck.id).toBeGreaterThanOrEqual(10);
        expect(deck.cards.length, deck.id).toBeLessThanOrEqual(15);
      }
    }
    // The approved 1B.4 decks stay as they were (their ids, and so every student's ratings).
    expect(deckFor(PHYSICS, "physics.motion")!.id).toBe("deck:caie/igcse/physics-0625:physics.motion");
    expect(deckFor(PHYSICS, "physics.motion")!.cards[0]!.id).toBe("fc:physics.motion:speed");
  });

  it("attaches every card to a topic and subtopic of its subject, with ids no other subject shares", () => {
    const ids = new Set<string>();
    for (const key of flashcardSubjects()) {
      const tree = topicTree(key);
      for (const deck of decksForSubject(key, [])) {
        expect(deck.subjectKey).toBe(key);
        const topic = tree.topics.find((entry) => entry.id === deck.topicId);
        expect(topic, `${key} ${deck.topicId}`).toBeDefined();
        expect(deck.title).toBe(topic!.name);
        expect(deck.editorial).toEqual(SYNTHETIC);
        for (const card of deck.cards) {
          expect(ids.has(card.id), card.id).toBe(false);
          ids.add(card.id);
          expect(card.topicId).toBe(deck.topicId);
          expect(topic!.subtopics.some((sub) => sub.id === card.subtopicId), `${card.id} → ${card.subtopicId}`).toBe(true);
        }
      }
    }
    // Demo card ids carry the subject: the same topic in two subjects never shares a rating.
    const demo = Object.values(demoFlashcardDecks()).flat();
    for (const deck of demo) for (const card of deck.cards) expect(card.id.startsWith(`fc:${deck.subjectKey}:${deck.topicId}:`), card.id).toBe(true);
  });

  it("is labelled synthetic and claims no exam board, examiner or endorsement", () => {
    const CLAIMS = /\b(cambridge|caie|cie|edexcel|aqa|ocr|examiner|endorse\w*|official|syllabus|past paper|mark scheme)\b/i;
    for (const deck of Object.values(demoFlashcardDecks()).flat()) {
      for (const card of deck.cards) {
        expect(cardText(card), card.id).not.toMatch(CLAIMS);
        // No placeholder text.
        expect(cardText(card), card.id).not.toMatch(/lorem|ipsum|\bTODO\b|\bTBD\b|xxx/i);
        // Demo decks have no written note to link into.
        expect(card.noteSection, card.id).toBeUndefined();
      }
    }
  });

  it("mixes card kinds and keeps figures described for screen readers", () => {
    for (const key of DEMO_FLASHCARD_SUBJECTS) {
      const cards = decksForSubject(key, []).flatMap((deck) => deck.cards);
      expect(new Set(cards.map((card) => card.kind)).size, key).toBeGreaterThanOrEqual(3);
      for (const card of cards) {
        for (const face of [card.front, card.back]) {
          if (face.figure) expect(face.figure.alt.length, card.id).toBeGreaterThan(10);
          if (face.math) expect(face.math.speak.length, card.id).toBeGreaterThan(0);
        }
      }
    }
  });

  it("is left out of a default production build and lives only in the demo data layer", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("PC_FIXTURES", "");
    expect(demoFlashcardDecks()).toEqual({});
    expect(flashcardSubjectKeys()).toEqual(CORE_FLASHCARD_SUBJECTS);
    vi.stubEnv("PC_FIXTURES", "1");
    expect(Object.keys(demoFlashcardDecks()).sort()).toEqual([...DEMO_FLASHCARD_SUBJECTS].sort());
    vi.unstubAllEnvs();
    // The literal check the minifier can drop, and the bundle check's marker.
    const gate = 'process.env.NODE_ENV !== "production" || process.env.PC_FIXTURES === "1"';
    expect(read("data/learning/demo/index.ts")).toContain(gate);
    expect(read("data/learning/flashcard-subjects.ts")).toContain(gate);
    expect(read("data/learning/demo/deck.ts")).toContain("demo-flashcards/");
    expect(readFileSync(resolve(SRC, "../scripts/check-fixtures-bundle.mjs"), "utf8")).toContain('"demo-flashcards/"');
    // No UI component imports demo decks or the sample progress directly, except the reviewer panel.
    const importers = files(resolve(SRC, "components"))
      .concat(files(resolve(SRC, "app")))
      .filter((path) => /data\/learning\/demo|flashcard-samples/.test(readFileSync(path, "utf8")))
      .map((path) => path.slice(SRC.length + 1));
    expect(importers).toEqual(["components/learner/prototype-states.tsx"]);
  });

  it("lists the same subjects for search as the registry has decks for", () => {
    expect([...flashcardSubjectKeys()].sort()).toEqual([...flashcardSubjects()].sort());
    expect(flashcardCatalog().map((entry) => entry.key).sort()).toEqual([...flashcardSubjects()].sort());
  });
});

/* ---------- Catalogue ---------- */

describe("flashcard catalogue", () => {
  it("orders subjects by level and counts topics and cards", () => {
    const catalog = flashcardCatalog();
    expect(catalog.map((entry) => entry.qualification.slug)).toEqual([...catalog.map((entry) => entry.qualification.slug)].sort((a, b) => ["igcse", "o-level", "as-a-level"].indexOf(a) - ["igcse", "o-level", "as-a-level"].indexOf(b)));
    const physics = catalog.find((entry) => entry.key === PHYSICS)!;
    expect(physics.label).toBe("Physics 0625");
    expect(physics.decks.map((deck) => deck.topicName)).toEqual(["Motion", "Forces", "Thermal physics", "Waves", "Electricity"]);
    expect(physics.cards).toBe(physics.decks.reduce((sum, deck) => sum + deck.cards, 0));
    expect(hasFlashcards(PHYSICS)).toBe(true);
    expect(hasFlashcards("caie/igcse/computer-science-0478")).toBe(false);
    expect(boardHasFlashcards("caie")).toBe(true);
    expect(boardHasFlashcards("edexcel")).toBe(false);
    const one = subjectFlashcards(PHYSICS)!;
    expect(one.withoutDecks.map((topic) => topic.name)).toEqual(["Energy", "Magnetism", "Nuclear physics", "Space physics"]);
    expect(one.cardIds[physics.decks[0]!.id]).toHaveLength(physics.decks[0]!.cards);
    // The topic tree's size: topics with decks and those still without.
    expect(physics.topicCount).toBe(physics.decks.length + one.withoutDecks.length);
  });
});

/* ---------- Progress states ---------- */

describe("deck progress", () => {
  const ids = ["a", "b", "c", "d"];
  const refs = ids.map((id) => ({ id, subtopicId: "s" }));
  const record = (ratings: Record<string, "know" | "learning">, run: DeckRecord["run"], updatedAt = 1_000): DeckRecord => ({
    owner: "o",
    id: "deck",
    version: "v",
    subjectKey: PHYSICS,
    topicId: "physics.motion",
    title: "Motion flashcards",
    href: "/x",
    total: 4,
    ratings,
    run,
    updatedAt,
  });

  it("tells not started, in progress, needs revision, known and studied apart", () => {
    expect(deckProgress(4, null).state).toBe("not-started");
    const fresh = startRun(refs, { subtopicId: null, only: "all", shuffled: false }, {}, 0);
    expect(deckProgress(4, record({}, fresh)).state).toBe("not-started");
    const one = rate(fresh, {}, "know", 1);
    const running = deckProgress(4, record(one.ratings, one.run));
    expect(running).toMatchObject({ state: "in-progress", position: { card: 2, of: 4 }, rated: 1, know: 1 });
    expect(deckStateLabel(running)).toBe("In progress · card 2 of 4");
    const finished = { ...one.run, index: 4, finishedAt: 2 };
    const revise = deckProgress(4, record({ a: "know", b: "learning", c: "know", d: "know" }, finished));
    expect([revise.state, deckStateLabel(revise)]).toEqual(["needs-revision", "1 still learning"]);
    const known = deckProgress(4, record({ a: "know", b: "know", c: "know", d: "know" }, finished));
    expect([known.state, deckStateLabel(known)]).toEqual(["known", "All 4 known"]);
    const studied = deckProgress(4, record({ a: "know", b: "know" }, finished));
    expect([studied.state, deckStateLabel(studied)]).toEqual(["studied", "2 not rated yet"]);
    // Ratings of cards no longer in the deck are ignored.
    expect(deckProgress(4, record({ gone: "learning", a: "know" }, finished), ids).learning).toBe(0);
    expect(flashcardTotals([revise, known, deckProgress(4, null)])).toMatchObject({ decks: 3, started: 2, cards: 12, rated: 8, know: 7, learning: 1 });
  });

  it("says when a deck was studied in words", () => {
    const now = new Date(2026, 11, 17, 15).getTime();
    expect(studiedWhen(now - 3_600_000, now)).toBe("today");
    expect(studiedWhen(now - 24 * 3_600_000, now)).toBe("yesterday");
    expect(studiedWhen(now - 3 * 24 * 3_600_000, now)).toBe("3 days ago");
  });
});

/* ---------- Sample progress (reviewers) ---------- */

describe("sample flashcard progress", () => {
  beforeEach(() => window.sessionStorage.clear());

  it("writes one record per planned deck, marked sample, then clears to a fresh start", () => {
    const now = Date.UTC(2026, 11, 17, 12);
    expect(loadSampleFlashcardProgress(OWNER, now)).toBe(FLASHCARD_SAMPLE_PLAN.length);
    const records = deckRecords.store.read().filter((item) => item.owner === OWNER);
    expect(records).toHaveLength(FLASHCARD_SAMPLE_PLAN.length);
    expect(records.every((item) => item.sample === true)).toBe(true);
    const states = Object.fromEntries(
      FLASHCARD_SAMPLE_PLAN.map((plan) => {
        const item = sampleDeckRecord(OWNER, plan, now)!;
        const deck = deckFor(plan.subjectKey, item.topicId)!;
        return [plan.topicSlug, deckProgress(deck.cards.length, item, deck.cards.map((card) => card.id)).state];
      }),
    );
    expect(states).toEqual({ motion: "known", "thermal-physics": "needs-revision", forces: "in-progress", electricity: "studied", "movement-in-and-out-of-cells": "known" });
    // Another student's records stay.
    deckRecords.update("someone-else", "deck:x", () => ({ ...records[0]!, owner: "someone-else", id: "deck:x" }));
    clearFlashcardProgress(OWNER);
    expect(deckRecords.store.read().map((item) => item.owner)).toEqual(["someone-else"]);
  });

  it("keeps the Sample label while the student goes on studying the deck", () => {
    const now = Date.UTC(2026, 11, 17, 12);
    loadSampleFlashcardProgress(OWNER, now);
    expect(read("lib/learning/flashcards.ts")).toContain("current?.sample ? { sample: true as const } : {}");
    const stored = JSON.parse(window.sessionStorage.getItem(FLASHCARDS_KEY)!) as { items: DeckRecord[] };
    expect(stored.items.every((item) => item.sample)).toBe(true);
  });

  it("is offered only in the reviewers' panel, which loads only with PC_FIXTURES", () => {
    const panel = read("components/learner/prototype-states.tsx");
    expect(panel).toContain("Load sample flashcard progress");
    expect(panel).toContain("Clear flashcard progress");
    expect(read("components/learner/learner-shell.tsx")).toMatch(/process\.env\.PC_FIXTURES === "1"\s*\?\s*dynamic\(\(\) => import\("\.\/prototype-states"\)/);
    expect(readFileSync(resolve(SRC, "../scripts/check-fixtures-bundle.mjs"), "utf8")).toContain('"Load sample flashcard progress"');
  });
});

/* ---------- Entry points ---------- */

describe("ways into flashcards", () => {
  // Owner brief, 18 Dec 2026: Flashcards left More › Study resources (its 17 Dec place, below MCQ Practice).
  // It stays one step away there: "All {board} resources" opens the board's study library, whose
  // Flashcards card opens this page on the board where it has decks (board-library tests render it).
  it("keeps Flashcards one step from More › Study resources, through the board's study library", () => {
    for (const slug of ["caie", "edexcel"] as const) {
      const board = getBoardBySlug(slug);
      const group = navMenus(board).find((menu) => menu.id === "resources")!.groups.find((entry) => entry.label === `Study resources · ${board.code}`)!;
      expect(group.items.map((item) => item.label)).toEqual(["Practice/Mock Papers", "Revision Notes"]);
      expect(group.more).toEqual({ label: `All ${board.code} resources`, href: `/boards/${slug}/resources` });
    }
    // The header links Flashcards once, from the Features menu (owner, 19 Dec 2026), as a free feature
    // opening its landing page (feature landing pages brief, 19 Dec 2026), which opens the decks on the
    // board; More still doesn't.
    const menus = navMenus(getBoardBySlug("caie"));
    const flashcards = menus.flatMap((menu) => menu.groups.flatMap((group) => group.items.map((item) => ({ menu: menu.id, ...item })))).filter((item) => /flashcards/.test(item.href));
    expect(flashcards).toEqual([{ menu: "features", label: "Flashcards", href: "/features/flashcards", icon: "layers" }]);
    expect(read("app/boards/[board]/resources/page.tsx")).toContain("routes.learnFlashcardDecks({ board: board.slug })");
    expect(boardHasFlashcards("caie")).toBe(true);
  });

  it("reaches the Flashcards page from the profile menu and each subject's decks from search", () => {
    expect(PROFILE_GROUPS.flat().find((link) => link.label === "Flashcards")?.href).toBe("/learn/flashcards");
    const general = runSyntheticSearch({ query: "flashcards", board: "caie", limit: 40 });
    expect(general.some((item) => item.href === "/learn/flashcards?board=caie")).toBe(true);
    for (const key of DEMO_FLASHCARD_SUBJECTS) {
      const [board, qualification, subject] = key.split("/") as ["caie", string, string];
      expect(general.some((item) => item.href === routes.learnSubjectFlashcards(board, qualification, subject)), key).toBe(true);
    }
    const physics = runSyntheticSearch({ query: "physics 0625 flashcards", board: "caie" });
    expect(physics[0]?.href).toBe(PHYSICS_DECKS_HREF);
    expect(runSyntheticSearch({ query: "flashcards", board: "edexcel" }).some((item) => item.href.includes("flashcards"))).toBe(false);
  });

  it("links the public subject page, the board library, the learner subject page, Home and the resources hub", () => {
    expect(read("app/boards/[board]/[qualification]/[subject]/page.tsx")).toContain("routes.learnSubjectFlashcards(board.slug, qualification.slug, subject.slug)");
    expect(read("app/boards/[board]/resources/page.tsx")).toContain("routes.learnFlashcardDecks({ board: board.slug })");
    expect(read("app/learn/(shell)/subjects/[board]/[qualification]/[subject]/page.tsx")).toContain("routes.learnSubjectFlashcards(board, qualification, subject.slug)");
    expect(read("components/learner/home-dashboard.tsx")).toContain("routes.learnFlashcardDecks({ board, qualification })");
    expect(read("components/learner/hubs.tsx")).toContain("routes.learnFlashcardDecks({ board, qualification: profile?.qualification ?? null })");
    expect(returnLabel(PHYSICS_DECKS_HREF)).toBe("Back to your flashcards");
    expect(returnLabel("/learn/flashcards?board=caie")).toBe("Back to your flashcards");
  });
});

/* ---------- Pages ---------- */

describe("Flashcards pages", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(SAMPLE_STUDENT));
  });

  it("lists a board's subjects by level, each opening its topics", async () => {
    renderShell(FlashcardsPage(), "/learn/flashcards", "board=caie&qualification=o-level");
    expect(await screen.findByRole("heading", { level: 1, name: "Flashcards" })).toBeInTheDocument();
    const levels = screen.getByRole("navigation", { name: "Level" });
    expect(within(levels).getByRole("link", { name: "O Level" })).toHaveAttribute("aria-current", "page");
    expect(within(levels).getAllByRole("link").map((link) => link.textContent)).toEqual(["IGCSE", "O Level", "AS & A Level"]);
    const open = screen.getAllByRole("link", { name: /^Open flashcards/ }).map((link) => link.getAttribute("href"));
    // In catalogue order, by name (real catalogue, 18 Dec 2026).
    expect(open).toEqual([
      "/learn/subjects/caie/o-level/biology-5090/flashcards",
      "/learn/subjects/caie/o-level/chemistry-5070/flashcards",
      "/learn/subjects/caie/o-level/mathematics-syllabus-d-4024/flashcards",
      "/learn/subjects/caie/o-level/physics-5054/flashcards",
    ]);
    expect(screen.getByText(/not endorsed by any exam board/)).toBeInTheDocument();
  });

  it("says so honestly for a board with no decks", async () => {
    renderShell(FlashcardsPage(), "/learn/flashcards", "board=edexcel");
    expect(await screen.findByText(/No flashcards for .* yet/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "CAIE flashcards" })).toHaveAttribute("href", "/learn/flashcards?board=caie");
  });

  it("shows each topic's state with the right next step, from the sample progress", async () => {
    loadSampleFlashcardProgress(OWNER);
    renderShell(await subjectPage("caie", "igcse", "physics-0625"), PHYSICS_DECKS_HREF);
    expect(await screen.findByRole("heading", { level: 1, name: "Physics 0625 flashcards" })).toBeInTheDocument();
    const card = (name: string) => screen.getByRole("heading", { level: 3, name }).closest("li")!;
    const motion = within(card("Motion"));
    expect(motion.getByText("All 11 known")).toBeInTheDocument();
    expect(motion.getByText("Sample")).toBeInTheDocument();
    expect(motion.getByRole("link", { name: /^Study again/ }).getAttribute("href")).toContain("round=new");
    const thermal = within(card("Thermal physics"));
    const practise = thermal.getByRole("link", { name: /^Practise \d+ still learning/ }).getAttribute("href")!;
    expect(practise).toContain("only=learning");
    expect(practise).toContain("round=new");
    const forces = within(card("Forces"));
    expect(forces.getByText(/^In progress · card 5 of \d+$/)).toBeInTheDocument();
    expect(forces.getByRole("link", { name: /^Resume/ }).getAttribute("href")).toMatch(/^\/learn\/subjects\/caie\/igcse\/physics-0625\/topics\/forces\/flashcards/);
    expect(within(card("Electricity")).getByText(/not rated yet$/)).toBeInTheDocument();
    // More than a week ago: the date ("8 Dec").
    expect(within(card("Electricity")).getByText(/· studied \d{1,2} [A-Z][a-z]{2}$/)).toBeInTheDocument();
    const waves = within(card("Waves"));
    expect(waves.getByText("Not started")).toBeInTheDocument();
    expect(waves.getByRole("link", { name: /^Study/ })).toHaveAttribute("href", `/learn/subjects/caie/igcse/physics-0625/topics/waves/flashcards?from=${encodeURIComponent(PHYSICS_DECKS_HREF)}`);
    expect(waves.getByRole("link", { name: /Topic page/ })).toHaveAttribute("href", "/learn/subjects/caie/igcse/physics-0625/topics/waves");
    // Overall progress for the subject, and the topics still without a deck.
    expect(screen.getByText("Topics started").nextElementSibling).toHaveTextContent("4 of 5");
    expect(screen.getByText(/No flashcards yet for Energy, Magnetism, Nuclear physics, Space physics/)).toBeInTheDocument();
  });

  it("starts fresh: a subject nobody has studied shows every topic not started", async () => {
    renderShell(await subjectPage("caie", "as-a-level", "physics-9702"), "/learn/subjects/caie/as-a-level/physics-9702/flashcards");
    expect(await screen.findByText("Not started yet")).toBeInTheDocument();
    expect(screen.getAllByText("Not started").length).toBeGreaterThanOrEqual(5);
  });

  it("explains a subject without decks", async () => {
    renderShell(await subjectPage("caie", "igcse", "computer-science-0478"), "/learn/subjects/caie/igcse/computer-science-0478/flashcards");
    expect(await screen.findByRole("heading", { name: /^No flashcards for .* yet$/ })).toBeInTheDocument();
  });
});

/* ---------- Study screen ---------- */

describe("demo deck study screen", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(SAMPLE_STUDENT));
  });

  it("opens a deck without a note and offers no note link", async () => {
    expect(noteFor(PHYSICS, "physics.forces")).toBeNull();
    renderStudy(await topicPage("forces"), "/learn/subjects/caie/igcse/physics-0625/topics/forces/flashcards");
    const total = deckFor(PHYSICS, "physics.forces")!.cards.length;
    expect(await screen.findByLabelText(`Card 1 of ${total}`)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Open in the note" })).toBeNull();
    await act(async () => {});
  });

  it("starts a new round when asked, and drops the request from the address", async () => {
    loadSampleFlashcardProgress(OWNER);
    renderStudy(await topicPage("forces"), "/learn/subjects/caie/igcse/physics-0625/topics/forces/flashcards", "round=new");
    const total = deckFor(PHYSICS, "physics.forces")!.cards.length;
    // The sample round was at card 5; a new round starts at card 1.
    expect(await screen.findByLabelText(`Card 1 of ${total}`)).toBeInTheDocument();
    expect(nav.replace).toHaveBeenCalledWith("/learn/subjects/caie/igcse/physics-0625/topics/forces/flashcards", { scroll: false });
    await act(async () => {});
  });

  it("resumes a round in progress without the request", async () => {
    loadSampleFlashcardProgress(OWNER);
    renderStudy(await topicPage("forces"), "/learn/subjects/caie/igcse/physics-0625/topics/forces/flashcards");
    const total = deckFor(PHYSICS, "physics.forces")!.cards.length;
    expect(await screen.findByLabelText(`Card 5 of ${total}`)).toBeInTheDocument();
    await act(async () => {});
  });

  it("links the subject's decks from a finished round", async () => {
    loadSampleFlashcardProgress(OWNER);
    renderStudy(await topicPage("motion"), "/learn/subjects/caie/igcse/physics-0625/topics/motion/flashcards");
    const summary = await screen.findByRole("region", { name: "Round complete" });
    expect(within(summary).getByRole("link", { name: "All Physics 0625 flashcards" })).toHaveAttribute("href", PHYSICS_DECKS_HREF);
    await act(async () => {});
  });
});

/* ---------- Optional answer box (owner, 17 Dec 2026) ---------- */

describe("optional answer box", () => {
  const FORCES = "/learn/subjects/caie/igcse/physics-0625/topics/forces/flashcards";
  const deck = () => deckFor(PHYSICS, "physics.forces")!;
  const stored = () => deckRecords.get(OWNER, deck().id);

  beforeEach(() => {
    window.sessionStorage.clear();
    window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(SAMPLE_STUDENT));
  });

  it("keeps a card's answer for the round only, and drops a blank one", () => {
    const refs = deck().cards.map((card) => ({ id: card.id, subtopicId: card.subtopicId }));
    const run = startRun(refs, { subtopicId: null, only: "all", shuffled: false }, {}, 1);
    expect(run.answers).toBeUndefined();
    const written = writeAnswer(run, refs[0]!.id, "F = ma");
    expect(written.answers).toEqual({ [refs[0]!.id]: "F = ma" });
    expect(writeAnswer(written, refs[0]!.id, "   ").answers).toEqual({});
    // Rating keeps what was written; a new round starts without it.
    expect(rate(written, {}, "know", 2).run.answers).toEqual({ [refs[0]!.id]: "F = ma" });
    expect(startRun(refs, { subtopicId: null, only: "all", shuffled: false }, {}, 3).answers).toBeUndefined();
  });

  it("stores answers with the round and refuses one longer than the box allows", () => {
    const refs = deck().cards.map((card) => ({ id: card.id, subtopicId: card.subtopicId }));
    const run = writeAnswer(startRun(refs, { subtopicId: null, only: "all", shuffled: false }, {}, 1), refs[0]!.id, "a = F ÷ m");
    const record = (answers: Record<string, string>): DeckRecord => ({
      owner: OWNER, id: deck().id, updatedAt: 1, version: deck().version, subjectKey: PHYSICS, topicId: "physics.forces",
      title: "Forces flashcards", href: FORCES, total: refs.length, ratings: {}, run: { ...run, answers },
    });
    expect(deckRecords.parse(JSON.stringify({ v: 1, items: [record(run.answers!)] }))).toHaveLength(1);
    expect(deckRecords.parse(JSON.stringify({ v: 1, items: [record({ [refs[0]!.id]: "x".repeat(FLASHCARD_ANSWER_MAX + 1) })] }))).toHaveLength(0);
  });

  it("is closed until asked for; what is written is saved, ignored by the shortcuts and shown beside the answer", async () => {
    renderStudy(await topicPage("forces"), FORCES);
    expect(await screen.findByLabelText(`Card 1 of ${deck().cards.length}`)).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Your answer to this card" })).toBeNull();

    const toggle = screen.getByRole("button", { name: "Write your answer first" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    const box = screen.getByRole("textbox", { name: "Your answer to this card" });
    expect(screen.getByText(/Optional and not marked/)).toBeInTheDocument();

    fireEvent.change(box, { target: { value: "Resultant force = 0 so it stays still" } });
    // Typing K or Space in the box neither rates nor flips the card.
    fireEvent.keyDown(box, { key: "k" });
    fireEvent.keyDown(box, { key: " " });
    expect(screen.getByRole("button", { name: /Show answer/ })).toBeInTheDocument();
    fireEvent.blur(box);
    const firstId = stored()!.run!.order[0]!;
    expect(stored()!.run!.answers).toEqual({ [firstId]: "Resultant force = 0 so it stays still" });

    fireEvent.click(screen.getByRole("button", { name: /Show answer/ }));
    const mine = screen.getByRole("region", { name: "Your answer" });
    expect(mine).toHaveTextContent("Resultant force = 0 so it stays still");
    expect(screen.queryByRole("textbox", { name: "Your answer to this card" })).toBeNull();

    // Rated: the next card opens with the box still open and empty.
    fireEvent.click(screen.getByRole("button", { name: /Know it/ }));
    expect(await screen.findByLabelText(`Card 2 of ${deck().cards.length}`)).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Your answer to this card" })).toHaveValue("");
    expect(screen.getByText(/Ratings and anything you write stay in this tab/)).toBeInTheDocument();
    await act(async () => {});
  });

  it("starts empty again in a new round, and clearing progress removes what was written", async () => {
    renderStudy(await topicPage("forces"), FORCES);
    await screen.findByLabelText(`Card 1 of ${deck().cards.length}`);
    fireEvent.click(screen.getByRole("button", { name: "Write your answer first" }));
    const box = screen.getByRole("textbox", { name: "Your answer to this card" });
    fireEvent.change(box, { target: { value: "Newton's first law" } });
    fireEvent.blur(box);
    expect(Object.keys(stored()!.run!.answers ?? {})).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Restart" }));
    expect(stored()!.run!.answers).toBeUndefined();
    expect(screen.getByRole("textbox", { name: "Your answer to this card" })).toHaveValue("");
    clearFlashcardProgress(OWNER);
    expect(stored()).toBeNull();
    await act(async () => {});
  });
});
