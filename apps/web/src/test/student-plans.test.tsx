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
  it("say plainly that the page isn't available, name the plans that include it and link the closest real page", () => {
    nav.slug = ["mock-papers"];
    renderWithProviders(<PrototypePlaceholder />);
    expect(screen.getByRole("heading", { level: 1, name: "Mocks / Practice Papers" })).toBeInTheDocument();
    expect(screen.getByText("Not available yet")).toBeInTheDocument();
    expect(screen.getByText("Included in the Premium plan")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See the Premium plan" })).toHaveAttribute("href", "/pricing#plan-premium");
    // Nothing is invented: no papers, dates or prices.
    expect(document.body.textContent).not.toMatch(/\$\d|\b20\d\d\b.*paper|download/i);
  });

  it("show no plan line where the item isn't part of a plan", () => {
    nav.slug = ["grade-thresholds"];
    renderWithProviders(<PrototypePlaceholder />);
    expect(screen.getByRole("heading", { level: 1, name: "Grade Thresholds" })).toBeInTheDocument();
    expect(screen.queryByText(/Included in/)).toBeNull();
    expect(screen.getByRole("link", { name: "Find past papers" })).toHaveAttribute("href", "/boards/caie/past-papers");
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
    nav.search = new URLSearchParams("category=full-syllabus");
    renderWithProviders(<CourseCatalog />);
    expect(screen.getByText("No Full Syllabus Video Courses yet")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "See all courses" })).toBeInTheDocument();
  });
});

describe("Student Plan wording", () => {
  it("names the package a feature needs, and only says 'every Student Plan' when every plan has it", () => {
    expect(plansLabel("assistant-more")).toBe("Every Student Plan");
    expect(plansLabel("topical-papers")).toBe("Pro and Premium plans");
    expect(plansLabel("yearly-papers")).toBe("Premium plan");
    expect(includedInText("crash-course")).toBe("Included in every Student Plan");
    expect(planHref("pro")).toBe("/pricing#plan-pro");
    expect(planHref()).toBe("/pricing");

    expect(requiredPlan("topic-questions")?.id).toBe("pro");
    expect(planTag("topic-questions")).toBe("Pro plan");
    expect(planIncludedTag("topic-questions")).toBe("Included with Pro");
    expect(planPhrase("topic-questions")).toBe("the Pro and Premium plans");
    expect(planCta("topic-questions")).toEqual({ label: "See the Pro plan", href: "/pricing#plan-pro" });

    expect(planTag("solving-videos")).toBe("Premium plan");
    expect(planCta("solving-videos")).toEqual({ label: "See the Premium plan", href: "/pricing#plan-premium" });

    expect(requiredPlan("study-assistant")).toBeNull();
    expect(planTag("study-assistant")).toBe("Student Plan");
    expect(planPhrase("study-assistant")).toBe("every Student Plan");
    expect(planCta("study-assistant")).toEqual({ label: "See Student Plans", href: "/pricing" });

    // Where the owner's package list doesn't say (topic videos), no package is named.
    expect(planTag("revision-videos")).toBe("Student Plan");
    expect(planPhrase("revision-videos")).toBe("a Student Plan");
    expect(toolBadges("revision-videos", "free").map((badge) => badge.label)).not.toContain("Pro");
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
