import { CourseCatalog } from "@/components/courses/course-catalog";
import { PrototypePlaceholder } from "@/components/preview/placeholder";
import { AppProviders } from "@/components/providers";
import { getCourses } from "@/data/courses";
import { planCta, planIncludedTag, planPhrase, planTag, requiredPlan, toolBadges } from "@/data/learner-access";
import { NOT_BUILT_PAGES } from "@/data/not-built-pages";
import { includedInText, planHref, plansLabel } from "@/data/pricing";
import { previewRedirect } from "@/lib/preview-redirects";
import { render, screen } from "@testing-library/react";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ slug: [] as string[], search: new URLSearchParams() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({ slug: nav.slug }),
  useSearchParams: () => nav.search,
  usePathname: () => `/preview/${nav.slug.join("/")}`,
}));

beforeEach(() => {
  nav.slug = [];
  nav.search = new URLSearchParams();
});

const renderWithProviders = (node: React.ReactNode) => render(<AppProviders>{node}</AppProviders>);

describe("not available yet pages (header items with no page yet)", () => {
  it("say plainly that the page isn't available, that plan inclusion is unconfirmed, and link the closest real page", () => {
    for (const slug of ["mock-papers", "yearly-solved-papers", "topical-solved-papers"]) {
      nav.slug = [slug];
      const { unmount } = renderWithProviders(<PrototypePlaceholder />);
      expect(screen.getByText("Not available yet")).toBeInTheDocument();
      // Which of Go, Plus, Pro and Ultra include it is not confirmed: no plan is named (owner brief, 14 Dec 2026).
      expect(screen.getByText("With a Student Plan · which plans include it is not confirmed yet")).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "See Student Plans" })).toHaveAttribute("href", "/pricing#plans");
      expect(document.body.textContent).not.toMatch(/Basic|Premium/);
      unmount();
    }
    nav.slug = ["mock-papers"];
    renderWithProviders(<PrototypePlaceholder />);
    expect(screen.getByRole("heading", { level: 1, name: "Mocks / Practice Papers" })).toBeInTheDocument();
    // Nothing is invented: no papers, dates or prices.
    expect(document.body.textContent).not.toMatch(/\$\d|\b20\d\d\b.*paper|download/i);
  });

  it("show no plan line where the item isn't part of a plan", () => {
    nav.slug = ["grade-thresholds"];
    renderWithProviders(<PrototypePlaceholder />);
    expect(screen.getByRole("heading", { level: 1, name: "Grade Thresholds" })).toBeInTheDocument();
    expect(screen.queryByText(/Included in/)).toBeNull();
    // No board chosen yet: the closest page is the board list, never a silent default board.
    expect(screen.getByRole("link", { name: "Find past papers" })).toHaveAttribute("href", "/boards");
  });

  it("are never redirected away and cover exactly the five unbuilt items", () => {
    expect(NOT_BUILT_PAGES.map((page) => page.id).sort()).toEqual(
      ["exam-prep-guidance", "grade-thresholds", "mock-papers", "topical-solved-papers", "yearly-solved-papers"],
    );
    for (const page of NOT_BUILT_PAGES) expect(previewRedirect([page.id]), page.id).toBeNull();
  });
});

describe("course categories with no course yet", () => {
  it("show an honest empty state instead of inventing courses", () => {
    expect(getCourses().some((course) => course.category === "full-syllabus")).toBe(false);
    nav.search = new URLSearchParams("category=full-syllabus&board=caie");
    renderWithProviders(<CourseCatalog />);
    expect(screen.getByText("No Full Syllabus Video Courses yet")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "See all courses" })).toBeInTheDocument();
  });
});

describe("Student Plan wording", () => {
  it("names no plan for a feature while Go, Plus, Pro and Ultra inclusions are unconfirmed (owner brief, 14 Dec 2026)", () => {
    for (const feature of ["assistant-more", "topical-papers", "yearly-papers", "crash-course"] as const) {
      expect(plansLabel(feature)).toBe("Student Plan");
      expect(includedInText(feature)).toBe("With a Student Plan · which plans include it is not confirmed yet");
    }
    expect(planHref("pro")).toBe("/pricing?plan=pro#plans");
    expect(planHref()).toBe("/pricing#plans");

    for (const feature of ["topic-questions", "solving-videos", "study-assistant", "revision-videos"] as const) {
      expect(requiredPlan(feature), feature).toBeNull();
      expect(planTag(feature)).toBe("Student Plan");
      expect(planIncludedTag(feature)).toBe("Included with your plan");
      expect(planPhrase(feature)).toBe("a Student Plan");
      expect(planCta(feature)).toEqual({ label: "See Student Plans", href: "/pricing#plans" });
    }
    for (const label of toolBadges("revision-videos", "free").map((badge) => badge.label)) expect(label).not.toMatch(/\b(Go|Plus|Pro|Ultra|Basic|Premium)\b/);
  });

  it("leaves no 'Explore Pro', 'Pro pass' or 'active Pro' wording on learner surfaces", () => {
    const root = resolve(__dirname, "..");
    const dirs = [
      "components/learner",
      "components/learning",
      "components/workspace",
      "components/video-learning",
      "components/my-library",
      "components/planner",
      "components/progress",
      "components/course-player",
      "components/assessment",
      "components/header",
      "lib/library",
      "lib/video",
      "app/learn",
    ];
    const files = (dir: string): string[] =>
      readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        return statSync(path).isDirectory() ? files(path) : /\.tsx?$/.test(name) ? [path] : [];
      });
    const offenders: string[] = [];
    for (const file of dirs.flatMap((dir) => files(join(root, dir)))) {
      // Comments may name the earlier product; shown strings may not.
      const code = readFileSync(file, "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "");
      if (/Explore Pro|active Pro (plan|pass)|Pro pass|part of Pro\b|PapaCambridge Pro/.test(code)) offenders.push(file.slice(root.length));
    }
    expect(offenders).toEqual([]);
  });
});
