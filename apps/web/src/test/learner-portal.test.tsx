import { SignInFlow } from "@/components/auth/sign-in-flow";
import { AUTH_PENDING_MS } from "@/lib/demo-auth";
import { LearnerProPage } from "@/components/learner/account-pages";
import { HomeDashboard } from "@/components/learner/home-dashboard";
import { LearnerShell } from "@/components/learner/learner-shell";
import { activeNavId, LEARNER_NAV_ITEMS, SUBJECT_TOOL_GROUPS } from "@/components/learner/nav-config";
import { Onboarding } from "@/components/learner/onboarding";
import { MyLibrary } from "@/components/my-library/my-library";
import { AppProviders } from "@/components/providers";
import { SiteChrome, SiteMain } from "@/components/site-chrome";
import { BOARD_STORAGE_KEY } from "@/data/boards";
import { getCourse } from "@/data/courses";
import { FEATURE_RULES, OWNERSHIP_RULES, TOOL_RULES, toolBadges } from "@/data/learner-access";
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
import { isLearnerPath, isLearnerShellPath, RAIL_ATTRIBUTE, SIDEBAR_BOOT_SCRIPT, SIDEBAR_KEY } from "@/lib/learner-paths";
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
  it("maps every portal path to one sidebar item and keeps planned items labelled", () => {
    expect(activeNavId("/learn")).toBe("home");
    expect(activeNavId("/learn/subjects/caie/igcse/mathematics-0580")).toBe("subjects");
    expect(activeNavId("/learn/library")).toBe("library");
    expect(activeNavId("/learn/pro")).toBe("pro");
    expect(activeNavId("/boards")).toBeNull();
    for (const item of LEARNER_NAV_ITEMS) expect(item.href.startsWith("/learn")).toBe(true);
    expect(LEARNER_NAV_ITEMS.filter((item) => item.planned).map((item) => item.id)).toEqual(["planner", "progress"]);
    expect(LEARNER_NAV_ITEMS.filter((item) => item.bottomBar).map((item) => item.id)).toEqual(["home", "subjects", "library"]);
    // Study tools live in the subject workspace, never as top-level navigation.
    const tools = SUBJECT_TOOL_GROUPS.flatMap((group) => group.tools.map((tool) => tool.id));
    for (const id of tools) expect(TOOL_RULES[id]).toBeDefined();
    for (const id of ["past-papers", "mcq-solver", "revision-notes", "flashcards", "mock-exams", "solving-videos"] as const) {
      expect(tools).toContain(id);
      expect(LEARNER_NAV_ITEMS.some((item) => (item.id as string) === id)).toBe(false);
    }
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
    expect(toolBadges("solving-videos", "free").map((b) => b.label)).toEqual(["Planned · 1B.6", "Pro"]);
    expect(toolBadges("solving-videos", "active").map((b) => b.label)).toContain("Included with Pro");
    expect(toolBadges("solving-videos", "expiring").map((b) => b.label)).toContain("Included with Pro");
    expect(toolBadges("solving-videos", "expired").map((b) => b.label)).toContain("Pro");
    expect(toolBadges("past-papers", "free").map((b) => b.label)).toEqual(["Free"]);
    expect(toolBadges("mcq-solver", "active").map((b) => b.label)).toEqual(["Free"]);
    expect(toolBadges("mock-exams", "free").map((b) => b.label)).toContain("Free or Pro not decided");
    expect(toolBadges("study-packs", "active").map((b) => b.label)).toContain("Sold separately");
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
  it("shows a returning student's study context, labelled sample activity and planned items honestly", async () => {
    signIn();
    renderPortal(<HomeDashboard />);
    expect(await screen.findByRole("heading", { level: 1, name: "Welcome back, Sample" })).toBeInTheDocument();
    const cont = screen.getByRole("region", { name: "Continue studying" });
    expect(within(cont).getByText("Sample")).toBeInTheDocument();
    expect(within(cont).getByRole("link", { name: /Resume/ })).toHaveAttribute("href", SAMPLE_CONTINUE[0]!.href);
    // The MCQ solver is built (1B.3): the sample MCQ session opens the paper's start page.
    expect(within(cont).getByRole("link", { name: /Paper 2 \(Multiple Choice/ })).toHaveAttribute("href", "/mcq/caie/igcse/biology-0610/2025-mj-22");
    const subjects = screen.getByRole("region", { name: "My subjects" });
    expect(within(subjects).getAllByRole("link", { name: /Open workspace/ })).toHaveLength(3);
    // Recent activity doesn't repeat what "Continue studying" shows.
    const recent = screen.getByRole("region", { name: "Recently opened" });
    for (const item of SAMPLE_CONTINUE) expect(within(recent).queryByText(item.title)).toBeNull();
    // Free account: quiet Pro discovery, no notice, no money.
    expect(screen.getByRole("region", { name: "PapaCambridge Pro" }).textContent).toMatch(/never renews automatically/);
    expect(document.querySelector(".lnotice")).toBeNull();
    expect(document.body.textContent).not.toMatch(MONEY);
  });

  it("gives a brand-new student set-up steps instead of empty sample widgets", async () => {
    signIn(NEW_STUDENT);
    setProfiles([{ email: NEW_STUDENT.email, onboarding: "skipped", board: null, qualification: null, subjects: [] }]);
    renderPortal(<HomeDashboard />);
    expect(await screen.findByRole("heading", { level: 1, name: "Welcome, New" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Set up your study space" })).toBeInTheDocument();
    expect(screen.queryByText("Sample")).toBeNull();
    expect(screen.queryByRole("region", { name: "Continue studying" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Recently opened" })).toBeNull();
  });

  it("renders the four Pro states from fixed sample dates without implying renewal or data loss", async () => {
    signIn();
    setFixtures({ access: "active" });
    const active = renderPortal(<HomeDashboard />);
    const panel = await screen.findByRole("region", { name: "PapaCambridge Pro" });
    expect(panel.textContent).toMatch(/Pro · active/);
    expect(panel.textContent).toMatch(/Never automatic/);
    expect(within(panel).getByRole("link", { name: "Manage Pro access" })).toHaveAttribute("href", "/learn/pro");
    active.unmount();

    setFixtures({ access: "expiring" });
    const expiring = renderPortal(<HomeDashboard />);
    const ending = (await screen.findByText("Your November 2026 session pass ends on 14 December 2026")).closest(".lnotice")!;
    expect(ending.textContent).toMatch(/7 days left, that day included\)\. It won.t renew automatically/);
    expect(within(ending as HTMLElement).getByRole("link", { name: "See other sessions" })).toHaveAttribute("href", "/learn/pro");
    expiring.unmount();

    setFixtures({ access: "expired" });
    renderPortal(<HomeDashboard />);
    const notice = (await screen.findByText("Your June 2026 session pass ended on 30 June 2026.")).closest(".lnotice")!;
    expect(notice.textContent).toMatch(/You.re on Free again and nothing was charged/);
    expect(notice.textContent).toMatch(/Your subjects, study history, free resources and purchases are all still here/);
    expect(within(notice as HTMLElement).getByRole("link", { name: "Choose your exam session" })).toHaveAttribute("href", "/learn/pro");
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
    expect(await screen.findByRole("heading", { level: 1, name: "PapaCambridge Pro" })).toBeInTheDocument();
    expect(document.body.textContent).toMatch(/A one-time pass for your exam session\. It lasts until that session's date and never renews/);
    expect(document.body.textContent).toMatch(/doesn.t give you separately sold packs or courses/);
    expect(document.body.textContent).toMatch(/Pro doesn.t include study packs, including topical study packs/);
    const covers = screen.getByRole("region", { name: "What Pro includes" });
    for (const title of ["Past-paper solving videos", "Notes and crash courses", "AI study tools", "Topical past-paper questions"]) {
      expect(covers).toHaveTextContent(title);
    }
    expect(screen.getByRole("link", { name: "Choose your exam session" })).toHaveAttribute("href", "/pro?from=%2Flearn%2Fpro#plans");
    expect(screen.getByRole("link", { name: "Keep studying" })).toHaveAttribute("href", "/learn");
    expect(document.body.textContent).not.toMatch(MONEY);
  });
});

/* ---------- Build hygiene ---------- */

describe("learner portal hygiene", () => {
  it("keeps reviewer controls behind a literal development guard and the stylesheet on tokens", () => {
    const shell = read("components/learner/learner-shell.tsx");
    expect(shell).toMatch(/process\.env\.NODE_ENV !== "production"\s*\?\s*dynamic\(\(\) => import\("\.\/prototype-states"\)/);
    expect(shell).toMatch(/\{process\.env\.NODE_ENV !== "production" && PrototypeStates \? <PrototypeStates \/> : null\}/);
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
});
