import { SignInFlow } from "@/components/auth/sign-in-flow";
import { AUTH_PENDING_MS } from "@/lib/demo-auth";
import { LearnerProPage } from "@/components/learner/account-pages";
import LearnerHomePage from "@/app/learn/(shell)/page";
import { LearnerShell } from "@/components/learner/learner-shell";
import { McqHub, PapersHub, ResourcesHub } from "@/components/learner/hubs";
import { orderResume, type ResumeItem } from "@/components/learner/home-resume";
import { activeNavId, LEARNER_NAV_ITEMS, learnerCrumbs, SUBJECT_DESTINATIONS } from "@/components/learner/nav-config";
import { PROFILE_GROUPS } from "@/components/header/profile-menu";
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
import { topicNote } from "@/data/topic-notes";
import { getTopic, getTopics, hasTopicalPapers } from "@/data/topics";
import { DEMO_ACCOUNT_KEY, SAMPLE_STUDENT } from "@/lib/demo-state";
import * as learnerPaths from "@/lib/learner-paths";
import { isLearnerPath, isLearnerShellPath } from "@/lib/learner-paths";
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
/** The learner layout as the root layout renders it: the site's <main>, then the learner shell. */
function renderPortal(page: ReactNode, pathname = "/learn") {
  nav.pathname = pathname;
  return render(
    <AppProviders>
      <main id="main-content">
        <LearnerShell>{page}</LearnerShell>
      </main>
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
    } else if (kind === "revision-notes") {
      // No standalone Revision Notes section (owner brief, 14 Dec 2026): only a written topic note has a page.
      expect(item, href).toBeDefined();
      expect(topicNote(subject!.subject, item!), href).not.toBeNull();
    } else {
      expect(hasTopicalPapers(subject!.subject), href).toBe(true);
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
  it("maps every portal path to one item and reaches the account pages from the header's profile menu", () => {
    expect(activeNavId("/learn")).toBe("home");
    expect(activeNavId("/learn/subjects/caie/igcse/mathematics-0580")).toBe("subjects");
    expect(activeNavId("/learn/papers")).toBe("papers");
    expect(activeNavId("/learn/mcq")).toBe("mcq");
    expect(activeNavId("/learn/flashcards")).toBe("flashcards");
    expect(activeNavId("/learn/subjects/caie/igcse/physics-0625/flashcards")).toBe("subjects");
    expect(activeNavId("/learn/resources")).toBe("resources");
    expect(activeNavId("/learn/library")).toBe("library");
    expect(activeNavId("/learn/settings/orders/so-1048/receipt")).toBe("settings");
    expect(activeNavId("/learn/pro")).toBe("pro");
    expect(activeNavId("/boards")).toBeNull();
    for (const item of LEARNER_NAV_ITEMS) expect(item.href.startsWith("/learn")).toBe(true);
    expect(LEARNER_NAV_ITEMS.filter((item) => item.planned).map((item) => item.id)).toEqual([]);
    // The approved structure (1B.11A): Study, Plan and track, Personal; with Flashcards, which the
    // owner's brief of 17 Dec 2026 makes reachable from the header and the dashboard navigation.
    expect(LEARNER_NAV_ITEMS.map((item) => item.label)).toEqual([
      "Home",
      "My subjects",
      "Past papers",
      "MCQ practice",
      "Flashcards",
      "Courses and resources",
      "Study planner",
      "My progress",
      "My Library",
      "Student Plan",
      "Settings",
    ]);
    // No sidebar or bottom bar (owner brief, 14 Dec 2026): the header's profile menu opens the
    // dashboard and account pages, and the header's menus the papers, MCQ and resources.
    const profile = PROFILE_GROUPS.flat();
    expect(new Set(profile.map((link) => link.href)).size).toBe(profile.length);
    for (const id of ["home", "subjects", "flashcards", "library", "planner", "progress", "settings"] as const) {
      expect(profile.some((link) => link.href === LEARNER_NAV_ITEMS.find((item) => item.id === id)!.href), id).toBe(true);
    }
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
    // Flashcards' own page (17 Dec 2026) lists every subject's decks; studying stays in the subject.
    for (const id of ["revision-notes", "mock-exams", "solving-videos"]) expect(LEARNER_NAV_ITEMS.some((item) => (item.id as string) === id)).toBe(false);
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

  it("shows the learner pages under the site header with a linked trail, and no sidebar or bottom bar", async () => {
    signIn();
    const shell = renderPortal(<p>Page</p>, "/learn/subjects/caie/igcse/physics-0625");
    const trail = await screen.findByRole("navigation", { name: "Breadcrumb" });
    expect(within(trail).getByRole("link", { name: "Dashboard" })).toHaveAttribute("href", "/learn");
    expect(within(trail).getByRole("link", { name: "My subjects" })).toHaveAttribute("href", "/learn/subjects");
    expect(within(trail).getByText("Physics 0625")).toHaveAttribute("aria-current", "page");
    expect(screen.queryByRole("complementary", { name: "Sidebar" })).toBeNull();
    expect(screen.queryByRole("button", { name: "More" })).toBeNull();
    expect(shell.container.querySelector(".lsb, .lbb, .ltb:not(.lsite__crumbs)")).toBeNull();
    shell.unmount();
    // Dashboard home has no trail of one item.
    renderPortal(<p>Home</p>, "/learn");
    expect(screen.queryByRole("navigation", { name: "Breadcrumb" })).toBeNull();
  });

  it("keeps the public header and footer on the learner pages, with one <main>", () => {
    expect(isLearnerPath("/learn")).toBe(true);
    expect(isLearnerPath("/learning")).toBe(false);
    expect(isLearnerShellPath("/learn/welcome")).toBe(false);
    for (const path of ["/learn", "/learn/library", "/learn/welcome", "/learn/subjects/caie/igcse/physics-0625"]) {
      nav.pathname = path;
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
      expect(screen.getByText("public header"), path).toBeInTheDocument();
      expect(container.querySelectorAll("main#main-content"), path).toHaveLength(1);
      unmount();
    }
  });

  it("has no sidebar state: no rail, no boot script, no stored preference", () => {
    expect(Object.keys(learnerPaths)).not.toEqual(expect.arrayContaining(["SIDEBAR_BOOT_SCRIPT"]));
    expect(Object.keys(learnerPaths).some((key) => /SIDEBAR|RAIL|Fold/i.test(key))).toBe(false);
    expect(read("app/layout.tsx")).not.toMatch(/SIDEBAR|sidebar/);
    const topic = renderPortal(<p>topic</p>, "/learn/subjects/caie/igcse/physics-0625/topics/motion");
    expect(topic.container.querySelector("[data-fold]")).toBeNull();
    expect(screen.queryByRole("button", { name: /(Expand|Collapse) sidebar/ })).toBeNull();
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
    // Which of Go, Plus, Pro and Ultra include a tool is not confirmed (owner brief, 14 Dec 2026), so
    // locks name "Student Plan" and never a plan that may not include it.
    expect(toolBadges("solving-videos", "free").map((b) => b.label)).toEqual(["Student Plan"]);
    expect(toolBadges("solving-videos", "active").map((b) => b.label)).toContain("Included with your plan");
    expect(toolBadges("solving-videos", "expiring").map((b) => b.label)).toContain("Included with your plan");
    expect(toolBadges("solving-videos", "expired").map((b) => b.label)).toContain("Student Plan");
    expect(toolBadges("topic-questions", "free").map((b) => b.label)).toEqual(["Student Plan"]);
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
    expect(shown("solving-videos", "free")).toEqual(["Student Plan"]);
    expect(shown("solving-videos", "active")).toEqual(["Included with your plan"]);
    for (const id of Object.keys(FEATURE_RULES)) {
      for (const label of shown(id as Parameters<typeof toolBadges>[0], "free")) expect(label, id).not.toMatch(/Basic|Premium|\bPro plan|Go plan|Plus plan|Ultra plan/);
    }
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
    // No learner navigation of its own: the site header (rendered by the root layout) stays.
    expect(screen.queryByRole("navigation", { name: "Learner navigation" })).toBeNull();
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
  /** The titles of Home's sections, in page order. */
  const sectionTitles = () => within(screen.getByRole("main")).getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
  /**
   * My products once its lazy module has loaded: the loading placeholder has the same name, so finding
   * the region alone can return the placeholder when the full suite runs slowly.
   */
  const loadedProducts = () =>
    waitFor(
      () => {
        const region = screen.getByRole("region", { name: "My products" });
        expect(region.querySelector("#home-products-loading")).toBeNull();
        return region;
      },
      { timeout: 5000 },
    );

  it("lays out a returning student's Home as card sections: continue, subjects beside the plan, then products", async () => {
    signIn();
    renderPortal(<LearnerHomePage />);
    expect(await screen.findByRole("heading", { level: 1, name: "Welcome back, Sample" })).toBeInTheDocument();
    // The study context, once, under the greeting (the header picker holds the board).
    expect(screen.getByText("CAIE · IGCSE", { selector: ".lhead__lede" })).toBeInTheDocument();
    await loadedProducts();
    expect(sectionTitles()).toEqual(["Continue studying", "My subjects", "Today’s plan", "My products"]);

    // Continue studying: up to four cards, the most relevant first with the one primary button.
    const cont = screen.getByRole("region", { name: "Continue studying" });
    const cards = within(cont).getAllByRole("listitem");
    expect(cards).toHaveLength(Math.min(4, SAMPLE_CONTINUE.length));
    expect(within(cards[0]!).getByRole("link", { name: new RegExp(`^Resume ${SAMPLE_CONTINUE[0]!.title.replace(/[()]/g, "\\$&")}`) })).toHaveAttribute("href", SAMPLE_CONTINUE[0]!.href);
    expect(within(cont).getByRole("link", { name: /Paper 2 \(Multiple Choice/ })).toHaveAttribute("href", "/mcq/caie/igcse/biology-0610/2025-mj-22");
    expect(cont.querySelectorAll(".btn--primary")).toHaveLength(1);
    expect(cards.map((card) => within(card).getByRole("heading", { level: 3 }).textContent)).toEqual(SAMPLE_CONTINUE.slice(0, 4).map((item) => item.title));
    expect(within(cont).getAllByText("Sample")).toHaveLength(cards.length);
    expect(within(cont).getByRole("link", { name: "Study history" })).toHaveAttribute("href", "/learn/library?section=history");
    expect(cont.textContent).not.toMatch(/CAIE · IGCSE/);

    // My subjects: a card per subject (Open subject covers it), its sample purchases counted, then Add a subject.
    const subjects = screen.getByRole("region", { name: "My subjects" });
    for (const key of SAMPLE_STUDENT_SUBJECTS) {
      const subject = resolveSubject(key)!;
      const open = within(subjects).getByRole("link", { name: `Open subject: ${subject.subject.name} ${subject.subject.code}` });
      expect(open).toHaveAttribute("href", learnerSubjectHref(key));
      const card = open.closest("li")!;
      expect(within(card).getByRole("heading", { level: 3, name: subject.subject.name })).toBeInTheDocument();
      expect(card.textContent).toContain(subject.qualification.name);
      const bought = OPEN_OWNED.filter((item) => item.subjectKey === key).length;
      if (bought) expect(within(card).getByText(`${bought} bought · sample`)).toBeInTheDocument();
      else expect(card.textContent).not.toMatch(/bought/);
    }
    expect(within(subjects).getByRole("link", { name: "Add a subject" })).toHaveAttribute("href", "/learn/subjects");
    expect(within(subjects).getByRole("link", { name: "Manage" })).toHaveAttribute("href", "/learn/subjects");
    // Today's plan sits beside the subjects, in the same row.
    expect(screen.getByRole("region", { name: "Today’s plan" }).closest(".lhome__row")).toBe(subjects.closest(".lhome__row"));

    // My products: My Library's own pack cards for what opens today on this board, the level first.
    const products = screen.getByRole("region", { name: "My products" });
    const expected = OWNED_PRODUCTS.filter((item) => item.status === "available" && item.open && item.subjectKey.startsWith("caie/"))
      .sort((a, b) => Number(b.subjectKey.startsWith("caie/igcse/")) - Number(a.subjectKey.startsWith("caie/igcse/")))
      .slice(0, 4);
    expect(within(products).getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(expected.map((item) => item.title));
    for (const item of expected) expect(within(products).getByRole("link", { name: item.open!.label, description: item.title })).toHaveAttribute("href", item.open!.href);
    expect(products.querySelectorAll(".mlib-card .pcov")).toHaveLength(expected.length);
    expect(within(products).getByText("Sample")).toBeInTheDocument();
    expect(within(products).getAllByText("Bought · sample")).toHaveLength(expected.length);
    // Compact: no terms, dates or Download on Home; ended, withdrawn and other boards' purchases stay in My Library.
    expect(within(products).queryByRole("button", { name: /Download/ })).toBeNull();
    expect(products.textContent).not.toMatch(/Bought\s*\d|Sample terms/);
    for (const gone of OWNED_PRODUCTS.filter((item) => !expected.includes(item))) expect(products.textContent).not.toContain(gone.title);
    expect(within(products).getByRole("link", { name: `All ${OWNED_PRODUCTS.length} in My Library` })).toHaveAttribute("href", "/learn/library?section=products");

    // What moved to its own page is not repeated here.
    for (const gone of ["Start studying", "Recently opened", "Study tools", "From your library", "PapaCambridge Pro", "Topics to focus on", "Unfinished multiple-choice"]) {
      expect(screen.queryByRole("region", { name: gone })).toBeNull();
    }
    expect(within(screen.getByRole("main")).queryByText(/Cambridge International \(CAIE\)/)).toBeNull();
    expect(document.querySelector(".lnotice")).toBeNull();
    expect(document.body.textContent).not.toMatch(MONEY);
  });

  it("follows the header's board: another board's subjects say so, and only that board's products show", async () => {
    signIn();
    window.localStorage.setItem(BOARD_STORAGE_KEY, "ib");
    renderPortal(<LearnerHomePage />);
    const products = await loadedProducts();
    const ib = OWNED_PRODUCTS.filter((item) => item.subjectKey.startsWith("ib/") && item.status === "available");
    expect(within(products).getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(ib.map((item) => item.title));
    // The student's CAIE subjects stay, each naming its board and level, since the header's board is IB now.
    const subjects = screen.getByRole("region", { name: "My subjects" });
    for (const key of SAMPLE_STUDENT_SUBJECTS) {
      const card = within(subjects).getByRole("heading", { level: 3, name: resolveSubject(key)!.subject.name }).closest("li")!;
      expect(card.textContent).toContain("CAIE · IGCSE");
    }
    expect(screen.queryByText("CAIE · IGCSE", { selector: ".lhead__lede" })).toBeNull();
  });

  it("gives a student with subjects but no activity a way to start, and invents nothing", async () => {
    signIn(NEW_STUDENT);
    setProfiles([{ email: NEW_STUDENT.email, onboarding: "done", board: "caie", qualification: "igcse", subjects: ["caie/igcse/mathematics-0580", "caie/igcse/physics-0625"] }]);
    renderPortal(<LearnerHomePage />);
    expect(await screen.findByRole("heading", { level: 1, name: "Welcome, New" })).toBeInTheDocument();
    expect(sectionTitles()).toEqual(["Start studying", "My subjects", "Today’s plan"]);
    const start = screen.getByRole("region", { name: "Start studying" });
    // Then Flashcards on the student's level (owner brief, 17 Dec 2026).
    expect(within(start).getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      ...["past-papers", "topical-papers", "syllabuses"].map((resource) => `/boards/caie/igcse/${resource}`),
      "/learn/flashcards?board=caie&qualification=igcse",
    ]);
    // No standalone Revision Notes (owner brief, 14 Dec 2026).
    expect(within(start).queryByText(/Revision notes/)).toBeNull();
    const subjects = screen.getByRole("region", { name: "My subjects" });
    expect(within(subjects).getByRole("link", { name: "Open subject: Mathematics 0580" })).toHaveAttribute("href", "/learn/subjects/caie/igcse/mathematics-0580");
    expect(subjects.textContent).not.toMatch(/bought/);
    // No sample resumes, purchases or tags for an ordinary student.
    for (const gone of ["Continue studying", "My products"]) expect(screen.queryByRole("region", { name: gone })).toBeNull();
    expect(screen.queryByText("Sample")).toBeNull();
    expect(document.body.textContent).not.toMatch(MONEY);
  });

  it("keeps a failed section to itself: its own error and Try again, the rest of Home still there", async () => {
    signIn();
    setFixtures({ sections: "error" });
    renderPortal(<LearnerHomePage />);
    expect(await screen.findByRole("heading", { level: 1, name: "Welcome back, Sample" })).toBeInTheDocument();
    const cont = screen.getByRole("region", { name: "Continue studying" });
    expect(within(cont).getByRole("alert")).toHaveTextContent(/Continue studying didn.t load/);
    const products = await loadedProducts();
    expect(within(products).getByRole("alert")).toHaveTextContent(/Your products didn.t load\. The rest of Home still works/);
    expect(within(products).getByRole("button", { name: "Try again" })).toBeInTheDocument();
    // Subjects come from the profile, not a slow source: they stay usable.
    expect(within(screen.getByRole("region", { name: "My subjects" })).getAllByRole("link", { name: /^Open subject/ })).toHaveLength(SAMPLE_STUDENT_SUBJECTS.length);
    fireEvent.click(within(cont).getByRole("button", { name: "Try again" }));
    expect(await within(cont).findAllByRole("link", { name: /^Resume / }, { timeout: 2000 })).toHaveLength(Math.min(4, SAMPLE_CONTINUE.length));
  });

  it("sends a signed-out visitor from Home to sign in, and back to Home", async () => {
    renderPortal(<LearnerHomePage />);
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith(routes.signIn("/learn")));
    expect(screen.queryByRole("heading", { level: 1, name: /Welcome/ })).toBeNull();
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
    const first = renderPortal(<LearnerHomePage />);
    expect(await screen.findByRole("heading", { level: 1, name: "Welcome, New" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Choose your exam board" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Choose an exam board" })).toHaveAttribute("aria-haspopup", "dialog");
    expect(screen.queryByText("Sample")).toBeNull();
    expect(document.querySelector(".lhead__lede")).toBeNull();
    for (const gone of ["Continue studying", "Start studying", "My subjects", "Today’s plan", "My products"]) expect(screen.queryByRole("region", { name: gone })).toBeNull();
    first.unmount();

    setProfiles([{ email: NEW_STUDENT.email, onboarding: "skipped", board: "caie", qualification: "igcse", subjects: [] }]);
    renderPortal(<LearnerHomePage />);
    const choose = await screen.findByRole("region", { name: "Choose your first subject" });
    // Six first choices as cards, each with one Add button; the full list is one link away.
    expect(within(choose).getAllByRole("button", { name: /^Add .+ to My subjects$/ })).toHaveLength(Math.min(6, getSubjects("caie", "igcse").length));
    expect(within(choose).getByRole("link", { name: `All ${getSubjects("caie", "igcse").length} subjects` })).toHaveAttribute("href", "/learn/subjects");
    const subject = getSubjects("caie", "igcse")[0]!;
    // The first two are Accounting 0452 and 0985 (real catalogue, 18 Dec 2026): the first card's button.
    fireEvent.click(within(choose).getAllByRole("button", { name: new RegExp(`Add ${subject.name} to My subjects`) })[0]!);
    const mine = await screen.findByRole("region", { name: "My subjects" });
    expect(within(mine).getByRole("link", { name: new RegExp(`^Open subject: ${subject.name}`) })).toHaveAttribute("href", `/learn/subjects/caie/igcse/${subject.slug}`);
    expect(screen.getByRole("region", { name: "Today’s plan" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Start studying" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Continue studying" })).toBeNull();
  });

  it("shows a Pro notice only when the pass is ending or has ended, with fixed sample dates and no renewal", async () => {
    signIn();
    setFixtures({ access: "active" });
    const active = renderPortal(<LearnerHomePage />);
    await screen.findByRole("heading", { level: 1, name: "Welcome back, Sample" });
    expect(document.querySelector(".lnotice")).toBeNull();
    // The pass is listed on the Student Plan page, reached from the header's profile menu.
    expect(PROFILE_GROUPS.flat().find((link) => link.id === "plan")).toMatchObject({ label: "My Student Plan", href: "/learn/pro" });
    active.unmount();

    setFixtures({ access: "expiring" });
    const expiring = renderPortal(<LearnerHomePage />);
    const ending = (await screen.findByText("Your Student Plan (November 2026 session) ends on 14 December 2026")).closest(".lnotice")!;
    expect(ending.textContent).toMatch(/7 days left, that day included\)\. It won.t renew automatically/);
    expect(within(ending as HTMLElement).getByRole("link", { name: "See Student Plans" })).toHaveAttribute("href", "/pricing#plans");
    expiring.unmount();

    setFixtures({ access: "expired" });
    renderPortal(<LearnerHomePage />);
    const notice = (await screen.findByText("Your Student Plan (June 2026 session) ended on 30 June 2026.")).closest(".lnotice")!;
    expect(notice.textContent).toMatch(/You.re on Free again and nothing was charged/);
    expect(notice.textContent).toMatch(/Your subjects, study history, free resources and purchases are all still here/);
    expect(within(notice as HTMLElement).getByRole("link", { name: "See Student Plans" })).toHaveAttribute("href", "/pricing#plans");
    expect(document.body.textContent).not.toMatch(MONEY);
  });

  it("lists the student's subjects in the Past papers, MCQ and resources hubs, other boards apart", async () => {
    signIn();
    setProfiles([{ ...SAMPLE_PROFILE, subjects: [...SAMPLE_PROFILE.subjects, "edexcel/gcse/chemistry-1ch0"] }]);
    const papers = renderPortal(<PapersHub paperQualifications={["caie/igcse"]} />, "/learn/papers");
    const current = await screen.findByRole("region", { name: "CAIE · IGCSE" });
    // One canonical page for everyone (owner brief, 14 Dec 2026): no learner copy of the listing.
    expect(within(current).getByRole("link", { name: /Physics 0625/ })).toHaveAttribute("href", "/boards/caie/igcse/physics-0625/past-papers");
    const others = screen.getByRole("region", { name: "Other boards" });
    expect(within(others).getByText(/Chemistry/)).toBeInTheDocument();
    expect(within(others).queryByRole("link")).toBeNull();
    papers.unmount();

    const mcq = renderPortal(<McqHub mcqSubjects={["caie/igcse/physics-0625"]} />, "/learn/mcq");
    const mcqCurrent = await screen.findByRole("region", { name: "CAIE · IGCSE" });
    expect(within(mcqCurrent).getByRole("link", { name: /Physics 0625/ })).toHaveAttribute("href", routes.mcqSubject("caie", "igcse", "physics-0625"));
    expect(within(mcqCurrent).getAllByText("No papers to solve online yet").length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: /^Mistakes/ })).toHaveAttribute("href", "/learn/progress?view=mistakes");
    mcq.unmount();

    renderPortal(<ResourcesHub />, "/learn/resources");
    // Free resources open the student's own level, as Past papers does. No standalone Revision Notes.
    expect(await screen.findByRole("link", { name: /Topical past papers/ })).toHaveAttribute("href", "/boards/caie/igcse/topical-papers");
    expect(screen.queryByRole("link", { name: /Revision notes/ })).toBeNull();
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

  it("keeps the sample pass and its records on the Pro page, whose one action is See Student Plans (D1b)", async () => {
    signIn();
    renderPortal(<LearnerProPage />, "/learn/pro");
    expect(await screen.findByRole("heading", { level: 1, name: "Student Plan" })).toBeInTheDocument();
    expect(document.body.textContent).toMatch(/A one-time payment with a last day of access; it never renews/);
    expect(document.body.textContent).toMatch(/Exam-session passes are no longer offered: the Student Plans replace them/);
    expect(document.body.textContent).toMatch(/How a pass from before relates to Go, Plus, Pro or Ultra is not decided/);
    expect(document.body.textContent).not.toMatch(/Basic|Premium/);
    expect(document.body.textContent).toMatch(/The sample pass doesn.t include products sold separately, such as topical past papers/);
    expect(document.body.textContent).toMatch(/Whether a Student Plan includes any separately sold product or course is not decided/);
    expect(screen.getByRole("link", { name: "Compare the Student Plans" })).toHaveAttribute("href", "/pricing#plans");
    const covers = screen.getByRole("region", { name: "What the sample pass includes" });
    for (const title of ["Past-paper solving videos", "Notes and crash courses", "AI study tools", "Topical past-paper questions"]) {
      expect(covers).toHaveTextContent(title);
    }
    expect(screen.getByRole("link", { name: "See Student Plans" })).toHaveAttribute("href", "/pricing#plans");
    // No way to choose or buy a session is left: no session list, dialog or link to the retired /pro.
    expect(screen.queryByRole("region", { name: "Exam sessions" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Choose/ })).toBeNull();
    expect(document.querySelector('a[href="/pro"], a[href^="/pro?"], a[href^="/pro#"]')).toBeNull();
    // The records stay.
    expect(screen.getByRole("region", { name: "Previous passes" })).toBeInTheDocument();
    expect(screen.getByText("What happens when a pass ends")).toBeInTheDocument();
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
      "components/learner/home-dashboard.tsx",
      "components/learner/parts.tsx",
      "app/learn/learn.css",
    ].map(read);
    for (const source of sources) expect(source).not.toMatch(/tickring|vonka|papafy|save my exams/i);
  });

  it("builds Home's layout from the shared spacing tokens and My Library's card classes (redesign, 14 Dec 2026)", () => {
    const css = read("app/learn/learn.css");
    // Top-level sections share the page's section gap; the plan sits beside the subjects on wide content.
    expect(css).toContain(".lhome__body { display: flex; flex-direction: column; gap: var(--space-section); }");
    expect(css).toContain(".lhome__row[data-plan] { grid-template-columns: minmax(0, 1fr) minmax(280px, 340px); gap: var(--space-group); }");
    // The earlier first-screen spacer is gone (no full-screen or screen-height gaps).
    expect(css).not.toMatch(/--lhome-lead|--lhome-gap|\d+svh/);
    // Cards reuse My Library's text classes and pack card rather than a dashboard-only set.
    const home = ["components/learner/home-dashboard.tsx", "components/learner/home-resume.tsx", "components/learner/home-products.tsx"].map(read).join("\n");
    for (const shared of ["mlib-card__title", "mlib-card__meta", "mlib-stretch", "ProductCard", "ldest"]) expect(home).toContain(shared);
    expect(read("app/learn/(shell)/page.tsx")).toContain('import "../library.css";');
  });
});
