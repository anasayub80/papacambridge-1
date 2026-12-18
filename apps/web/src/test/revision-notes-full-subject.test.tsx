import ProductPage from "@/app/products/[slug]/page";
import { PRINTED_SAMPLE } from "@/components/cart/cart-scenarios";
import { navMenus } from "@/components/header/nav-data";
import { AppProviders } from "@/components/providers";
import { ProductCover } from "@/components/store/product-cover";
import { CART_STORAGE_KEY, parseCart } from "@/context/cart-provider";
import { EXAM_BOARDS } from "@/data/boards";
import { CATALOG_SECTION_NAMES } from "@/data/catalog-names";
import { OWNED_PRODUCTS } from "@/data/library-fixtures";
import { getPastPapers } from "@/data/past-papers";
import { getProduct, getProducts, getProductType, productConfiguration, toStoreProduct, type Product } from "@/data/products";
import { CATALOG_SECTIONS } from "@/data/resource-catalog";
import { REVISION_NOTES_FORMER_NAMES, REVISION_NOTES_TITLE } from "@/data/revision-notes-product";
import { ALL_SAMPLE_ORDERS } from "@/data/sample-orders";
import { PLAN_COVERAGE, planIncludesCategory, planLevel, studentPlan, type StudentPlanId } from "@/data/student-plans";
import { currentWholeSubjectLineId, wholeSubjectProblems, WHOLE_SUBJECT_TYPES } from "@/data/whole-subject-products";
import { accessText, needsReselection, reselectReason, unitSampleAmount, wholeSubjectNow } from "@/lib/cart-lines";
import { mergeItem, type PrototypeCartItem } from "@/lib/cart-model";
import { filterCatalog } from "@/lib/commerce/catalog";
import { validateConfiguration } from "@/lib/commerce/configuration";
import { choiceGroups } from "@/lib/commerce/selection";
import { configuredCartItem, simpleCartItem } from "@/lib/commerce/store-product";
import { DEMO_ORDER_KEY, DEMO_OWNED_KEY, demoOrderStore, demoOwnedStore } from "@/lib/demo-state";
import { planAddonCatalogue } from "@/lib/plan-addons";
import { subjectPlanDetails } from "@/lib/plan-included";
import { parseWishlist } from "@/lib/wishlist";
import { fireEvent, render, screen } from "@testing-library/react";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Owner brief "Product Naming, Selection Logic & UI Refinements", 18 Dec 2026, parts 1–3: Premium
 * Notes/Books is Revision Notes everywhere a customer sees it, and Practice/Mock Papers and Revision Notes
 * are sold for the whole subject: no paper choice, one price (the old "All papers" amount), straight to the
 * cart. Old per-paper cart lines are read as the whole subject or asked to be added again
 * (data/whole-subject-products.ts). Tests run with PC_FIXTURES=1 (vitest.config.ts).
 */

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/",
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

beforeEach(() => {
  window.sessionStorage.clear();
  window.localStorage.setItem("pc_selected_board", "caie");
});

const SRC = resolve(import.meta.dirname, "..");
// Block comments, and line comments not inside an address ("https://").
const withoutComments = (source: string) => source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

const NOTES = "notes-and-books";
const PRACTICE = "practice-papers";
const ofType = (type: string) => getProducts().filter((product) => product.type === type);
const partsOf = (product: Product) => new Set(getPastPapers(product.subject)?.papers.map((paper) => paper.paper) ?? []).size;
/** A Practice/Mock product with generated options and several papers, at a level. */
const practiceWithPapers = (qualification: string) =>
  ofType(PRACTICE).find(
    (product) =>
      product.qualification.slug === qualification &&
      product.board === "caie" &&
      partsOf(product) > 1 &&
      // Generated options (`{board}-{level}-{subject}-prac…`), the ones that were sold by paper.
      productConfiguration(product.slug)!.variations[0]!.id.startsWith(product.slug.replace(/-practice-papers$/, "-prac")),
  )!;

/* ---------- Part 1: the name ---------- */

describe("Revision Notes: the one name of the notes product", () => {
  it("names the product type, its description, the catalogue category and the footer's list Revision Notes", () => {
    expect(getProductType(NOTES)).toMatchObject({ title: "Revision Notes", description: "Focused revision notes for the current syllabus." });
    expect(CATALOG_SECTIONS.find((section) => section.id === NOTES)).toMatchObject({ title: "Revision Notes", description: "Focused revision notes for the current syllabus." });
    expect(CATALOG_SECTION_NAMES.find((section) => section.id === NOTES)?.title).toBe("Revision Notes");
  });

  it("names every notes product '{subject} {code} Revision Notes' on every board, with no books in its contents", () => {
    const notes = ofType(NOTES);
    expect(notes.length).toBeGreaterThan(300);
    for (const product of notes) {
      expect(product.title, product.slug).toMatch(/ Revision Notes$/);
      expect(product.contents.join(" "), product.slug).not.toMatch(/book/i);
    }
    expect(getProduct("caie-igcse-accounting-0452-notes-and-books")?.title).toBe("Accounting 0452 Revision Notes");
  });

  // Under Study resources since the owner brief of 18 Dec 2026, which removed More products.
  it("lists Revision Notes under More › Study resources on every board, opening the product category", () => {
    for (const board of [null, ...EXAM_BOARDS]) {
      const more = navMenus(board).find((menu) => menu.id === "resources")!.groups.find((group) => group.label?.startsWith("Study resources"))!;
      const item = more.items.find((link) => link.href.includes(`type=${NOTES}`))!;
      expect(item.label, board?.slug).toBe("Revision Notes");
      expect(item.sub).toBe("Focused notes for the current syllabus");
      expect(`${item.label} ${item.sub}`).not.toMatch(/book|premium/i);
    }
  });

  it("puts REVISION NOTES on the cover, in the notes cover's own colours", () => {
    const product = toStoreProduct(getProduct("caie-igcse-accounting-0452-notes-and-books")!);
    const { container } = render(<ProductCover product={product} />);
    const cover = container.querySelector(".pcov")!;
    expect(cover).toHaveClass("pcov--notes-and-books");
    expect(cover.querySelector(".pcov__foot")).toHaveTextContent(/^Revision Notes$/);
    expect(cover.textContent).not.toMatch(/premium|book/i);
    // The colours stay the notes cover's: the same tokens as before the rename.
    const css = readFileSync(join(SRC, "app/covers.css"), "utf8");
    expect(css).toContain(".pcov--notes-and-books { --cv: var(--cover-notes); --ci: var(--cover-ink-notes); }");
  });

  it("names the Student Plans' notes product Revision Notes, the same as the plan benefit", () => {
    const rule = PLAN_COVERAGE.find((entry) => entry.category === NOTES)!;
    expect(rule).toMatchObject({ benefits: ["Revision Notes"], title: "Revision Notes" });
    for (const id of ["go", "plus", "pro", "ultra"] as StudentPlanId[]) expect(planIncludesCategory(studentPlan(id), NOTES), id).toBe(true);
  });

  it("renames the sample library item, sample order and printed-copy scenario", () => {
    const owned = OWNED_PRODUCTS.find((item) => item.type === NOTES)!;
    expect(owned).toMatchObject({ title: "Biology Revision Notes", category: "Revision Notes" });
    const lines = ALL_SAMPLE_ORDERS.flatMap((order) => order.lines);
    expect(lines.filter((line) => line.owned === owned.id).map((line) => [line.title, line.category])).toEqual([["Biology Revision Notes", "Revision Notes"]]);
    expect(PRINTED_SAMPLE).toMatchObject({ title: "Mathematics 0580 Revision Notes", category: "Revision Notes" });
  });

  it("reads cart lines and wishlist entries saved under the old name as Revision Notes, keeping their ids", () => {
    const slug = "caie-igcse-mathematics-0580-notes-and-books";
    const saved = { ...simpleCartItem(toStoreProduct(getProduct(slug)!)), title: "Mathematics 0580 Premium Notes/Books", category: "Premium Notes/Books" };
    expect(parseCart(JSON.stringify([saved]))).toEqual([{ ...saved, title: "Mathematics 0580 Revision Notes", category: "Revision Notes" }]);
    const entry = { id: slug, kind: "product", title: "Mathematics 0580 Premium Notes/Books", boardCode: "CAIE", board: "caie", context: "IGCSE · Mathematics 0580", category: "Premium Notes/Books", href: `/products/${slug}` };
    expect(parseWishlist(JSON.stringify([entry]))).toEqual([{ ...entry, title: "Mathematics 0580 Revision Notes", category: "Revision Notes" }]);
  });

  it("finds Revision Notes in the shop search by today's name and by the old one", () => {
    const products = getProducts().map(toStoreProduct);
    const found = (q: string) => filterCatalog(products, { board: "caie", q, sort: "recommended" }).map((product) => product.slug);
    expect(found("revision notes 0580")).toEqual(["caie-igcse-mathematics-0580-notes-and-books"]);
    expect(found("premium notes 0580")).toEqual(["caie-igcse-mathematics-0580-notes-and-books"]);
  });

  it("leaves no old name in any code a customer sees (outside the module that keeps it, tests and comments)", () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) {
          if (name !== "test") walk(path);
        } else if (/\.(tsx?|css)$/.test(name) && !/\.test\.tsx?$/.test(name)) files.push(path);
      }
    };
    walk(SRC);
    const OLD = [/premium notes/i, /notes\s*\/\s*books/i, /coursebook/i, /notes and books/i, /products (&|and) books/i, /recommended books/i];
    const offenders = files
      .filter((path) => relative(SRC, path) !== "data/revision-notes-product.ts")
      .flatMap((path) => {
        const source = withoutComments(readFileSync(path, "utf8"));
        return OLD.filter((pattern) => pattern.test(source)).map((pattern) => `${relative(SRC, path)} ${pattern}`);
      });
    expect(offenders).toEqual([]);
    expect(REVISION_NOTES_FORMER_NAMES).toContain("Premium Notes/Books");
    expect(REVISION_NOTES_TITLE).toBe("Revision Notes");
  });
});

/* ---------- Parts 2 and 3: the whole subject ---------- */

describe("Practice/Mock Papers and Revision Notes cover the whole subject", () => {
  it("never offer a paper, component, unit or module choice, on any board, level or subject", () => {
    expect(WHOLE_SUBJECT_TYPES).toEqual([PRACTICE, NOTES]);
    const products = getProducts().filter((product) => WHOLE_SUBJECT_TYPES.includes(product.type));
    expect(products.length).toBeGreaterThan(600);
    for (const product of products) {
      const config = productConfiguration(product.slug)!;
      expect(validateConfiguration(config), product.slug).toEqual([]);
      expect(wholeSubjectProblems(product.type, config), product.slug).toEqual([]);
      for (const group of config.groups) expect(["paper", "component", "unit", "module"], `${product.slug} ${group.id}`).not.toContain(group.attribute);
      for (const variation of config.variations) expect(Object.values(variation.options).flat(), variation.id).not.toContain("all");
    }
  });

  it("refuses a whole-subject configuration with a paper choice, and allows one on other products", () => {
    const config = productConfiguration("caie-igcse-mathematics-0580-topical-papers")!;
    expect(wholeSubjectProblems("topical-papers", config)).toEqual([]);
    expect(wholeSubjectProblems(PRACTICE, { ...config, productId: "x-practice-papers" })).toEqual(['x-practice-papers: covers the whole subject, so it can\'t offer a "Paper" choice']);
  });

  it("asks nothing where the level has no choice: one exact price, added straight to the cart", () => {
    const products = getProducts().filter((product) => WHOLE_SUBJECT_TYPES.includes(product.type));
    let simple = 0;
    for (const product of products) {
      const config = productConfiguration(product.slug)!;
      // Only a level remains a choice (AS Level / A Level / both, SL / HL): it is not a paper.
      for (const group of choiceGroups(config)) expect(group.attribute, product.slug).toBe("level");
      if (choiceGroups(config).length > 0) continue;
      simple++;
      const store = toStoreProduct(product);
      expect(store.purchase.kind, product.slug).toBe("simple");
      expect(store.purchase.price.kind, product.slug).toBe("exact");
      expect(simpleCartItem(store)).toMatchObject({ id: product.slug, price: config.variations[0]!.price });
    }
    // CAIE IGCSE and O Level, and the IB subjects without levels: every one.
    expect(simple).toBeGreaterThan(400);
  });

  it("prices the whole subject at the old 'All papers' amount (fixed examples, US cents)", () => {
    const amount = (slug: string, level?: string) => {
      const config = productConfiguration(slug)!;
      return config.variations.find((variation) => !level || variation.options.level === level)!.price!.amount;
    };
    // Generated test options: (9.00 + a per-subject 0–2.00) × the "All papers" scope, rounded to 50 cents.
    expect(amount("caie-igcse-additional-mathematics-0459-practice-papers")).toBe(1800);
    expect(amount("caie-igcse-accounting-0452-practice-papers")).toBe(1800);
    // Hand-written fixtures never had a paper choice and keep their prices.
    expect(amount("caie-igcse-mathematics-0580-practice-papers")).toBe(1800);
    expect(amount("caie-igcse-mathematics-0580-notes-and-books")).toBe(2600);
    expect(amount("caie-as-a-level-accounting-9706-practice-papers", "as-a")).toBe(2700);
  });

  it("shows one price on the product page and goes straight to Add to cart and Buy now", async () => {
    const product = practiceWithPapers("igcse");
    const config = productConfiguration(product.slug)!;
    expect(config.variations).toHaveLength(1);
    render(<AppProviders>{await ProductPage({ params: Promise.resolve({ slug: product.slug }), searchParams: Promise.resolve({}) } as PageProps<"/products/[slug]">)}</AppProviders>);
    expect(screen.getByRole("heading", { level: 1, name: product.title })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: /^(Paper|Component|Unit)s?$/ })).toBeNull();
    expect(document.querySelectorAll("#options [role=radio], #options input[type=radio]")).toHaveLength(0);
    expect(screen.queryByText(/All papers|Choose paper/)).toBeNull();
    expect(document.querySelector(".sbuy__amount")?.textContent).not.toMatch(/^From/);
    expect(screen.getByRole("button", { name: "Buy now" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Add to cart" }));
    expect(parseCart(window.sessionStorage.getItem(CART_STORAGE_KEY) ?? "")).toEqual([
      expect.objectContaining({ id: product.slug, productId: product.slug, variationId: config.variations[0]!.id, price: config.variations[0]!.price }),
    ]);
  });

  it("includes each in a Student Plan as one whole-subject line, never one per paper", () => {
    const product = practiceWithPapers("igcse");
    const at = planLevel("caie", "igcse")!;
    const catalogue = planAddonCatalogue("caie", at);
    const plain = subjectPlanDetails({ board: "caie", level: at, tier: studentPlan("pro"), subject: product.subject.slug, answers: {}, catalogue });
    const question = plain.questions.find((entry) => entry.id === "variants");
    const details = question
      ? subjectPlanDetails({ board: "caie", level: at, tier: studentPlan("pro"), subject: product.subject.slug, answers: { variants: [question.options[0]!.id] }, catalogue })
      : plain;
    expect(details.unresolved.filter((entry) => entry.slot === PRACTICE || entry.slot === NOTES)).toEqual([]);
    expect(details.products.find((set) => set.slot === PRACTICE)?.lines).toEqual([product.slug]);
    expect(details.products.find((set) => set.slot === NOTES)?.lines).toEqual([product.slug.replace(PRACTICE, NOTES)]);
  });
});

/* ---------- Cart lines saved when Practice/Mock Papers were sold by paper ---------- */

describe("old Practice/Mock Papers cart lines", () => {
  /** A cart line as it was saved before 18 Dec 2026: the whole-subject variation plus a paper. */
  const oldLine = (product: Product, part: string, label: string) => {
    const store = toStoreProduct(product);
    const config = productConfiguration(product.slug)!;
    const variation = config.variations.find((entry) => !entry.options.level || entry.options.level === "as-a")!;
    const now = config.variations.length === 1 ? simpleCartItem(store) : configuredCartItem(store, config, variation);
    const summary = [...(now.summary ?? []), { label: "Paper", value: label }];
    return {
      line: {
        ...now,
        id: `${product.slug}~${variation.id}-${part}`,
        variationId: `${variation.id}-${part}`,
        selection: { ...now.selection, paper: [part] },
        summary,
        detail: summary.map((entry) => entry.value).join(" · "),
      } satisfies PrototypeCartItem,
      now,
    };
  };

  it("reads an 'All papers' line as the whole-subject line, at the same price", () => {
    for (const product of [practiceWithPapers("igcse"), practiceWithPapers("as-a-level")]) {
      const { line, now } = oldLine(product, "all", "All papers (Paper 1, Paper 2)");
      const [read] = parseCart(JSON.stringify([line]));
      expect(read, product.slug).toEqual(now);
      expect(unitSampleAmount(read!)).toBe(line.price!.amount);
      // Adding the product again is the same line, never a second one.
      expect(mergeItem([read!], now)).toEqual([[now], "updated"]);
    }
  });

  it("keeps a one-paper line in its place, without a price, asking for it to be added again", () => {
    const product = practiceWithPapers("igcse");
    const { line, now } = oldLine(product, "p1", "Paper 1");
    const [read] = parseCart(JSON.stringify([line]));
    expect(read).toMatchObject({ id: line.id, title: line.title, summary: line.summary });
    expect(read).not.toHaveProperty("variationId");
    expect(read).not.toHaveProperty("price");
    expect(needsReselection(read!)).toBe(true);
    expect(wholeSubjectNow(read!)).toBe(true);
    expect(unitSampleAmount(read!)).toBeNull();
    expect(reselectReason(read!)).toBe("Saved when this product was sold by paper. It now covers the whole subject at one price: add it again to continue. Nothing was chosen for you.");
    expect(accessText(read!)).toBe("Now sold for the whole subject · add it again to continue");
    // Adding the whole subject replaces it.
    expect(mergeItem([read!], now)).toEqual([[now], "updated"]);
  });

  it("reads a line of a subject's only paper as the whole subject, and leaves every other line alone", () => {
    const product = ofType(PRACTICE).find((entry) => entry.board === "caie" && entry.qualification.slug === "igcse" && partsOf(entry) === 1);
    if (product) {
      const now = simpleCartItem(toStoreProduct(product));
      const line = { ...now, variationId: `${now.variationId}-p1`, summary: [{ label: "Paper", value: "Paper 1" }], detail: "Paper 1" };
      expect(parseCart(JSON.stringify([line]))).toEqual([now]);
    }
    const notes = simpleCartItem(toStoreProduct(getProduct("caie-igcse-mathematics-0580-notes-and-books")!));
    const hand = simpleCartItem(toStoreProduct(getProduct("caie-igcse-mathematics-0580-practice-papers")!));
    expect(parseCart(JSON.stringify([notes, hand]))).toEqual([notes, hand]);
  });

  it("keeps a placed demo order's lines as bought, and reads an owned 'All papers' id as today's line", () => {
    const product = practiceWithPapers("igcse");
    const { line } = oldLine(product, "p1", "Paper 1");
    window.sessionStorage.setItem(DEMO_ORDER_KEY, JSON.stringify({ ref: "DEMO-ABC-1234", items: [line], total: line.price!.amount, date: "2026-12-18" }));
    expect(demoOrderStore.read()).toMatchObject({ items: [line] });
    const all = oldLine(product, "all", "All papers");
    window.sessionStorage.setItem(DEMO_OWNED_KEY, JSON.stringify([all.line.id, line.id]));
    expect(demoOwnedStore.read()).toEqual([product.slug, line.id]);
    expect(currentWholeSubjectLineId("caie-igcse-mathematics-0580-topical-papers~0580-top-y3-all-v1")).toBe("caie-igcse-mathematics-0580-topical-papers~0580-top-y3-all-v1");
  });
});
