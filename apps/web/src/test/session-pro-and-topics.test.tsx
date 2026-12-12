/**
 * Phase 1B.2 regression coverage: exam-session Pro packages (strict dates, expiry set by the
 * package and never by the purchase day, availability, access states), the shared Pro benefit
 * rules, the shared syllabus-topic architecture, and the subject and topic workspaces.
 */
import LearnerSubjectPage from "@/app/learn/(shell)/subjects/[board]/[qualification]/[subject]/page";
import LearnerSubjectMcqPage from "@/app/learn/(shell)/subjects/[board]/[qualification]/[subject]/mcq/page";
import LearnerSubjectPapersPage from "@/app/learn/(shell)/subjects/[board]/[qualification]/[subject]/papers/page";
import LearnerTopicPage, { generateStaticParams as topicParams } from "@/app/learn/(shell)/subjects/[board]/[qualification]/[subject]/topics/[topic]/page";
import LearnerMocksPage from "@/app/learn/(shell)/subjects/[board]/[qualification]/[subject]/mocks/page";
import McqPaperPage from "@/app/mcq/[board]/[qualification]/[subject]/[paper]/page";
import { useOtherBoardLabel } from "@/components/learner/learner-context";
import { LearnerProPage } from "@/components/learner/account-pages";
import { LearnerShell } from "@/components/learner/learner-shell";
import { AppProviders } from "@/components/providers";
import { BOARD_SLUGS } from "@/data/boards";
import { PRO_SAMPLE_AMOUNTS } from "@/data/commerce";
import { getQualifications, getSubject, getSubjects } from "@/data/curriculum";
import { FEATURE_RULES, PRO_BENEFIT_IDS, PRO_BENEFITS, toolBadges } from "@/data/learner-access";
import { topicLearningSummary } from "@/data/learning/registry";
import { resolveSubject, SAMPLE_STUDENT_SUBJECTS, sampleTopicProgress, subjectLabel } from "@/data/learner";
import { COMPARISON } from "@/data/pro";
import {
  accessForPurchase,
  defaultPackage,
  definePackages,
  describeAccess,
  getPackage,
  packageAvailability,
  PRO_PACKAGES,
  purchasablePackages,
  SAMPLE_PASSES,
  SAMPLE_TODAY,
  validatePackage,
  type PackageConfig,
} from "@/data/pro-sessions";
import { subjectResources, syllabusFor } from "@/data/syllabus";
import { findSubtopic, findTopic, TOPIC_RESOURCES, topicResources } from "@/data/topic-resources";
import { addDays, daysBetween, parseIsoDate } from "@/lib/calendar-date";
import { DEMO_ACCOUNT_KEY, SAMPLE_STUDENT } from "@/lib/demo-state";
import { LEARNER_FIXTURES_KEY, LEARNER_PROFILES_KEY } from "@/lib/learner-state";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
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
/** The learner portal's money guard (learner-portal.test.tsx): no prices, currencies or payment words. */
const MONEY = /[$£€₹]|\b(USD|GBP|EUR|PKR|XTS|price|pay now|subscribe|subscription)\b/i;
const MATHS = { board: "caie", qualification: "igcse", subject: "mathematics-0580" } as const;
const PHYSICS = { board: "caie", qualification: "igcse", subject: "physics-0625" } as const;
const TOPIC_BASE = "/learn/subjects/caie/igcse/mathematics-0580/topics";

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "test" ? [] : sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

function renderPortal(page: ReactNode, pathname: string) {
  nav.pathname = pathname;
  return render(
    <AppProviders>
      <LearnerShell>{page}</LearnerShell>
    </AppProviders>,
  );
}

const subjectPage = (params: Record<string, string>) =>
  LearnerSubjectPage({ params: Promise.resolve(params) } as Parameters<typeof LearnerSubjectPage>[0]);
const topicPage = (params: Record<string, string>) =>
  LearnerTopicPage({ params: Promise.resolve(params) } as Parameters<typeof LearnerTopicPage>[0]);

const CONFIG: PackageConfig = {
  id: "pro-2030-06",
  name: "June 2030 session",
  shortName: "June 2030",
  session: { label: "May/June", year: 2030 },
  sales: { from: "2029-09-01", until: "2030-06-15" },
  accessUntil: "2030-06-30",
  price: null,
  features: PRO_BENEFIT_IDS,
  coverage: null,
  status: "published",
};

beforeEach(() => {
  nav.search = new URLSearchParams();
  nav.pathname = "/learn";
  vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("network disabled in tests"))));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  window.sessionStorage.clear();
});

/* ---------- Calendar dates ---------- */

describe("calendar dates", () => {
  it("accepts only real ISO calendar days: never 31 June", () => {
    expect(parseIsoDate("2027-06-30")).toBe("2027-06-30");
    expect(parseIsoDate("2028-02-29")).toBe("2028-02-29");
    for (const bad of ["2027-06-31", "2027-02-29", "2027-04-31", "2027-13-01", "2027-00-10", "2027-6-30", "2027-06-30T00:00", " 2027-06-30", "30/06/2027", 20270630, null]) {
      expect(parseIsoDate(bad), String(bad)).toBeNull();
    }
  });

  it("counts whole days without the device's time zone", () => {
    expect(daysBetween("2026-12-08", "2027-06-30")).toBe(204);
    expect(addDays("2027-02-28", 1)).toBe("2027-03-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
  });

  it("keeps 31 June out of every source file", () => {
    // calendar-date.ts names "2027-06-31" only as an example of what it rejects.
    for (const file of sourceFiles(SRC).filter((path) => !path.endsWith("lib/calendar-date.ts"))) {
      expect(readFileSync(file, "utf8"), file).not.toMatch(/\b\d{4}-06-31\b|\b31 June\b/);
    }
  });
});

/* ---------- Session packages ---------- */

describe("Pro session packages", () => {
  it("validates every configured package and fails closed on a bad one", () => {
    expect(validatePackage(CONFIG)).toEqual([]);
    expect(validatePackage({ ...CONFIG, accessUntil: "2030-06-31" })).toEqual([
      'pro-2030-06: access end "2030-06-31" is not a calendar date',
    ]);
    expect(validatePackage({ ...CONFIG, sales: { from: "2030-07-01", until: "2030-06-15" } })).toContain("pro-2030-06: sales end before they start");
    expect(validatePackage({ ...CONFIG, sales: { from: "2029-09-01", until: "2030-07-15" } })).toContain(
      "pro-2030-06: sales continue after access has ended",
    );
    expect(validatePackage({ ...CONFIG, price: { amountMinor: 10.5, currency: "usd" } })).toEqual([
      "pro-2030-06: price is not a whole amount",
      "pro-2030-06: currency is not an ISO 4217 code",
    ]);
    expect(validatePackage({ ...CONFIG, id: "3 months" })).toContain("3 months: id must look like pro-2027-06");
    expect(() => definePackages([CONFIG, CONFIG])).toThrow(/pro-2030-06: duplicate id/);
    expect(() => definePackages([{ ...CONFIG, accessUntil: "2030-06-31" }])).toThrow(/Invalid Pro session packages/);
  });

  it("configures each sample package by session, with no price, all four benefits and a sample amount", () => {
    expect(PRO_PACKAGES.map((pkg) => pkg.id)).toEqual(["pro-2026-06", "pro-2026-11", "pro-2027-06", "pro-2027-11", "pro-2028-06"]);
    for (const pkg of PRO_PACKAGES) {
      expect(validatePackage(pkg), pkg.id).toEqual([]);
      expect(pkg.price, pkg.id).toBeNull();
      expect(pkg.coverage, pkg.id).toBeNull();
      expect(pkg.features, pkg.id).toEqual(PRO_BENEFIT_IDS);
      expect(PRO_SAMPLE_AMOUNTS[pkg.id], pkg.id).toEqual(expect.any(Number));
      expect(pkg).not.toHaveProperty("months");
    }
  });

  it("ends access on the package's date whatever the purchase day, and adds nothing", () => {
    const june = getPackage("pro-2027-06")!;
    for (const day of ["2026-09-01", SAMPLE_TODAY, "2027-01-31", "2027-05-31", "2027-06-15"]) {
      expect(accessForPurchase(june, day), day).toEqual({ start: day, lastDay: "2027-06-30" });
    }
    // Not on sale yet, sales over, or not a calendar day: no access is offered at all.
    expect(accessForPurchase(june, "2026-08-31")).toBeNull();
    expect(accessForPurchase(june, "2027-06-16")).toBeNull();
    expect(accessForPurchase(june, "2027-02-30")).toBeNull();
  });

  it("follows each package's sales window, inclusive at both ends", () => {
    expect(PRO_PACKAGES.map((pkg) => packageAvailability(pkg))).toEqual(["access-ended", "sales-ended", "on-sale", "on-sale", "upcoming"]);
    const june = getPackage("pro-2027-06")!;
    expect(packageAvailability(june, "2026-08-31")).toBe("upcoming");
    expect(packageAvailability(june, "2026-09-01")).toBe("on-sale");
    expect(packageAvailability(june, "2027-06-15")).toBe("on-sale");
    expect(packageAvailability(june, "2027-06-16")).toBe("sales-ended");
    expect(packageAvailability(june, "2027-07-01")).toBe("access-ended");
    expect(packageAvailability({ ...june, status: "withdrawn" }, SAMPLE_TODAY)).toBe("withdrawn");
    expect(purchasablePackages().map((pkg) => pkg.id)).toEqual(["pro-2027-06", "pro-2027-11"]);
    expect(defaultPackage()?.id).toBe("pro-2027-06");
    expect(defaultPackage("2030-01-01")).toBeNull();
  });

  it("describes the sample passes from the fixed today, never the device clock", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2031-05-05T12:00:00Z"));
    expect(describeAccess(SAMPLE_PASSES.free)).toMatchObject({ state: "free", pkg: null });
    expect(describeAccess(SAMPLE_PASSES.active)).toMatchObject({ state: "active", lastDay: "2027-06-30", daysLeft: 205 });
    expect(describeAccess(SAMPLE_PASSES.expiring)).toMatchObject({ state: "expiring", lastDay: "2026-12-14", daysLeft: 7 });
    expect(describeAccess(SAMPLE_PASSES.expired)).toMatchObject({ state: "expired", lastDay: "2026-06-30", daysLeft: 0, daysSinceEnd: 161 });
  });

  it("includes the final day, then ends the next day; an unknown package reads as Free", () => {
    const pass = { packageId: "pro-2027-06", purchasedOn: "2027-01-10" as never };
    expect(describeAccess(pass, "2027-06-23")).toMatchObject({ state: "active", daysLeft: 8 });
    expect(describeAccess(pass, "2027-06-24")).toMatchObject({ state: "expiring", daysLeft: 7 });
    expect(describeAccess(pass, "2027-06-30")).toMatchObject({ state: "expiring", daysLeft: 1 });
    expect(describeAccess(pass, "2027-07-01")).toMatchObject({ state: "expired", daysLeft: 0, daysSinceEnd: 1 });
    // The same package bought on another day ends on the same date.
    expect(describeAccess({ ...pass, purchasedOn: "2026-09-02" as never }, "2027-06-30").lastDay).toBe("2027-06-30");
    expect(describeAccess({ packageId: "pro-1m", purchasedOn: "2027-01-10" as never }, "2027-01-11")).toMatchObject({ state: "free" });
  });

  it("keeps the Pro comparison, FAQ and benefit copy out of the cart that every page loads", () => {
    for (const file of ["lib/cart-lines.ts", "data/pro-sessions.ts", "lib/pro-links.ts", "lib/calendar-date.ts", "data/pro-benefit-ids.ts"]) {
      const imports = read(file).match(/^import [^;]+;/gm) ?? [];
      for (const line of imports) {
        if (line.startsWith("import type")) continue;
        expect(line, file).not.toMatch(/"(@\/data\/pro|\.\/pro|@\/data\/learner-access|\.\/learner-access)"/);
      }
    }
  });

  it("leaves no duration model, month arithmetic or per-month price in the source", () => {
    for (const file of sourceFiles(SRC)) {
      const text = readFileSync(file, "utf8");
      expect(text, file).not.toMatch(/\b(addMonths|proposedNewEnd|PRO_DURATIONS|SAMPLE_ACCESS|proPerMonth|DurationPicker|ExtendDialog)\b/);
      expect(text, file).not.toMatch(/setU?T?C?Month\(/);
    }
  });
});

/* ---------- One set of Pro benefit rules ---------- */

describe("Pro benefits", () => {
  it("are the four core benefits, each delivered by Pro features only", () => {
    expect(PRO_BENEFITS.map((benefit) => benefit.title)).toEqual([
      "Past-paper solving videos",
      "Notes and crash courses",
      "AI study tools",
      "Topical past-paper questions",
    ]);
    for (const benefit of PRO_BENEFITS) {
      for (const tool of benefit.tools) expect(FEATURE_RULES[tool].tier, `${benefit.id}: ${tool}`).toBe("pro");
    }
  });

  it("keeps the MCQ solver, public papers and topical past papers free, and study packs separate", () => {
    for (const id of ["mcq-solver", "past-papers", "topical-papers", "reader"] as const) expect(FEATURE_RULES[id].tier, id).toBe("free");
    expect(FEATURE_RULES["study-packs"].tier).toBe("separate");
    // Interactive topical questions are Pro, and a different thing from the free topical papers.
    expect(FEATURE_RULES["topic-questions"].tier).toBe("pro");
    for (const state of ["free", "active", "expiring", "expired"] as const) {
      expect(toolBadges("mcq-solver", state).map((badge) => badge.label), state).toContain("Free");
      expect(toolBadges("topical-papers", state).map((badge) => badge.label), state).toEqual(["Free"]);
    }
  });

  it("never shows a planned feature as available", () => {
    for (const [id, rule] of Object.entries(FEATURE_RULES)) {
      if (rule.built === true) continue;
      const labels = toolBadges(id as keyof typeof FEATURE_RULES, "active").map((badge) => badge.label);
      expect(labels[0], id).toBe(`Planned · ${rule.built.phase}`);
    }
    const rows = COMPARISON.flatMap((group) => group.rows);
    for (const row of rows) {
      const rule = FEATURE_RULES[row.id];
      if (rule.built !== true && row.pro.status === "included") expect(row.pro.note, row.id).toMatch(/^Planned · /);
    }
  });
});

/* ---------- Shared syllabus topics ---------- */

describe("syllabus topics", () => {
  const allSubjects = BOARD_SLUGS.flatMap((board) =>
    getQualifications(board).flatMap((qualification) => getSubjects(board, qualification.slug).map((subject) => ({ board, qualification, subject }))),
  );

  it("gives every subject a sample, unofficial tree with stable, unique topic and subtopic ids", () => {
    expect(allSubjects.length).toBeGreaterThan(100);
    for (const { subject } of allSubjects) {
      const version = syllabusFor(subject);
      expect(version).toMatchObject({ source: "sample", official: false, board: null, validFrom: null, label: "Sample topic list" });
      expect(version.id).toMatch(/^sample\/[a-z-]+\/v1$/);
      const family = version.id.split("/")[1];
      const ids = version.topics.flatMap((topic) => [topic.id, ...topic.subtopics.map((sub) => sub.id)]);
      expect(new Set(ids).size, subject.slug).toBe(ids.length);
      version.topics.forEach((topic, index) => {
        expect(topic.order).toBe(index + 1);
        expect(topic.id).toBe(`${family}.${topic.slug}`);
        for (const sub of topic.subtopics) {
          expect(sub.topicId).toBe(topic.id);
          expect(sub.id).toBe(`${topic.id}.${sub.slug}`);
          expect(sub.slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
        }
      });
      // The same subject always gets the same tree (no ids from order or randomness).
      expect(syllabusFor(subject)).toBe(version);
    }
  });

  it("finds topics and subtopics by slug or id", () => {
    const version = syllabusFor(getSubject("caie", "igcse", "mathematics-0580")!);
    const geometry = findTopic(version, "geometry")!;
    expect(findTopic(version, "maths.geometry")).toBe(geometry);
    expect(findSubtopic(geometry, "circle-theorems")?.id).toBe("maths.geometry.circle-theorems");
    expect(findSubtopic(geometry, "maths.geometry.circle-theorems")?.name).toBe("Circle theorems");
    expect(findSubtopic(geometry, "equations")).toBeNull();
    expect(findTopic(version, "nope")).toBeNull();
  });

  it("links each resource kind to one topic, labelled by its feature's rule", () => {
    for (const def of TOPIC_RESOURCES) expect(FEATURE_RULES[def.feature], def.kind).toBeDefined();
    const maths = getSubject("caie", "igcse", "mathematics-0580")!;
    const physics = getSubject("caie", "igcse", "physics-0625")!;
    const mathsHave = subjectResources("caie", "igcse", maths);
    const physicsHave = subjectResources("caie", "igcse", physics);
    expect(mathsHave.mcq).toBe(false);
    expect(physicsHave.mcq).toBe(true);

    const version = syllabusFor(maths);
    const geometry = findTopic(version, "geometry")!;
    const resources = Object.fromEntries(topicResources(mathsHave, geometry, findSubtopic(geometry, "angles")).map((r) => [r.kind, r.status]));
    expect(resources.notes).toEqual({ state: "available", href: "/boards/caie/igcse/mathematics-0580/revision-notes/geometry" });
    expect(resources["topical-papers"]).toMatchObject({ state: "available" });
    expect((resources["topical-papers"] as { href: string }).href).toMatch(/^\/boards\/caie\/igcse\/mathematics-0580\/topical-papers\/geometry\?sub=Angles$/);
    // Built in 1B.6 for a few sample topics; Maths has none.
    expect(resources["topic-video"]).toEqual({ state: "none", reason: "No topic video for this topic in the prototype yet." });
    // Built in 1B.4 for the sample topics; Maths has none, so these say so instead of "planned".
    expect(resources["topical-questions"]).toMatchObject({ state: "none", reason: expect.stringMatching(/Topical past papers are free/) });
    expect(resources["mark-schemes"]).toMatchObject({ state: "none" });
    expect(resources.flashcards).toMatchObject({ state: "none" });
    expect(resources["mcq-practice"]).toEqual({ state: "none", reason: "No multiple-choice papers are prepared for this subject yet." });

    const physicsTopic = syllabusFor(physics).topics[0]!;
    const physicsMcq = topicResources(physicsHave, physicsTopic, null).find((r) => r.kind === "mcq-practice")!;
    expect(physicsMcq.status).toEqual({ state: "available", href: `/mcq/caie/igcse/physics-0625/practice?set=topic&topic=${encodeURIComponent(physicsTopic.id)}` });
    expect(FEATURE_RULES[physicsMcq.feature].tier).toBe("free");
  });

  it("prerenders only the sample student's topics; every one resolves", () => {
    const params = topicParams();
    const expected = SAMPLE_STUDENT_SUBJECTS.reduce((sum, key) => sum + syllabusFor(resolveSubject(key)!.subject).topics.length, 0);
    expect(params).toHaveLength(expected);
    expect(params.length).toBeLessThan(60);
    for (const param of params) {
      const found = resolveSubject(`${param.board}/${param.qualification}/${param.subject}`)!;
      expect(findTopic(syllabusFor(found.subject), param.topic), param.topic).not.toBeNull();
    }
  });

  it("keeps the curriculum fixtures out of client bundles", () => {
    for (const file of ["components/learner/topic-workspace.tsx", "components/learner/topic-overview.tsx", "components/learner/subject-workspace.tsx", "data/topic-resources.ts"]) {
      const text = read(file);
      expect(text, file).not.toMatch(/^import (?!type )[^;]*from "@\/data\/syllabus"/m);
      expect(text, file).not.toMatch(/from "\.\/(topics|past-papers|course-list|curriculum)"|from "@\/data\/(topics|past-papers|course-list|curriculum)"/);
    }
  });
});

/* ---------- Subject workspace ---------- */

describe("subject workspace", () => {
  beforeEach(() => window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(SAMPLE_STUDENT)));

  it("leads with Continue and eight study destinations, then the topics with sample progress", async () => {
    renderPortal(await subjectPage(MATHS), "/learn/subjects/caie/igcse/mathematics-0580");
    const subject = getSubject("caie", "igcse", "mathematics-0580")!;
    expect(await screen.findByRole("heading", { level: 1, name: subject.name })).toBeInTheDocument();
    expect(subjectLabel(subject)).toContain(subject.name);
    // The code identifies the subject; the board is in the sidebar, so the page doesn't repeat it.
    const head = document.querySelector(".lhead")!;
    expect(head.textContent).toContain("0580");
    expect(head.textContent).not.toMatch(/CAIE · IGCSE/);

    const resume = screen.getByRole("region", { name: "Continue studying" });
    expect(within(resume).getByText("Sample")).toBeInTheDocument();
    expect(within(resume).getByText(/Geometry/)).toBeInTheDocument();
    expect(within(resume).getByText("Next: Circle theorems")).toBeInTheDocument();
    expect(within(resume).getByRole("link", { name: "Continue" })).toHaveAttribute("href", `${TOPIC_BASE}/geometry?view=notes&sub=circle-theorems`);

    const study = screen.getByRole("region", { name: /^Study Mathematics/ });
    const tiles = within(study).getAllByRole("listitem");
    expect(tiles).toHaveLength(8);
    expect(within(study).getByRole("link", { name: /^Revision notes/ })).toHaveAttribute("href", `${TOPIC_BASE}/number?view=notes`);
    expect(within(study).getByRole("link", { name: /^Progress/ })).toHaveAttribute("href", "/learn/subjects/caie/igcse/mathematics-0580/progress");
    for (const tile of tiles) expect(tile.textContent, tile.textContent ?? "").not.toMatch(/Free|proposed|not decided/);
    // Hidden commas keep each tile's link name readable, never "ProgressMistakes…".
    expect(within(study).getByRole("link", { name: /^Progress/ })).toHaveAccessibleName("Progress, Mistakes, strengths and weak spots");
    for (const link of within(study).getAllByRole("link")) expect(link.textContent ?? "").not.toMatch(/[a-z][A-Z]/);
    // Every tile either opens a page or says plainly that there is nothing yet.
    for (const tile of tiles) expect(within(tile).queryByRole("link") !== null || /Nothing for this subject yet/.test(tile.textContent ?? "")).toBe(true);

    const topics = screen.getByRole("region", { name: "Topics" });
    expect(within(topics).getByText(/Sample topic list: broad topics for review, not CAIE’s official syllabus\. Progress is sample data\./)).toBeInTheDocument();
    const links = within(topics).getAllByRole("link");
    expect(links).toHaveLength(10);
    expect(links[0]).toHaveAttribute("href", `${TOPIC_BASE}/number`);
    expect(links[0]).toHaveTextContent("NumberDone · 4 of 4 subtopics");
    expect(links[4]).toHaveTextContent("Geometry2 of 4 subtopics");
    expect(links[9]).toHaveTextContent("StatisticsNot started · 3 subtopics");
    expect(sampleTopicProgress("caie/igcse/mathematics-0580", 5)).toBe(0.5);

    expect(document.body.textContent).not.toMatch(/arrive in Phase 1B\.2|arrives in the phase shown/);
    expect(document.querySelector(".lpage")?.textContent).not.toMatch(MONEY);
  });

  it("opens the subject's past papers and MCQ practice inside the learner area (1B.11E, Q2-A)", async () => {
    const PHYSICS_BASE = "/learn/subjects/caie/igcse/physics-0625";
    const subject = renderPortal(await subjectPage(PHYSICS), PHYSICS_BASE);
    const study = await screen.findByRole("region", { name: /^Study Physics/ });
    expect(within(study).getByRole("link", { name: /^Past papers/ })).toHaveAttribute("href", `${PHYSICS_BASE}/papers`);
    expect(within(study).getByRole("link", { name: /^MCQ practice/ })).toHaveAttribute("href", `${PHYSICS_BASE}/mcq`);
    subject.unmount();

    // Past papers: the shared listing in the shell; papers open in the shared reader.
    const papers = renderPortal(
      await LearnerSubjectPapersPage({ params: Promise.resolve(PHYSICS), searchParams: Promise.resolve({}) } as Parameters<typeof LearnerSubjectPapersPage>[0]),
      `${PHYSICS_BASE}/papers`,
    );
    expect(await screen.findByRole("heading", { level: 1, name: "Physics past papers" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /Question paper/ })[0]!.getAttribute("href")).toMatch(/^\/boards\/caie\/igcse\/physics-0625\/past-papers\//);
    // "Solve online" returns to this page.
    for (const solve of screen.queryAllByRole("link", { name: /Solve online/ })) expect(solve.getAttribute("href")).toContain(`from=${encodeURIComponent(`${PHYSICS_BASE}/papers`)}`);
    expect(document.querySelector("main nav[aria-label=Breadcrumb]")).toBeNull();
    expect(document.querySelector(".lpage")?.textContent).not.toMatch(MONEY);
    papers.unmount();

    // MCQ practice: the shared sections; review links stay in the learner area.
    renderPortal(await LearnerSubjectMcqPage({ params: Promise.resolve(PHYSICS) } as Parameters<typeof LearnerSubjectMcqPage>[0]), `${PHYSICS_BASE}/mcq`);
    expect(await screen.findByRole("heading", { level: 1, name: "Physics MCQ practice" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^Mistakes in Physics/ })).toHaveAttribute("href", `${PHYSICS_BASE}/progress?view=mistakes&type=mcq`);
    expect(screen.getByRole("link", { name: /^Saved questions/ })).toHaveAttribute("href", "/learn/library?section=saved");
    expect(screen.getByRole("link", { name: /^Read past papers/ })).toHaveAttribute("href", `${PHYSICS_BASE}/papers`);
    const topicSets = within(screen.getByRole("region", { name: "Practise by topic" })).getAllByRole("link");
    expect(topicSets.length).toBeGreaterThan(0);
    for (const link of topicSets) expect(link.getAttribute("href")).toContain(`from=${encodeURIComponent(`${PHYSICS_BASE}/mcq`)}`);
    expect(document.querySelector(".lpage")?.textContent).not.toMatch(/Free|proposed|not decided/);

    // A paper opened from here keeps the learner trail on its start page (1B.11F), not the public one.
    const paperLink = screen.getAllByRole("link").map((link) => link.getAttribute("href") ?? "").find((href) => /^\/mcq\/caie\/igcse\/physics-0625\/[^/?]+\?/.test(href) && href.includes("from="))!;
    expect(paperLink).toBeTruthy();
    const paper = paperLink.split("?")[0]!.split("/").at(-1)!;
    const from = new URLSearchParams(paperLink.split("?")[1]).get("from")!;
    const start = render(<AppProviders>{await McqPaperPage({ params: Promise.resolve({ ...PHYSICS, paper }), searchParams: Promise.resolve({ from }) } as Parameters<typeof McqPaperPage>[0])}</AppProviders>);
    const crumbs = within(start.container.querySelector("nav[aria-label=Breadcrumb]") as HTMLElement).getAllByRole("link");
    expect(crumbs.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["My subjects", "/learn/subjects"],
      ["Physics 0625", PHYSICS_BASE],
      ["MCQ practice", from],
    ]);
    start.unmount();
    // Opened from the public pages, the public trail is unchanged.
    const open = render(<AppProviders>{await McqPaperPage({ params: Promise.resolve({ ...PHYSICS, paper }), searchParams: Promise.resolve({}) } as Parameters<typeof McqPaperPage>[0])}</AppProviders>);
    expect(within(open.container.querySelector("nav[aria-label=Breadcrumb]") as HTMLElement).getAllByRole("link").map((link) => link.textContent)).toEqual(["Home", "Multiple-choice practice", "Physics 0625"]);
  });

  it("names the board above tool pages only for a subject from another board (1B.11F)", async () => {
    renderPortal(await LearnerMocksPage({ params: Promise.resolve(PHYSICS) } as Parameters<typeof LearnerMocksPage>[0]), "/learn/subjects/caie/igcse/physics-0625/mocks");
    expect(await screen.findByRole("heading", { level: 1, name: "Physics mock exams" })).toBeInTheDocument();
    expect(document.querySelector(".lhead__eyebrow")).toBeNull();
    function Probe({ board, qualification }: { board: "caie" | "edexcel"; qualification: string }) {
      return <p data-testid={`probe-${board}`}>{useOtherBoardLabel(board, qualification) ?? "none"}</p>;
    }
    renderPortal(
      <>
        <Probe board="caie" qualification="igcse" />
        <Probe board="edexcel" qualification="gcse" />
      </>,
      "/learn",
    );
    expect(await screen.findByTestId("probe-caie")).toHaveTextContent("none");
    expect(screen.getByTestId("probe-edexcel")).toHaveTextContent(/^Edexcel · /);
  });

  it("adds and removes the subject from My subjects, and says so", async () => {
    renderPortal(await subjectPage(MATHS), "/learn/subjects/caie/igcse/mathematics-0580");
    await screen.findByRole("heading", { level: 1 });
    expect(screen.queryByRole("button", { name: "Add to My subjects" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^More options for Mathematics/ }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Remove from My subjects" }));
    const add = await screen.findByRole("button", { name: "Add to My subjects" });
    expect(screen.getByText(/Removed .* from My subjects\./)).toBeInTheDocument();
    const stored = JSON.parse(window.sessionStorage.getItem(LEARNER_PROFILES_KEY) ?? "[]");
    expect(stored[0].subjects).not.toContain("caie/igcse/mathematics-0580");
    fireEvent.click(add);
    await waitFor(() => expect(screen.queryByRole("button", { name: "Add to My subjects" })).toBeNull());
    expect(screen.getByText(/Added .* to My subjects\./)).toBeInTheDocument();
  });

  it("shows no sample progress to a student without sample activity", async () => {
    window.sessionStorage.setItem(LEARNER_FIXTURES_KEY, JSON.stringify({ activity: "none" }));
    renderPortal(await subjectPage(MATHS), "/learn/subjects/caie/igcse/mathematics-0580");
    const resume = await screen.findByRole("region", { name: "Continue studying" });
    expect(within(resume).queryByText("Sample")).toBeNull();
    expect(within(resume).getByRole("link", { name: "Start this topic" })).toHaveAttribute("href", `${TOPIC_BASE}/number?view=notes`);
    const topics = screen.getByRole("region", { name: "Topics" });
    expect(within(topics).queryByRole("img")).toBeNull();
    expect(within(topics).getAllByRole("link")[0]).toHaveTextContent("Number4 subtopics");
  });
});

/* ---------- Topic workspace ---------- */

describe("topic workspace", () => {
  beforeEach(() => window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(SAMPLE_STUDENT)));

  it("opens a topic and subtopic in a view, and keeps the place when switching", async () => {
    nav.search = new URLSearchParams("view=video&sub=circle-theorems");
    renderPortal(await topicPage({ ...MATHS, topic: "geometry" }), `${TOPIC_BASE}/geometry`);
    expect(await screen.findByRole("heading", { level: 1, name: "Geometry" })).toBeInTheDocument();
    expect(screen.getByText("Circle theorems", { selector: ".ltw__subname" })).toBeInTheDocument();
    const root = document.querySelector(".ltw")!;
    expect(root).toHaveAttribute("data-topic-id", "maths.geometry");
    expect(root).toHaveAttribute("data-subtopic-id", "maths.geometry.circle-theorems");

    // Switching the view keeps the subtopic; Notes is the default view, so it has no parameter.
    const views = screen.getByRole("navigation", { name: "Study view" });
    expect(within(views).getByRole("link", { name: "Video" })).toHaveAttribute("aria-current", "page");
    expect(within(views).getByRole("link", { name: "Notes" })).toHaveAttribute("href", `${TOPIC_BASE}/geometry?sub=circle-theorems`);
    expect(within(views).getByRole("link", { name: "Questions" })).toHaveAttribute("href", `${TOPIC_BASE}/geometry?view=questions&sub=circle-theorems`);

    // Switching the subtopic or the topic keeps the view.
    const subs = screen.getByRole("navigation", { name: "Geometry subtopics" });
    expect(within(subs).getByRole("link", { name: "Circle theorems" })).toHaveAttribute("aria-current", "page");
    expect(within(subs).getByRole("link", { name: "Angles" })).toHaveAttribute("href", `${TOPIC_BASE}/geometry?view=video&sub=angles`);
    expect(within(subs).getByRole("link", { name: "Whole topic" })).toHaveAttribute("href", `${TOPIC_BASE}/geometry?view=video`);
    const side = screen.getByRole("complementary", { name: "Topics" });
    expect(within(side).getByRole("link", { name: "Algebra" })).toHaveAttribute("href", `${TOPIC_BASE}/algebra?view=video`);
    const pager = screen.getByRole("navigation", { name: "Other topics" });
    expect(within(pager).getByRole("link", { name: /Previous topic\s*Coordinate geometry/ })).toHaveAttribute("href", `${TOPIC_BASE}/coordinate-geometry?view=video`);
    expect(within(pager).getByRole("link", { name: /Next topic\s*Mensuration/ })).toHaveAttribute("href", `${TOPIC_BASE}/mensuration?view=video`);

    // The video view's resources: this sample topic has no video, labelled with a plan, nothing claimed as available.
    const panel = screen.getByRole("region", { name: /^Videos/ });
    const rows = within(panel).getAllByRole("listitem");
    expect(rows.map((row) => row.querySelector(".ltres__label")?.textContent)).toEqual(["Topic video", "Crash-course lessons"]);
    expect(rows[0]).toHaveTextContent("No topic video for this topic in the prototype yet.");
    expect(rows[0]).toHaveTextContent("Student Plan");
    expect(within(rows[0]!).queryByRole("link")).toBeNull();

    // The honesty notes live in the footnote now that "Where you are" is gone (1B.11F): the top bar and
    // the title already say where the student is.
    expect(screen.queryByRole("region", { name: "Where you are" })).toBeNull();
    const footnote = document.querySelector(".ltw .lfoot")!;
    expect(footnote).toHaveTextContent("not an official syllabus");
    expect(footnote).toHaveTextContent("not written or reviewed by a teacher or examiner");
    expect(footnote).toHaveTextContent("nothing is sent anywhere in this prototype");
    // Sample progress sits in the one toolbar, labelled as a sample.
    const bar = document.querySelector(".ltw__bar")!;
    expect(within(bar as HTMLElement).getByText("2 of 4 subtopics", { exact: false })).toBeInTheDocument();
    expect(bar).toHaveTextContent("Sample");
    expect(document.querySelector(".lpage")?.textContent).not.toMatch(MONEY);
  });

  it("lists the questions view with free topical papers, Pro interactive questions and free MCQ practice", async () => {
    nav.search = new URLSearchParams("view=questions");
    const topics = syllabusFor(getSubject("caie", "igcse", "physics-0625")!).topics;
    // A topic without sample questions: the row says so and points to the free topical papers.
    const bare = topics.find((topic) => !topicLearningSummary("caie/igcse/physics-0625", topic.id).written)!;
    const { unmount } = renderPortal(await topicPage({ ...PHYSICS, topic: bare.slug }), "/learn/subjects/caie/igcse/physics-0625/topics/x");
    const panel = await screen.findByRole("region", { name: /^Questions/ });
    const row = (scope: HTMLElement, label: string) => within(scope).getByText(label, { selector: ".ltres__label" }).closest("li")!;
    expect(within(row(panel, "Topical past papers")).getByRole("link", { name: /Open/ })).toHaveAttribute("href", expect.stringMatching(/^\/boards\/caie\/igcse\/physics-0625\/topical-papers\//));
    // Free resources carry no tag for students (owner, 10 Dec 2026), and never a Pro one.
    expect(row(panel, "Topical past papers")).not.toHaveTextContent(/\bPro\b|not decided|proposed/);
    expect(row(panel, "Interactive topical questions")).toHaveTextContent("No interactive questions for this topic in the prototype yet");
    expect(row(panel, "Interactive topical questions")).not.toHaveTextContent("Planned");
    expect(within(row(panel, "MCQ topical practice")).getByRole("link", { name: /Open/ })).toHaveAttribute("href", expect.stringMatching(/^\/mcq\/caie\/igcse\/physics-0625\/practice\?set=topic&topic=/));
    expect(row(panel, "MCQ topical practice")).not.toHaveTextContent(/\bPro\b/);
    unmount();

    // A topic with sample questions lists them; a Free student is shown the plan they need instead of answering.
    const rich = topics.find((topic) => topicLearningSummary("caie/igcse/physics-0625", topic.id).written)!;
    renderPortal(await topicPage({ ...PHYSICS, topic: rich.slug }), `/learn/subjects/caie/igcse/physics-0625/topics/${rich.slug}`);
    const list = await screen.findByRole("region", { name: /^Interactive questions/ });
    // The question list is loaded lazily (only topics with questions pay for it).
    expect(await within(list).findByText(/\d+ questions · \d+ marks/)).toBeInTheDocument();
    expect(within(list).getByRole("link", { name: "See the Pro plan" })).toHaveAttribute("href", "/pricing#plan-pro");
    expect(list).toHaveTextContent("part of the Pro and Premium plans");
    expect(within(list).queryByRole("link", { name: /^Practise/ })).toBeNull();
    expect(row(list, "Topical past papers")).not.toHaveTextContent(/\bPro\b|not decided|proposed/);
    expect(row(list, "MCQ topical practice")).not.toHaveTextContent(/\bPro\b|not decided|proposed/);
  });

  it("leads with the note: one toolbar, the note's menu, and the video and cards after the note (1B.11F)", async () => {
    const motion = syllabusFor(getSubject("caie", "igcse", "physics-0625")!).topics.find((topic) => topicLearningSummary("caie/igcse/physics-0625", topic.id).written)!;
    // jsdom lays nothing out, so automatic "read as I scroll" would mark every section at once.
    window.localStorage.setItem("pc_study_prefs", JSON.stringify({ autoRead: false }));
    renderPortal(await topicPage({ ...PHYSICS, topic: motion.slug }), `/learn/subjects/caie/igcse/physics-0625/topics/${motion.slug}`);
    const panel = await screen.findByRole("region", { name: /^Revision note/ });
    await within(panel).findAllByRole("navigation", { name: /: sections$/ });
    const article = panel.querySelector(".lnr__article")!;
    expect(screen.getByText("Sample note", { selector: ".ltw__eyebrow .tag" })).toBeInTheDocument();

    // One toolbar above the note: reading progress and the note's menu (save, complete, auto-read).
    const bar = document.querySelector(".ltw__bar") as HTMLElement;
    await waitFor(() => expect(bar).toHaveTextContent(/0 of \d+ sections read · about \d+ min/));
    expect(panel.querySelector(".lnr__head")).toBeNull();
    fireEvent.click(within(bar).getByRole("button", { name: "Note options" }));
    const saved = await screen.findByRole("menuitemcheckbox", { name: "Saved in My Library" });
    expect(saved).toHaveAttribute("aria-checked", "false");
    expect(screen.getByRole("menuitemcheckbox", { name: "Note complete" })).toHaveAttribute("aria-checked", "false");
    const autoRead = screen.getByRole("menuitemcheckbox", { name: "Mark sections as read as I scroll past them" });
    expect(autoRead).toHaveAttribute("aria-checked", "false");
    fireEvent.click(saved);
    await waitFor(() => expect(screen.getByRole("menuitemcheckbox", { name: "Saved in My Library" })).toHaveAttribute("aria-checked", "true"));

    // The video and the flashcard deck follow the note, with "Keep going", instead of preceding it.
    const deck = await within(panel).findByRole("link", { name: /^(Study|Resume) cards/ });
    expect(article.compareDocumentPosition(deck) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(panel).getByRole("heading", { level: 3, name: `Keep going with ${motion.name}` }).compareDocumentPosition(deck) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(screen.getByRole("navigation", { name: "Study view" })).getByRole("link", { name: "Flashcards" })).toBeInTheDocument();
    window.localStorage.removeItem("pc_study_prefs");
  });

  it("hides and shows the topic list, keeping focus on the button that undoes it (1B.11F)", async () => {
    renderPortal(await topicPage({ ...MATHS, topic: "geometry" }), `${TOPIC_BASE}/geometry`);
    const hide = await screen.findByRole("button", { name: "Hide topics" });
    expect(hide).toHaveAttribute("aria-controls", "ltw-side");
    fireEvent.click(hide);
    const grid = document.querySelector(".ltw__grid")!;
    await waitFor(() => expect(grid).toHaveAttribute("data-topics", "hidden"));
    const show = screen.getByRole("button", { name: "Show topics" });
    await waitFor(() => expect(show).toHaveFocus());
    expect(JSON.parse(window.localStorage.getItem("pc_study_prefs") ?? "{}").hideTopics).toBe(true);
    fireEvent.click(show);
    await waitFor(() => expect(grid).not.toHaveAttribute("data-topics"));
    await waitFor(() => expect(screen.getByRole("button", { name: "Hide topics" })).toHaveFocus());
    window.localStorage.removeItem("pc_study_prefs");
  });

  it("opens and closes subtopic lists, and offers the topic list as a drawer", async () => {
    renderPortal(await topicPage({ ...MATHS, topic: "geometry" }), `${TOPIC_BASE}/geometry`);
    const side = await screen.findByRole("complementary", { name: "Topics" });
    expect(within(side).getByRole("button", { name: "Geometry subtopics" })).toHaveAttribute("aria-expanded", "true");
    const algebra = within(side).getByRole("button", { name: "Algebra subtopics" });
    expect(algebra).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(algebra);
    expect(algebra).toHaveAttribute("aria-expanded", "true");
    expect(within(side).getByRole("link", { name: "Equations" })).toHaveAttribute("href", `${TOPIC_BASE}/algebra?sub=equations`);

    fireEvent.click(screen.getByRole("button", { name: "Topics" }));
    const drawer = await screen.findByRole("dialog", { name: "Topics" });
    expect(within(drawer).getByRole("link", { name: "Geometry" })).toHaveAttribute("aria-current", "page");
    fireEvent.click(within(drawer).getByRole("button", { name: "Close topics" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Topics" })).toBeNull());
  });

  it("shows the whole topic for an unknown subtopic, and 404s an unknown topic", async () => {
    nav.search = new URLSearchParams("sub=nope&view=bogus");
    renderPortal(await topicPage({ ...MATHS, topic: "geometry" }), `${TOPIC_BASE}/geometry`);
    expect(await screen.findByText("That subtopic isn’t in Geometry, so the whole topic is shown.")).toBeInTheDocument();
    expect(within(screen.getByRole("navigation", { name: "Study view" })).getByRole("link", { name: "Notes" })).toHaveAttribute("aria-current", "page");
    await expect(topicPage({ ...MATHS, topic: "nope" })).rejects.toThrow("NEXT_NOT_FOUND");
    await expect(topicPage({ ...MATHS, subject: "nope", topic: "geometry" })).rejects.toThrow("NEXT_NOT_FOUND");
  });
});

/* ---------- Learner pages stay free of prices ---------- */

describe("learner Pro page", () => {
  it.each(["free", "active", "expiring", "expired"] as const)("shows no price or payment words with a %s pass", async (access) => {
    window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(SAMPLE_STUDENT));
    window.sessionStorage.setItem(LEARNER_FIXTURES_KEY, JSON.stringify({ access }));
    await act(async () => {
      renderPortal(<LearnerProPage />, "/learn/pro");
    });
    expect(await screen.findByRole("heading", { level: 1, name: "Student Plan" })).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(MONEY);
    expect(document.body.textContent).not.toMatch(/\b(1|3|12) months?\b|duration/i);
  });
});
