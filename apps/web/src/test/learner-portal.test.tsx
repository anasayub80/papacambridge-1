import { SignInFlow } from "@/components/auth/sign-in-flow";
import { AUTH_PENDING_MS } from "@/lib/demo-auth";
import { LearnerProPage } from "@/components/learner/account-pages";
import { HomeDashboard } from "@/components/learner/home-dashboard";
import { LearnerShell } from "@/components/learner/learner-shell";
import { McqHub, PapersHub, ResourcesHub } from "@/components/learner/hubs";
import { orderResume, type ResumeItem } from "@/components/learner/home-resume";
import { activeNavId, BOTTOM_BAR_ITEMS, LEARNER_NAV_ITEMS, learnerCrumbs, MORE_ITEMS, SUBJECT_DESTINATIONS } from "@/components/learner/nav-config";
import { Onboarding } from "@/components/learner/onboarding";
import { SubjectsPage } from "@/components/learner/subjects-page";
import { MyLibrary } from "@/components/my-library/my-library";
import { AppProviders } from "@/components/providers";
import { SiteChrome, SiteMain } from "@/components/site-chrome";
import { BOARD_STORAGE_KEY } from "@/data/boards";
import { getCourse } from "@/data/courses";
import { getSubjects } from "@/data/curriculum";
import { FEATURE_RULES, OWNERSHIP_RULES, studentBadges, TOOL_RULES, toolBadges } from "@/data/learner-access";
import {
  learnerSubjectHref,
  relativeDay,
  resolveSubject,
  SAMPLE_CONTINUE,
  SAMPLE_RECENT,
  SAMPLE_STUDENT_SUBJECTS,
  SAMPLE_SUBJECT_PROGRESS,
} from "@/data/learner";
import { buildLibraryCatalog } from "@/data/library-catalog";
import { OPEN_OWNED, OWNED_COURSES, OWNED_PRODUCTS } from "@/data/library-fixtures";
import { findMcqPaper } from "@/data/mcq/catalog";
import { findPastPaperItem, getPastPapers } from "@/data/past-papers";
import { getProduct } from "@/data/products";
import { returnLabel, safeReturnPath } from "@/data/pro";
import { getTopic, getTopics, hasRevisionNotes, hasTopicalPapers } from "@/data/topics";
import { DEMO_ACCOUNT_KEY, SAMPLE_STUDENT } from "@/lib/demo-state";
import { isFoldPath, isLearnerPath, isLearnerShellPath, RAIL_ATTRIBUTE, SIDEBAR_BOOT_SCRIPT, SIDEBAR_KEY } from "@/lib/learner-paths";
import { LEARNER_FIXTURES_KEY, LEARNER_PROFILES_KEY, parseFixtures, parseProfiles, profileFor, SAMPLE_PROFILE } from "@/lib/learner-state";
import { routes } from "@/lib/routes";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), search: new URLSearchParams(), pathname: "/learn" }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => nav.search,
  usePathname: () => nav.pathname,
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

// Today's plan reads the progress catalog over the network; Home's own tests stub it.
vi.mock("@/components/progress/home-progress", () => ({
  HomeProgress: () => (
    <section aria-labelledby="stub-plan">
      <h2 id="stub-plan">Today’s plan</h2>
    </section>
  ),
  SubjectProgressLine: () => null,
}));

const SRC = resolve(import.meta.dirname, "..");
const read = (path: string) => readFileSync(resolve(SRC, path), "utf8");
/** Prices, currencies and payment words must not appear anywhere in the portal prototype. */
const MONEY = /[$£€₹]|\b(USD|GBP|EUR|PKR|price|pay now|subscribe|subscription)\b/i;

const NEW_STUDENT = { name: "New Student", email: "new.student@example.com", verified: true };

function signIn(account: { name: string; email: string; verified: boolean } = SAMPLE_STUDENT) {
  window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(account));
}
function setFixtures(value: object) {
  window.sessionStorage.setItem(LEARNER_FIXTURES_KEY, JSON.stringify(value));
}
function setProfiles(value: object[]) {
  window.sessionStorage.setItem(LEARNER_PROFILES_KEY, JSON.stringify(value));
}
function renderPortal(page: ReactNode, pathname = "/learn") {
  nav.pathname = pathname;
  return render(
    <AppProviders>
      <LearnerShell>{page}</LearnerShell>
    </AppProviders>,
  );
}

let fetchSpy: ReturnType<typeof vi.fn>;
beforeEach(() => {
  nav.push.mockClear();
  nav.replace.mockClear();
  nav.search = new URLSearchParams();
  nav.pathname = "/learn";
  fetchSpy = vi.fn(() => Promise.reject(new Error("network disabled in tests")));
  vi.stubGlobal("fetch", fetchSpy);
});
afterEach(() => {
  expect(fetchSpy).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  document.documentElement.removeAttribute(RAIL_ATTRIBUTE);
});

/* ---------- Sample data points at real pages ---------- */

function expectResolvable(href: string) {
  const path = href.split(/[?#]/)[0]!;
  const lesson = new URLSearchParams(href.split("?")[1] ?? "").get("lesson");
  let match: RegExpMatchArray | null;
  if ((match = path.match(/^\/boards\/([^/]+)\/([^/]+)\/([^/]+)\/(past-papers|revision-notes|topical-papers)(?:\/([^/]+))?$/))) {
    const [, board, qualification, subjectSlug, kind, item] = match;
    const subject = resolveSubject(`${board}/${qualification}/${subjectSlug}`);
    expect(subject, href).not.toBeNull();
    if (kind === "past-papers") {
      const collection = getPastPapers(subject!.subject);
      expect(collection, href).not.toBeNull();
      if (item) expect(findPastPaperItem(collection!, item), href).not.toBeNull();
    } else {
      expect(kind === "revision-notes" ? hasRevisionNotes(subject!.subject) : hasTopicalPapers(subject!.subject), href).toBe(true);
      if (item) expect(getTopic(subject!.subject, item), href).toBeDefined();
    }
  } else if ((match = path.match(/^\/mcq\/([^/]+)\/([^/]+)\/([^/]+)\/([^/]+)$/))) {
    const found = findMcqPaper(match[1]!, match[2]!, match[3]!, match[4]!);
    expect(found?.status, href).toBe("supported");
  } else if ((match = path.match(/^\/products\/([^/]+)$/))) {
    expect(getProduct(match[1]!), href).toBeDefined();
  } else if ((match = path.match(/^\/courses\/([^/]+)$/))) {
    expect(getCourse(match[1]!), href).toBeDefined();
  } else if ((match = path.match(/^\/prototype\/course-player\/([^/]+)$/))) {
    const course = getCourse(match[1]!);
    expect(course, href).toBeDefined();
    if (lesson) expect(course!.sections.some((section) => section.lessons.some((entry) => entry.id === lesson)), href).toBe(true);
  } else {
    throw new Error(`No page for sample link ${href}`);
  }
}

describe("learner sample data", () => {
  it("links every activity and purchase to a page that exists, with honest planned fallbacks", () => {
    for (const item of [...SAMPLE_CONTINUE, ...SAMPLE_RECENT]) {
      expect(resolveSubject(item.subjectKey), item.id).not.toBeNull();
      if (item.href) expectResolvable(item.href);
      else expect(item.planned, item.id).toBeDefined();
      if (item.planned) {
        expect(item.href, "a planned item has no page of its own").toBeNull();
        expectResolvable(item.planned.fallbackHref);
      }
    }
    for (const owned of OPEN_OWNED) expectResolvable(owned.openHref);
    // Continue studying covers the four kinds the brief asks for.
    expect(SAMPLE_CONTINUE.map((item) => item.kind).sort()).toEqual(["lesson", "mcq", "note", "paper"]);
  });

  it("keeps sample topic progress within each subject's real topic count", () => {
    for (const key of SAMPLE_STUDENT_SUBJECTS) {
      const subject = resolveSubject(key)!;
      const progress = SAMPLE_SUBJECT_PROGRESS[key]!;
      expect(progress.total).toBe(getTopics(subject.subject).length);
      expect(progress.done).toBeLessThanOrEqual(progress.total);
      expect(learnerSubjectHref(key)).toBe(`/learn/subjects/${key}`);
    }
    expect(relativeDay("2026-12-07")).toBe("Yesterday");
    expect(relativeDay("2026-12-02")).toBe("6 days ago");
  });
});

/* ---------- Navigation, paths and the sidebar preference ---------- */

describe("learner navigation", () => {
  it("maps every portal path to one item and shows each destination once on phones", () => {
    expect(activeNavId("/learn")).toBe("home");
    expect(activeNavId("/learn/subjects/caie/igcse/mathematics-0580")).toBe("subjects");
    expect(activeNavId("/learn/papers")).toBe("papers");
    expect(activeNavId("/learn/mcq")).toBe("mcq");
    expect(activeNavId("/learn/resources")).toBe("resources");
    expect(activeNavId("/learn/library")).toBe("library");
    expect(activeNavId("/learn/settings/orders/so-1048/receipt")).toBe("settings");
    expect(activeNavId("/learn/pro")).toBe("pro");
    expect(activeNavId("/boards")).toBeNull();
    for (const item of LEARNER_NAV_ITEMS) expect(item.href.startsWith("/learn")).toBe(true);
    expect(LEARNER_NAV_ITEMS.filter((item) => item.planned).map((item) => item.id)).toEqual([]);
    // The approved structure (1B.11A): Study, Plan and track, Personal.
    expect(LEARNER_NAV_ITEMS.map((item) => item.label)).toEqual([
      "Home",
      "My subjects",
      "Past papers",
      "MCQ practice",
      "Courses and resources",
      "Study planner",
      "My progress",
      "My Library",
      "Student Plan",
      "Settings",
    ]);
    // Phones: at most four destinations and More; the More sheet holds the rest, nothing twice.
    expect(BOTTOM_BAR_ITEMS.map((item) => item.id)).toEqual(["home", "subjects", "papers", "mcq"]);
    const phone = [...BOTTOM_BAR_ITEMS, ...MORE_ITEMS].map((item) => item.id);
    expect(new Set(phone).size).toBe(LEARNER_NAV_ITEMS.length);
    expect(phone).toHaveLength(LEARNER_NAV_ITEMS.length);
    // Individual study tools live on the subject page, never as top-level navigation: eight
    // destinations, each grouping tools that keep their own rules, every subject tool exactly once.
    expect(SUBJECT_DESTINATIONS.map((d) => d.label)).toEqual([
      "Revision notes",
      "Topical questions",
      "Past papers",
      "MCQ practice",
      "Flashcards",
      "Mock exams and tests",
      "Videos and courses",
      "Progress",
    ]);
    const tools = SUBJECT_DESTINATIONS.flatMap((d) => d.tools);
    for (const id of tools) expect(TOOL_RULES[id]).toBeDefined();
    expect(new Set(tools).size).toBe(tools.length);
    // The study assistant lives in the topic page and the planner in the sidebar.
    expect([...tools].sort()).toEqual(
      ["revision-notes", "flashcards", "revision-videos", "crash-courses", "past-papers", "mcq-solver", "topic-questions", "mock-exams", "solving-videos", "strengths", "mistakes", "custom-tests", "progress"].sort(),
    );
    for (const id of ["revision-notes", "flashcards", "mock-exams", "solving-videos"]) expect(LEARNER_NAV_ITEMS.some((item) => (item.id as string) === id)).toBe(false);
  });

  it("builds one linked trail for the top bar, with the subject's switcher", () => {
    const names = {
      subject: (key: string) => (key === "caie/igcse/physics-0625" ? "Physics 0625" : null),
      topic: (_key: string, topic: string) => (topic === "motion" ? "Motion" : null),
      settings: (path: string) => (path.endsWith("/receipt") ? "Receipt" : null),
    };
    expect(learnerCrumbs("/learn", names)).toEqual([{ label: "Home" }]);
    expect(learnerCrumbs("/learn/planner?week=2026-12-07", names)).toEqual([{ label: "Study planner" }]);
    expect(learnerCrumbs("/learn/subjects/caie/igcse/physics-0625", names)).toEqual([
      { label: "My subjects", href: "/learn/subjects" },
      { label: "Physics 0625", subjectKey: "caie/igcse/physics-0625" },
    ]);
    expect(learnerCrumbs("/learn/subjects/caie/igcse/physics-0625/topics/motion", names)).toEqual([
      { label: "My subjects", href: "/learn/subjects" },
      { label: "Physics 0625", subjectKey: "caie/igcse/physics-0625", href: "/learn/subjects/caie/igcse/physics-0625" },
      { label: "Motion" },
    ]);
    expect(learnerCrumbs("/learn/subjects/caie/igcse/physics-0625/mocks/set-a", names).map((c) => c.label)).toEqual(["My subjects", "Physics 0625", "Mock exams", "Mock exam"]);
    expect(learnerCrumbs("/learn/settings/orders/so-1048/receipt", names)).toEqual([{ label: "Settings", href: "/learn/settings" }, { label: "Receipt" }]);
  });

  it("puts the board once in the shell, links the trail and opens More on phones", async () => {
    signIn();
    renderPortal(<p>Page</p>, "/learn/subjects/caie/igcse/physics-0625");
    // Study context: only the sidebar switch (the top bar no longer repeats it).
    expect(await screen.findAllByRole("button", { name: /^Exam board and qualification/ })).toHaveLength(1);
    const trail = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(trail).getByRole("link", { name: "My subjects" })).toHaveAttribute("href", "/learn/subjects");
    expect(within(trail).getByText("Physics 0625")).toHaveAttribute("aria-current", "page");
    // My subjects is open inside a subject and lists the student's subjects.
    const sidebar = screen.getByRole("complementary", { name: "Sidebar" });
    expect(within(sidebar).getByRole("button", { name: "Hide your subjects" })).toHaveAttribute("aria-expanded", "true");
    expect(within(sidebar).getByRole("link", { name: "Physics 0625" })).toHaveAttribute("aria-current", "location");
    // The Student Plan item shows its pass once, as a second line.
    expect(within(sidebar).getByRole("link", { name: /^Student Plan/ }).textContent).toMatch(/Free account|Sample pass/);
    // Phones: More opens a sheet with the study context and the rest of the destinations.
    fireEvent.click(screen.getByRole("button", { name: "More" }));
    const sheet = await screen.findByRole("dialog", { name: "More" });
    expect(within(sheet).getByText("CAIE · IGCSE")).toBeInTheDocument();
    expect(within(sheet).getByRole("button", { name: "Change exam board and qualification" })).toBeInTheDocument();
    const more = within(sheet).getByRole("navigation", { name: "More destinations" });
    expect(within(more).getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual(MORE_ITEMS.map((item) => item.href));
  });

  it("hides the public header and footer on the portal and lets the shell own <main>", () => {
    expect(isLearnerPath("/learn")).toBe(true);
    expect(isLearnerPath("/learning")).toBe(false);
    expect(isLearnerShellPath("/learn/welcome")).toBe(false);
    nav.pathname = "/learn/library";
    const { container, unmount } = render(
      <>
        <SiteChrome>
          <p>public header</p>
        </SiteChrome>
        <SiteMain>
          <p>page</p>
        </SiteMain>
      </>,
    );
    expect(screen.queryByText("public header")).toBeNull();
    expect(container.querySelector("main")).toBeNull();
    unmount();
    nav.pathname = "/learn/welcome";
    const welcome = render(
      <SiteMain>
        <p>page</p>
      </SiteMain>,
    );
    expect(welcome.container.querySelector("main#main-content")).not.toBeNull();
  });

  it("restores a collapsed sidebar before paint from local storage only", () => {
    expect(SIDEBAR_KEY).toBe("pc_learn_sidebar");
    new Function(SIDEBAR_BOOT_SCRIPT)();
    expect(document.documentElement.hasAttribute(RAIL_ATTRIBUTE)).toBe(false);
    window.localStorage.setItem(SIDEBAR_KEY, "rail");
    new Function(SIDEBAR_BOOT_SCRIPT)();
    expect(document.documentElement.hasAttribute(RAIL_ATTRIBUTE)).toBe(true);
    expect(read("app/layout.tsx")).toContain("SIDEBAR_BOOT_SCRIPT");
  });

  it("folds the sidebar to the rail on topic pages, and lets the student expand it for this visit (1B.11F)", () => {
    const TOPIC = "/learn/subjects/caie/igcse/physics-0625/topics/motion";
    expect(isFoldPath(TOPIC)).toBe(true);
    for (const path of ["/learn", "/learn/subjects/caie/igcse/physics-0625", `${TOPIC}/practice`, `${TOPIC}/flashcards`, "/learn/subjects/caie/igcse/physics-0625/papers"]) {
      expect(isFoldPath(path), path).toBe(false);
    }
    // A saved rail on other pages is dropped when the student expands a folded topic page.
    window.localStorage.setItem(SIDEBAR_KEY, "rail");
    document.documentElement.setAttribute(RAIL_ATTRIBUTE, "");
    const topic = renderPortal(<p>topic</p>, TOPIC);
    const shell = topic.container.querySelector(".ls")!;
    expect(shell).toHaveAttribute("data-fold");
    fireEvent.click(screen.getByRole("button", { name: "Expand sidebar" }));
    expect(shell).not.toHaveAttribute("data-fold");
    expect(document.documentElement.hasAttribute(RAIL_ATTRIBUTE)).toBe(false);
    expect(window.localStorage.getItem(SIDEBAR_KEY)).toBeNull();
    // Folding it again returns to automatic, without saving a rail for other pages.
    fireEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }));
    expect(shell).toHaveAttribute("data-fold");
    expect(window.localStorage.getItem(SIDEBAR_KEY)).toBeNull();
    topic.unmount();
    const home = renderPortal(<p>home</p>, "/learn");
    expect(home.container.querySelector(".ls")).not.toHaveAttribute("data-fold");
    expect(screen.getByRole("button", { name: "Collapse sidebar" })).toBeInTheDocument();
  });

  it("accepts the portal as a Pro return path but never the welcome steps or another site", () => {
    expect(safeReturnPath("/learn")).toBe("/learn");
    expect(safeReturnPath("/learn/pro")).toBe("/learn/pro");
    for (const bad of ["/learn/welcome", "/learn/welcome?next=/learn", "//evil.example/learn", "/learning", "https://evil.example/learn"]) {
      expect(safeReturnPath(bad), bad).toBeNull();
    }
    expect(returnLabel("/learn")).toBe("Back to your dashboard");
    expect(returnLabel("/learn/pro")).toBe("Back to your learner area");
  });
});

/* ---------- Entitlement presentation ---------- */

describe("free and Pro presentation", () => {
  it("labels Pro tools by access state, keeps purchases separate and never auto-renews", () => {
    // Solved past-paper videos need the Premium plan; topical questions the Pro plan; the assistant any plan (PRODUCT §2).
    expect(toolBadges("solving-videos", "free").map((b) => b.label)).toEqual(["Premium plan"]);
    expect(toolBadges("solving-videos", "active").map((b) => b.label)).toContain("Included with Premium");
    expect(toolBadges("solving-videos", "expiring").map((b) => b.label)).toContain("Included with Premium");
    expect(toolBadges("solving-videos", "expired").map((b) => b.label)).toContain("Premium plan");
    expect(toolBadges("topic-questions", "free").map((b) => b.label)).toEqual(["Pro plan"]);
    expect(toolBadges("study-assistant", "free").map((b) => b.label)).toEqual(["Student Plan"]);
    expect(toolBadges("past-papers", "free").map((b) => b.label)).toEqual(["Free"]);
    expect(toolBadges("mcq-solver", "active").map((b) => b.label)).toEqual(["Free"]);
    expect(toolBadges("mock-exams", "free").map((b) => b.label)).toContain("Free or plan not decided");
    expect(toolBadges("study-packs", "active").map((b) => b.label)).toContain("Sold separately");
    // Students see only labels that change what they can open (owner, 10 Dec 2026): no "Free",
    // no "proposed", no "not decided"; plan and planned labels stay.
    const shown = (id: Parameters<typeof toolBadges>[0], state: Parameters<typeof toolBadges>[1]) => studentBadges(toolBadges(id, state)).map((b) => b.label);
    expect(shown("past-papers", "free")).toEqual([]);
    expect(shown("flashcards", "free")).toEqual([]);
    expect(shown("mock-exams", "active")).toEqual([]);
    expect(shown("solving-videos", "free")).toEqual(["Premium plan"]);
    expect(shown("solving-videos", "active")).toEqual(["Included with Premium"]);
    expect(shown("study-packs", "free")).toEqual(["Sold separately"]);
    for (const [id] of Object.entries(FEATURE_RULES)) {
      for (const state of ["free", "active", "expiring", "expired"] as const) {
        for (const label of shown(id as Parameters<typeof toolBadges>[0], state)) expect(label, id).not.toMatch(/Free|proposed|not decided/);
      }
    }
    expect(OWNERSHIP_RULES).toEqual({
      proIncludesPacks: false,
      proIncludesCourses: "undecided",
      expiryKeepsPurchases: true,
      expiryKeepsHistory: true,
      expiryKeepsFreeResources: true,
      autoRenew: false,
    });
    // Owner direction (9 Dec 2026, Phase 1B.2) is recorded as such; everything else stays proposed or undecided.
    for (const id of ["mcq-solver", "solving-videos", "revision-videos", "crash-courses", "study-assistant", "topic-questions"] as const) {
      expect(TOOL_RULES[id].basis, id).toBe("owner");
    }
    for (const id of ["topical-papers", "study-packs"] as const) expect(FEATURE_RULES[id].basis, id).toBe("owner");
    expect(TOOL_RULES["mcq-solver"].tier).toBe("free");
    expect(FEATURE_RULES["topical-papers"].tier).toBe("free");
    expect(TOOL_RULES["topic-questions"].tier).toBe("pro");
    expect(FEATURE_RULES["study-packs"].tier).toBe("separate");
  });

  it("parses stored profiles and fixtures defensively", () => {
    expect(parseProfiles("not json")).toEqual([]);
    expect(parseProfiles(JSON.stringify({ email: "a@example.com" }))).toEqual([]);
    const many = Array.from({ length: 20 }, (_, i) => ({ email: `s${i}@example.com`, onboarding: "done", board: "caie", qualification: "igcse", subjects: [] }));
    expect(parseProfiles(JSON.stringify(many))).toHaveLength(8);
    const [cleaned] = parseProfiles(
      JSON.stringify([{ email: "a@example.com", onboarding: "skipped", board: "nope", qualification: "igcse", subjects: ["caie/igcse/mathematics-0580", "x/y/z", 4] }]),
    );
    expect(cleaned).toEqual({ email: "a@example.com", onboarding: "skipped", board: null, qualification: null, subjects: ["caie/igcse/mathematics-0580"] });
    expect(profileFor(SAMPLE_STUDENT.email, [])).toBe(SAMPLE_PROFILE);
    expect(profileFor(NEW_STUDENT.email, [])).toBeNull();
    expect(parseFixtures(JSON.stringify({ access: "lifetime", activity: "sample", sections: "error" }))).toEqual({ activity: "sample", sections: "error" });
  });
});

/* ---------- Session gate, onboarding and sign-in ---------- */

describe("portal entry", () => {
  it("sends a signed-out visitor to sign in and back to the page they asked for", async () => {
    renderPortal(<p>library</p>, "/learn/library");
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith(routes.signIn("/learn/library")));
    expect(screen.queryByText("library")).toBeNull();
    expect(screen.getByRole("link", { name: /sign in/i })).toHaveAttribute("href", "/sign-in?next=%2Flearn%2Flibrary");
    // The shell itself stays on screen.
    expect(screen.getByRole("navigation", { name: "Learner navigation" })).toBeInTheDocument();
  });

  it("sends a signed-in student without study preferences to the welcome steps once", async () => {
    signIn(NEW_STUDENT);
    renderPortal(<p>home</p>, "/learn");
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/learn/welcome"));
    nav.replace.mockClear();
    setProfiles([{ email: NEW_STUDENT.email, onboarding: "skipped", board: null, qualification: null, subjects: [] }]);
    renderPortal(<p>home after skipping</p>, "/learn");
    expect(await screen.findByText("home after skipping")).toBeInTheDocument();
    expect(nav.replace).not.toHaveBeenCalled();
  });

  it("opens the learner area after sign-in when nothing else was asked for", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    window.history.replaceState(null, "", "/sign-in");
    render(
      <AppProviders>
        <SignInFlow />
      </AppProviders>,
    );
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "student@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "anything-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await act(async () => {
      vi.advanceTimersByTime(AUTH_PENDING_MS);
    });
    expect(nav.push).toHaveBeenCalledWith("/learn");
  });

  it("prefills the board chosen on the public site, asks nothing personal and can be skipped", async () => {
    window.localStorage.setItem(BOARD_STORAGE_KEY, "edexcel");
    signIn(NEW_STUDENT);
    render(
      <AppProviders>
        <Onboarding />
      </AppProviders>,
    );
    expect(await screen.findByRole("heading", { level: 1, name: /Which (qualification|.*)\?/ })).toBeInTheDocument();
    expect(screen.getByText(/Step 2 of 3/)).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(document.body.textContent).not.toMatch(/school|phone|date of birth/i);
    fireEvent.click(screen.getByRole("button", { name: "Skip for now" }));
    expect(nav.push).toHaveBeenCalledWith("/learn");
    const [saved] = parseProfiles(window.sessionStorage.getItem(LEARNER_PROFILES_KEY) ?? "");
    expect(saved).toMatchObject({ email: NEW_STUDENT.email, onboarding: "skipped", board: "edexcel" });
  });

  it("returns to a safe destination after the welcome steps and ignores unsafe ones", async () => {
    signIn(NEW_STUDENT);
    for (const [next, expected] of [
      ["/boards/caie/igcse/mathematics-0580/past-papers", "/boards/caie/igcse/mathematics-0580/past-papers"],
      ["//evil.example", "/learn"],
      ["https://evil.example/learn", "/learn"],
      ["/learn/welcome?step=board", "/learn"],
      ["/sign-in", "/learn"],
    ] as const) {
      nav.push.mockClear();
      nav.search = new URLSearchParams({ next });
      const { unmount } = render(
        <AppProviders>
          <Onboarding />
        </AppProviders>,
      );
      fireEvent.click(await screen.findByRole("button", { name: "Skip for now" }));
      expect(nav.push, next).toHaveBeenCalledWith(expected);
      unmount();
    }
  });
});

/* ---------- Home, Pro states and My Library ---------- */

describe("learner Home", () => {
  it("shows three sections at most: one resume list, the subjects and today's plan", async () => {
    signIn();
    renderPortal(<HomeDashboard />);
    expect(await screen.findByRole("heading", { level: 1, name: "Welcome back, Sample" })).toBeInTheDocument();
    const main = screen.getByRole("main");
    expect(within(main).getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["Continue studying", "My subjects", "Today’s plan"]);
    // One resume list: the main card, then a few rows; sample items are labelled.
    const cont = screen.getByRole("region", { name: "Continue studying" });
    expect(within(cont).getByRole("link", { name: new RegExp(`^Resume ${SAMPLE_CONTINUE[0]!.title.replace(/[()]/g, "\\$&")}`) })).toHaveAttribute("href", SAMPLE_CONTINUE[0]!.href);
    expect(within(cont).getByRole("link", { name: /Paper 2 \(Multiple Choice/ })).toHaveAttribute("href", "/mcq/caie/igcse/biology-0610/2025-mj-22");
    expect(within(cont).getAllByText("Sample")).toHaveLength(SAMPLE_CONTINUE.length);
    expect(within(cont).getByRole("link", { name: "Study history" })).toHaveAttribute("href", "/learn/library?section=history");
    // The board the student is browsing is in the sidebar; resume lines don't repeat it.
    expect(cont.textContent).not.toMatch(/CAIE · IGCSE/);
    // Subject tiles: one link each, plus Add or manage.
    const subjects = screen.getByRole("region", { name: "My subjects" });
    const tiles = within(subjects).getAllByRole("link").filter((link) => link.getAttribute("href")!.startsWith("/learn/subjects/"));
    expect(tiles).toHaveLength(SAMPLE_STUDENT_SUBJECTS.length);
    expect(within(subjects).getByRole("link", { name: "Add or manage" })).toHaveAttribute("href", "/learn/subjects");
    // What moved to its own page is not repeated here.
    for (const gone of ["Recently opened", "Study tools", "From your library", "PapaCambridge Pro", "Topics to focus on", "Unfinished multiple-choice"]) {
      expect(screen.queryByRole("region", { name: gone })).toBeNull();
    }
    expect(within(main).queryByText(/Cambridge International \(CAIE\)/)).toBeNull();
    expect(document.querySelector(".lnotice")).toBeNull();
    expect(document.body.textContent).not.toMatch(MONEY);
  });

  it("puts a running exam timer first, then work waiting for the student, then the newest", () => {
    const base = { kind: "mcq" as const, label: "MCQ practice", title: "t", subjectKey: "caie/igcse/physics-0625", detail: "", progress: null };
    const items: ResumeItem[] = [
      { ...base, id: "old", href: "/a", updatedAt: 1, urgency: 0 },
      { ...base, id: "sample", href: "/s", updatedAt: 99, urgency: 2, sample: true },
      { ...base, id: "new", href: "/b", updatedAt: 5, urgency: 0 },
      { ...base, id: "mark", href: "/c", updatedAt: 2, urgency: 1 },
      { ...base, id: "timer", href: "/d", updatedAt: 0, urgency: 2 },
      { ...base, id: "dupe", href: "/b#q2", updatedAt: 4, urgency: 0 },
    ];
    expect(orderResume(items).map((item) => item.id)).toEqual(["timer", "mark", "new", "old", "sample"]);
  });

  it("lets a new student choose a board, then a first subject, without empty sections", async () => {
    signIn(NEW_STUDENT);
    setProfiles([{ email: NEW_STUDENT.email, onboarding: "skipped", board: null, qualification: null, subjects: [] }]);
    const first = renderPortal(<HomeDashboard />);
    expect(await screen.findByRole("heading", { level: 1, name: "Welcome, New" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Choose your exam board" })).toBeInTheDocument();
    expect(screen.queryByText("Sample")).toBeNull();
    for (const gone of ["Continue studying", "My subjects", "Today’s plan"]) expect(screen.queryByRole("region", { name: gone })).toBeNull();
    first.unmount();

    setProfiles([{ email: NEW_STUDENT.email, onboarding: "skipped", board: "caie", qualification: "igcse", subjects: [] }]);
    renderPortal(<HomeDashboard />);
    const choose = await screen.findByRole("region", { name: "Choose your first subject" });
    const subject = getSubjects("caie", "igcse")[0]!;
    fireEvent.click(within(choose).getByRole("button", { name: new RegExp(`Add ${subject.name} to My subjects`) }));
    const mine = await screen.findByRole("region", { name: "My subjects" });
    expect(within(mine).getByRole("link", { name: new RegExp(subject.name) })).toHaveAttribute("href", `/learn/subjects/caie/igcse/${subject.slug}`);
    expect(screen.getByRole("region", { name: "Today’s plan" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Continue studying" })).toBeNull();
  });

  it("shows a Pro notice only when the pass is ending or has ended, with fixed sample dates and no renewal", async () => {
    signIn();
    setFixtures({ access: "active" });
    const active = renderPortal(<HomeDashboard />);
    await screen.findByRole("heading", { level: 1, name: "Welcome back, Sample" });
    expect(document.querySelector(".lnotice")).toBeNull();
    const pro = within(screen.getByRole("complementary", { name: "Sidebar" })).getByRole("link", { name: /^Student Plan/ });
    expect(pro).toHaveAttribute("href", "/learn/pro");
    expect(pro).toHaveAccessibleName(/^Student Plan, Sample pass · until/);
    active.unmount();

    setFixtures({ access: "expiring" });
    const expiring = renderPortal(<HomeDashboard />);
    const ending = (await screen.findByText("Your Student Plan (November 2026 session) ends on 14 December 2026")).closest(".lnotice")!;
    expect(ending.textContent).toMatch(/7 days left, that day included\)\. It won.t renew automatically/);
    expect(within(ending as HTMLElement).getByRole("link", { name: "See Student Plans" })).toHaveAttribute("href", "/pricing");
    expiring.unmount();

    setFixtures({ access: "expired" });
    renderPortal(<HomeDashboard />);
    const notice = (await screen.findByText("Your Student Plan (June 2026 session) ended on 30 June 2026.")).closest(".lnotice")!;
    expect(notice.textContent).toMatch(/You.re on Free again and nothing was charged/);
    expect(notice.textContent).toMatch(/Your subjects, study history, free resources and purchases are all still here/);
    expect(within(notice as HTMLElement).getByRole("link", { name: "See Student Plans" })).toHaveAttribute("href", "/pricing");
    expect(document.body.textContent).not.toMatch(MONEY);
  });

  it("lists the student's subjects in the Past papers, MCQ and resources hubs, other boards apart", async () => {
    signIn();
    setProfiles([{ ...SAMPLE_PROFILE, subjects: [...SAMPLE_PROFILE.subjects, "edexcel/gcse/chemistry-1ch0"] }]);
    const papers = renderPortal(<PapersHub paperQualifications={["caie/igcse"]} />, "/learn/papers");
    const current = await screen.findByRole("region", { name: "CAIE · IGCSE" });
    // Signed-in students stay in the learner area (owner decision Q2-A, 1B.11E).
    expect(within(current).getByRole("link", { name: /Physics 0625/ })).toHaveAttribute("href", "/learn/subjects/caie/igcse/physics-0625/papers");
    const others = screen.getByRole("region", { name: "Other boards" });
    expect(within(others).getByText(/Chemistry/)).toBeInTheDocument();
    expect(within(others).queryByRole("link")).toBeNull();
    papers.unmount();

    const mcq = renderPortal(<McqHub mcqSubjects={["caie/igcse/physics-0625"]} />, "/learn/mcq");
    const mcqCurrent = await screen.findByRole("region", { name: "CAIE · IGCSE" });
    expect(within(mcqCurrent).getByRole("link", { name: /Physics 0625/ })).toHaveAttribute("href", "/learn/subjects/caie/igcse/physics-0625/mcq");
    expect(within(mcqCurrent).getAllByText("No papers to solve online yet").length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: /^Mistakes/ })).toHaveAttribute("href", "/learn/progress?view=mistakes");
    mcq.unmount();

    renderPortal(<ResourcesHub />, "/learn/resources");
    // Free resources open the student's own level, as Past papers does.
    expect(await screen.findByRole("link", { name: /Revision notes/ })).toHaveAttribute("href", "/boards/caie/igcse/revision-notes");
    expect(screen.getByRole("link", { name: /Topical past papers/ })).toHaveAttribute("href", "/boards/caie/igcse/topical-papers");
    expect(screen.getByRole("link", { name: /Syllabuses/ })).toHaveAttribute("href", "/boards/caie/igcse/syllabuses");
    expect(screen.getByRole("link", { name: /What you bought/ })).toHaveAttribute("href", "/learn/library?section=products");
    expect(document.body.textContent).not.toMatch(MONEY);
  });

  it("keeps separately bought items in My Library after Pro ends", async () => {
    signIn();
    setFixtures({ access: "expired" });
    const catalog = buildLibraryCatalog();
    nav.search = new URLSearchParams("section=products");
    const products = renderPortal(<MyLibrary catalog={catalog} />, "/learn/library");
    expect(await screen.findByText(/everything you bought separately is still here/)).toBeInTheDocument();
    for (const owned of OWNED_PRODUCTS) expect(screen.getByRole("heading", { level: 3, name: owned.title })).toBeInTheDocument();
    products.unmount();
    nav.search = new URLSearchParams("section=courses");
    renderPortal(<MyLibrary catalog={catalog} />, "/learn/library");
    for (const owned of OWNED_COURSES) expect(await screen.findByRole("heading", { level: 3, name: owned.title })).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(MONEY);
  });

  it("explains on the Pro page that Pro is an exam-session pass and excludes separately sold products", async () => {
    signIn();
    renderPortal(<LearnerProPage />, "/learn/pro");
    expect(await screen.findByRole("heading", { level: 1, name: "Student Plan" })).toBeInTheDocument();
    expect(document.body.textContent).toMatch(/A one-time payment with a last day of access; it never renews/);
    expect(document.body.textContent).toMatch(/how that becomes Basic, Pro or Premium is not decided/);
    expect(document.body.textContent).toMatch(/The sample pass doesn.t include study packs, including topical study packs/);
    expect(document.body.textContent).toMatch(/Whether a Student Plan includes any separately sold pack or course is not decided/);
    expect(screen.getByRole("link", { name: "Compare the Student Plans" })).toHaveAttribute("href", "/pricing#compare");
    const covers = screen.getByRole("region", { name: "What the sample pass includes" });
    for (const title of ["Past-paper solving videos", "Notes and crash courses", "AI study tools", "Topical past-paper questions"]) {
      expect(covers).toHaveTextContent(title);
    }
    expect(screen.getByRole("link", { name: "Choose your exam session" })).toHaveAttribute("href", "/pro?from=%2Flearn%2Fpro#plans");
    expect(screen.getByRole("link", { name: "Keep studying" })).toHaveAttribute("href", "/learn");
    expect(document.body.textContent).not.toMatch(MONEY);
  });
});

/* ---------- Build hygiene ---------- */

describe("My subjects", () => {
  it("lists subjects by name, names the board only for other boards, and removes with one button", async () => {
    signIn(NEW_STUDENT);
    setProfiles([{ email: NEW_STUDENT.email, onboarding: "done", board: "caie", qualification: "igcse", subjects: ["caie/igcse/physics-0625", "edexcel/international-gcse/biology-4bi1"] }]);
    renderPortal(<SubjectsPage />, "/learn/subjects");
    expect(await screen.findByRole("heading", { level: 1, name: "My subjects" })).toBeInTheDocument();
    const mine = screen.getByRole("region", { name: "Your subjects (2)" });
    const rows = within(mine).getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    // The current board is in the sidebar, so its rows don't repeat it; another board's row names it.
    expect(rows[0]!.textContent).not.toMatch(/CAIE/);
    expect(within(rows[0]!).getByRole("link", { name: "Physics 0625" })).toHaveAttribute("href", "/learn/subjects/caie/igcse/physics-0625");
    expect(within(mine).getByText("Other boards and qualifications")).toBeInTheDocument();
    expect(rows[1]!.textContent).toMatch(/Edexcel/);
    // The title is the only link: no separate Open button, and no context button in the header.
    expect(within(mine).queryByRole("link", { name: /^Open/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /change exam board and qualification/ })).toBeNull();
    expect(document.querySelector(".lpage")?.textContent).not.toMatch(/Phase 1B/);
    fireEvent.click(within(rows[0]!).getByRole("button", { name: "Remove Physics 0625 from my subjects" }));
    expect(await screen.findByRole("region", { name: "Your subjects (1)" })).toBeInTheDocument();
    expect(screen.getByText("Removed Physics 0625.")).toBeInTheDocument();
  });
});

describe("learner portal hygiene", () => {
  it("keeps reviewer controls behind a literal development guard and the stylesheet on tokens", () => {
    const shell = read("components/learner/learner-shell.tsx");
    expect(shell).toMatch(/process\.env\.PC_FIXTURES === "1"\s*\?\s*dynamic\(\(\) => import\("\.\/prototype-states"\)/);
    expect(shell).toMatch(/\{process\.env\.PC_FIXTURES === "1" && PrototypeStates \? <PrototypeStates \/> : null\}/);
    const css = read("app/learn/learn.css");
    expect(css.startsWith("/*")).toBe(true);
    expect(css).toContain("@layer theme, base, components, utilities;");
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(css).not.toMatch(/backdrop-filter|linear-gradient|radial-gradient/);
    // No reference-brand names in the portal's source.
    const sources = [
      "components/learner/learner-shell.tsx",
      "components/learner/sidebar.tsx",
      "components/learner/home-dashboard.tsx",
      "components/learner/parts.tsx",
      "app/learn/learn.css",
    ].map(read);
    for (const source of sources) expect(source).not.toMatch(/tickring|vonka|papafy|save my exams/i);
  });

  it("keeps Home's first screen to the greeting and Continue studying (spacing only, 12 Dec 2026)", () => {
    const css = read("app/learn/learn.css");
    // Wide content: Continue studying has the top row to itself; the plan sits beside My subjects below it.
    expect(css).toContain('grid-template-areas: "cont cont" "subj plan";');
    expect(css).not.toContain('"cont plan"');
    // A larger gap after Continue studying than between the later sections, scaled to the screen
    // height but capped (no full-screen spacer), and only when Continue studying is shown.
    const spacing = Array.from(css.matchAll(/--lhome-lead: clamp\((\d+)px, \d+svh, (\d+)px\); --lhome-gap: (\d+)px;/g));
    expect(spacing).toHaveLength(2); // wide screens and phones
    for (const [, min, max, gap] of spacing) {
      expect(Number(min)).toBeGreaterThan(Number(gap));
      expect(Number(max)).toBeLessThanOrEqual(120);
    }
    expect(css).toContain(".lhome__cont { grid-area: cont; min-width: 0; margin-bottom: calc(var(--lhome-lead) - var(--lhome-gap)); }");
    expect(css).toContain(".lhome__cont:empty { display: none; }");
  });
});
