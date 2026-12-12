import CartPage from "@/app/cart/page";
import PreviewPage from "@/app/preview/[...slug]/page";
import ProPage from "@/app/pro/page";
import ProductPage from "@/app/products/[slug]/page";
import { CartDrawer } from "@/components/header/cart-drawer";
import { PRODUCTS_PER_PAGE, StoreCatalog } from "@/components/store/catalog";
import { AppProviders } from "@/components/providers";
import { CART_STORAGE_KEY, parseCart, useCart } from "@/context/cart-provider";
import { getProduct, getProducts, PRODUCT_TYPES, productBoards } from "@/data/products";
import { DEMO_OWNED_KEY } from "@/lib/demo-state";
import { previewRedirect } from "@/lib/preview-redirects";
import { closeSelect, openSelect, selectedOption } from "@/test/select-helpers";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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
/** No price, currency or Pro length may appear anywhere: none is decided. */
const PRICE_LIKE = /[$£€₹]|\b(USD|GBP|EUR|PKR)\b|\/\s*(mo|month|year)\b|\b\d+\s*(day|week|month|year)s?\b/i;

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
      expect(p.subject.resources).toContain("study-packs");
      expect(p.paperOptions.length === 0 || p.paperOptions.length > 1).toBe(true);
    }
  });

  it("only offer notes and books where a subject has no sample papers", () => {
    const ib = getProducts().filter((p) => p.board === "ib");
    expect(ib.length).toBeGreaterThan(0);
    expect(new Set(ib.map((p) => p.type))).toEqual(new Set(["notes-and-books"]));
    expect(productBoards()).toEqual(["caie", "ib"]);
  });
});

describe("product catalog", () => {
  function renderCatalog(search = "") {
    nav.search = new URLSearchParams(search);
    window.history.replaceState(null, "", `/products${search ? `?${search}` : ""}`);
    return renderWithProviders(<StoreCatalog />);
  }

  const cardLinks = () => Array.from(document.querySelectorAll<HTMLAnchorElement>(".sgrid .scard__link"));
  const cardHrefs = () => cardLinks().map((link) => link.getAttribute("href")!);
  const filters = () => screen.getByRole("complementary", { name: "Filters" });
  const categories = () => screen.getByRole("radiogroup", { name: "Category" });
  const urlParams = () => Object.fromEntries(new URLSearchParams(window.location.search));

  it("restores category, board and level from the URL", () => {
    renderCatalog("type=topical-papers&board=caie&qualification=igcse");
    expect(screen.getByRole("heading", { level: 1, name: "Topical Past Papers" })).toBeInTheDocument();
    expect(within(categories()).getByRole("radio", { name: /^Topical Past Papers, \d+ packs$/ })).toHaveAttribute("aria-checked", "true");
    expect(within(filters()).getByRole("radio", { name: /^CAIE/ })).toBeChecked();
    expect(within(filters()).getByRole("radio", { name: /^IGCSE/ })).toBeChecked();
    const hrefs = cardHrefs();
    expect(hrefs.length).toBeGreaterThan(0);
    for (const href of hrefs) expect(href).toMatch(/^\/products\/caie-igcse-.+-topical-papers$/);
    expect(screen.getAllByText("Price not set")).toHaveLength(hrefs.length);
    expect(document.body.textContent).not.toMatch(PRICE_LIKE);
  });

  it("keeps all six categories one choice away, with their counts", () => {
    renderCatalog();
    const radios = within(categories()).getAllByRole("radio");
    expect(radios.map((radio) => radio.getAttribute("aria-label")!.split(",")[0])).toEqual(["All packs", ...PRODUCT_TYPES.map((t) => t.title)]);
    expect(radios[0]).toHaveAttribute("aria-label", `All packs, ${getProducts().length} packs`);
  });

  it("drops unknown values instead of showing an empty list", () => {
    renderCatalog("type=lifetime-deal&board=nowhere&qualification=igcse&sort=cheapest");
    expect(within(categories()).getByRole("radio", { name: /^All packs/ })).toHaveAttribute("aria-checked", "true");
    expect(within(filters()).getByRole("radio", { name: "All boards" })).toBeChecked();
    expect(within(filters()).queryByRole("group", { name: "Qualification" })).toBeNull();
    expect(selectedOption(screen.getByRole("combobox", { name: "Sort by" }))).toBe("Recommended");
    expect(cardHrefs()).toHaveLength(PRODUCTS_PER_PAGE);
  });

  it("says when a board has no sample packs", () => {
    renderCatalog("board=aqa");
    expect(screen.getByText("No sample packs for AQA")).toBeInTheDocument();
    expect(within(filters()).getByRole("radio", { name: /^AQA/ })).toBeChecked();
  });

  it("writes changes to the URL, and a new board clears the level", async () => {
    renderCatalog("board=caie&qualification=igcse");
    fireEvent.click(within(categories()).getByRole("radio", { name: /^Solved Past Papers/ }));
    await waitFor(() => expect(urlParams()).toEqual({ board: "caie", qualification: "igcse", type: "solved-papers" }));
    fireEvent.click(within(filters()).getByRole("radio", { name: /^IB/ }));
    await waitFor(() => expect(urlParams()).toEqual({ board: "ib", type: "solved-papers" }));
    // IB has notes and books only, so this combination is empty and says why.
    expect(screen.getByText("No packs match these filters")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear all filters" }));
    await waitFor(() => expect(window.location.search).toBe(""));
  });

  it("searches every word and shows the search as a removable chip", async () => {
    renderCatalog("q=physics%200625");
    const hrefs = cardHrefs();
    expect(hrefs.length).toBe(PRODUCT_TYPES.length);
    for (const href of hrefs) expect(href).toContain("physics-0625");
    const chips = screen.getByRole("group", { name: "Selected filters" });
    fireEvent.click(within(chips).getByRole("button", { name: /^Search: “physics 0625”\s*, remove$/ }));
    await waitFor(() => expect(window.location.search).toBe(""));
  });

  it("sorts by name, and offers no price sort while packs have no prices", () => {
    renderCatalog("board=ib&sort=name-desc");
    const titles = cardLinks().map((link) => link.textContent!);
    expect(titles.length).toBeGreaterThan(1);
    const collator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
    expect(titles).toEqual([...titles].sort((a, b) => collator.compare(b, a)));
    const listbox = openSelect(screen.getByRole("combobox", { name: "Sort by" }));
    expect(within(listbox).getAllByRole("option").map((option) => option.textContent)).toEqual(["Recommended", "Name: A to Z", "Name: Z to A"]);
    closeSelect(listbox);
  });

  it("pages long lists", () => {
    renderCatalog();
    fireEvent.click(screen.getByRole("button", { name: /Show 24 more packs/ }));
    expect(cardHrefs()).toHaveLength(PRODUCTS_PER_PAGE * 2);
  });

  it("cards offer Choose options for packs with papers and Add to cart for the rest, never choosing for you", async () => {
    renderCatalog("code=0580");
    const topical = getProduct(MATHS)!;
    expect(screen.getByRole("link", { name: `Choose options for ${topical.title}` })).toHaveAttribute("href", `/products/${MATHS}#options`);
    const notes = getProducts().find((p) => p.subject.code === "0580" && p.type === "notes-and-books")!;
    fireEvent.click(screen.getByRole("button", { name: `Add to cart: ${notes.title}` }));
    await waitFor(() => expect(storedCart().map((line) => line.id)).toEqual([notes.slug]));
    expect(screen.getByRole("button", { name: `In cart: view your cart with ${notes.title}` })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: `Save ${notes.title}` }));
    expect(screen.getByRole("button", { name: `Save ${notes.title}` })).toHaveAttribute("aria-pressed", "true");
  });
});

describe("product page", () => {
  const page = (slug: string) => ProductPage({ params: Promise.resolve({ slug }) } as PageProps<"/products/[slug]">);
  const product = () => getProduct(MATHS)!;
  const options = () => within(screen.getByRole("group", { name: "Choose papers" })).getAllByRole("checkbox");

  it("shows no price, keeps what is not decided in one notice, and links the plans", async () => {
    renderWithProviders(await page(MATHS));
    expect(screen.getByRole("heading", { level: 1, name: "Mathematics 0580 Topical Past Papers" })).toBeInTheDocument();
    expect(screen.getByText("Sample product")).toBeInTheDocument();
    expect(screen.getAllByText("Price not set").length).toBeGreaterThan(0);
    expect(screen.getByText("Digital study pack. Price, file format and delivery are not decided yet.")).toBeInTheDocument();
    // Owner direction (Phase 1B.2): study packs, topical packs included, are sold separately.
    expect(screen.getByRole("link", { name: "Not included: compare the Student Plans" })).toHaveAttribute("href", "/pricing#compare");
    expect(screen.queryByText(/^Not set$/)).toBeNull();
    expect(screen.getAllByText(/Demo checkout only: no payment is taken/).length).toBeGreaterThan(0);
    for (const link of screen.getAllByRole("link", { name: "Topical Past Papers" })) expect(link).toHaveAttribute("href", "/products?type=topical-papers");
    expect(document.body.textContent).not.toMatch(PRICE_LIKE);
  });

  it("starts with no papers chosen and adds only once one is", async () => {
    renderWithProviders(await page(MATHS));
    expect(options()).toHaveLength(product().paperOptions.length);
    for (const box of options()) expect(box).not.toBeChecked();
    fireEvent.click(screen.getByRole("button", { name: "Add to cart" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Choose at least one paper to add this pack.");
    expect(options()[0]).toHaveFocus();
    expect(storedCart()).toEqual([]);

    fireEvent.click(options()[0]!);
    fireEvent.click(options()[1]!);
    fireEvent.click(screen.getByRole("button", { name: "Add to cart" }));
    const labels = product().paperOptions.map((o) => o.label);
    expect(storedCart()).toMatchObject([{ id: MATHS, href: `/products/${MATHS}`, boardCode: "CAIE", detail: labels.slice(0, 2).join(", ") }]);
    expect(screen.getByRole("button", { name: "In your cart · View cart" })).toBeInTheDocument();

    fireEvent.click(options()[2]!);
    expect(screen.getByText(/Your changes aren’t in the cart yet/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Update cart" }));
    expect(storedCart()).toHaveLength(1);
    expect(storedCart()[0]!.detail).toBe(labels.slice(0, 3).join(", "));
  });

  it("shows the papers of a pack already in the cart", async () => {
    const [first] = product().paperOptions;
    window.sessionStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify([{ id: MATHS, title: product().title, boardCode: "CAIE", category: "Topical Past Papers", options: [first!.value], detail: first!.label }]),
    );
    renderWithProviders(await page(MATHS));
    await waitFor(() => expect(options()[0]).toBeChecked());
    expect(screen.getByRole("button", { name: "In your cart · View cart" })).toBeInTheDocument();
  });

  it("says when the pack is owned and offers no purchase", async () => {
    window.sessionStorage.setItem(DEMO_OWNED_KEY, JSON.stringify([MATHS]));
    renderWithProviders(await page(MATHS));
    expect(await screen.findByText("You already own this pack")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add to cart" })).toBeNull();
    expect(screen.queryByRole("group", { name: "Choose papers" })).toBeNull();
  });

  it("pairs packs for the same syllabus and adds nothing until asked", async () => {
    renderWithProviders(await page(MATHS));
    const pairing = screen.getByRole("region", { name: "Complete your revision" });
    expect(within(pairing).getByRole("checkbox", { name: `Include this pack: ${product().title}` })).toBeChecked();
    const offered = within(pairing).getAllByRole("checkbox", { name: /^Add / });
    expect(offered.length).toBeGreaterThan(0);
    expect(offered.length).toBeLessThanOrEqual(3);
    for (const box of offered) expect(box).not.toBeChecked();
    for (const link of within(pairing).getAllByRole("link").filter((l) => l.getAttribute("href")?.startsWith("/products/")))
      expect(link.getAttribute("href")).toMatch(/^\/products\/caie-igcse-mathematics-0580-/);
    expect(storedCart()).toEqual([]);

    const solved = getProduct("caie-igcse-mathematics-0580-solved-papers")!;
    const notes = getProduct("caie-igcse-mathematics-0580-notes-and-books")!;
    fireEvent.click(within(pairing).getByRole("checkbox", { name: `Include this pack: ${product().title}` }));
    fireEvent.click(within(pairing).getByRole("checkbox", { name: `Add ${solved.title}` }));
    fireEvent.click(within(pairing).getByRole("checkbox", { name: `Add ${notes.title}` }));
    expect(within(pairing).getByText("2 packs selected")).toBeInTheDocument();
    fireEvent.click(within(pairing).getByRole("button", { name: "Add 2 to cart" }));
    expect(within(pairing).getByText("Choose papers for 1 pack before adding.")).toBeInTheDocument();
    expect(storedCart()).toEqual([]);

    const solvedPapers = within(pairing).getByRole("group", { name: "Papers for Solved Past Papers" });
    fireEvent.click(within(solvedPapers).getAllByRole("checkbox")[0]!);
    fireEvent.click(within(pairing).getByRole("button", { name: "Add 2 to cart" }));
    expect(storedCart().map((line) => line.id).sort()).toEqual([notes.slug, solved.slug].sort());
    expect(storedCart().find((line) => line.id === solved.slug)!.detail).toBe(solved.paperOptions[0]!.label);
    expect(within(pairing).getByText(/Added 2 packs to your cart\./)).toBeInTheDocument();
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
      for (const product of getProducts().slice(0, count)) {
        addItem({ id: product.slug, title: product.title, boardCode: product.boardCode, category: "Sample" });
      }
    }, [addItem, count]);
    return null;
  }

  it("has an empty state that leads to the catalog", () => {
    renderWithProviders(<CartPage />);
    expect(screen.getByText("Your cart is empty")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse study packs" })).toHaveAttribute("href", "/products");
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
    expect(within(summary).getAllByText(/^XTS \d+\.\d{2}$/).length).toBeGreaterThan(0);
    expect(within(summary).getByRole("link", { name: "Proceed to checkout" })).toHaveAttribute("href", "/checkout");
    expect(document.body.textContent).not.toMatch(PRICE_LIKE);

    const [first] = getProducts();
    fireEvent.click(screen.getByRole("button", { name: `Remove ${first!.title} from cart` }));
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
    const [first, second] = getProducts();
    fireEvent.click(await screen.findByRole("button", { name: `Remove ${first!.title} from cart` }));
    const next = screen.getByRole("button", { name: `Remove ${second!.title} from cart` });
    await waitFor(() => expect(next).toHaveFocus());
    fireEvent.click(next);
    await waitFor(() => expect(screen.getByRole("link", { name: "Browse study packs" })).toHaveFocus());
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

describe("Pro", () => {
  it("Pro states the confirmed rules, sets no price, labels its sessions as samples and cannot be bought", () => {
    renderWithProviders(<ProPage />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Pro for your exam session. Never a subscription." }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("One-time payment · no automatic renewal").length).toBeGreaterThan(0);
    expect(screen.getByText("Not decided yet")).toBeInTheDocument();
    // Phase 1B.2: sample exam sessions are shown (each tagged "Sample"); prices and currency never are.
    const sessions = screen.getByRole("radiogroup", { name: "Pro exam session" });
    expect(within(sessions).getAllByText("Sample")).toHaveLength(within(sessions).getAllByRole("radio").length);
    // No purchase control (the FAQ question "Can I buy another session?" is an answer toggle).
    expect(screen.queryByRole("button", { name: /^(buy|pay)\b|checkout/i })).toBeNull();
    const text = document.body.textContent ?? "";
    expect(text).not.toMatch(/[$£€₹]|\b(USD|GBP|EUR|PKR)\b|\/\s*(mo|month|year)\b/i);
  });

});

describe("placeholder URLs from before Phase 1A.4", () => {
  it.each([
    [["pro"], "/pro"],
    [["sign-in"], "/sign-in"],
    [["products"], "/products"],
    [["products", "predicted-papers"], "/products?type=predicted-papers"],
    [["products", "igcse-math-0580-topical-solved"], `/products/${MATHS}`],
    [["resources", "timetables"], "/boards/caie/timetables"],
    [["boards", "aqa", "syllabuses"], "/boards/aqa/syllabuses"],
    [["boards", "aqa", "notes"], "/boards/aqa/revision-notes"],
    [["boards", "ocr", "past-papers"], "/boards/ocr"],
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
      "NEXT_REDIRECT /pro",
    );
    expect(PRODUCT_TYPES.map((t) => previewRedirect(["products", t.id]))).toEqual(
      PRODUCT_TYPES.map((t) => `/products?type=${t.id}`),
    );
  });
});
