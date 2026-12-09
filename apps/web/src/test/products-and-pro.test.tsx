import CartPage from "@/app/cart/page";
import PreviewPage from "@/app/preview/[...slug]/page";
import ProPage from "@/app/pro/page";
import ProductPage from "@/app/products/[slug]/page";
import { CartDrawer } from "@/components/header/cart-drawer";
import { ProductCatalog, PRODUCTS_PER_PAGE } from "@/components/products/product-catalog";
import { AppProviders } from "@/components/providers";
import { CART_STORAGE_KEY, parseCart, useCart } from "@/context/cart-provider";
import { getProduct, getProducts, PRODUCT_TYPES, productBoards } from "@/data/products";
import { previewRedirect } from "@/lib/preview-redirects";
import { chooseOption, selectedOption } from "@/test/select-helpers";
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
    return renderWithProviders(<ProductCatalog />);
  }

  const cardTitles = () =>
    screen
      .getAllByRole("link")
      .filter((link) => link.getAttribute("href")?.startsWith("/products/"))
      .map((link) => link.getAttribute("href")!);

  it("restores type, board and qualification from the URL", () => {
    renderCatalog("type=topical-papers&board=caie&qualification=igcse");
    const types = screen.getByRole("radiogroup", { name: "Pack type" });
    expect(within(types).getByRole("radio", { name: /^Topical Past Papers/ })).toHaveAttribute("aria-checked", "true");
    expect(selectedOption(screen.getByRole("combobox", { name: "Board" }))).toBe("CAIE");
    expect(selectedOption(screen.getByRole("combobox", { name: "Qualification" }))).toBe("IGCSE");
    const hrefs = cardTitles();
    expect(hrefs.length).toBeGreaterThan(0);
    for (const href of hrefs) expect(href).toMatch(/^\/products\/caie-igcse-.+-topical-papers$/);
    expect(screen.queryByText(PRICE_LIKE)).toBeNull();
    expect(screen.getAllByText("Price not set").length).toBe(hrefs.length);
  });

  it("drops unknown filter values instead of showing an empty list", () => {
    renderCatalog("type=lifetime-deal&board=nowhere&qualification=igcse");
    expect(within(screen.getByRole("radiogroup", { name: "Pack type" })).getByRole("radio", { name: /^All packs/ }))
      .toHaveAttribute("aria-checked", "true");
    expect(selectedOption(screen.getByRole("combobox", { name: "Board" }))).toBe("All boards");
    expect(screen.queryByRole("combobox", { name: "Qualification" })).toBeNull();
    expect(cardTitles()).toHaveLength(PRODUCTS_PER_PAGE);
  });

  it("writes changes to the URL, and a new board clears the qualification", async () => {
    renderCatalog("board=caie&qualification=igcse");
    fireEvent.click(screen.getByRole("radio", { name: /^Solved Past Papers/ }));
    await waitFor(() => expect(window.location.search).toBe("?board=caie&qualification=igcse&type=solved-papers"));
    chooseOption(screen.getByRole("combobox", { name: "Board" }), "IB");
    await waitFor(() => expect(window.location.search).toBe("?board=ib&type=solved-papers"));
    // IB has notes and books only, so this combination is empty and says why.
    expect(screen.getByText("No packs match these filters")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Clear filters" })[0]!);
    await waitFor(() => expect(window.location.search).toBe(""));
  });

  it("says when a board has no sample packs", () => {
    renderCatalog("board=aqa");
    expect(screen.getByText("No sample packs for AQA")).toBeInTheDocument();
  });

  it("pages long lists", () => {
    renderCatalog();
    const more = screen.getByRole("button", { name: /Show 24 more packs/ });
    fireEvent.click(more);
    expect(cardTitles()).toHaveLength(PRODUCTS_PER_PAGE * 2);
  });
});

describe("product page", () => {
  const page = (slug: string) => ProductPage({ params: Promise.resolve({ slug }) } as PageProps<"/products/[slug]">);

  it("shows the open facts as unknown and no price anywhere", async () => {
    renderWithProviders(await page(MATHS));
    expect(screen.getByRole("heading", { level: 1, name: "Mathematics 0580 Topical Past Papers" })).toBeInTheDocument();
    expect(screen.getByText("Sample product")).toBeInTheDocument();
    const facts = Object.fromEntries(
      Array.from(document.querySelectorAll(".pdp__facts > div")).map((row) => [
        row.querySelector("dt")!.textContent,
        row.querySelector("dd")!.textContent,
      ]),
    );
    expect(facts).toEqual({
      Price: "Not set",
      Format: "To be confirmed",
      Delivery: "Not decided",
      // Owner direction (Phase 1B.2): study packs, topical packs included, are sold separately.
      "With Pro": "Not included",
    });
    expect(screen.getByRole("link", { name: /Not included: see how Free and Pro compare/ })).toHaveAttribute(
      "href",
      `/pro?from=${encodeURIComponent(`/products/${MATHS}`)}#compare`,
    );
    expect(document.body.textContent).not.toMatch(PRICE_LIKE);
    expect(screen.getByText(/Demo checkout only: no payment is taken/)).toBeInTheDocument();
  });

  it("adds the pack to this tab's cart with the chosen sample papers", async () => {
    const product = getProduct(MATHS)!;
    expect(product.paperOptions.length).toBeGreaterThan(1);
    renderWithProviders(await page(MATHS));
    const options = within(screen.getByRole("group", { name: /Papers/ })).getAllByRole("checkbox");
    expect(options).toHaveLength(product.paperOptions.length);
    for (const box of options) expect(box).toBeChecked();

    fireEvent.click(options[0]!);
    fireEvent.click(screen.getByRole("button", { name: "Add to cart" }));
    const [line] = storedCart();
    expect(line).toMatchObject({ id: MATHS, href: `/products/${MATHS}`, boardCode: "CAIE" });
    expect(line!.detail).toBe(
      product.paperOptions
        .slice(1)
        .map((o) => o.label)
        .join(", "),
    );
    expect(screen.getByRole("button", { name: "Update cart" })).toBeInTheDocument();
  });

  it("will not add a pack with no papers chosen", async () => {
    renderWithProviders(await page(MATHS));
    for (const box of within(screen.getByRole("group", { name: /Papers/ })).getAllByRole("checkbox")) fireEvent.click(box);
    expect(screen.getByRole("alert")).toHaveTextContent("Choose at least one paper.");
    expect(screen.getByRole("button", { name: "Add to cart" })).toBeDisabled();
    expect(storedCart()).toEqual([]);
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
