/**
 * The feature discovery pages (owner brief, 19 Dec 2026, Phase 3): /features, /features/free and
 * /features/premium. Every feature grouped by category and linked to its landing page, each tier's
 * page listing only that tier, described for search, and reachable from the Features menu.
 */
import FeaturesPage, { metadata as allMeta } from "@/app/features/page";
import FreeFeaturesOverviewPage, { metadata as freeMeta } from "@/app/features/free/page";
import PremiumFeaturesPage, { metadata as premiumMeta } from "@/app/features/premium/page";
import { navMenus } from "@/components/header/nav-data";
import { AppProviders } from "@/components/providers";
import { FEATURE_CATEGORIES, FEATURES, featureAccess, featurePagePath } from "@/data/features/registry";
import { getBoardBySlug } from "@/data/boards";
import { render, screen, waitFor, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/features",
}));

const show = (page: ReactElement) => render(<AppProviders>{page}</AppProviders>);
const LEVELS = ["enhanced-ai-usage", "higher-ai-usage", "near-unlimited-ai-usage"];

beforeEach(() => {
  window.localStorage.setItem("pc_selected_board", "caie");
});

describe("feature discovery pages", () => {
  it("has its own title, description and canonical address on each page", () => {
    const metas = [allMeta, freeMeta, premiumMeta];
    expect(metas.map((meta) => meta.alternates?.canonical)).toEqual(["/features", "/features/free", "/features/premium"]);
    expect(new Set(metas.map((meta) => meta.title)).size).toBe(3);
    expect(new Set(metas.map((meta) => meta.description)).size).toBe(3);
    for (const meta of metas) {
      expect(String(meta.title).length).toBeLessThanOrEqual(60);
      expect(String(meta.description).length).toBeLessThanOrEqual(160);
      expect(meta.openGraph).toMatchObject({ type: "website", title: meta.title, url: meta.alternates?.canonical });
      expect(meta).not.toHaveProperty("robots");
    }
  });

  it("groups every feature by category, each linked to its landing page, the AI usage levels in one row", () => {
    const { container } = show(<FeaturesPage />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    const used = FEATURE_CATEGORIES.filter((category) => FEATURES.some((entry) => entry.category === category.id)).map((category) => category.title);
    const groups = screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);
    expect(groups.slice(0, used.length)).toEqual(used);
    for (const entry of FEATURES) {
      const page = featurePagePath(entry.id);
      if (!page) continue;
      const link = screen.getByRole("link", { name: LEVELS.includes(entry.id) ? new RegExp(`^${entry.name}`) : entry.name });
      expect(link, entry.id).toHaveAttribute("href", page);
    }
    const ai = within(screen.getByRole("region", { name: "AI learning" }));
    expect(ai.getByRole("heading", { level: 3, name: "AI usage across the plans" })).toBeInTheDocument();
    expect(ai.getByText("From Plus")).toBeInTheDocument();
    expect(ai.getByText("In Ultra")).toBeInTheDocument();
    // Structured data: the collection of feature pages it lists, on the production domain.
    const data = JSON.parse(container.querySelector('script[type="application/ld+json"]')!.textContent!);
    expect(data["@type"]).toBe("CollectionPage");
    expect(data.url).toBe("https://papacambridge.com/features");
    const urls = data.mainEntity.itemListElement.map((item: { url: string }) => item.url);
    expect(urls).toHaveLength(FEATURES.filter((entry) => featurePagePath(entry.id)).length);
    expect(urls).toContain("https://papacambridge.com/features/mcq-solver");
  });

  it("lists only the free features on /features/free and the premium ones on /features/premium", () => {
    const free = FEATURES.filter((entry) => featureAccess(entry).tier === "free").map((entry) => entry.name);
    expect(free).toEqual(["Flashcards", "MCQ Solver", "Basic Annotation"]);
    const { unmount } = show(<FreeFeaturesOverviewPage />);
    expect(screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual(expect.arrayContaining(free));
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(free.length);
    expect(screen.getByRole("link", { name: "Free" })).toHaveAttribute("aria-current", "page");
    expect(screen.queryByText("Premium", { selector: ".fo-item__tier" })).toBeNull();
    unmount();

    show(<PremiumFeaturesPage />);
    const names = screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
    expect(names).not.toEqual(expect.arrayContaining(["Flashcards"]));
    expect(names).toEqual(expect.arrayContaining(["Write Papers Online", "Mark My Answers", "Track Your Progress", "Study Assistant"]));
    expect(screen.getByRole("link", { name: "Premium" })).toHaveAttribute("aria-current", "page");
  });

  it("offers the plans on the chosen board, and is reached from the Features menu", async () => {
    show(<PremiumFeaturesPage />);
    await waitFor(() => expect(screen.getByRole("link", { name: /^Explore Student Plans/ })).toHaveAttribute("href", "/pricing?board=caie#plans"));
    const groups = navMenus(getBoardBySlug("caie")).find((menu) => menu.id === "features")!.groups;
    expect(groups.map((group) => group.more?.href)).toEqual(["/features/free", "/features/premium"]);
  });
});
