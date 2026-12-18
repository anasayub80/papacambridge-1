import ProductPage from "@/app/products/[slug]/page";
import ProductsPage from "@/app/products/page";
import { navMenus } from "@/components/header/nav-data";
import { EXAM_BOARDS } from "@/data/boards";
import { CATALOG_SECTION_NAMES } from "@/data/catalog-names";
import {
  COMPILED_PAST_PAPERS_FORMER_NAMES,
  COMPILED_PAST_PAPERS_ID,
  COMPILED_PAST_PAPERS_TITLE,
  currentCatalogAddress,
  currentProductAddress,
  currentProductSlug,
} from "@/data/compiled-past-papers";
import { getProduct, getProducts, getProductType, getStoreProducts } from "@/data/products";
import { categorySection, getSection, readSection } from "@/data/resource-catalog";
import { parseCart } from "@/lib/cart-model";
import { matchesSearch } from "@/lib/commerce/catalog";
import { parseWishlist } from "@/lib/wishlist";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  permanentRedirect: (to: string) => {
    throw new Error(`NEXT_PERMANENT_REDIRECT ${to}`);
  },
}));

/*
 * One product, one name (owner brief, 15 Dec 2026): Compiled Past Papers, earlier also called
 * Compiled Yearly Papers, Yearly Past Papers and Unsolved Past Papers. Its id is
 * `compiled-past-papers` in the catalogue, every product address and the shop's `?type=`; old
 * addresses move there for good; saved items and search still know the old names.
 */

const SRC = resolve(import.meta.dirname, "..");
// Block comments, and line comments not inside an address ("https://").
const withoutComments = (source: string) => source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
const MATHS_OLD = "caie-igcse-mathematics-0580-compiled-yearly";
const MATHS = "caie-igcse-mathematics-0580-compiled-past-papers";
const thrown = async (run: () => Promise<unknown>) => {
  try {
    await run();
  } catch (error) {
    return (error as Error).message;
  }
  return "rendered";
};

describe("Compiled Past Papers: one name", () => {
  it("names the product type, its catalogue category, the footer and the header menu the same", () => {
    expect(getProductType(COMPILED_PAST_PAPERS_ID).title).toBe("Compiled Past Papers");
    expect(getSection(COMPILED_PAST_PAPERS_ID).title).toBe(COMPILED_PAST_PAPERS_TITLE);
    expect(categorySection("past-papers").id).toBe(COMPILED_PAST_PAPERS_ID);
    expect(CATALOG_SECTION_NAMES[0]).toEqual({ id: COMPILED_PAST_PAPERS_ID, title: COMPILED_PAST_PAPERS_TITLE });
    for (const board of EXAM_BOARDS) {
      const items = navMenus(board).find((menu) => menu.id === "papers")!.groups.flatMap((group) => group.items);
      const compiled = items.find((item) => item.label === COMPILED_PAST_PAPERS_TITLE);
      expect(compiled?.href, board.slug).toBe(`/products?type=${COMPILED_PAST_PAPERS_ID}&board=${board.slug}`);
      // Reading papers online keeps its own name, and the other categories keep theirs.
      expect(items.map((item) => item.label)).toEqual(["Past Papers", "Compiled Past Papers", "Yearly Solved Past Papers", "Topical Solved Past Papers", "Topical Past Papers"]);
    }
  });

  it("gives every compiled product the name and the address ending, and its cover the name", () => {
    const compiled = getProducts().filter((product) => product.type === COMPILED_PAST_PAPERS_ID);
    expect(compiled.length).toBeGreaterThan(0);
    for (const product of compiled) {
      expect(product.title).toMatch(/ Compiled Past Papers$/);
      expect(product.slug).toMatch(/-compiled-past-papers$/);
    }
    expect(getProduct(MATHS)?.title).toBe("Mathematics 0580 Compiled Past Papers");
    // The cover's category line is the product type's title (shown in capitals by covers.css).
    expect(getStoreProducts().find((product) => product.slug === MATHS)?.typeTitle).toBe("Compiled Past Papers");
  });

  it("shows no earlier name anywhere: no code outside the one module that keeps them uses one (comments aside)", () => {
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
    const offenders = files
      .filter((path) => relative(SRC, path) !== "data/compiled-past-papers.ts")
      .filter((path) => /Compiled Yearly|Yearly Past Papers|Unsolved Past Papers/.test(withoutComments(readFileSync(path, "utf8"))))
      .map((path) => relative(SRC, path));
    expect(offenders).toEqual([]);
  });
});

describe("Compiled Past Papers: old addresses", () => {
  it("moves the category's old shop addresses to today's, keeping their filters", () => {
    expect(currentCatalogAddress({ type: "past-papers", board: "caie", q: "maths" })).toBe("/products?type=compiled-past-papers&board=caie&q=maths");
    expect(currentCatalogAddress({ type: "compiled-yearly" })).toBe("/products?type=compiled-past-papers");
    for (const query of [{}, { type: COMPILED_PAST_PAPERS_ID }, { type: "solved-papers" }, { board: "caie" }]) expect(currentCatalogAddress(query)).toBeNull();
    // The catalogue reads them as the category too, so a client-side link never shows an empty shop.
    expect(readSection("past-papers")).toBe(COMPILED_PAST_PAPERS_ID);
    expect(readSection("compiled-yearly")).toBe(COMPILED_PAST_PAPERS_ID);
  });

  it("moves an old product address to its product, keeping the query, and leaves other products alone", () => {
    expect(currentProductAddress(MATHS_OLD, { edit: "line-1" })).toBe(`/products/${MATHS}?edit=line-1`);
    expect(getProduct(currentProductSlug(MATHS_OLD))?.slug).toBe(MATHS);
    for (const slug of [MATHS, "caie-igcse-mathematics-0580-solved-papers", "caie-igcse-mathematics-0580-topical-papers"]) expect(currentProductAddress(slug, {})).toBeNull();
  });

  it("answers an old address with a permanent redirect (308), once, with no chain", async () => {
    const shop = (search: Record<string, string>) => thrown(() => ProductsPage({ searchParams: Promise.resolve(search) } as never));
    expect(await shop({ type: "past-papers", board: "caie" })).toBe("NEXT_PERMANENT_REDIRECT /products?type=compiled-past-papers&board=caie");
    expect(await shop({ type: "compiled-yearly" })).toBe("NEXT_PERMANENT_REDIRECT /products?type=compiled-past-papers");
    expect(await shop({ type: COMPILED_PAST_PAPERS_ID })).toBe("rendered");
    const product = (slug: string, search: Record<string, string> = {}) =>
      thrown(() => ProductPage({ params: Promise.resolve({ slug }), searchParams: Promise.resolve(search) } as never));
    expect(await product(MATHS_OLD, { edit: "x" })).toBe(`NEXT_PERMANENT_REDIRECT /products/${MATHS}?edit=x`);
    expect(await product("caie-igcse-not-a-subject-compiled-yearly")).toBe("NEXT_PERMANENT_REDIRECT /products/caie-igcse-not-a-subject-compiled-past-papers");
    // The new address is the product itself: no second redirect.
    expect(currentProductAddress(MATHS, {})).toBeNull();
    expect(await product("caie-igcse-not-a-subject-compiled-past-papers")).toBe("NEXT_NOT_FOUND");
  });
});

describe("Compiled Past Papers: saved items and search", () => {
  it("reads cart lines and wishlist entries saved under the old name with today's id, address and name", () => {
    const old = {
      id: `${MATHS_OLD}~0580-yr-y5`,
      kind: "product",
      productId: MATHS_OLD,
      title: "Mathematics 0580 Compiled Yearly Papers",
      board: "caie",
      boardCode: "CAIE",
      category: "Compiled Yearly Papers",
      context: "IGCSE · Mathematics 0580",
      href: `/products/${MATHS_OLD}`,
    };
    const [line] = parseCart(JSON.stringify([old]));
    expect(line).toMatchObject({
      id: `${MATHS}~0580-yr-y5`,
      productId: MATHS,
      title: "Mathematics 0580 Compiled Past Papers",
      category: "Compiled Past Papers",
      href: `/products/${MATHS}`,
    });
    const [saved] = parseWishlist(JSON.stringify([{ ...old, id: MATHS_OLD, productId: undefined }]));
    expect(saved).toMatchObject({ id: MATHS, title: "Mathematics 0580 Compiled Past Papers", category: "Compiled Past Papers", href: `/products/${MATHS}` });
    // Anything else is read as it was saved.
    const solved = {
      ...old,
      id: "caie-igcse-mathematics-0580-yearly-solved-papers",
      productId: "caie-igcse-mathematics-0580-yearly-solved-papers",
      title: "Mathematics 0580 Yearly Solved Past Papers",
      category: "Yearly Solved Past Papers",
      href: "/products/caie-igcse-mathematics-0580-yearly-solved-papers",
    };
    expect(parseCart(JSON.stringify([solved]))[0]).toEqual(solved);
  });

  it("finds Compiled Past Papers by its name and by its earlier names, and nothing else by them", () => {
    const products = getStoreProducts().filter((product) => product.board === "caie");
    const found = (q: string) => new Set(products.filter((product) => matchesSearch(product, q)).map((product) => product.type));
    expect(found("compiled past papers")).toEqual(new Set([COMPILED_PAST_PAPERS_ID]));
    const onlyCompiled = COMPILED_PAST_PAPERS_FORMER_NAMES.filter((name) => name !== "Yearly Past Papers");
    for (const q of [...onlyCompiled, "compiled yearly", "unsolved", "0580 unsolved past papers"]) {
      expect(found(q), q).toEqual(new Set([COMPILED_PAST_PAPERS_ID]));
    }
    // "Yearly" still finds it, and since 18 Dec 2026 Yearly Solved Past Papers too, by their own name.
    for (const q of ["Yearly Past Papers", "yearly"]) expect(found(q), q).toEqual(new Set([COMPILED_PAST_PAPERS_ID, "yearly-solved-papers"]));
    expect(found("yearly solved")).toEqual(new Set(["yearly-solved-papers"]));
    // The other categories keep their own names, and "solved" never finds the compiled product.
    expect(found("solved past papers")).toEqual(new Set(["yearly-solved-papers", "topical-solved-papers"]));
    expect(found("topical past papers")).toEqual(new Set(["topical-papers", "topical-solved-papers"]));
  });
});
