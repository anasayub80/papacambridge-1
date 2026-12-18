import { CartDrawer } from "@/components/header/cart-drawer";
import { AppProviders } from "@/components/providers";
import { CART_SUGGESTION_LIMIT } from "@/components/store/cart-suggestions";
import { ProductCover } from "@/components/store/product-cover";
import { CART_STORAGE_KEY, parseCart, useCart } from "@/context/cart-provider";
import { getStoreProducts, PRODUCT_TYPES, productBoards, productConfiguration } from "@/data/products";
import { CATALOG_SECTIONS } from "@/data/resource-catalog";
import { isPurchasable } from "@/lib/commerce/configuration";
import {
  catalogFacets,
  catalogParams,
  catalogSorts,
  changeQuery,
  filterCatalog,
  matchesSearch,
  readCatalogQuery,
  sortCatalog,
  type CatalogQuery,
} from "@/lib/commerce/catalog";
import {
  cartRecommendations,
  COMPLEMENTS,
  productPageRecommendations,
  recommendationPool,
  sameSyllabus,
} from "@/lib/commerce/recommend";
import { configuredCartItem, isOrderable, needsOptions, simpleCartItem, type StoreProduct } from "@/lib/commerce/store-product";
import { DEMO_OWNED_KEY } from "@/lib/demo-state";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useEffect } from "react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/",
}));

const catalog = getStoreProducts();
const bySlug = (slug: string) => catalog.find((product) => product.slug === slug)!;
const MATHS_PREDICTED = bySlug("caie-igcse-mathematics-0580-predicted-papers");
const MATHS_TOPICAL = bySlug("caie-igcse-mathematics-0580-topical-papers");
const MATHS_NOTES = bySlug("caie-igcse-mathematics-0580-notes-and-books");
const IB_NOTES = catalog.find((product) => product.board === "ib")!;
const params = (search: string) => new URLSearchParams(search);
/** The cart line for a pack's first orderable variation (fixture data). */
const configuredLine = (product: StoreProduct) => {
  const config = productConfiguration(product.slug)!;
  return configuredCartItem(product, config, config.variations.find(isPurchasable)!);
};

describe("recommendations", () => {
  it("pair other categories for the same syllabus, in the editorial order, and never the product itself", () => {
    for (const current of catalog) {
      const { pair, related } = productPageRecommendations(current, catalog);
      expect(pair.length).toBeLessThanOrEqual(3);
      expect(related.length).toBeLessThanOrEqual(4);
      for (const product of pair) {
        expect(sameSyllabus(product, current)).toBe(true);
        expect(product.type).not.toBe(current.type);
      }
      const order = COMPLEMENTS[current.type];
      expect(pair.map((p) => order.indexOf(p.type))).toEqual([...pair.map((p) => order.indexOf(p.type))].sort((a, b) => a - b));
      const shown = [...pair, ...related].map((p) => p.slug);
      expect(shown).not.toContain(current.slug);
      expect(new Set(shown).size).toBe(shown.length);
      for (const product of related) {
        expect(product.board).toBe(current.board);
        expect(product.qualification.slug).toBe(current.qualification.slug);
      }
    }
  });

  it("fill related products with the same category for related syllabuses only after the syllabus runs out", () => {
    const { pair, related, relatedSameSyllabus } = productPageRecommendations(MATHS_PREDICTED, catalog);
    expect(pair.map((p) => p.type)).toEqual(["yearly-solved-papers", "topical-papers", "practice-papers"]);
    expect(related.slice(0, 3).map((p) => p.type)).toEqual(["compiled-past-papers", "notes-and-books", "topical-solved-papers"]);
    for (const product of related.slice(3)) {
      expect(product.type).toBe("predicted-papers");
      expect(product.subject.group).toBe(MATHS_PREDICTED.subject.group);
      expect(product.subject.slug).not.toBe(MATHS_PREDICTED.subject.slug);
    }
    expect(relatedSameSyllabus).toBe(related.length <= 3);
  });

  it("leave out the cart, owned and unavailable products, and hide when nothing qualifies", () => {
    const exclude = ["caie-igcse-mathematics-0580-yearly-solved-papers", "caie-igcse-mathematics-0580-topical-solved-papers", "caie-igcse-mathematics-0580-topical-papers"];
    const { pair } = productPageRecommendations(MATHS_PREDICTED, catalog, {
      exclude,
      isAvailable: (product) => product.type !== "practice-papers",
    });
    expect(pair.map((p) => p.type)).toEqual(["compiled-past-papers", "notes-and-books"]);
    // IB has notes only: nothing to pair, so the section is hidden rather than filled at random.
    expect(productPageRecommendations(IB_NOTES, catalog).pair).toEqual([]);
  });

  it("give the same answer from the server's short pool as from the whole catalog", () => {
    for (const current of [MATHS_PREDICTED, MATHS_NOTES, IB_NOTES]) {
      const pool = recommendationPool(current, catalog);
      expect(productPageRecommendations(current, pool)).toEqual(productPageRecommendations(current, catalog));
    }
  });

  it("suggest for the cart only complements of the subjects in it, newest first, never what is in it or owned", () => {
    const physics = bySlug("caie-igcse-physics-0625-topical-papers");
    const picks = cartRecommendations([MATHS_TOPICAL.slug, physics.slug], catalog, { exclude: ["caie-igcse-physics-0625-topical-solved-papers"] });
    expect(picks).toHaveLength(3);
    expect(picks[0]!.subject.slug).toBe(physics.subject.slug);
    expect(picks[1]!.subject.slug).toBe(MATHS_TOPICAL.subject.slug);
    const slugs = picks.map((p) => p.slug);
    expect(slugs).not.toContain(MATHS_TOPICAL.slug);
    expect(slugs).not.toContain(physics.slug);
    expect(slugs).not.toContain("caie-igcse-physics-0625-topical-solved-papers");
    for (const pick of picks) expect([physics, MATHS_TOPICAL].some((seed) => sameSyllabus(seed, pick))).toBe(true);
    expect(cartRecommendations([], catalog)).toEqual([]);
    expect(cartRecommendations(["pro-june-2027", "course-x"], catalog)).toEqual([]);
  });
});

describe("catalog query", () => {
  it("reads the URL and drops what it cannot show", () => {
    expect(readCatalogQuery(params("type=yearly-solved-papers&board=caie&qualification=igcse&code=0580&q=%20maths%20&sort=name-desc"), catalog)).toEqual({
      type: "yearly-solved-papers",
      board: "caie",
      qualification: "igcse",
      code: "0580",
      q: "maths",
      sort: "name-desc",
    });
    expect(readCatalogQuery(params("type=bundle&board=nowhere&qualification=igcse&subject=alchemy&code=9999&sort=cheapest"), catalog)).toEqual({
      sort: "recommended",
    });
    // Price sorts exist once a pack has a confirmed price (the fixtures have some).
    expect(readCatalogQuery(params("sort=price-asc"), catalog)).toEqual({ sort: "price-asc" });
    expect(readCatalogQuery(params("sort=price-asc"), catalog.map((p) => ({ ...p, price: null })))).toEqual({ sort: "recommended" });
    // A level without a board, or a level the board doesn't have, is dropped.
    expect(readCatalogQuery(params("qualification=igcse"), catalog)).toEqual({ sort: "recommended" });
    expect(readCatalogQuery(params("board=ib&qualification=igcse"), catalog)).toEqual({ board: "ib", sort: "recommended" });
  });

  it("writes only what is set", () => {
    expect(catalogParams({ type: "notes-and-books", q: "  ", sort: "recommended" })).toEqual({
      type: "notes-and-books",
      board: null,
      qualification: null,
      subject: null,
      code: null,
      q: null,
      sort: null,
    });
  });

  it("keeps the query consistent when a filter changes", () => {
    const query: CatalogQuery = { board: "caie", qualification: "igcse", subject: "mathematics", code: "0580", sort: "recommended" };
    expect(changeQuery(query, { board: "ib" })).toEqual({ board: "ib", subject: "mathematics", sort: "recommended" });
    expect(changeQuery(query, { qualification: "o-level" })).toEqual({ board: "caie", qualification: "o-level", subject: "mathematics", sort: "recommended" });
    expect(changeQuery(query, { subject: undefined })).toEqual({ board: "caie", qualification: "igcse", sort: "recommended" });
    expect(changeQuery(query, { type: "topical-solved-papers" })).toEqual({ ...query, type: "topical-solved-papers" });
  });

  it("matches every search word, alias codes included", () => {
    expect(matchesSearch(MATHS_TOPICAL, "MATHS")).toBe(true);
    expect(matchesSearch(bySlug("caie-igcse-physics-0625-topical-papers"), "maths")).toBe(false);
    expect(matchesSearch(MATHS_TOPICAL, "mathematics 0580 topical")).toBe(true);
    expect(matchesSearch(MATHS_TOPICAL, "mathematics 0625")).toBe(false);
    const aliased = catalog.find((product) => (product.subject.aliasCodes ?? []).length > 0)!;
    expect(aliased).toBeDefined();
    const alias = aliased.subject.aliasCodes![0]!;
    expect(filterCatalog(catalog, { code: alias, sort: "recommended" })).toContain(aliased);
  });

  it("counts each filter as if it were the only one changing", () => {
    const facets = catalogFacets(catalog, { type: "yearly-solved-papers", board: "caie", sort: "recommended" });
    // Facets are the catalogue's categories (yearly products count as Past Papers), not product types.
    expect(facets.types.map((t) => t.value)).toEqual(CATALOG_SECTIONS.map((s) => s.id));
    expect(facets.types.find((t) => t.value === "compiled-past-papers")!.count).toBe(
      catalog.filter((p) => p.board === "caie" && p.type === "compiled-past-papers").length,
    );
    expect(facets.types.find((t) => t.value === "notes-and-books")!.count).toBe(
      catalog.filter((p) => p.board === "caie" && p.type === "notes-and-books").length,
    );
    // The fixture environment adds one pack each for Edexcel, AQA and SQA (other boards' options).
    expect(facets.boards.map((b) => b.value)).toEqual(productBoards());
    expect(facets.boards.find((b) => b.value === "ib")!.count).toBe(0);
    expect(facets.qualifications.reduce((sum, q) => sum + q.count, 0)).toBe(filterCatalog(catalog, { type: "yearly-solved-papers", board: "caie", sort: "recommended" }).length);
    expect(catalogFacets(catalog, { sort: "recommended" }).qualifications).toEqual([]);
  });

  it("sorts by name both ways and by price only once prices exist, unpriced last", () => {
    expect(catalogSorts(catalog.map((p) => ({ ...p, price: null }))).map((s) => s.value)).toEqual(["recommended", "name-asc", "name-desc"]);
    expect(catalogSorts(catalog).map((s) => s.value)).toEqual(["recommended", "name-asc", "name-desc", "price-asc", "price-desc"]);
    const items = [
      { title: "Beta", price: null },
      { title: "alpha", price: 1200 },
      { title: "Gamma", price: 800 },
      { title: "Delta", price: null },
    ];
    expect(catalogSorts(items).map((s) => s.value)).toEqual(["recommended", "name-asc", "name-desc", "price-asc", "price-desc"]);
    expect(sortCatalog(items, "recommended")).toEqual(items);
    expect(sortCatalog(items, "name-asc").map((i) => i.title)).toEqual(["alpha", "Beta", "Delta", "Gamma"]);
    expect(sortCatalog(items, "name-desc").map((i) => i.title)).toEqual(["Gamma", "Delta", "Beta", "alpha"]);
    expect(sortCatalog(items, "price-asc").map((i) => i.title)).toEqual(["Gamma", "alpha", "Beta", "Delta"]);
    expect(sortCatalog(items, "price-desc").map((i) => i.title)).toEqual(["alpha", "Gamma", "Beta", "Delta"]);
  });
});

describe("store products", () => {
  it("carry a price only from a confirmed variation, and need options exactly when there is a choice", () => {
    for (const product of catalog) {
      const config = productConfiguration(product.slug);
      if (!config) {
        expect(product.purchase, product.slug).toEqual({ kind: "unavailable", price: { kind: "none" }, reason: "no-configuration" });
        expect(product.price, product.slug).toBeNull();
        expect(isOrderable(product), product.slug).toBe(false);
        continue;
      }
      const prices = config.variations.filter(isPurchasable).map((v) => v.price!.amount);
      expect(product.price, product.slug).toBe(prices.length ? Math.min(...prices) : null);
    }
    expect(needsOptions(MATHS_TOPICAL)).toBe(true);
    expect(MATHS_TOPICAL.purchase.price.kind).toBe("from");
    expect(needsOptions(MATHS_NOTES)).toBe(false);
    expect(MATHS_NOTES.purchase).toMatchObject({ kind: "simple", price: { kind: "exact", money: { amount: 2600, currency: "USD" } } });
    // No confirmed price anywhere: listed, but it can't be bought or recommended for buying.
    const unpriced = bySlug("caie-igcse-physics-0625-compiled-past-papers");
    expect(unpriced.purchase).toEqual({ kind: "unavailable", price: { kind: "none" }, reason: "no-price" });
    expect(needsOptions(unpriced)).toBe(false);
    expect(isOrderable(unpriced)).toBe(false);
  });

  it("make cart lines only for a whole, purchasable variation", () => {
    const line = configuredLine(MATHS_TOPICAL);
    expect(line).toMatchObject({ kind: "product", productId: MATHS_TOPICAL.slug, configVersion: "fixture-2026-12-12", price: { currency: "USD" } });
    expect(line.id).toBe(`${MATHS_TOPICAL.slug}~${line.variationId}`);
    expect(line.summary?.map((l) => l.label)).toEqual(["Years", "Paper", "Variant"]);
    expect(() => simpleCartItem(MATHS_TOPICAL)).toThrow();
    const config = productConfiguration(MATHS_TOPICAL.slug)!;
    const discontinued = config.variations.find((v) => v.availability === "discontinued")!;
    expect(() => configuredCartItem(MATHS_TOPICAL, config, discontinued)).toThrow();
    expect(simpleCartItem(MATHS_NOTES)).toMatchObject({ id: MATHS_NOTES.slug, productId: MATHS_NOTES.slug, price: { amount: 2600, currency: "USD" } });
  });

  it("covers differ by category, name the syllabus and are hidden from assistive tech", () => {
    const { container } = render(
      <>
        {PRODUCT_TYPES.map((type) => (
          <ProductCover key={type.id} product={bySlug(`caie-igcse-mathematics-0580-${type.id}`)} />
        ))}
      </>,
    );
    const covers = Array.from(container.querySelectorAll(".pcov"));
    expect(covers).toHaveLength(PRODUCT_TYPES.length);
    expect(new Set(covers.map((cover) => cover.className)).size).toBe(PRODUCT_TYPES.length);
    for (const cover of covers) {
      expect(cover).toHaveAttribute("aria-hidden", "true");
      expect(cover.textContent).toContain("Mathematics");
      expect(cover.textContent).toContain("0580");
    }
  });
});

describe("cart drawer suggestions", () => {
  function Seed({ products }: { products: StoreProduct[] }) {
    const { addItem } = useCart();
    useEffect(() => {
      for (const product of products) addItem(configuredLine(product));
    }, [addItem, products]);
    return null;
  }
  const stored = () => parseCart(window.sessionStorage.getItem(CART_STORAGE_KEY) ?? "");

  it("offers at most two packs for the same syllabus, below checkout, and adds only on request", async () => {
    render(
      <AppProviders>
        <Seed products={[MATHS_TOPICAL]} />
        <CartDrawer />
      </AppProviders>,
    );
    const dialog = await screen.findByRole("dialog", { name: "Your cart" });
    const section = await within(dialog).findByRole("region", { name: "Complete your revision" });
    const checkout = within(dialog).getByRole("link", { name: "Checkout" });
    expect(checkout.compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const rows = within(section).getAllByRole("listitem");
    expect(rows.length).toBeLessThanOrEqual(CART_SUGGESTION_LIMIT);
    expect(stored()).toHaveLength(1);

    // Topical papers pair first with Topical Solved Past Papers (needs options) and then notes (no options).
    const solved = bySlug("caie-igcse-mathematics-0580-topical-solved-papers");
    expect(within(section).getByRole("link", { name: `Choose options for ${solved.title}` })).toHaveAttribute("href", `/products/${solved.slug}#options`);
    const add = within(section).getByRole("button", { name: `Add to cart: ${MATHS_NOTES.title}` });
    add.focus();
    fireEvent.click(add);
    await waitFor(() => expect(stored().map((line) => line.id)).toEqual([configuredLine(MATHS_TOPICAL).id, MATHS_NOTES.slug]));
    const added = within(section).getByRole("button", { name: `Added: ${MATHS_NOTES.title}` });
    expect(added).toHaveAttribute("aria-disabled", "true");
    expect(added).toHaveFocus();
  });

  it("never suggests a pack the account owns", async () => {
    window.sessionStorage.setItem(DEMO_OWNED_KEY, JSON.stringify(["caie-igcse-mathematics-0580-topical-solved-papers", "caie-igcse-mathematics-0580-yearly-solved-papers"]));
    render(
      <AppProviders>
        <Seed products={[MATHS_TOPICAL]} />
        <CartDrawer />
      </AppProviders>,
    );
    const section = await screen.findByRole("region", { name: "Complete your revision" });
    expect(within(section).queryByText(/Solved Past Papers$/)).toBeNull();
    expect(within(section).getByRole("link", { name: MATHS_NOTES.title })).toBeInTheDocument();
  });

  it("shows nothing for a cart with no packs", async () => {
    function SeedCourse() {
      const { addItem } = useCart();
      useEffect(() => {
        addItem({ id: "course-sample", kind: "course", title: "Sample course", boardCode: "CAIE", category: "Course" });
      }, [addItem]);
      return null;
    }
    render(
      <AppProviders>
        <SeedCourse />
        <CartDrawer />
      </AppProviders>,
    );
    await screen.findByRole("dialog", { name: "Your cart" });
    expect(screen.queryByRole("region", { name: "Complete your revision" })).toBeNull();
  });
});
