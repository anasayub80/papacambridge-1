import CartPage from "@/app/cart/page";
import PreviewPage from "@/app/preview/[...slug]/page";
import ProductPage from "@/app/products/[slug]/page";
import { CartDrawer } from "@/components/header/cart-drawer";
import { Configurator } from "@/components/store/configurator";
import { PRODUCTS_PER_PAGE, StoreCatalog } from "@/components/store/catalog";
import { CATALOG_SECTIONS } from "@/data/resource-catalog";
import { AppProviders } from "@/components/providers";
import { CART_STORAGE_KEY, parseCart, useCart } from "@/context/cart-provider";
import { FIXTURE_ONLY_PACKS } from "@/data/product-configuration-fixtures";
import { getProduct, getProducts, PRODUCT_TYPES, productBoards, productConfiguration, toStoreProduct } from "@/data/products";
import { isPurchasable } from "@/lib/commerce/configuration";
import { configuredCartItem, simpleCartItem } from "@/lib/commerce/store-product";
import { DEMO_OWNED_KEY } from "@/lib/demo-state";
import { previewRedirect } from "@/lib/preview-redirects";
import { closeSelect, openSelect, selectedOption } from "@/test/select-helpers";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useEffect, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ search: new URLSearchParams() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => nav.search,
  usePathname: () => "/",
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT ${url}`);
  },
}));

const MATHS = "caie-igcse-mathematics-0580-topical-papers";
const MATHS_PREDICTED = "caie-igcse-mathematics-0580-predicted-papers";
const MATHS_NOTES = "caie-igcse-mathematics-0580-notes-and-books";
/**
 * Amounts are sample prices in US dollars (Batch 5): no other currency, the retired XTS test code,
 * a recurring price or a Pro length may appear anywhere.
 */
const PRICE_LIKE = /[£€₹]|\b(GBP|EUR|PKR|XTS)\b|\/\s*(mo|month|year)\b|\b\d+\s*(day|week|month|year)s?\b/i;
/** Other currencies only: pages with year ranges ("3 years") as options use this one. */
const REAL_MONEY = /[£€₹]|\b(GBP|EUR|PKR|XTS)\b|\/\s*(mo|month|year)\b/i;

/** The cart line for a pack's first orderable variation, or the pack itself when it has no options (fixtures). */
function packLine(slug: string) {
  const product = toStoreProduct(getProduct(slug)!);
  if (product.purchase.kind === "simple") return simpleCartItem(product);
  const config = productConfiguration(slug)!;
  return configuredCartItem(product, config, config.variations.find(isPurchasable)!);
}

function renderWithProviders(ui: ReactNode) {
  return render(<AppProviders>{ui}</AppProviders>);
}

function storedCart() {
  return parseCart(window.sessionStorage.getItem(CART_STORAGE_KEY) ?? "");
}

describe("product fixtures", () => {
  it("have unique slugs and leave price, format and delivery unknown", () => {
    const products = getProducts();
    expect(products.length).toBeGreaterThan(0);
    expect(new Set(products.map((p) => p.slug)).size).toBe(products.length);
    for (const p of products) {
      expect(p.slug).toBe(`${p.board}-${p.qualification.slug}-${p.subject.slug}-${p.type}`);
      expect([p.price, p.format, p.delivery]).toEqual([null, null, null]);
      // Other boards' packs exist only as fixtures (PC_FIXTURES=1), to show their own options.
      if (!FIXTURE_ONLY_PACKS.some((pack) => pack.board === p.board)) expect(p.subject.resources).toContain("study-packs");
    }
  });

  it("only offer notes and books where a subject has no sample papers", () => {
    const ib = getProducts().filter((p) => p.board === "ib");
    expect(ib.length).toBeGreaterThan(0);
    expect(new Set(ib.map((p) => p.type))).toEqual(new Set(["notes-and-books"]));
    // Fixture environment: one pack each for Edexcel, AQA and SQA shows their boards' terms.
    expect(productBoards()).toEqual(["caie", "edexcel", "aqa", "ib", "sqa"]);
  });
});

describe("product catalog", () => {
  // The shop lists the header's board only (owner brief, 14 Dec 2026); CAIE unless the URL names one.
  function renderCatalog(search = "", board: string | null = "caie") {
    nav.search = new URLSearchParams(search);
    window.history.replaceState(null, "", `/products${search ? `?${search}` : ""}`);
    if (board) window.localStorage.setItem("pc_selected_board", board);
    return renderWithProviders(<StoreCatalog />);
  }
  const caieCount = () => getProducts().filter((p) => p.board === "caie").length;
  const switchBoard = (slug: string) =>
    act(() => {
      window.localStorage.setItem("pc_selected_board", slug);
      window.dispatchEvent(new Event("pc:board-change"));
    });

  const cardLinks = () => Array.from(document.querySelectorAll<HTMLAnchorElement>(".sgrid .scard__link"));
  const cardHrefs = () => cardLinks().map((link) => link.getAttribute("href")!);
  const filters = () => screen.getByRole("complementary", { name: "Filters" });
  const categories = () => screen.getByRole("radiogroup", { name: "Category" });
  const urlParams = () => Object.fromEntries(new URLSearchParams(window.location.search));

  it("restores category, board and level from the URL", () => {
    renderCatalog("type=topical-papers&board=caie&qualification=igcse", null);
    expect(screen.getByRole("heading", { level: 1, name: "Topical Past Papers" })).toBeInTheDocument();
    expect(within(categories()).getByRole("radio", { name: /^Topical Past Papers, \d+ products$/ })).toHaveAttribute("aria-checked", "true");
    // The board comes from the URL into the header's choice; there is no board filter to change it here.
    expect(within(filters()).getByText("CAIE", { selector: "b" })).toBeInTheDocument();
    expect(within(filters()).queryByRole("radio", { name: /^(CAIE|All boards)/ })).toBeNull();
    expect(within(filters()).getByRole("radio", { name: /^IGCSE/ })).toBeChecked();
    const hrefs = cardHrefs();
    expect(hrefs.length).toBeGreaterThan(0);
    for (const href of hrefs) expect(href).toMatch(/^\/products\/caie-igcse-.+-topical-papers$/);
    // Every card has a price line: the confirmed starting price, or why it can't be bought yet.
    const prices = Array.from(document.querySelectorAll(".sgrid .scard__price")).map((el) => el.textContent!);
    expect(prices).toHaveLength(hrefs.length);
    // A sample price carries its "Sample" label; screen readers hear "… US dollars, sample price".
    for (const price of prices) expect(price).toMatch(/^(From )?\$\d+\.\d{2}(From )?\d+ US dollars( and \d+ cents)?, sample priceSample$|^Not available to buy yet$/);
    // Every sample pack has test options in the fixture environment (owner, 12 Dec 2026), and a
    // topical pack's prices depend on its options.
    expect(prices.every((price) => price.startsWith("From $"))).toBe(true);
    expect(document.body.textContent).not.toMatch(PRICE_LIKE);
  });

  it("keeps every category one choice away, the three main ones first, with their counts", () => {
    renderCatalog();
    const radios = within(categories()).getAllByRole("radio");
    expect(radios.map((radio) => radio.getAttribute("aria-label")!.split(",")[0])).toEqual(["All products", ...CATALOG_SECTIONS.map((s) => s.title)]);
    expect(radios[0]).toHaveAttribute("aria-label", `All products, ${caieCount()} products`);
  });

  it("drops unknown values instead of showing an empty list", () => {
    renderCatalog("type=lifetime-deal&board=nowhere&qualification=nowhere&sort=cheapest");
    expect(within(categories()).getByRole("radio", { name: /^All products/ })).toHaveAttribute("aria-checked", "true");
    // An unknown board never replaces the chosen one, and there is no "All boards".
    expect(within(filters()).getByText("CAIE", { selector: "b" })).toBeInTheDocument();
    expect(within(filters()).queryByRole("radio", { name: "All boards" })).toBeNull();
    expect(within(filters()).getByRole("radio", { name: "All levels" })).toBeChecked();
    expect(selectedOption(screen.getByRole("combobox", { name: "Sort by" }))).toBe("Recommended");
    // Everything is listed, by category (unified catalogue, 14 Dec 2026).
    expect(cardHrefs().length).toBeGreaterThan(0);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent!.replace(/\s*\d+$/, ""))[0]).toBe("Compiled Past Papers");
  });

  it("says when a board has no sample products", () => {
    renderCatalog("board=ocr", null);
    expect(screen.getByText("No sample products for OCR")).toBeInTheDocument();
    expect(within(filters()).getByText("OCR", { selector: "b" })).toBeInTheDocument();
  });

  it("asks for an exam board before listing anything, never choosing one silently", () => {
    renderCatalog("", null);
    expect(screen.getByRole("heading", { name: /Choose your exam board/ })).toBeInTheDocument();
    expect(cardHrefs()).toHaveLength(0);
  });

  it("never lists another board's product, before or after filtering", () => {
    renderCatalog("board=caie", null);
    for (const href of cardHrefs()) expect(href).toMatch(/^\/products\/caie-/);
    fireEvent.click(screen.getAllByRole("button", { name: /^See all/ })[0]!);
    for (const href of cardHrefs()) expect(href).toMatch(/^\/products\/caie-/);
  });

  it("writes changes to the URL, and a new board from the header clears the level and the products", async () => {
    renderCatalog("board=caie&qualification=igcse", null);
    fireEvent.click(within(categories()).getByRole("radio", { name: /^Solved Past Papers/ }));
    await waitFor(() => expect(urlParams()).toEqual({ board: "caie", qualification: "igcse", type: "solved-papers" }));
    switchBoard("ib");
    await waitFor(() => expect(urlParams().board).toBe("ib"));
    expect(within(filters()).getByText("IB", { selector: "b" })).toBeInTheDocument();
    // The level and category belonged to CAIE; nothing of CAIE's is listed.
    expect(within(categories()).getByRole("radio", { name: /^All products/ })).toHaveAttribute("aria-checked", "true");
    for (const href of cardHrefs()) expect(href).toMatch(/^\/products\/ib-/);
    fireEvent.click(within(categories()).getByRole("radio", { name: /^Solved Past Papers/ }));
    // IB has notes and books only, so this combination is empty and says why.
    expect(screen.getByText("No products match these filters")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear all filters" }));
    await waitFor(() => expect(urlParams()).toEqual({ board: "ib" }));
  });

  it("searches every word and shows the search as a removable chip", async () => {
    renderCatalog("q=physics%200625");
    const hrefs = cardHrefs();
    // One product of each kind for the subject, under its category.
    expect(hrefs.length).toBe(PRODUCT_TYPES.length);
    for (const href of hrefs) expect(href).toContain("physics-0625");
    const chips = screen.getByRole("group", { name: "Selected filters" });
    fireEvent.click(within(chips).getByRole("button", { name: /^Search: “physics 0625”\s*, remove$/ }));
    await waitFor(() => expect(urlParams()).toEqual({ board: "caie" }));
  });

  it("sorts by name, and by price once products have confirmed prices", () => {
    renderCatalog("board=ib&sort=name-desc", null);
    const titles = cardLinks().map((link) => link.textContent!);
    expect(titles.length).toBeGreaterThan(1);
    const collator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
    expect(titles).toEqual([...titles].sort((a, b) => collator.compare(b, a)));
    const listbox = openSelect(screen.getByRole("combobox", { name: "Sort by" }));
    expect(within(listbox).getAllByRole("option").map((option) => option.textContent)).toEqual([
      "Recommended",
      "Name: A to Z",
      "Name: Z to A",
      "Price: low to high",
      "Price: high to low",
    ]);
    closeSelect(listbox);
  });

  it("pages a category's long list", () => {
    renderCatalog("type=topical-papers");
    const total = getProducts().filter((p) => p.board === "caie" && p.type === "topical-papers").length;
    expect(cardHrefs()).toHaveLength(Math.min(PRODUCTS_PER_PAGE, total));
    if (total > PRODUCTS_PER_PAGE) {
      fireEvent.click(screen.getByRole("button", { name: /Show \d+ more products/ }));
      expect(cardHrefs()).toHaveLength(Math.min(PRODUCTS_PER_PAGE * 2, total));
    }
  });

  it("cards offer Choose options for products with options, Add to cart for the rest, never choosing for you", async () => {
    renderCatalog("code=0580");
    const topical = getProduct(MATHS)!;
    expect(screen.getByRole("link", { name: `Choose options for ${topical.title}` })).toHaveAttribute("href", `/products/${MATHS}#options`);
    const notes = getProducts().find((p) => p.subject.code === "0580" && p.type === "notes-and-books")!;
    fireEvent.click(screen.getByRole("button", { name: `Add to cart: ${notes.title}` }));
    await waitFor(() => expect(storedCart().map((line) => line.id)).toEqual([notes.slug]));
    expect(storedCart()[0]).toMatchObject({ productId: notes.slug, price: { amount: 2600, currency: "USD" } });
    expect(screen.getByRole("button", { name: `In cart: view your cart with ${notes.title}` })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: `Save ${notes.title}` }));
    expect(screen.getByRole("button", { name: `Save ${notes.title}` })).toHaveAttribute("aria-pressed", "true");
  });
});

describe("product page", () => {
  const page = (slug: string, edit?: string) =>
    ProductPage({ params: Promise.resolve({ slug }), searchParams: Promise.resolve(edit ? { edit } : {}) } as PageProps<"/products/[slug]">);
  const product = () => getProduct(MATHS)!;
  const group = (name: string) => screen.getByRole("group", { name });
  const radio = (groupName: string, name: string | RegExp) => within(group(groupName)).getByRole("radio", { name });
  const choose = (groupName: string, name: string | RegExp) => fireEvent.click(radio(groupName, name));
  const amount = () => document.querySelector(".sbuy__amount")!.textContent;

  it("shows the confirmed starting price, the pack's own options and the plans link", async () => {
    renderWithProviders(await page(MATHS));
    expect(screen.getByRole("heading", { level: 1, name: "Mathematics 0580 Topical Past Papers" })).toBeInTheDocument();
    expect(screen.getByText("Sample product")).toBeInTheDocument();
    // "From" only because the variations really differ in price; the lowest orderable one is $9.00.
    expect(amount()).toBe("From $9.00From 9 US dollars, sample price");
    expect(screen.getByText("Choose years, paper and variant to see the exact price.")).toBeInTheDocument();
    for (const name of ["Years", "Paper", "Variant"]) {
      for (const box of within(group(name)).getAllByRole("radio")) expect(box).not.toBeChecked();
    }
    expect(productConfiguration(MATHS)!.delivery).toBeDefined();
    expect(screen.getAllByText(productConfiguration(MATHS)!.delivery!).length).toBeGreaterThan(0);
    // Owner direction (Phase 1B.2): study packs, topical packs included, are sold separately.
    expect(screen.getByRole("link", { name: "Not included: compare the Student Plans" })).toHaveAttribute("href", "/pricing#plans");
    expect(screen.getAllByText(/Demo checkout only: no payment is taken/).length).toBeGreaterThan(0);
    expect(screen.getByText(/synthetic test fixture/)).toBeInTheDocument();
    for (const link of screen.getAllByRole("link", { name: "Topical Past Papers" })) expect(link).toHaveAttribute("href", "/products?type=topical-papers");
    expect(document.body.textContent).not.toMatch(REAL_MONEY);
  });

  it("offers Predicted Papers two ways, a Student Plan or on its own, and keeps other products out of the plans (owner brief, 14 Dec 2026)", async () => {
    renderWithProviders(await page("caie-igcse-mathematics-0580-predicted-papers"));
    const route = screen.getByRole("region", { name: "Two ways to get Mathematics 0580 Predicted Papers" });
    // One variant in every plan since the owner's final update of 15 Dec 2026, in the plans' own words.
    expect(
      within(route).getByText("Every plan includes one Predicted Papers variant you choose: Basic Predicted Papers on Go and Plus, Pro Predicted Papers on Pro and Premium Predicted Papers on Ultra. More variants can be bought separately at their own prices."),
    ).toBeInTheDocument();
    expect(route).not.toHaveTextContent(/add-on with every plan|no plan includes/);
    expect(within(route).getByRole("link", { name: "See Student Plans" })).toHaveAttribute("href", "/pricing?board=caie&level=igcse#plans");
    expect(within(route).getByRole("link", { name: "Choose options" })).toHaveAttribute("href", "#options");
    expect(document.getElementById("options")).not.toBeNull();
    expect(screen.getByRole("link", { name: "Also with a Student Plan: compare the Student Plans" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Not included: compare the Student Plans" })).toBeNull();
    cleanup();

    // Topical papers are not part of any plan: one way only, and the plan line says so.
    renderWithProviders(await page(MATHS));
    expect(screen.queryByRole("region", { name: /^Two ways to get/ })).toBeNull();
    expect(screen.getByRole("link", { name: "Not included: compare the Student Plans" })).toBeInTheDocument();
  });

  it("says option B isn't available yet when the pack has no confirmed options, with no dead link (QA-09)", async () => {
    vi.stubEnv("PC_FIXTURES", "0");
    try {
      renderWithProviders(await page("caie-igcse-mathematics-0580-predicted-papers"));
      expect(document.querySelector(".sbuy__amount")).toHaveTextContent("Not available to buy yet");
      const route = screen.getByRole("region", { name: "Two ways to get Mathematics 0580 Predicted Papers" });
      expect(within(route).getByText(/Not available to buy yet: its options and price haven’t been confirmed/)).toBeInTheDocument();
      expect(within(route).queryByRole("link", { name: "Choose options" })).toBeNull();
      expect(within(route).queryByText(/Choose this product’s options above/)).toBeNull();
      expect(document.getElementById("options")).toBeNull();
      expect(within(route).getByRole("link", { name: "See Student Plans" })).toBeInTheDocument();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("adds only the exact variation once every option is chosen, and keeps each variation its own line", async () => {
    renderWithProviders(await page(MATHS));
    fireEvent.click(screen.getByRole("button", { name: "Add to cart" }));
    expect(screen.getByText("Choose years, paper, variant first.")).toBeInTheDocument();
    expect(screen.getByText("Choose years.")).toBeInTheDocument();
    expect(radio("Years", "3 years")).toHaveFocus();
    expect(storedCart()).toEqual([]);

    choose("Years", "3 years");
    choose("Paper", "Paper 2");
    choose("Variant", "Variant 1");
    expect(amount()).toBe("$9.009 US dollars, sample price");
    expect(within(screen.getByRole("region", { name: "Your selection" })).getByText("Latest 3 years")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add to cart" }));
    expect(storedCart()).toEqual([
      expect.objectContaining({
        id: `${MATHS}~0580-top-y3-p2-v1`,
        productId: MATHS,
        variationId: "0580-top-y3-p2-v1",
        configVersion: "fixture-2026-12-12",
        selection: { years: ["y3"], paper: ["p2"], variant: ["v1"] },
        detail: "Latest 3 years · Paper 2 · Variant 1",
        price: { amount: 900, currency: "USD" },
        href: `/products/${MATHS}`,
      }),
    ]);
    expect(screen.getByRole("button", { name: "In your cart · View cart" })).toBeInTheDocument();

    // Another variant is another product variation: a second line, never a merge.
    choose("Variant", "Variant 2");
    fireEvent.click(screen.getByRole("button", { name: "Add to cart" }));
    expect(storedCart().map((line) => line.variationId)).toEqual(["0580-top-y3-p2-v1", "0580-top-y3-p2-v2"]);
    expect(screen.getByText(/In your cart: 2 versions of this product\./)).toBeInTheDocument();
  });

  it("rules out options the earlier choices don't offer, keeps compatible choices and says what was cleared", async () => {
    renderWithProviders(await page(MATHS_PREDICTED));
    choose("Exam session", "May/June 2027");
    choose("Variant", "Variant 1");
    choose("Package", /^Basic/);
    expect(screen.getByText("Pre-order")).toBeInTheDocument();

    choose("Exam session", "February/March 2027");
    expect(screen.getByText("Variant 1 isn’t offered with February/March 2027, so Variant was cleared. Choose again.")).toBeInTheDocument();
    expect(radio("Variant", "Variant 1")).not.toBeChecked();
    expect(radio("Variant", "Variant 1")).toBeDisabled();
    expect(radio("Variant", "Variant 2")).toBeEnabled();
    expect(screen.getByText("Not offered with February/March 2027: Variant 1, Variant 3 and All variants.")).toBeInTheDocument();
    expect(radio("Package", /^Basic/)).toBeChecked();
    expect(storedCart()).toEqual([]);
  });

  it("describes the chosen package as a version of this product, never a Student Plan", async () => {
    renderWithProviders(await page(MATHS_PREDICTED));
    expect(screen.getByText("Versions of this product only. They are not Student Plans.")).toBeInTheDocument();
    choose("Exam session", "February/March 2027");
    choose("Variant", "Variant 2");
    choose("Package", /^Pro/);
    const detail = screen.getByRole("region", { name: "Pro package" });
    expect(within(detail).getByText("Worked answers to every question")).toBeInTheDocument();
    expect(within(detail).getByText("For Mathematics 0580 Predicted Papers · Feb/Mar 2027 · Variant 2")).toBeInTheDocument();
    expect(within(detail).getByText(/It is not a Student Plan/)).toBeInTheDocument();
    expect(amount()).toBe("$16.5016 US dollars and 50 cents, sample price");
  });

  it("shows papers as numbered tiles in every subject, and other long lists as the themed dropdown (owner, 17 Dec 2026)", async () => {
    const config = productConfiguration("caie-igcse-chemistry-0620-topical-papers")!;
    const view = render(<Configurator config={config} selection={{}} onChoose={() => {}} />);
    // Seven papers, still tiles, by number only.
    const papers = within(group("Paper"));
    expect(papers.getAllByRole("radio")).toHaveLength(7);
    for (const name of ["Paper 1", "Paper 2", "Paper 3", "Paper 4", "Paper 5", "Paper 6", "All papers"]) expect(papers.getByRole("radio", { name })).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).toBeNull();
    view.unmount();
    // The same seven values in a group that isn't papers use the themed dropdown.
    const sessions = { ...config, groups: config.groups.map((g) => (g.id === "paper" ? { ...g, attribute: "session" as const } : g)) };
    render(<Configurator config={sessions} selection={{}} onChoose={() => {}} />);
    expect(screen.getByRole("combobox", { name: "Paper" })).toBeInTheDocument();
  });

  it("never lets an unavailable, discontinued or unpriced variation be bought", async () => {
    const view = renderWithProviders(await page(MATHS));
    choose("Years", "10 years");
    expect(radio("Paper", /^Paper 1/)).toBeDisabled();
    expect(within(group("Paper")).getByText("No longer offered")).toBeInTheDocument();
    choose("Paper", "All papers");
    expect(radio("Variant", /^All variants/)).toBeDisabled();
    expect(within(group("Variant")).getByText("Unavailable")).toBeInTheDocument();
    view.unmount();

    renderWithProviders(await page("caie-igcse-physics-0625-compiled-past-papers"));
    expect(amount()).toContain("Price not available");
    choose("Years", "5 years");
    choose("Paper", "Paper 1");
    expect(amount()).toBe("Price not available");
    expect(screen.getByText("This option has no confirmed price yet, so it can’t be bought.")).toBeInTheDocument();
    const add = screen.getByRole("button", { name: "Add to cart" });
    expect(add).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(add);
    expect(screen.queryByRole("button", { name: /Buy now/ })).toBeNull();
    expect(storedCart()).toEqual([]);
  });

  it("edits one cart line in place from the cart's Edit options", async () => {
    const line = packLine(MATHS);
    const notes = packLine(MATHS_NOTES);
    window.sessionStorage.setItem(CART_STORAGE_KEY, JSON.stringify([line, notes]));
    renderWithProviders(await page(MATHS, line.id));
    expect(await screen.findByText("Editing a cart item.")).toBeInTheDocument();
    const chosen = Object.values(line.selection ?? {}).flat();
    expect(chosen.length).toBe(3);
    await waitFor(() => expect(within(group("Variant")).getAllByRole("radio").filter((r) => (r as HTMLInputElement).checked)).toHaveLength(1));
    const update = screen.getByRole("button", { name: "Update cart item" });
    expect(update).toHaveAttribute("aria-disabled", "true");

    choose("Variant", "Variant 3");
    fireEvent.click(screen.getByRole("button", { name: "Update cart item" }));
    expect(storedCart().map((item) => item.id)).toEqual([line.id.replace(/-v1$/, "-v3"), notes.id]);
    expect(screen.getByText("Cart item updated. Your other cart items were not changed.")).toBeInTheDocument();
  });

  it("asks again for a pack saved before its options existed, and replaces that line once they are chosen", async () => {
    const legacy = {
      id: MATHS,
      kind: "product" as const,
      title: product().title,
      boardCode: "CAIE",
      category: "Topical Past Papers",
      options: ["p1"],
      optionsLabel: "Papers",
      detail: "Paper 1",
      href: `/products/${MATHS}`,
    };
    window.sessionStorage.setItem(CART_STORAGE_KEY, JSON.stringify([legacy]));
    renderWithProviders(await page(MATHS, MATHS));
    expect(await screen.findByText(/Was: Paper 1\./)).toBeInTheDocument();
    for (const name of ["Years", "Paper", "Variant"]) {
      for (const box of within(group(name)).getAllByRole("radio")) expect(box).not.toBeChecked();
    }
    choose("Years", "3 years");
    choose("Paper", "Paper 1");
    choose("Variant", "Variant 1");
    fireEvent.click(screen.getByRole("button", { name: "Update cart item" }));
    expect(storedCart()).toEqual([expect.objectContaining({ id: `${MATHS}~0580-top-y3-p1-v1`, variationId: "0580-top-y3-p1-v1" })]);
  });

  it("says what the demo account owns: a whole pack, an earlier version, or this exact option", async () => {
    window.sessionStorage.setItem(DEMO_OWNED_KEY, JSON.stringify([MATHS_NOTES]));
    let view = renderWithProviders(await page(MATHS_NOTES));
    expect(await screen.findByText("You already own this product")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add to cart" })).toBeNull();
    view.unmount();

    window.sessionStorage.setItem(DEMO_OWNED_KEY, JSON.stringify([MATHS]));
    view = renderWithProviders(await page(MATHS));
    expect(await screen.findByText(/You bought a version of this product before its options were recorded/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add to cart" })).toBeInTheDocument();
    view.unmount();

    window.sessionStorage.setItem(DEMO_OWNED_KEY, JSON.stringify([`${MATHS}~0580-top-y3-p2-v1`]));
    renderWithProviders(await page(MATHS));
    choose("Years", "3 years");
    choose("Paper", "Paper 2");
    choose("Variant", "Variant 1");
    expect(await screen.findByText("You already own this option")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add to cart" })).toBeNull();
  });

  it("pairs orderable packs for the same syllabus, configures each on its own and adds nothing until all are complete", async () => {
    renderWithProviders(await page(MATHS));
    const pairing = screen.getByRole("region", { name: "Complete your revision" });
    expect(within(pairing).getByRole("checkbox", { name: `Include this product: ${product().title}` })).toBeChecked();
    const offered = within(pairing).getAllByRole("checkbox", { name: /^Add / });
    expect(offered.length).toBeGreaterThan(0);
    expect(offered.length).toBeLessThanOrEqual(3);
    for (const box of offered) expect(box).not.toBeChecked();
    for (const link of within(pairing).getAllByRole("link").filter((l) => l.getAttribute("href")?.startsWith("/products/")))
      expect(link.getAttribute("href")).toMatch(/^\/products\/caie-igcse-mathematics-0580-/);
    expect(storedCart()).toEqual([]);

    const solved = getProduct("caie-igcse-mathematics-0580-solved-papers")!;
    const notes = getProduct(MATHS_NOTES)!;
    fireEvent.click(within(pairing).getByRole("checkbox", { name: `Include this product: ${product().title}` }));
    fireEvent.click(within(pairing).getByRole("checkbox", { name: `Add ${solved.title}` }));
    fireEvent.click(within(pairing).getByRole("checkbox", { name: `Add ${notes.title}` }));
    expect(within(pairing).getByText("2 products selected")).toBeInTheDocument();
    expect(within(pairing).getByText(/So far/)).toHaveTextContent("So far $26.0026 US dollars, sample price · 1 product still needs options");
    fireEvent.click(within(pairing).getByRole("button", { name: "Add 2 to cart" }));
    expect(within(pairing).getByText("Finish the options for 1 product before adding. Nothing was added.")).toBeInTheDocument();
    expect(storedCart()).toEqual([]);

    const pick = (groupName: string, name: string | RegExp) =>
      fireEvent.click(within(within(pairing).getByRole("group", { name: `Solved Past Papers: ${groupName}` })).getByRole("radio", { name }));
    pick("Type", /^Yearly solved/);
    pick("Years", "3 years");
    pick("Paper", "Paper 1");
    pick("Variant", "Variant 1");
    pick("Package", /^Basic/);
    expect(within(pairing).getByText(/^Total/)).toHaveTextContent("Total $36.0036 US dollars, sample price");
    fireEvent.click(within(pairing).getByRole("button", { name: "Add 2 to cart" }));
    expect(storedCart().map((line) => line.productId).sort()).toEqual([notes.slug, solved.slug].sort());
    expect(storedCart().find((line) => line.productId === solved.slug)!.selection).toEqual({
      type: ["yearly"],
      years: ["y3"],
      paper: ["p1"],
      variant: ["v1"],
      package: ["pkg-basic"],
    });
    expect(within(pairing).getByText(/Added 2 products to your cart\./)).toBeInTheDocument();
  });

  it("copies matching choices to a paired pack only when asked, and leaves the rest to the shopper", async () => {
    renderWithProviders(await page(MATHS));
    choose("Years", "3 years");
    choose("Paper", "Paper 2");
    choose("Variant", "Variant 1");
    const pairing = screen.getByRole("region", { name: "Complete your revision" });
    const solved = getProduct("caie-igcse-mathematics-0580-solved-papers")!;
    fireEvent.click(within(pairing).getByRole("checkbox", { name: `Add ${solved.title}` }));
    const years = within(pairing).getByRole("group", { name: "Solved Past Papers: Years" });
    expect(within(years).getByRole("radio", { name: "3 years" })).not.toBeChecked();
    fireEvent.click(within(pairing).getByRole("button", { name: "Use the same choices as this product" }));
    expect(within(years).getByRole("radio", { name: "3 years" })).toBeChecked();
    expect(within(pairing).getByText("Used the same years, paper and variant. Still to choose: type and package.")).toBeInTheDocument();
    expect(storedCart()).toEqual([]);
  });

  it("uses each board's own terms and options", async () => {
    let view = renderWithProviders(await page("edexcel-gcse-mathematics-1ma1-predicted-papers"));
    expect(screen.getByText("Exam series")).toBeInTheDocument();
    expect(screen.getByText("May/June 2027")).toBeInTheDocument();
    expect(group("Tier")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Variant" })).toBeNull();
    view.unmount();

    view = renderWithProviders(await page("sqa-national-5-mathematics-predicted-papers"));
    expect(screen.getByText("Exam diet")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Variant" })).toBeNull();
    view.unmount();

    view = renderWithProviders(await page("edexcel-international-a-level-biology-ybi11-topical-papers"));
    const units = group("Units");
    expect(units).toHaveAccessibleDescription("Choose one or more units.");
    fireEvent.click(within(units).getByRole("checkbox", { name: "Unit 1" }));
    fireEvent.click(within(units).getByRole("checkbox", { name: "Unit 3" }));
    choose("Years", "3 years");
    expect(within(screen.getByRole("region", { name: "Your selection" })).getByText("Unit 1, Unit 3")).toBeInTheDocument();
    view.unmount();

    renderWithProviders(await page("caie-as-a-level-mathematics-9709-topical-papers"));
    choose("Level", "AS Level");
    // Papers are tiles here too: a paper the AS Level doesn't sit is disabled, the others stay open.
    expect(radio("Paper", /^Paper 3/)).toBeDisabled();
    expect(radio("Paper", /^Paper 1/)).toBeEnabled();
  });

  it("lists related packs for the syllabus first and never repeats the pairing", async () => {
    renderWithProviders(await page(MATHS));
    const pairing = screen.getByRole("region", { name: "Complete your revision" });
    const paired = within(pairing).getAllByRole("link").map((link) => link.getAttribute("href"));
    const related = screen.getByRole("region", { name: /^More for Mathematics 0580/ });
    expect(within(related).getByRole("link", { name: "View all for Mathematics 0580" })).toHaveAttribute("href", "/products?code=0580");
    const hrefs = Array.from(related.querySelectorAll(".scard__link")).map((link) => link.getAttribute("href")!);
    expect(hrefs.length).toBeGreaterThan(0);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    for (const href of hrefs) {
      expect(href).not.toBe(`/products/${MATHS}`);
      expect(paired).not.toContain(href);
      expect(href).toMatch(/^\/products\/caie-igcse-/);
    }
  });

  it("is a 404 for an unknown pack", async () => {
    await expect(page("caie-igcse-not-a-pack")).rejects.toThrow("NEXT_NOT_FOUND");
  });
});

describe("cart", () => {
  function Seed({ count = 1 }: { count?: number }) {
    const { addItem } = useCart();
    useEffect(() => {
      for (const slug of [MATHS_PREDICTED, MATHS_NOTES].slice(0, count)) addItem(packLine(slug));
    }, [addItem, count]);
    return null;
  }

  it("has an empty state that leads to the catalog", () => {
    renderWithProviders(<CartPage />);
    expect(screen.getByText("Your cart is empty")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse products" })).toHaveAttribute("href", "/products");
  });

  it("lists sample items with labelled sample amounts and a demo checkout", async () => {
    renderWithProviders(
      <>
        <Seed count={2} />
        <CartPage />
      </>,
    );
    const summary = await screen.findByRole("complementary", { name: "Order summary" });
    expect(within(summary).getByText("Not decided")).toBeInTheDocument();
    expect(within(summary).getAllByText(/^\$\d+\.\d{2}$/).length).toBeGreaterThan(0);
    expect(within(summary).getByRole("link", { name: "Proceed to checkout" })).toHaveAttribute("href", "/checkout");
    expect(document.body.textContent).not.toMatch(PRICE_LIKE);

    const first = getProduct(MATHS_PREDICTED)!;
    fireEvent.click(screen.getByRole("button", { name: `Remove ${first.title} from cart` }));
    await waitFor(() => expect(storedCart()).toHaveLength(1));
    fireEvent.click(screen.getByRole("button", { name: "Remove all" }));
    expect(await screen.findByText("Your cart is empty")).toBeInTheDocument();
    expect(window.sessionStorage.getItem(CART_STORAGE_KEY)).toBeNull();
  });

  it("keeps keyboard focus in the cart when a line is removed", async () => {
    renderWithProviders(
      <>
        <Seed count={2} />
        <CartPage />
      </>,
    );
    const [first, second] = [getProduct(MATHS_PREDICTED)!, getProduct(MATHS_NOTES)!];
    fireEvent.click(await screen.findByRole("button", { name: `Remove ${first.title} from cart` }));
    const next = screen.getByRole("button", { name: `Remove ${second.title} from cart` });
    await waitFor(() => expect(next).toHaveFocus());
    fireEvent.click(next);
    await waitFor(() => expect(screen.getByRole("link", { name: "Browse products" })).toHaveFocus());
  });

  it("drawer leads to the demo checkout and the cart", async () => {
    renderWithProviders(
      <>
        <Seed />
        <CartDrawer />
      </>,
    );
    const dialog = await screen.findByRole("dialog", { name: "Your cart" });
    expect(within(dialog).getByRole("link", { name: "Checkout" })).toHaveAttribute("href", "/checkout");
    expect(within(dialog).getByRole("link", { name: "View cart" })).toHaveAttribute("href", "/cart");
    expect(within(dialog).getByText(/Demo checkout only: no payment is taken/)).toBeInTheDocument();
  });

  it("ignores stored lines it does not recognise", () => {
    const good = { id: "a", title: "A", boardCode: "CAIE", category: "Sample", href: "/products/a" };
    expect(parseCart("not json")).toEqual([]);
    expect(parseCart(JSON.stringify({ id: "a" }))).toEqual([]);
    expect(
      parseCart(JSON.stringify([good, { ...good, id: "b", href: "https://example.com" }, { id: 1 }, null])),
    ).toEqual([good]);
    expect(parseCart(JSON.stringify(Array.from({ length: 80 }, (_, i) => ({ ...good, id: `x${i}` }))))).toHaveLength(50);
  });

  it("restores the tab's cart after a reload", async () => {
    window.sessionStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify([{ id: MATHS, title: "Stored pack", boardCode: "CAIE", category: "Sample" }]),
    );
    renderWithProviders(<CartPage />);
    expect((await screen.findAllByText("Stored pack")).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Remove Stored pack from cart" })).toBeInTheDocument();
  });
});

describe("placeholder URLs from before Phase 1A.4", () => {
  it.each([
    [["pro"], "/pricing"],
    [["sign-in"], "/sign-in"],
    [["products"], "/products"],
    [["products", "predicted-papers"], "/products?type=predicted-papers"],
    [["products", "igcse-math-0580-topical-solved"], `/products/${MATHS}`],
    [["resources", "timetables"], "/boards/caie/timetables"],
    [["boards", "aqa", "syllabuses"], "/boards/aqa/syllabuses"],
    // No standalone Revision Notes (owner brief, 14 Dec 2026): the board's study library, never a product.
    [["boards", "aqa", "notes"], "/boards/aqa/resources"],
    [["boards", "aqa", "revision-notes"], "/boards/aqa/resources"],
    [["boards", "caie", "igcse", "mathematics-0580", "revision-notes"], "/boards/caie/igcse/mathematics-0580"],
    [["boards", "ocr", "past-papers"], "/boards/ocr/past-papers"],
    [["boards", "caie", "igcse", "mathematics-0580", "topical-papers"], "/boards/caie/igcse/mathematics-0580/topical-papers"],
    [["boards", "caie", "igcse", "mathematics-0580", "study-packs"], "/products?board=caie&q=0580"],
    [["support"], "/help"],
    [["company", "about"], "/about"],
    [["legal", "privacy"], "/legal/privacy"],
    [["legal", "terms"], "/legal/terms"],
    [["legal", "refund"], "/legal/refunds"],
  ])("send %j to %s", (segments, target) => {
    expect(previewRedirect(segments)).toBe(target);
  });

  it.each([
    [["courses", "igcse-maths"]],
    [["legal", "gdpr"]],
    [["company", "careers"]],
    [["products", "not-a-type"]],
    [["boards", "nowhere", "syllabuses"]],
    [["boards", "caie", "igcse", "not-a-subject", "topical-papers"]],
  ])("keep %j as a placeholder", (segments) => {
    expect(previewRedirect(segments)).toBeNull();
  });

  it("legacy product links point at packs that exist", () => {
    for (const legacy of ["igcse-math-0580-topical-solved", "igcse-physics-0625-predicted"]) {
      const target = previewRedirect(["products", legacy])!;
      expect(getProduct(target.replace("/products/", ""))).toBeDefined();
    }
  });

  it("the placeholder page redirects built pages on the server", async () => {
    await expect(PreviewPage({ params: Promise.resolve({ slug: ["pro"] }) } as PageProps<"/preview/[...slug]">)).rejects.toThrow(
      "NEXT_REDIRECT /pricing",
    );
    expect(PRODUCT_TYPES.map((t) => previewRedirect(["products", t.id]))).toEqual(
      PRODUCT_TYPES.map((t) => `/products?type=${t.id}`),
    );
  });
});
