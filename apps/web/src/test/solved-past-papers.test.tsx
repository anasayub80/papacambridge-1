import ProductPage from "@/app/products/[slug]/page";
import ProductsPage from "@/app/products/page";
import { navMenus } from "@/components/header/nav-data";
import { ProductCover } from "@/components/store/product-cover";
import { EXAM_BOARDS } from "@/data/boards";
import { CATALOG_SECTION_NAMES } from "@/data/catalog-names";
import { COURSE_CATEGORIES } from "@/data/course-model";
import { getProduct, getProducts, getProductType, getStoreProducts, productConfiguration, toStoreProduct } from "@/data/products";
import { getSection, MAIN_CATEGORIES, readSection } from "@/data/resource-catalog";
import {
  currentSolvedCatalogAddress,
  currentSolvedLineId,
  currentSolvedProductAddress,
  FORMER_SOLVED_ID,
  SOLVED_SKU,
  TOPICAL_SOLVED_ID,
  TOPICAL_SOLVED_TITLE,
  YEARLY_SOLVED_ID,
  YEARLY_SOLVED_TITLE,
  type SolvedProductId,
} from "@/data/solved-past-papers";
import { PLAN_PRODUCT_CATEGORIES, productsFromParam } from "@/data/student-plans";
import { FREE_LIMITS, FREE_METERS } from "@/lib/access/free-limits";
import { parseCart } from "@/lib/cart-model";
import { matchesSearch } from "@/lib/commerce/catalog";
import { configuredCartItem, productSavedItem } from "@/lib/commerce/store-product";
import { DEMO_OWNED_KEY, demoOwnedStore } from "@/lib/demo-state";
import { previewRedirect } from "@/lib/preview-redirects";
import { parseWishlist } from "@/lib/wishlist";
import { render } from "@testing-library/react";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  permanentRedirect: (to: string) => {
    throw new Error(`NEXT_PERMANENT_REDIRECT ${to}`);
  },
}));

/*
 * Two products, no parent (owner brief "Remove Solved Past Papers as a parent product category", 18 Dec
 * 2026): Yearly Solved Past Papers and Topical Solved Past Papers are independent product types and
 * catalogue categories, each with its own product pages (no Type option), cover colour, menu entry and
 * free-access meter. Old addresses move to them for good (308); saved carts, wishlists, owned items and
 * plan links still find them; prices and options are what each type offered before.
 */

const SRC = resolve(import.meta.dirname, "..");
const ROOT = resolve(SRC, "../../..");
const read = (path: string) => readFileSync(resolve(SRC, path), "utf8");
// Block comments, and line comments not inside an address ("https://").
const withoutComments = (source: string) => source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
const thrown = async (run: () => Promise<unknown>) => {
  try {
    await run();
  } catch (error) {
    return (error as Error).message;
  }
  return "rendered";
};

const SOLVED: readonly { id: SolvedProductId; title: string; years: readonly string[] }[] = [
  { id: YEARLY_SOLVED_ID, title: YEARLY_SOLVED_TITLE, years: ["y3", "y5", "y10"] },
  { id: TOPICAL_SOLVED_ID, title: TOPICAL_SOLVED_TITLE, years: ["y3", "y5"] },
];
const MATHS_OLD = "caie-igcse-mathematics-0580-solved-papers";
const MATHS_YEARLY = "caie-igcse-mathematics-0580-yearly-solved-papers";
const MATHS_TOPICAL = "caie-igcse-mathematics-0580-topical-solved-papers";
/** The owner's example (18 Dec 2026). */
const ACCOUNTING_YEARLY = "caie-as-a-level-accounting-9706-yearly-solved-papers";
const ACCOUNTING_TOPICAL = "caie-as-a-level-accounting-9706-topical-solved-papers";
const TOPICAL_LINE = "0580-sol-topical-y3-p1-v1-pkg-basic";

afterEach(() => window.sessionStorage.clear());

describe("Yearly and Topical Solved Past Papers: two products", () => {
  it("name the product types, catalogue categories, footer and header menu the same, with no Solved Past Papers parent", () => {
    for (const { id, title } of SOLVED) {
      expect(getProductType(id).title).toBe(title);
      expect(getSection(id).title).toBe(title);
    }
    // The main categories, and the footer's (it lists CATALOG_SECTION_NAMES), with the old parent's place taken by the two.
    expect(MAIN_CATEGORIES.map((section) => section.id)).toEqual(["compiled-past-papers", YEARLY_SOLVED_ID, TOPICAL_SOLVED_ID, "topical-papers"]);
    expect(CATALOG_SECTION_NAMES.map((section) => section.title)).toEqual([
      "Compiled Past Papers",
      YEARLY_SOLVED_TITLE,
      TOPICAL_SOLVED_TITLE,
      "Topical Past Papers",
      "Predicted Papers",
      "Practice/Mock Papers",
      "Premium Notes/Books",
    ]);
    for (const board of EXAM_BOARDS) {
      const items = navMenus(board).flatMap((menu) => menu.groups.flatMap((group) => group.items));
      for (const { id, title } of SOLVED) {
        expect(items.find((item) => item.label === title)?.href, `${board.slug} ${title}`).toBe(`/products?type=${id}&board=${board.slug}`);
      }
      expect(items.some((item) => item.label === "Solved Past Papers" || item.href?.includes(`type=${FORMER_SOLVED_ID}`)), board.slug).toBe(false);
    }
  });

  it("give every product the name and address ending of its own type, and none of the old parent's", () => {
    expect(getProducts().some((product) => (product.type as string) === FORMER_SOLVED_ID || product.slug.endsWith(`-${FORMER_SOLVED_ID}`) && !/-(yearly|topical)-solved-papers$/.test(product.slug))).toBe(false);
    expect(getProduct(MATHS_OLD)).toBeUndefined();
    for (const { id, title } of SOLVED) {
      const products = getProducts().filter((product) => product.type === id);
      expect(products.length, id).toBeGreaterThan(100);
      for (const product of products) {
        expect(product.title, product.slug).toMatch(new RegExp(` ${title}$`));
        expect(product.slug).toMatch(new RegExp(`-${id}$`));
      }
    }
    expect(getProduct(ACCOUNTING_YEARLY)?.title).toBe("Accounting 9706 Yearly Solved Past Papers");
    expect(getProduct(ACCOUNTING_TOPICAL)?.title).toBe("Accounting 9706 Topical Solved Past Papers");
  });

  it("offer their old type's options and nothing to choose between types", () => {
    for (const { id, years } of SOLVED) {
      for (const product of getProducts().filter((entry) => entry.type === id)) {
        const config = productConfiguration(product.slug);
        if (!config) continue;
        expect(config.groups.map((group) => group.attribute), product.slug).not.toContain("type");
        const offered = config.groups.find((group) => group.attribute === "years")!.values.map((value) => value.id);
        for (const value of offered) expect(years, product.slug).toContain(value);
        // The old Type's value stays in every variation id, so saved lines name the same variation.
        for (const variation of config.variations) expect(variation.id, product.slug).toMatch(new RegExp(`(^|-)${SOLVED_SKU[id]}-`));
      }
    }
    // Yearly keeps 10 years where it offered them; Topical never did.
    const yearsOf = (slug: string) => productConfiguration(slug)!.groups.find((group) => group.attribute === "years")!.values.map((value) => value.id);
    expect(yearsOf(MATHS_YEARLY)).toEqual(["y3", "y5", "y10"]);
    expect(yearsOf(MATHS_TOPICAL)).toEqual(["y3", "y5"]);
    expect(yearsOf(ACCOUNTING_YEARLY)).toEqual(["y3", "y5"]);
  });

  it("keep the prices each type had before the split", () => {
    // Sample fixture prices read from the catalogue at 561e154, before the split, by variation id.
    const before: readonly [string, string, number][] = [
      [ACCOUNTING_YEARLY, "9706-sol-yearly-y5-p1-v1-pkg-basic", 1650],
      [ACCOUNTING_TOPICAL, "9706-sol-topical-y5-all-all-pkg-premium", 17800],
      [MATHS_YEARLY, "0580-sol-yearly-y10-all-all-pkg-premium", 28100],
      [MATHS_TOPICAL, "0580-sol-topical-y5-all-all-pkg-premium", 16200],
      ["caie-igcse-physics-0625-topical-solved-papers", "caie-igcse-physics-0625-sol-topical-y5-p1-pkg-basic", 1600],
      ["caie-igcse-biology-0610-yearly-solved-papers", "caie-igcse-biology-0610-sol-yearly-y5-p4-pkg-pro", 2300],
    ];
    for (const [slug, variation, amount] of before) {
      expect(productConfiguration(slug)!.variations.find((entry) => entry.id === variation)?.price, variation).toEqual({ amount, currency: "USD" });
    }
  });

  it("each have their own free-access meter, with no free part, and are each a plan category", () => {
    expect(Object.keys(FREE_METERS)).not.toContain(FORMER_SOLVED_ID);
    for (const { id } of SOLVED) {
      expect(FREE_METERS[id], id).toBeDefined();
      expect(FREE_LIMITS[id], id).toBeNull();
      expect(PLAN_PRODUCT_CATEGORIES).toContain(id);
    }
    expect(PLAN_PRODUCT_CATEGORIES).not.toContain(FORMER_SOLVED_ID);
  });

  it("leave the course categories as they were", () => {
    expect(COURSE_CATEGORIES.map((category) => category.id)).toEqual(["full-syllabus", "yearly-solved-past-papers", "topical-solved-past-papers"]);
  });
});

/* ---------- Covers ---------- */

const hexToRgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const luminance = (hex: string) => {
  const [r, g, b] = hexToRgb(hex).map(linear) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};
function lab(hex: string): [number, number, number] {
  const [r, g, b] = hexToRgb(hex).map(linear) as [number, number, number];
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const [x, y, z] = [(r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047, r * 0.2126 + g * 0.7152 + b * 0.0722, (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883].map(f) as [number, number, number];
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
/** CIEDE2000 colour difference: about 2 is just noticeable; above 10 reads as a different colour. */
function deltaE(hexA: string, hexB: string): number {
  const [L1, a1, b1] = lab(hexA);
  const [L2, a2, b2] = lab(hexB);
  const rad = Math.PI / 180;
  const cBar = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2;
  const g = 0.5 * (1 - Math.sqrt(cBar ** 7 / (cBar ** 7 + 25 ** 7)));
  const [a1p, a2p] = [a1 * (1 + g), a2 * (1 + g)];
  const [c1, c2] = [Math.hypot(a1p, b1), Math.hypot(a2p, b2)];
  const [h1, h2] = [(Math.atan2(b1, a1p) / rad + 360) % 360, (Math.atan2(b2, a2p) / rad + 360) % 360];
  let dh = c1 * c2 === 0 ? 0 : h2 - h1;
  if (dh > 180) dh -= 360;
  else if (dh < -180) dh += 360;
  const dH = 2 * Math.sqrt(c1 * c2) * Math.sin((dh * rad) / 2);
  const lBar = (L1 + L2) / 2;
  const cBarP = (c1 + c2) / 2;
  let hBar = h1 + h2;
  if (c1 * c2 !== 0) hBar = (Math.abs(h1 - h2) > 180 ? hBar + (hBar < 360 ? 360 : -360) : hBar) / 2;
  const t = 1 - 0.17 * Math.cos((hBar - 30) * rad) + 0.24 * Math.cos(2 * hBar * rad) + 0.32 * Math.cos((3 * hBar + 6) * rad) - 0.2 * Math.cos((4 * hBar - 63) * rad);
  const sl = 1 + (0.015 * (lBar - 50) ** 2) / Math.sqrt(20 + (lBar - 50) ** 2);
  const sc = 1 + 0.045 * cBarP;
  const sh = 1 + 0.015 * cBarP * t;
  const rt = -Math.sin(2 * 30 * Math.exp(-(((hBar - 275) / 25) ** 2)) * rad) * 2 * Math.sqrt(cBarP ** 7 / (cBarP ** 7 + 25 ** 7));
  return Math.sqrt(((L2 - L1) / sl) ** 2 + ((c2 - c1) / sc) ** 2 + (dH / sh) ** 2 + rt * ((c2 - c1) / sc) * (dH / sh));
}

describe("Yearly and Topical Solved Past Papers: covers", () => {
  const tokens = readFileSync(resolve(ROOT, "packages/theme/src/tokens.css"), "utf8");
  const [light, dark] = tokens.split('[data-theme="dark"]') as [string, string];
  const hex = (source: string, name: string) => new RegExp(`${name}:\\s*(#[0-9a-f]{6});`, "i").exec(source)?.[1] ?? "";
  const COVER = { [YEARLY_SOLVED_ID]: "--cover-yearly-solved", [TOPICAL_SOLVED_ID]: "--cover-topical-solved" } as const;
  const MARK = { [YEARLY_SOLVED_ID]: "--cover-mark-yearly-solved", [TOPICAL_SOLVED_ID]: "--cover-mark-topical-solved" } as const;

  it("print Yearly in the old parent's navy and Topical in its green, the same in both themes, with white type at 6:1 or more", () => {
    expect(hex(light, COVER[YEARLY_SOLVED_ID])).toBe("#14114d");
    expect(hex(light, COVER[TOPICAL_SOLVED_ID])).toBe("#036368");
    for (const { id } of SOLVED) {
      expect(dark, `${COVER[id]} is a printed colour: never redefined for dark`).not.toContain(`${COVER[id]}:`);
      expect(contrast(hex(light, COVER[id]), "#ffffff"), id).toBeGreaterThanOrEqual(6);
    }
    // Nothing is left of the parent's token or of the purple it never used.
    expect(tokens).not.toMatch(/--cover-solved\s*:/);
    expect(tokens.toLowerCase()).not.toContain("#511fa3");
  });

  it("differ clearly from each other and from every other cover colour", () => {
    const others = ["predicted", "topical", "practice", "compiled", "notes"].map((name) => [name, hex(light, `--cover-${name}`)] as const);
    for (const [name, colour] of others) expect(colour, name).toMatch(/^#[0-9a-f]{6}$/i);
    for (const { id } of SOLVED) {
      for (const [name, colour] of others) expect(deltaE(hex(light, COVER[id]), colour), `${id} vs ${name}`).toBeGreaterThanOrEqual(15);
    }
    expect(deltaE(hex(light, COVER[YEARLY_SOLVED_ID]), hex(light, COVER[TOPICAL_SOLVED_ID]))).toBeGreaterThanOrEqual(15);
  });

  it("give the small category marks a colour that reads on the dark page at 4.5:1 or more", () => {
    for (const { id } of SOLVED) {
      expect(light).toContain(`${MARK[id]}: var(${COVER[id]});`);
      expect(contrast(hex(dark, MARK[id]), "#171717"), id).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("are applied through the shared cover's classes, and no page sets them itself", () => {
    const covers = read("app/covers.css");
    const store = read("app/products/store.css");
    for (const { id } of SOLVED) {
      expect(covers).toContain(`.pcov--${id} { --cv: var(${COVER[id]}); }`);
      expect(covers).toContain(`.cover-mark--${id} { color: var(${MARK[id]}); }`);
      expect(store).toContain(`.scat__art--${id} { --cv: var(${COVER[id]}); }`);
      expect(store).toContain(`:has(.pcov--${id}) .sgv__spine { background: var(${COVER[id]}); }`);
    }
    for (const path of ["app/covers.css", "app/products/store.css"]) expect(read(path), path).not.toMatch(/(pcov|cover-mark|scat__art)--solved-/);
  });

  it("print each product's own name and colour on its cover", () => {
    for (const slug of [ACCOUNTING_YEARLY, ACCOUNTING_TOPICAL]) {
      const product = getStoreProducts().find((entry) => entry.slug === slug)!;
      const cover = render(<ProductCover product={product} />).container.querySelector(".pcov")!;
      expect(cover).toHaveClass(`pcov--${product.type}`);
      expect(cover.querySelector(".pcov__foot")!.textContent).toBe(getProductType(product.type).title);
    }
  });
});

/* ---------- Old addresses ---------- */

describe("Yearly and Topical Solved Past Papers: old addresses", () => {
  it("move the old category's shop address to Yearly Solved Past Papers, keeping its filters", () => {
    expect(currentSolvedCatalogAddress({ type: FORMER_SOLVED_ID, board: "caie", q: "maths" })).toBe(`/products?type=${YEARLY_SOLVED_ID}&board=caie&q=maths`);
    for (const query of [{}, { type: YEARLY_SOLVED_ID }, { type: TOPICAL_SOLVED_ID }, { type: "past-papers" }, { board: "caie" }]) expect(currentSolvedCatalogAddress(query)).toBeNull();
    // The catalogue reads it the same way, so a client-side link never shows an empty shop.
    expect(readSection(FORMER_SOLVED_ID)).toBe(YEARLY_SOLVED_ID);
    expect(previewRedirect(["products", FORMER_SOLVED_ID])).toBe(`/products?type=${YEARLY_SOLVED_ID}`);
  });

  it("move an old product address to the product its type names, keeping every other parameter", () => {
    const editLine = (slug: string, line: string) => `?${new URLSearchParams({ edit: `${slug}~${line}` })}`;
    expect(currentSolvedProductAddress(MATHS_OLD, {})).toBe(`/products/${MATHS_YEARLY}`);
    expect(currentSolvedProductAddress(MATHS_OLD, { type: "topical" })).toBe(`/products/${MATHS_TOPICAL}`);
    expect(currentSolvedProductAddress(MATHS_OLD, { type: "yearly", utm_source: "mail" })).toBe(`/products/${MATHS_YEARLY}?utm_source=mail`);
    // The dropped combined type, or a value that isn't one: Yearly, the old Type's first value.
    expect(currentSolvedProductAddress(MATHS_OLD, { type: "both" })).toBe(`/products/${MATHS_YEARLY}`);
    // An "Edit options" link names its cart line: the line's own type wins, and the line is named as the cart now holds it.
    expect(currentSolvedProductAddress(MATHS_OLD, { edit: `${MATHS_OLD}~${TOPICAL_LINE}` })).toBe(`/products/${MATHS_TOPICAL}${editLine(MATHS_TOPICAL, TOPICAL_LINE)}`);
    expect(currentSolvedProductAddress(MATHS_OLD, { type: "yearly", edit: `${MATHS_OLD}~${TOPICAL_LINE}` })).toBe(`/products/${MATHS_TOPICAL}${editLine(MATHS_TOPICAL, TOPICAL_LINE)}`);
    for (const slug of [MATHS_YEARLY, MATHS_TOPICAL, "caie-igcse-mathematics-0580-topical-papers", "caie-igcse-mathematics-0580-compiled-past-papers"]) {
      expect(currentSolvedProductAddress(slug, { type: "topical" }), slug).toBeNull();
    }
  });

  it("answer an old address with a permanent redirect (308), once, with no chain", async () => {
    const shop = (search: Record<string, string>) => thrown(() => ProductsPage({ searchParams: Promise.resolve(search) } as never));
    expect(await shop({ type: FORMER_SOLVED_ID, board: "caie" })).toBe(`NEXT_PERMANENT_REDIRECT /products?type=${YEARLY_SOLVED_ID}&board=caie`);
    expect(await shop({ type: YEARLY_SOLVED_ID })).toBe("rendered");
    expect(await shop({ type: TOPICAL_SOLVED_ID })).toBe("rendered");
    const product = (slug: string, search: Record<string, string> = {}) =>
      thrown(() => ProductPage({ params: Promise.resolve({ slug }), searchParams: Promise.resolve(search) } as never));
    expect(await product("caie-as-a-level-accounting-9706-solved-papers")).toBe(`NEXT_PERMANENT_REDIRECT /products/${ACCOUNTING_YEARLY}`);
    expect(await product("caie-as-a-level-accounting-9706-solved-papers", { type: "topical" })).toBe(`NEXT_PERMANENT_REDIRECT /products/${ACCOUNTING_TOPICAL}`);
    expect(await product("caie-igcse-not-a-subject-solved-papers")).toBe("NEXT_PERMANENT_REDIRECT /products/caie-igcse-not-a-subject-yearly-solved-papers");
    // The new address is the product itself: no second redirect.
    expect(await product(ACCOUNTING_YEARLY)).toBe("rendered");
    expect(await product(ACCOUNTING_TOPICAL, { type: "topical" })).toBe("rendered");
    expect(await product("caie-igcse-not-a-subject-yearly-solved-papers")).toBe("NEXT_NOT_FOUND");
  });
});

/* ---------- Saved items, plan links and search ---------- */

describe("Yearly and Topical Solved Past Papers: saved items, plan links and search", () => {
  /** Today's cart line for a variation, and the same line as the old Solved Past Papers saved it. */
  function lines(slug: string, variationId: string, type: "yearly" | "topical") {
    const product = toStoreProduct(getProduct(slug)!);
    const config = productConfiguration(slug)!;
    const line = configuredCartItem(product, config, config.variations.find((variation) => variation.id === variationId)!);
    const swap = (value: string) => value.split(slug).join(MATHS_OLD);
    const typeLine = { label: "Type", value: type === "yearly" ? "Yearly solved" : "Topical solved" };
    const summary = [typeLine, ...line.summary!];
    const old = {
      ...line,
      id: swap(line.id),
      productId: MATHS_OLD,
      href: swap(line.href!),
      title: "Mathematics 0580 Solved Past Papers",
      category: "Solved Past Papers",
      selection: { type: [type], ...line.selection },
      summary,
      detail: summary.map((entry) => entry.value).join(" · "),
    };
    return { line, old };
  }

  it("read cart lines saved for the old product as the product their type became, without the Type", () => {
    const topical = lines(MATHS_TOPICAL, TOPICAL_LINE, "topical");
    const yearly = lines(MATHS_YEARLY, "0580-sol-yearly-y10-p2-v1-pkg-pro", "yearly");
    expect(topical.old.id).toBe(`${MATHS_OLD}~${TOPICAL_LINE}`);
    expect(parseCart(JSON.stringify([topical.old, yearly.old]))).toEqual([topical.line, yearly.line]);
    expect(topical.line).toMatchObject({ title: "Mathematics 0580 Topical Solved Past Papers", category: TOPICAL_SOLVED_TITLE, detail: "Latest 3 years · Paper 1 · Variant 1 · Basic" });
    // An old line and the same line saved since are one line.
    expect(parseCart(JSON.stringify([topical.old, topical.line]))).toEqual([topical.line]);
    // Anything else is read as it was saved.
    expect(parseCart(JSON.stringify([yearly.line]))).toEqual([yearly.line]);
  });

  it("read wishlist entries and owned items saved for the old product, Yearly where the type is unknown", () => {
    const saved = productSavedItem(toStoreProduct(getProduct(MATHS_YEARLY)!));
    const old = { ...saved, id: MATHS_OLD, href: `/products/${MATHS_OLD}`, title: "Mathematics 0580 Solved Past Papers", category: "Solved Past Papers" };
    expect(parseWishlist(JSON.stringify([old]))).toEqual([saved]);
    expect(parseWishlist(JSON.stringify([old, saved]))).toEqual([saved]);

    window.sessionStorage.setItem(DEMO_OWNED_KEY, JSON.stringify([MATHS_OLD, `${MATHS_OLD}~${TOPICAL_LINE}`, MATHS_TOPICAL]));
    expect(demoOwnedStore.read()).toEqual([MATHS_YEARLY, `${MATHS_TOPICAL}~${TOPICAL_LINE}`, MATHS_TOPICAL]);
  });

  it("read plan links that name an old line as the same variation of its new product", () => {
    expect(currentSolvedLineId(`${MATHS_OLD}~${TOPICAL_LINE}`)).toBe(`${MATHS_TOPICAL}~${TOPICAL_LINE}`);
    expect(currentSolvedLineId(`${MATHS_TOPICAL}~${TOPICAL_LINE}`)).toBe(`${MATHS_TOPICAL}~${TOPICAL_LINE}`);
    expect(productsFromParam(`${MATHS_OLD}~${TOPICAL_LINE},${MATHS_TOPICAL}~${TOPICAL_LINE},${MATHS_OLD}~0580-sol-yearly-y5-p4-v2-pkg-basic`)).toEqual([
      `${MATHS_TOPICAL}~${TOPICAL_LINE}`,
      `${MATHS_YEARLY}~0580-sol-yearly-y5-p4-v2-pkg-basic`,
    ]);
  });

  it("find each product by its own name, and both by \"solved past papers\"", () => {
    const products = getStoreProducts().filter((product) => product.board === "caie");
    const found = (q: string) => new Set(products.filter((product) => matchesSearch(product, q)).map((product) => product.type));
    expect(found("yearly solved past papers")).toEqual(new Set([YEARLY_SOLVED_ID]));
    expect(found("topical solved past papers")).toEqual(new Set([TOPICAL_SOLVED_ID]));
    expect(found("solved past papers")).toEqual(new Set([YEARLY_SOLVED_ID, TOPICAL_SOLVED_ID]));
    expect(products.filter((product) => matchesSearch(product, "Accounting 9706 Yearly Solved Past Papers")).map((product) => product.slug)).toEqual([ACCOUNTING_YEARLY]);
  });
});

/* ---------- Code sweep ---------- */

describe("Yearly and Topical Solved Past Papers: no parent left", () => {
  it("leaves no code outside the one module that keeps them using the old parent's name or ids (comments aside)", () => {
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
    const OLD = [
      // The parent's name, alone or in a sentence ("Yearly Solved Past Papers" and the video courses are today's).
      /(?<!(yearly|topical|yearly and topical) )\bsolved past papers\b/i,
      // Its id: product type, `?type=` value, slug ending, cover class.
      /(?<!(yearly|topical)-)\bsolved-papers\b/,
      // The Type option's plumbing and the per-type cover classes and plan slots that stood in for the two products.
      /\bsolved-(yearly|topical)\b|\bsolvedType\b|\bSolvedType\b|SOLVED_TYPE/,
    ];
    const offenders = files
      .filter((path) => relative(SRC, path) !== "data/solved-past-papers.ts")
      .flatMap((path) => {
        const source = withoutComments(readFileSync(path, "utf8"));
        return OLD.filter((pattern) => pattern.test(source)).map((pattern) => `${relative(SRC, path)} ${pattern}`);
      });
    expect(offenders).toEqual([]);
  });
});
