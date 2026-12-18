import SubjectPage, { generateMetadata as subjectMetadata } from "@/app/boards/[board]/[qualification]/[subject]/page";
import { generateMetadata as listingMetadata } from "@/app/boards/[board]/[qualification]/[subject]/past-papers/page";
import { generateMetadata as readerMetadata } from "@/app/boards/[board]/[qualification]/[subject]/past-papers/[item]/page";
import TopicalPapersPage, { generateMetadata as topicalMetadata } from "@/app/boards/[board]/[qualification]/[subject]/topical-papers/page";
import TopicPage, { generateMetadata as topicMetadata } from "@/app/boards/[board]/[qualification]/[subject]/topical-papers/[topic]/page";
import { metadata as rootMetadata } from "@/app/layout";
import { generateMetadata as productMetadata } from "@/app/products/[slug]/page";
import { generateMetadata as productsMetadata } from "@/app/products/page";
import { FreeAccessGate, FreeUseNote, type FreeSubject } from "@/components/access/free-access";
import { AppProviders } from "@/components/providers";
import { PRODUCTS_PER_PAGE, StoreCatalog } from "@/components/store/catalog";
import { getSubject } from "@/data/curriculum";
import { freeAccessOffer } from "@/data/free-access-offers";
import { getPastPapers } from "@/data/past-papers";
import { getProduct, getProducts, PRODUCT_TYPES } from "@/data/products";
import { CATALOG_SECTIONS, MAIN_CATEGORIES, readSection, sectionOf } from "@/data/resource-catalog";
import { getTopics } from "@/data/topics";
import { FREE_LIMIT_FIXTURE_MARKER, SAMPLE_FREE_LIMITS } from "@/lib/access/free-limits-fixtures";
import { FREE_LIMITS, freeLimit } from "@/lib/access/free-limits";
import { FREE_USE_KEY, resetFreeUse } from "@/lib/access/free-use";
import { freeAccess, type ResourceRef, type Viewer } from "@/lib/access/resource-access";
import { DEMO_ACCOUNT_KEY, SAMPLE_STUDENT } from "@/lib/demo-state";
import { routes } from "@/lib/routes";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { Metadata } from "next";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * The unified catalogue (owner brief, 14 Dec 2026): three main categories, no free or paid
 * grouping, free access decided by central limits, purchases and plans (never by the category
 * alone), and one canonical, described page per resource.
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
const PHYSICS = { board: "caie", qualification: "igcse", subject: "physics-0625" } as const;
const MATHS_SUBJECT: FreeSubject = { board: "caie", qualification: "igcse", key: "caie/igcse/mathematics-0580", label: "Mathematics 0580" };
const PACKS = /\bpacks?\b/i;
const FREE_OR_PAID_GROUP = /^(free|paid)\b|with a student plan|·\s*free\b/i;

const noSearch = Promise.resolve({});
const guest: Viewer = { signedIn: false, owned: [], plan: null };
const mathsTopical: ResourceRef = { id: "caie-igcse-mathematics-0580-topical-papers", board: "caie", qualification: "igcse", inPlan: false, meter: "topical-papers" };

function renderWithProviders(ui: ReactNode) {
  return render(<AppProviders>{ui}</AppProviders>);
}

beforeEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
  resetFreeUse();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("catalogue sections", () => {
  it("leads with Compiled, Yearly Solved, Topical Solved and Topical Past Papers, and gives every product type one section", () => {
    expect(MAIN_CATEGORIES.map((section) => section.title)).toEqual(["Compiled Past Papers", "Yearly Solved Past Papers", "Topical Solved Past Papers", "Topical Past Papers"]);
    expect(CATALOG_SECTIONS.slice(0, 4).map((section) => section.id)).toEqual(MAIN_CATEGORIES.map((section) => section.id));
    // The other products stay reachable, as sections after the main ones.
    expect(CATALOG_SECTIONS.slice(4).map((section) => section.title)).toEqual(["Predicted Papers", "Practice/Mock Papers", "Premium Notes/Books"]);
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

describe("free access limits", () => {
  it("sets no limit in an ordinary build, so nothing is limited, counted or stored", async () => {
    vi.stubEnv("PC_FIXTURES", "0");
    expect(FREE_LIMITS).toEqual({ "past-papers": null, "yearly-solved-papers": null, "topical-solved-papers": null, "topical-papers": null });
    for (const meter of ["past-papers", "yearly-solved-papers", "topical-solved-papers", "topical-papers"] as const) expect(freeLimit(meter)).toBeNull();
    expect(freeAccess(guest, mathsTopical, { used: ["a", "b", "c", "d"], item: "e" })).toEqual({ status: "free", limit: null, used: 4, count: false });
    const offer = freeAccessOffer("caie", "igcse", "mathematics-0580", "topical-papers");
    renderWithProviders(
      <>
        <FreeUseNote meter="topical-papers" subject={MATHS_SUBJECT} offer={offer} />
        <FreeAccessGate meter="topical-papers" subject={MATHS_SUBJECT} item="algebra" offer={offer}>
          <p>The topic&rsquo;s questions</p>
        </FreeAccessGate>
      </>,
    );
    expect(await screen.findByText("The topic’s questions")).toBeInTheDocument();
    expect(document.querySelector(".flimit-note, .flimit")).toBeNull();
    expect(window.sessionStorage.getItem(FREE_USE_KEY)).toBeNull();
  });

  it("loads the sample limits and the reset control behind the literal guard, and checks the build drops them", () => {
    const read = (path: string) => readFileSync(resolve(import.meta.dirname, "..", path), "utf8");
    expect(read("lib/access/free-limits.ts")).toMatch(/if \(process\.env\.PC_FIXTURES === "1"\) return SAMPLE_FREE_LIMITS\[meter\];/);
    const panel = read("components/access/free-access.tsx");
    const reset = panel.indexOf("Reset sample free use");
    expect(panel.slice(reset - 300, reset)).toContain('process.env.PC_FIXTURES === "1"');
    const bundleCheck = readFileSync(resolve(import.meta.dirname, "../../scripts/check-fixtures-bundle.mjs"), "utf8");
    for (const marker of [FREE_LIMIT_FIXTURE_MARKER, "Reset sample free use"]) expect(bundleCheck).toContain(marker);
  });

  it("uses labelled sample limits in the fixture environment, and none for Yearly or Topical Solved Past Papers", () => {
    expect(freeLimit("past-papers")).toBe(SAMPLE_FREE_LIMITS["past-papers"]);
    expect(freeLimit("topical-papers")).toMatchObject({ items: 2, per: "subject", resets: null, sample: FREE_LIMIT_FIXTURE_MARKER });
    expect(freeLimit("yearly-solved-papers")).toBeNull();
    expect(freeLimit("topical-solved-papers")).toBeNull();
  });

  it("opens new items within the limit, counts each once, keeps opened ones open and locks the next", () => {
    expect(freeAccess(guest, mathsTopical, { used: [], item: "algebra" })).toMatchObject({ status: "free", used: 1, count: true });
    expect(freeAccess(guest, mathsTopical, { used: ["algebra"], item: "algebra" })).toMatchObject({ status: "free", used: 1, count: false });
    expect(freeAccess(guest, mathsTopical, { used: ["algebra"], item: "number" })).toMatchObject({ status: "free", used: 2, count: true });
    expect(freeAccess(guest, mathsTopical, { used: ["algebra", "number"], item: "number" })).toMatchObject({ status: "free", count: false });
    expect(freeAccess(guest, mathsTopical, { used: ["algebra", "number"], item: "geometry" })).toMatchObject({ status: "limit-reached", used: 2 });
  });

  it("never limits a product the student owns, and limits by access, never by the category alone", () => {
    const owner: Viewer = { signedIn: true, owned: [mathsTopical.id], plan: null };
    expect(freeAccess(owner, mathsTopical, { used: ["a", "b"], item: "c" })).toEqual({ status: "open", via: "owned" });
    // Owning another subject's product of the same category lifts nothing here.
    const otherOwner: Viewer = { signedIn: true, owned: ["caie-igcse-physics-0625-topical-papers"], plan: null };
    expect(freeAccess(otherOwner, mathsTopical, { used: ["a", "b"], item: "c" }).status).toBe("limit-reached");
    // A plan opens it only once the plan is confirmed to include it, for this board and level.
    const plan: Viewer = { signedIn: true, owned: [], plan: { state: "active", board: "caie", qualification: "igcse" } };
    const reached = freeAccess(plan, mathsTopical, { used: ["a", "b"], item: "c" });
    expect(reached).toMatchObject({ status: "limit-reached", access: { planNote: "not-included" } });
    expect(freeAccess(plan, { ...mathsTopical, inPlan: true }, { used: ["a", "b"], item: "c" })).toEqual({ status: "open", via: "plan" });
    const otherBoard: Viewer = { signedIn: true, owned: [], plan: { state: "active", board: "edexcel", qualification: "igcse" } };
    expect(freeAccess(otherBoard, { ...mathsTopical, inPlan: true }, { used: ["a", "b"], item: "c" })).toMatchObject({ access: { planNote: "other-board" } });
    // A resource no limit covers isn't limited, whatever its category.
    expect(freeAccess(guest, { ...mathsTopical, meter: undefined }, { used: ["a", "b"], item: "c" })).toMatchObject({ status: "free", limit: null });
  });

  it("keeps board, level and subject in both ways to get more", () => {
    const offer = freeAccessOffer("caie", "igcse", "mathematics-0580", "topical-papers");
    expect(offer.category).toEqual({ id: "topical-papers", title: "Topical Past Papers", href: "/products?type=topical-papers&board=caie&qualification=igcse" });
    expect(offer.product).toMatchObject({ slug: "caie-igcse-mathematics-0580-topical-papers", href: "/products/caie-igcse-mathematics-0580-topical-papers", buyable: true });
    expect(offer.plan).toEqual({ href: "/pricing?board=caie&level=igcse#plans", names: [], level: "CAIE IGCSE" });
    // Past papers' product for a subject is its Compiled Past Papers, in that category.
    const papers = freeAccessOffer("caie", "igcse", "mathematics-0580", "past-papers");
    expect(papers.product?.slug).toBe(getProduct("caie-igcse-mathematics-0580-compiled-past-papers")?.slug ?? undefined);
    expect(papers.category).toEqual({ id: "past-papers", title: "Compiled Past Papers", href: "/products?type=compiled-past-papers&board=caie&qualification=igcse" });
  });
});

describe("free access on resource pages (fixture environment)", () => {
  const topics = getTopics(getSubject("caie", "igcse", "mathematics-0580")!);

  async function openTopic(params: Record<string, string>, topic: string) {
    nav.pathname = routes.topic(params.board as "caie", params.qualification!, params.subject!, topic);
    const ui = await TopicPage({ params: Promise.resolve({ ...params, topic }), searchParams: noSearch } as PageProps<"/boards/[board]/[qualification]/[subject]/topical-papers/[topic]">);
    return renderWithProviders(ui);
  }

  it("opens the free topics, then explains the limit with both options and a sign-in for visitors", async () => {
    for (const topic of topics.slice(0, 2)) {
      await openTopic(MATHS, topic.slug);
      await waitFor(() => expect(JSON.parse(window.sessionStorage.getItem(FREE_USE_KEY) ?? "{}")["topical-papers|caie/igcse/mathematics-0580"]).toContain(topic.slug));
      expect(screen.queryByRole("heading", { name: /You’ve used the free topics/ })).toBeNull();
      cleanup();
    }
    await openTopic(MATHS, topics[2]!.slug);
    const panel = (await screen.findByRole("heading", { level: 2, name: "You’ve used the free topics for Mathematics 0580" })).closest("section")!;
    // The page, its title and its links stay; only the questions are replaced.
    expect(screen.getByRole("heading", { level: 1, name: topics[2]!.name })).toBeInTheDocument();
    expect(within(panel).getByText(/Free access includes 2 topics per subject/)).toBeInTheDocument();
    expect(within(panel).getByText(FREE_LIMIT_FIXTURE_MARKER)).toBeInTheDocument();
    expect(within(panel).getByText("Option A · with a Student Plan")).toBeInTheDocument();
    expect(within(panel).getByText(/Which plans include them isn’t confirmed yet/)).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: "See Student Plans" })).toHaveAttribute("href", "/pricing?board=caie&level=igcse#plans");
    expect(within(panel).getByText("Option B · buy it on its own")).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: "See Mathematics 0580 Topical Past Papers" })).toHaveAttribute("href", "/products/caie-igcse-mathematics-0580-topical-papers");
    expect(within(panel).getByRole("link", { name: "Sign in" }).getAttribute("href")).toContain(encodeURIComponent(nav.pathname));
    expect(within(panel).getByRole("button", { name: "Reset sample free use" })).toBeInTheDocument();
    expect(panel.textContent).not.toMatch(PACKS);
    cleanup();
    // A topic already opened stays open.
    await openTopic(MATHS, topics[0]!.slug);
    await waitFor(() => expect(screen.queryByRole("heading", { name: /You’ve used the free topics/ })).toBeNull());
  });

  it("never limits a subject whose product the student owns, and says why", async () => {
    window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(SAMPLE_STUDENT));
    const physicsTopics = getTopics(getSubject("caie", "igcse", "physics-0625")!);
    for (const topic of physicsTopics.slice(0, 4)) {
      await openTopic(PHYSICS, topic.slug);
      await waitFor(() => expect(screen.getAllByRole("heading", { level: 1 }).length).toBeGreaterThan(0));
      expect(screen.queryByRole("heading", { name: /You’ve used the free/ })).toBeNull();
      cleanup();
    }
    expect(window.sessionStorage.getItem(FREE_USE_KEY)).toBeNull();
    renderWithProviders(await TopicalPapersPage({ params: Promise.resolve(PHYSICS), searchParams: noSearch } as PageProps<"/boards/[board]/[qualification]/[subject]/topical-papers">));
    expect(await screen.findByText("No free limit: included with Physics 0625 Topical Past Papers.")).toBeInTheDocument();
  });

  it("says how much of the free part is used on the topic list", async () => {
    await openTopic(MATHS, topics[0]!.slug);
    await waitFor(() => expect(window.sessionStorage.getItem(FREE_USE_KEY)).not.toBeNull());
    cleanup();
    renderWithProviders(await TopicalPapersPage({ params: Promise.resolve(MATHS), searchParams: noSearch } as PageProps<"/boards/[board]/[qualification]/[subject]/topical-papers">));
    expect(await screen.findByText("Free access: 1 of 2 topics opened for Mathematics 0580.")).toBeInTheDocument();
  });

  it("replaces a locked paper in the reader with the panel, keeping its page title and a way back", async () => {
    const offer = freeAccessOffer("caie", "igcse", "mathematics-0580", "past-papers");
    window.sessionStorage.setItem(FREE_USE_KEY, JSON.stringify({ "past-papers|caie/igcse/mathematics-0580": ["a", "b", "c"] }));
    renderWithProviders(
      <FreeAccessGate
        meter="past-papers"
        subject={MATHS_SUBJECT}
        item="2025-mj-42"
        offer={offer}
        intro={<h1>Paper 42 · May June 2025</h1>}
        back={{ label: "All Mathematics 0580 past papers", href: routes.pastPapers("caie", "igcse", "mathematics-0580") }}
      >
        <p>The reader</p>
      </FreeAccessGate>,
    );
    expect(await screen.findByRole("heading", { level: 2, name: "You’ve used the free past papers for Mathematics 0580" })).toBeInTheDocument();
    expect(screen.queryByText("The reader")).toBeNull();
    expect(screen.getByRole("heading", { level: 1, name: "Paper 42 · May June 2025" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "All Mathematics 0580 past papers" })).toHaveAttribute("href", "/boards/caie/igcse/mathematics-0580/past-papers");
  });
});

describe("search metadata", () => {
  const described = (metadata: Metadata) => ({ title: String(metadata.title), description: String(metadata.description), canonical: metadata.alternates?.canonical });

  it("gives every resource page its own title, description and canonical URL", async () => {
    const collection = getPastPapers(getSubject("caie", "igcse", "mathematics-0580")!)!;
    const paper = collection.groups[0]!.papers[0]!;
    const topic = getTopics(getSubject("caie", "igcse", "mathematics-0580")!)[0]!;
    const pages = [
      [await subjectMetadata({ params: Promise.resolve(MATHS) } as never), routes.subject("caie", "igcse", "mathematics-0580")],
      [await listingMetadata({ params: Promise.resolve(MATHS) } as never), routes.pastPapers("caie", "igcse", "mathematics-0580")],
      [await readerMetadata({ params: Promise.resolve({ ...MATHS, item: paper.slug }) } as never), routes.paper("caie", "igcse", "mathematics-0580", paper.slug)],
      [await topicalMetadata({ params: Promise.resolve(MATHS) } as never), routes.topical("caie", "igcse", "mathematics-0580")],
      [await topicMetadata({ params: Promise.resolve({ ...MATHS, topic: topic.slug }) } as never), routes.topic("caie", "igcse", "mathematics-0580", topic.slug)],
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
    // A subject page links its papers, solutions and topical papers.
    renderWithProviders(await SubjectPage({ params: Promise.resolve(MATHS), searchParams: noSearch } as never));
    expect(screen.getByRole("link", { name: /^Past papers/ })).toHaveAttribute("href", routes.pastPapers("caie", "igcse", "mathematics-0580"));
    expect(screen.getByRole("link", { name: /^Yearly solved past papers/ })).toHaveAttribute("href", "/products/caie-igcse-mathematics-0580-yearly-solved-papers");
    expect(screen.getByRole("link", { name: /^Topical solved past papers/ })).toHaveAttribute("href", "/products/caie-igcse-mathematics-0580-topical-solved-papers");
    expect(screen.getByRole("link", { name: /^Topical papers|^Topical past papers/ })).toHaveAttribute("href", routes.topical("caie", "igcse", "mathematics-0580"));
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
