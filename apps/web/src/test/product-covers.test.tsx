import { CartArt } from "@/components/cart/cart-art";
import { ProductCard as LibraryPackCard } from "@/components/my-library/cards";
import { AppProviders } from "@/components/providers";
import { ProductCard } from "@/components/store/product-card";
import { lineCover } from "@/components/store/product-cover";
import { ProductGallery } from "@/components/store/product-gallery";
import { PurchaseProvider } from "@/components/store/purchase";
import { PairingSection } from "@/components/store/recommendations";
import { buildLibraryCatalog } from "@/data/library-catalog";
import { getProducts, getStoreProducts, toConfiguredProduct } from "@/data/products";
import { recommendationPool } from "@/lib/commerce/recommend";
import { productSavedItem, simpleCartItem } from "@/lib/commerce/store-product";
import { ownedProducts } from "@/lib/library/sources";
import { SAMPLE_OWNER } from "@/lib/owner";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/",
}));

const SRC = resolve(import.meta.dirname, "..");
const read = (path: string) => readFileSync(resolve(SRC, path), "utf8");
const catalog = getStoreProducts();
const MATHS_NOTES = catalog.find((product) => product.slug === "caie-igcse-mathematics-0580-notes-and-books")!;
const MATHS_TOPICAL = catalog.find((product) => product.slug === "caie-igcse-mathematics-0580-topical-papers")!;

/* Full-size covers (owner brief, 12 Dec 2026): one cover, drawn full size wherever a pack appears. */
describe("study-pack covers everywhere", () => {
  it("are styled once, on every page, with no stage, box or hex colour around them", () => {
    expect(read("app/globals.css")).toMatch(/@import "\.\/covers\.css" layer\(components\);/);
    const covers = read("app/covers.css");
    const store = read("app/products/store.css");
    expect(covers).toMatch(/^\.pcov \{/m);
    expect(store).not.toMatch(/^\s*\.pcov \{/m);
    expect(store).not.toMatch(/\.pstage/);
    expect(covers).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    // The card, gallery and pairing draw covers straight on the page: no grey stage behind them.
    for (const rule of [".scard__media {", ".sgal__zoom {", ".sgal__thumb {", ".sgal__big-stage {", ".spair__visual {"]) {
      const line = store.split("\n").find((l) => l.trim().startsWith(rule))!;
      expect(line, rule).toBeDefined();
      expect(line, rule).not.toMatch(/background: var\(--gray-50\)|box-shadow: var\(--shadow-ui\)/);
    }
  });

  it("show a cart line's or saved pack's own cover, and keep the tile for courses and Pro", () => {
    const line = simpleCartItem(MATHS_NOTES);
    expect(lineCover(line)).toEqual({
      type: "notes-and-books",
      typeTitle: MATHS_NOTES.typeTitle,
      boardCode: "CAIE",
      qualification: { name: "IGCSE" },
      subject: { name: "Mathematics", code: "0580" },
    });
    expect(lineCover(productSavedItem(MATHS_TOPICAL))?.type).toBe("topical-papers");
    // A line with no product id (an older cart) still finds its pack from the line id.
    const older = { id: `${MATHS_TOPICAL.slug}~v1`, category: "Topical Past Papers", boardCode: "CAIE", context: "IGCSE · Mathematics 0580", subject: "Mathematics" };
    expect(lineCover(older)?.type).toBe("topical-papers");
    expect(lineCover({ ...older, context: "" })).toBeNull();
    expect(lineCover({ id: "a-course", category: "Past-Paper Solving Course", boardCode: "CAIE", subject: "Physics" })).toBeNull();

    const { container, rerender } = render(<CartArt item={line} size="sm" />);
    const cover = container.querySelector(".pcov")!;
    expect(cover).toHaveClass("cart-cover", "cart-cover--sm", "pcov--notes-and-books");
    expect(cover).toHaveAttribute("aria-hidden", "true");
    expect(cover.textContent).toContain("Mathematics");
    rerender(<CartArt item={{ kind: "course", title: "Physics course", category: "Course", code: "0625", subject: "Physics" }} />);
    expect(container.querySelector(".pcov")).toBeNull();
    expect(container.querySelector(".cart-art--course")).not.toBeNull();
  });

  it("put the card's bare bookmark beside its title, never on the cover, as a named pressed toggle", () => {
    const { container } = render(
      <AppProviders>
        <ProductCard product={MATHS_TOPICAL} />
      </AppProviders>,
    );
    const save = screen.getByRole("button", { name: `Save ${MATHS_TOPICAL.title}` });
    expect(save).toHaveAttribute("aria-pressed", "false");
    expect(container.querySelector(".scard__media .savetog")).toBeNull();
    expect(save.closest(".scard__body")).not.toBeNull();
    // After the title link in reading and Tab order.
    const link = screen.getByRole("link", { name: MATHS_TOPICAL.title });
    expect(link.compareDocumentPosition(save) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(save);
    expect(save).toHaveAttribute("aria-pressed", "true");
  });

  it("give My Library's owned packs the storefront cover", () => {
    const views = ownedProducts({ owner: SAMPLE_OWNER, sample: true, accessState: "active", catalog: buildLibraryCatalog(), from: "/learn/library" });
    const view = views.find((v) => v.product.type)!;
    const { container } = render(
      <ul>
        <LibraryPackCard view={view} downloadNoteId="n" />
      </ul>,
    );
    const cover = container.querySelector(".pcov")!;
    expect(cover).toHaveClass("mlib-pack", `pcov--${view.product.type}`);
    expect(cover.textContent).toContain(view.product.category);
  });
});

/* Owner, 12 Dec 2026: with no options published (an ordinary build), the product page still shows
   its third image and "Complete your revision". */
describe("a product page whose packs have no options yet", () => {
  it("keeps the papers view and lists the syllabus's other packs to open, with nothing to tick", async () => {
    vi.stubEnv("PC_FIXTURES", "0");
    try {
      const products = getProducts();
      const found = products.find((product) => product.slug === "caie-igcse-mathematics-0580-predicted-papers")!;
      const current = toConfiguredProduct(found);
      expect(current.configuration).toBeNull();
      const pool = recommendationPool(found, products).map(toConfiguredProduct);
      const papers = { name: "Papers", items: ["1", "2", "3"].map((id) => ({ id, label: `Paper ${id}` })) };
      render(
        <AppProviders>
          <PurchaseProvider product={current}>
            <ProductGallery product={current} sampleParts={papers} />
            <PairingSection pool={pool} />
          </PurchaseProvider>
        </AppProviders>,
      );
      const images = within(screen.getByRole("radiogroup", { name: "Product images" })).getAllByRole("radio");
      expect(images.map((image) => image.getAttribute("aria-label"))).toEqual(["Front cover", "Cover and spine", "Papers"]);

      const section = await screen.findByRole("region", { name: "Complete your revision" });
      expect(within(section).queryAllByRole("checkbox")).toHaveLength(0);
      expect(within(section).queryByRole("button", { name: /Add/ })).toBeNull();
      expect(within(section).getAllByText("Not available to buy yet")).toHaveLength(4);
      const solved = pool.find((product) => product.type === "yearly-solved-papers")!;
      expect(within(section).getByRole("link", { name: solved.title })).toHaveAttribute("href", `/products/${solved.slug}`);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("draw no papers view from a single paper", () => {
    vi.stubEnv("PC_FIXTURES", "0");
    try {
      const current = toConfiguredProduct(getProducts().find((product) => product.slug === "caie-igcse-mathematics-0580-predicted-papers")!);
      render(<ProductGallery product={current} sampleParts={{ name: "Papers", items: [{ id: "1", label: "Paper 1" }] }} />);
      expect(screen.getAllByRole("radio")).toHaveLength(2);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
