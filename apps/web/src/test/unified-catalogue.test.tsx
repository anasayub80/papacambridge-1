import SubjectPage, { generateMetadata as subjectMetadata } from "@/app/boards/[board]/[qualification]/[subject]/page";
import PastPapersPage, { generateMetadata as listingMetadata } from "@/app/boards/[board]/[qualification]/[subject]/past-papers/page";
import PaperReaderPage, { generateMetadata as readerMetadata } from "@/app/boards/[board]/[qualification]/[subject]/past-papers/[item]/page";
import { metadata as rootMetadata } from "@/app/layout";
import { generateMetadata as productMetadata } from "@/app/products/[slug]/page";
import { generateMetadata as productsMetadata } from "@/app/products/page";
import { AppProviders } from "@/components/providers";
import { PRODUCTS_PER_PAGE, StoreCatalog } from "@/components/store/catalog";
import { getSubject } from "@/data/curriculum";
import { getPastPapers } from "@/data/past-papers";
import { getProduct, getProducts, PRODUCT_TYPES } from "@/data/products";
import { CATALOG_SECTIONS, MAIN_CATEGORIES, readSection, sectionOf } from "@/data/resource-catalog";
import { routes } from "@/lib/routes";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { Metadata } from "next";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * The unified catalogue (owner brief, 14 Dec 2026) and unlimited Free Past Papers (owner, 19 Dec
 * 2026): four main product categories, no free or paid grouping, unlimited Free Past Papers without
 * sign-in or usage limits, and one canonical, described page per resource.
 */

const nav = vi.hoisted(() => ({ search: new URLSearchParams(), pathname: "/" }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => nav.search,
  usePathname: () => nav.pathname,
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT ${url}`);
  },
}));

// PDF.js cannot run in jsdom (the reader's module is imported for its metadata only).
vi.mock("@/components/workspace/pdf-engine", () => ({
  loadPdfJs: vi.fn(() => new Promise(() => { })),
  openPdf: vi.fn(() => ({ promise: new Promise(() => { }), destroy: vi.fn() })),
}));

const MATHS = { board: "caie", qualification: "igcse", subject: "mathematics-0580" } as const;
const PACKS = /\bpacks?\b/i;
const FREE_OR_PAID_GROUP = /^(free|paid)\b|with a student plan|·\s*free\b/i;

const noSearch = Promise.resolve({});

function renderWithProviders(ui: ReactNode) {
  return render(<AppProviders>{ui}</AppProviders>);
}

beforeEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("catalogue sections", () => {
  it("leads with Compiled, Yearly Solved, Topical Solved and Topical Past Papers, and gives every product type one section", () => {
    expect(MAIN_CATEGORIES.map((section) => section.title)).toEqual(["Compiled Past Papers", "Yearly Solved Past Papers", "Topical Solved Past Papers", "Topical Past Papers"]);
    expect(CATALOG_SECTIONS.slice(0, 4).map((section) => section.id)).toEqual(MAIN_CATEGORIES.map((section) => section.id));
    // The other products stay reachable, as sections after the main ones.
    expect(CATALOG_SECTIONS.slice(4).map((section) => section.title)).toEqual(["Predicted Papers", "Practice/Mock Papers", "Revision Notes"]);
    for (const type of PRODUCT_TYPES) expect(CATALOG_SECTIONS.filter((section) => section.types.includes(type.id)), type.id).toHaveLength(1);
    expect(sectionOf("compiled-past-papers").id).toBe("compiled-past-papers");
    // Old links to the category (its earlier ids) open Compiled Past Papers; anything unknown opens everything.
    expect(readSection("compiled-yearly")).toBe("compiled-past-papers");
    expect(readSection("past-papers")).toBe("compiled-past-papers");
    // Solved Past Papers' old id opens Yearly Solved Past Papers (18 Dec 2026).
    expect(readSection("solved-papers")).toBe("yearly-solved-papers");
    expect(readSection("topical-solved-papers")).toBe("topical-solved-papers");
    expect(readSection("lifetime-deal")).toBeUndefined();
    for (const section of CATALOG_SECTIONS) {
      expect(section.title).not.toMatch(PACKS);
      expect(section.description).not.toMatch(PACKS);
      expect(section.title).not.toMatch(FREE_OR_PAID_GROUP);
    }
  });
});

describe("the products catalogue", () => {
  function renderCatalog(search = "", board: string | null = "caie") {
    nav.search = new URLSearchParams(search);
    window.history.replaceState(null, "", `/products${search ? `?${search}` : ""}`);
    if (board) window.localStorage.setItem("pc_selected_board", board);
    return renderWithProviders(<StoreCatalog />);
  }
  const sections = () => Array.from(document.querySelectorAll<HTMLElement>(".scsec"));
  const hrefsIn = (root: ParentNode) => Array.from(root.querySelectorAll(".sgrid .scard__link")).map((link) => link.getAttribute("href")!);
  const categories = () => screen.getByRole("radiogroup", { name: "Category" });

  it("groups every product by category, the main ones first, with no free or paid grouping", () => {
    renderCatalog();
    const titles = screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent!.replace(/\s*\d+$/, ""));
    const listed = CATALOG_SECTIONS.filter((section) => getProducts().some((p) => p.board === "caie" && sectionOf(p.type).id === section.id)).map((s) => s.title);
    expect(titles).toEqual(listed);
    expect(titles.slice(0, 4)).toEqual(["Compiled Past Papers", "Yearly Solved Past Papers", "Topical Solved Past Papers", "Topical Past Papers"]);
    for (const heading of screen.getAllByRole("heading")) expect(heading.textContent).not.toMatch(FREE_OR_PAID_GROUP);
    for (const section of sections()) {
      const title = section.querySelector("h2")!.textContent!.replace(/\s*\d+$/, "");
      const { types } = CATALOG_SECTIONS.find((s) => s.title === title)!;
      const hrefs = hrefsIn(section);
      expect(hrefs.length, title).toBeGreaterThan(0);
      for (const href of hrefs) expect(types.some((type) => href.endsWith(`-${type}`)), href).toBe(true);
    }
    // The category strip: All, the main ones, then the other products as smaller choices.
    const radios = within(categories()).getAllByRole("radio");
    expect(radios.map((radio) => radio.getAttribute("aria-label")!.split(",")[0])).toEqual(["All products", ...CATALOG_SECTIONS.map((s) => s.title)]);
    expect(document.body.textContent).not.toMatch(PACKS);
  });

  it("opens a category's whole list from See all, and moves to its results", async () => {
    renderCatalog();
    const solved = sections().find((section) => section.querySelector("h2")!.textContent!.startsWith("Topical Solved Past Papers"))!;
    const seeAll = within(solved).getByRole("button", { name: /^See all \d+ products in Topical Solved Past Papers$/ });
    fireEvent.click(seeAll);
    expect(screen.getByRole("heading", { level: 1, name: "Topical Solved Past Papers" })).toBeInTheDocument();
    expect(within(categories()).getByRole("radio", { name: /^Topical Solved Past Papers,/ })).toHaveAttribute("aria-checked", "true");
    await waitFor(() => expect(new URLSearchParams(window.location.search).get("type")).toBe("topical-solved-papers"));
    const results = document.querySelector<HTMLElement>(".store__main")!;
    expect(document.activeElement).toBe(results);
    const hrefs = hrefsIn(results);
    expect(hrefs).toHaveLength(Math.min(PRODUCTS_PER_PAGE, getProducts().filter((p) => p.board === "caie" && p.type === "topical-solved-papers").length));
    for (const href of hrefs) expect(href).toMatch(/^\/products\/caie-.+-topical-solved-papers$/);
  });

  it("shows one subject's search as one grid in category order, not a section per card", () => {
    renderCatalog("q=0580");
    expect(sections()).toHaveLength(0);
    const types = hrefsIn(document).map((href) => getProduct(href.replace("/products/", ""))!.type);
    expect(types.map((type) => sectionOf(type).id)).toEqual(CATALOG_SECTIONS.map((section) => section.id));
  });

  it("reads an old link to the category as Compiled Past Papers, linking to the papers to read online", () => {
    renderCatalog("type=compiled-yearly&board=caie&qualification=igcse", null);
    expect(screen.getByRole("heading", { level: 1, name: "Compiled Past Papers" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Read question papers and mark schemes online" })).toHaveAttribute("href", routes.qualificationResource("caie", "igcse", "past-papers"));
    for (const href of hrefsIn(document)) expect(href).toMatch(/^\/products\/caie-igcse-.+-compiled-past-papers$/);
  });

  it("lists the selected board's products only, in every section", () => {
    renderCatalog("", "ib");
    expect(sections().length).toBeGreaterThan(0);
    for (const href of hrefsIn(document)) expect(href).toMatch(/^\/products\/ib-/);
    cleanup();
    renderCatalog("type=topical-papers", "caie");
    act(() => {
      window.localStorage.setItem("pc_selected_board", "edexcel");
      window.dispatchEvent(new Event("pc:board-change"));
    });
    for (const href of hrefsIn(document)) expect(href).toMatch(/^\/products\/edexcel-/);
  });
});

describe("unlimited Free Past Papers (no usage limits or paywall)", () => {
  const SRC = resolve(import.meta.dirname, "..");

  it("opens unlimited past papers in the same subject without sign-in, even when legacy pc_free_use_v1 data is present", async () => {
    const collection = getPastPapers(getSubject("caie", "igcse", "mathematics-0580")!)!;
    const papers = collection.groups.flatMap((group) => group.papers).slice(0, 5);
    expect(papers.length).toBeGreaterThanOrEqual(5);

    // Simulate a user who had already reached the retired 3-paper limit in this tab.
    window.sessionStorage.setItem(
      "pc_free_use_v1",
      JSON.stringify({ "past-papers|caie/igcse/mathematics-0580": papers.slice(0, 3).map((paper) => paper.slug) }),
    );

    // Listing shows no usage-limit note, sample-limit tag, paywall or purchase prompt.
    renderWithProviders(await PastPapersPage({ params: Promise.resolve(MATHS), searchParams: noSearch } as never));
    expect(screen.getByRole("heading", { level: 1, name: "Mathematics past papers" })).toBeInTheDocument();
    expect(document.querySelector(".flimit-note, .flimit")).toBeNull();
    expect(screen.queryByText(/Free access:/i)).toBeNull();
    expect(screen.queryByText(/Reset sample free use/i)).toBeNull();
    cleanup();

    // Opening 5 distinct papers (past the former 3-paper cap) as a guest renders the reader every time.
    for (const paper of papers) {
      renderWithProviders(
        await PaperReaderPage({
          params: Promise.resolve({ ...MATHS, item: paper.slug }),
          searchParams: noSearch,
        } as never),
      );
      expect(screen.queryByText(/You’ve used the free past papers/i)).toBeNull();
      expect(screen.queryByText(/Option A · with a Student Plan/i)).toBeNull();
      expect(screen.queryByText(/Option B · buy it on its own/i)).toBeNull();
      expect(screen.queryByText(/Reset sample free use/i)).toBeNull();
      expect(document.querySelector(".flimit, .flimit-note")).toBeNull();
      expect(screen.getAllByRole("button", { name: "Study Assistant" }).length).toBeGreaterThan(0);
      cleanup();
    }

    // No new free-paper quota tracking is written when opening papers from a clean tab.
    window.sessionStorage.clear();
    renderWithProviders(
      await PaperReaderPage({
        params: Promise.resolve({ ...MATHS, item: papers[4]!.slug }),
        searchParams: noSearch,
      } as never),
    );
    expect(window.sessionStorage.getItem("pc_free_use_v1")).toBeNull();
  });

  it("opens past papers across multiple boards and qualifications without limits in both fixture and ordinary builds", async () => {
    const targets = [
      { board: "caie", qualification: "as-a-level", subject: "accounting-9706" },
      { board: "edexcel", qualification: "gcse", subject: "mathematics-1ma1" },
      { board: "ib", qualification: "dp", subject: "mathematics-aa" },
    ] as const;

    for (const fixtureEnv of ["1", "0"] as const) {
      vi.stubEnv("PC_FIXTURES", fixtureEnv);
      for (const target of targets) {
        const subject = getSubject(target.board, target.qualification, target.subject);
        if (!subject) continue;
        const collection = getPastPapers(subject);
        const firstPaper = collection?.groups[0]?.papers[0];
        expect(firstPaper, `${target.board}/${target.qualification}/${target.subject}`).toBeDefined();
        renderWithProviders(
          await PaperReaderPage({
            params: Promise.resolve({ ...target, item: firstPaper!.slug }),
            searchParams: noSearch,
          } as never),
        );
        expect(document.querySelector(".flimit, .flimit-note")).toBeNull();
        expect(screen.queryByText(/You’ve used the free/i)).toBeNull();
        cleanup();
      }
    }
  });

  it("keeps individual premium features in the viewer (such as Study Assistant) governed by their existing plan rules", async () => {
    const collection = getPastPapers(getSubject("caie", "igcse", "mathematics-0580")!)!;
    const paper = collection.groups[0]!.papers[0]!;
    renderWithProviders(
      await PaperReaderPage({
        params: Promise.resolve({ ...MATHS, item: paper.slug }),
        searchParams: noSearch,
      } as never),
    );
    fireEvent.click(screen.getAllByRole("button", { name: "Study Assistant" })[0]!);
    const panel = await screen.findByRole("complementary", { name: "Study assistant" });
    expect(await within(panel).findByRole("link", { name: /Sign in/i })).toBeInTheDocument();
  });

  it("removes the retired free-paper quota modules, paywall UI, storage key and reset button from source", () => {
    for (const removed of [
      "components/access/free-access.tsx",
      "lib/access/free-limits.ts",
      "lib/access/free-limits-fixtures.ts",
      "lib/access/free-use.ts",
      "data/free-access-offers.ts",
    ]) {
      expect(existsSync(resolve(SRC, removed)), removed).toBe(false);
    }

    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) {
          if (name !== "test") walk(path);
        } else if (/\.(tsx?|css)$/.test(name)) files.push(path);
      }
    };
    walk(SRC);
    const retired = [
      /Reset sample free use/,
      /Sample limit for review, not approved/,
      /You’ve used the free/,
      /\bpc_free_use_v1\b/,
      /\b(FreeAccessGate|FreeUseNote|FreeLimitReached|freeLimit|SAMPLE_FREE_LIMITS)\b/,
      /\.flimit\b/,
    ];
    const offenders = files.flatMap((file) => {
      const text = readFileSync(file, "utf8");
      return retired.filter((pattern) => pattern.test(text)).map((pattern) => `${relative(SRC, file)} ${pattern}`);
    });
    expect(offenders).toEqual([]);

    const bundleCheck = readFileSync(resolve(SRC, "../scripts/check-fixtures-bundle.mjs"), "utf8");
    expect(bundleCheck).toContain("Sample limit for review, not approved");
    expect(bundleCheck).toContain("Reset sample free use");
  });
});

describe("search metadata", () => {
  const described = (metadata: Metadata) => ({ title: String(metadata.title), description: String(metadata.description), canonical: metadata.alternates?.canonical });

  it("gives every resource page its own title, description and canonical URL", async () => {
    const collection = getPastPapers(getSubject("caie", "igcse", "mathematics-0580")!)!;
    const paper = collection.groups[0]!.papers[0]!;
    const pages = [
      [await subjectMetadata({ params: Promise.resolve(MATHS) } as never), routes.subject("caie", "igcse", "mathematics-0580")],
      [await listingMetadata({ params: Promise.resolve(MATHS) } as never), routes.pastPapers("caie", "igcse", "mathematics-0580")],
      [await readerMetadata({ params: Promise.resolve({ ...MATHS, item: paper.slug }) } as never), routes.paper("caie", "igcse", "mathematics-0580", paper.slug)],
      [await productMetadata({ params: Promise.resolve({ slug: "caie-igcse-mathematics-0580-yearly-solved-papers" }) } as never), "/products/caie-igcse-mathematics-0580-yearly-solved-papers"],
      [await productMetadata({ params: Promise.resolve({ slug: "caie-igcse-mathematics-0580-topical-solved-papers" }) } as never), "/products/caie-igcse-mathematics-0580-topical-solved-papers"],
    ] as const;
    const seen = new Set<string>();
    for (const [metadata, canonical] of pages) {
      const { title, description, canonical: actual } = described(metadata);
      expect(actual, title).toBe(canonical);
      // Board, level and subject in every description, so no two subjects' pages read the same.
      expect(description, canonical).toMatch(/CAIE IGCSE Mathematics 0580/);
      expect(description.length, canonical).toBeLessThanOrEqual(200);
      expect(description, canonical).not.toMatch(PACKS);
      expect(seen.has(title), title).toBe(false);
      expect(seen.has(description), description).toBe(false);
      seen.add(title);
      seen.add(description);
    }
    // A subject page links its papers, solutions and Topical Past Papers (a product only, owner 18 Dec 2026).
    renderWithProviders(await SubjectPage({ params: Promise.resolve(MATHS), searchParams: noSearch } as never));
    expect(screen.getByRole("link", { name: /^Past papers/ })).toHaveAttribute("href", routes.pastPapers("caie", "igcse", "mathematics-0580"));
    expect(screen.getByRole("link", { name: /^Yearly solved past papers/ })).toHaveAttribute("href", "/products/caie-igcse-mathematics-0580-yearly-solved-papers");
    expect(screen.getByRole("link", { name: /^Topical solved past papers/ })).toHaveAttribute("href", "/products/caie-igcse-mathematics-0580-topical-solved-papers");
    expect(screen.getByRole("link", { name: /^Topical past papers/ })).toHaveAttribute("href", "/products/caie-igcse-mathematics-0580-topical-papers");
  });

  it("gives each catalogue category one canonical URL, filters and old names included", async () => {
    const meta = (search: Record<string, string>) => productsMetadata({ searchParams: Promise.resolve(search) } as never);
    expect((await meta({})).alternates?.canonical).toBe("/products");
    expect((await meta({ type: "yearly-solved-papers", board: "caie", qualification: "igcse" })).alternates?.canonical).toBe("/products?type=yearly-solved-papers");
    expect((await meta({ type: "topical-solved-papers" })).alternates?.canonical).toBe("/products?type=topical-solved-papers");
    expect((await meta({ type: "solved-papers" })).alternates?.canonical).toBe("/products?type=yearly-solved-papers");
    expect((await meta({ type: "compiled-yearly" })).alternates?.canonical).toBe("/products?type=compiled-past-papers");
    expect((await meta({ type: "past-papers" })).alternates?.canonical).toBe("/products?type=compiled-past-papers");
    expect((await meta({ type: "lifetime-deal" })).alternates?.canonical).toBe("/products");
    expect(String((await meta({ type: "topical-papers" })).title)).toBe("Topical Past Papers · Products");
  });

  it("keeps the prototype out of search indexes", () => {
    expect(rootMetadata.robots).toEqual({ index: false, follow: false });
  });
});
