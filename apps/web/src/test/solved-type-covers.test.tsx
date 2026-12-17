import { CartArt } from "@/components/cart/cart-art";
import { previewProducts } from "@/components/checkout/plan-access-preview";
import { ProductCard as LibraryPackCard } from "@/components/my-library/cards";
import { AppProviders } from "@/components/providers";
import { BuyBox } from "@/components/store/buy-box";
import { lineCover, ProductCover } from "@/components/store/product-cover";
import { ProductGallery } from "@/components/store/product-gallery";
import { PurchaseProvider } from "@/components/store/purchase";
import { PairingSection } from "@/components/store/recommendations";
import { buildLibraryCatalog } from "@/data/library-catalog";
import { getProduct, getProducts, getStoreProducts, productConfiguration, toConfiguredProduct } from "@/data/products";
import { parseCart } from "@/lib/cart-model";
import { isPurchasable, variationValues } from "@/lib/commerce/configuration";
import { recommendationPool } from "@/lib/commerce/recommend";
import { SOLVED_TYPE_GROUP, SOLVED_TYPE_TITLES, SOLVED_TYPES, solvedTypeOf, type SolvedType } from "@/lib/commerce/solved-type";
import { configuredCartItem, productSavedItem } from "@/lib/commerce/store-product";
import { previewProductView, ownedProducts } from "@/lib/library/sources";
import type { DemoPlanSnapshot } from "@/lib/plan-checkout";
import { SAMPLE_OWNER } from "@/lib/owner";
import { fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/",
}));

/*
 * Solved Past Papers covers by type (owner brief, 17 Dec 2026): Yearly and Topical solved each have
 * their own cover colour and printed name, from central tokens, everywhere the type is known; the
 * product page's covers follow the Type choice; a cover that can't know the type keeps the Solved look.
 */

const SRC = resolve(import.meta.dirname, "..");
const ROOT = resolve(SRC, "../../..");
const read = (path: string) => readFileSync(resolve(SRC, path), "utf8");

/** The owner's example (17 Dec 2026): the page where Topical solved left the cover navy. */
const FURTHER_MATHS = "caie-as-a-level-further-mathematics-9231-solved-papers";
const MATHS_SOLVED = "caie-igcse-mathematics-0580-solved-papers";
const SUBTYPE_CLASSES = SOLVED_TYPES.map((type) => `pcov--solved-${type}`);

const foot = (cover: Element) => cover.querySelector(".pcov__foot")!.textContent;
const subtypeOf = (cover: Element) => SOLVED_TYPES.find((type) => cover.classList.contains(`pcov--solved-${type}`)) ?? null;

/** A purchasable variation of a solved product with the given type. */
function variationOf(slug: string, type: SolvedType) {
  const config = productConfiguration(slug)!;
  const variation = config.variations.find((v) => variationValues(v, SOLVED_TYPE_GROUP)[0] === type && isPurchasable(v) && v.price)!;
  expect(variation, `${slug} ${type}`).toBeDefined();
  return { config, variation };
}

/* ---------- Colours ---------- */

const hexToRgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const luminance = (hex: string) => {
  const [r, g, b] = hexToRgb(hex).map(linear) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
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

describe("solved cover colours", () => {
  const tokens = readFileSync(resolve(ROOT, "packages/theme/src/tokens.css"), "utf8");
  const [light, dark] = tokens.split('[data-theme="dark"]') as [string, string];
  const hex = (name: string) => new RegExp(`${name}:\\s*(#[0-9a-f]{6});`, "i").exec(light)?.[1] ?? "";

  it("are central printed colours, the same in both themes, with white type at 6:1 or more", () => {
    for (const type of SOLVED_TYPES) {
      const token = `--cover-solved-${type}`;
      expect(hex(token), token).toMatch(/^#[0-9a-f]{6}$/i);
      expect(dark, `${token} is a printed colour: never redefined for dark`).not.toContain(`${token}:`);
      expect(1.05 / (luminance(hex(token)) + 0.05), token).toBeGreaterThanOrEqual(6);
    }
  });

  it("differ clearly from each other and from every other cover colour, the Solved navy included", () => {
    // Every printed cover colour a shop or course cover can take today.
    const others = ["predicted", "solved", "topical", "practice", "compiled", "notes"].map((name) => [name, hex(`--cover-${name}`)] as const);
    for (const [, colour] of others) expect(colour).toMatch(/^#[0-9a-f]{6}$/i);
    for (const type of SOLVED_TYPES) {
      for (const [name, colour] of others) expect(deltaE(hex(`--cover-solved-${type}`), colour), `${type} vs ${name}`).toBeGreaterThanOrEqual(15);
    }
    expect(deltaE(hex("--cover-solved-yearly"), hex("--cover-solved-topical"))).toBeGreaterThanOrEqual(15);
  });

  it("are applied once, through the shared cover's classes, after the Solved colour they replace", () => {
    const covers = read("app/covers.css");
    const store = read("app/products/store.css");
    const solved = covers.indexOf(".pcov--solved-papers { --cv: var(--cover-solved); }");
    expect(solved).toBeGreaterThan(-1);
    for (const type of SOLVED_TYPES) {
      const rule = `.pcov--solved-${type} { --cv: var(--cover-solved-${type}); }`;
      expect(covers.indexOf(rule), rule).toBeGreaterThan(solved);
      // The gallery's book spine takes the same colour.
      expect(store.indexOf(`:has(.pcov--solved-${type}) .sgv__spine { background: var(--cover-solved-${type}); }`)).toBeGreaterThan(store.indexOf(":has(.pcov--solved-papers) .sgv__spine"));
    }
    // No page sets a solved type's colour itself.
    for (const path of ["app/products/store.css", "app/learn/library.css", "app/site.css"]) expect(read(path), path).not.toMatch(/--cover-solved-(yearly|topical)\b(?!\))/);
  });
});

/* ---------- The catalogue ---------- */

describe("the solved types", () => {
  it("are the catalogue's own: every solved product's Type option is Yearly or Topical solved, with no combined type", () => {
    const solved = getProducts().filter((product) => product.type === "solved-papers");
    expect(solved.length).toBeGreaterThan(3);
    for (const product of solved) {
      const config = productConfiguration(product.slug);
      if (!config) continue;
      const group = config.groups.find((entry) => entry.attribute === "type")!;
      expect(group?.id, product.slug).toBe(SOLVED_TYPE_GROUP);
      expect(group.values.map((value) => value.id), product.slug).toEqual([...SOLVED_TYPES]);
    }
    expect(SOLVED_TYPE_TITLES).toEqual({ yearly: "Yearly Solved Past Papers", topical: "Topical Solved Past Papers" });
  });

  it("are read only from a solved pack's own choice", () => {
    expect(solvedTypeOf("solved-papers", { type: ["topical"] })).toBe("topical");
    expect(solvedTypeOf("solved-papers", { type: ["yearly"] })).toBe("yearly");
    expect(solvedTypeOf("solved-papers", {})).toBeNull();
    expect(solvedTypeOf("solved-papers", null)).toBeNull();
    // A line saved with the dropped combined type, or a value that isn't one type.
    expect(solvedTypeOf("solved-papers", { type: ["both"] })).toBeNull();
    expect(solvedTypeOf("solved-papers", { type: ["yearly", "topical"] })).toBeNull();
    expect(solvedTypeOf("topical-papers", { type: ["topical"] })).toBeNull();
  });
});

/* ---------- The shared cover ---------- */

describe("the shared cover", () => {
  const product = getStoreProducts().find((entry) => entry.slug === FURTHER_MATHS)!;

  it("prints a known type's colour and name, and nothing else changes", () => {
    const plain = render(<ProductCover product={product} />).container.querySelector(".pcov")!;
    expect(plain).toHaveClass("pcov--solved-papers");
    expect(subtypeOf(plain)).toBeNull();
    expect(foot(plain)).toBe("Solved Past Papers");
    for (const type of SOLVED_TYPES) {
      const { container } = render(<ProductCover product={{ ...product, solvedType: type }} />);
      const cover = container.querySelector(".pcov")!;
      expect(cover).toHaveClass("pcov", "pcov--solved-papers", `pcov--solved-${type}`);
      expect(foot(cover)).toBe(SOLVED_TYPE_TITLES[type]);
      // The same logo, board, subject, code box, motif and icon as the Solved cover.
      for (const part of [".pcov__logo", ".pcov__motif", ".pcov__level", ".pcov__subject", ".pcov__code", ".pcov__foot svg"]) {
        expect(cover.querySelector(part)?.outerHTML, part).toBe(plain.querySelector(part)?.outerHTML);
      }
    }
  });

  it("keeps a part label (the gallery's papers) in the type's colour, and ignores a type on any other pack", () => {
    const paper = render(<ProductCover product={{ ...product, solvedType: "topical" }} label="Paper 2" />).container.querySelector(".pcov")!;
    expect(paper).toHaveClass("pcov--solved-topical");
    expect(foot(paper)).toBe("Paper 2");
    const topical = getStoreProducts().find((entry) => entry.type === "topical-papers")!;
    const other = render(<ProductCover product={{ ...topical, solvedType: "yearly" }} />).container.querySelector(".pcov")!;
    expect(subtypeOf(other)).toBeNull();
    expect(foot(other)).toBe(topical.typeTitle);
  });
});

/* ---------- The product page ---------- */

describe("the product page", () => {
  it("changes every cover of the pack at once when the Type choice changes, with no reload", () => {
    const found = getProduct(FURTHER_MATHS)!;
    const product = toConfiguredProduct(found);
    const pool = recommendationPool(found, getProducts()).map(toConfiguredProduct);
    const { container } = render(
      <AppProviders>
        <PurchaseProvider product={product}>
          <ProductGallery product={product} />
          <BuyBox description="" subjectHref="/" categoryHref="/" plansHref="/pricing" aiMarking={null} />
          <PairingSection pool={pool} />
        </PurchaseProvider>
      </AppProviders>,
    );
    const gallery = container.querySelector(".sgal")!;
    const stage = gallery.querySelector(".sgal__zoom")!;
    const stageCover = () => gallery.querySelector(".sgal__stage .pcov")!;
    const galleryCovers = () => [...gallery.querySelectorAll(".pcov")];
    // "This product" in Complete your revision: its picture in the row of covers and beside its line.
    const pairCovers = () => [container.querySelector(".spair__vitem .pcov")!, container.querySelector(".spair__row .spair__thumb .pcov")!];
    const thumbs = [...gallery.querySelectorAll(".sgal__thumb")];
    expect(thumbs.map((thumb) => thumb.getAttribute("aria-label"))).toEqual(["Front cover", "Cover and spine", "Paper options"]);
    const count = galleryCovers().length;
    // Stage, front, angle and four papers.
    expect(count).toBe(1 + 1 + 1 + 4);

    // Before a type is chosen: the pack's own Solved Past Papers cover.
    for (const cover of [...galleryCovers(), ...pairCovers()]) {
      expect(cover).toHaveClass("pcov--solved-papers");
      expect(subtypeOf(cover)).toBeNull();
    }
    expect(foot(stageCover())).toBe("Solved Past Papers");

    for (const type of ["topical", "yearly", "topical"] as const) {
      fireEvent.click(screen.getByRole("radio", { name: new RegExp(`^${type === "yearly" ? "Yearly" : "Topical"} solved`) }));
      const covers = [...galleryCovers(), ...pairCovers()];
      for (const cover of covers) expect(subtypeOf(cover), type).toBe(type);
      expect(foot(stageCover())).toBe(SOLVED_TYPE_TITLES[type]);
      expect(foot(thumbs[0]!.querySelector(".pcov")!)).toBe(SOLVED_TYPE_TITLES[type]);
      expect(foot(thumbs[1]!.querySelector(".pcov")!)).toBe(SOLVED_TYPE_TITLES[type]);
      expect([...thumbs[2]!.querySelectorAll(".pcov")].map(foot)).toEqual(["Paper 1", "Paper 2", "Paper 3", "Paper 4"]);
      // The same elements, restyled: nothing is added, removed or remounted.
      expect(gallery.querySelector(".sgal__zoom")).toBe(stage);
      expect(galleryCovers()).toHaveLength(count);
    }
  });
});

/* ---------- Cart, checkout, wishlist ---------- */

describe("saved lines", () => {
  const product = getStoreProducts().find((entry) => entry.slug === MATHS_SOLVED)!;

  it("draw a cart or checkout line in its chosen type, also after the cart is saved and read back", () => {
    for (const type of SOLVED_TYPES) {
      const { config, variation } = variationOf(MATHS_SOLVED, type);
      const line = configuredCartItem(product, config, variation);
      expect(lineCover(line)?.solvedType).toBe(type);
      const [saved] = parseCart(JSON.stringify([line]));
      expect(lineCover(saved!)?.solvedType, "read back from storage").toBe(type);
      const { container, unmount } = render(<CartArt item={saved!} size="sm" />);
      const cover = container.querySelector(".pcov")!;
      expect(cover).toHaveClass("cart-cover", `pcov--solved-${type}`);
      expect(foot(cover)).toBe(SOLVED_TYPE_TITLES[type]);
      unmount();
    }
  });

  it("keep the Solved Past Papers cover where the type isn't known: a wishlist entry, an older line", () => {
    const saved = productSavedItem(product);
    expect(lineCover(saved)?.solvedType).toBeUndefined();
    const wish = render(<CartArt item={{ ...saved, kind: "product" }} />).container.querySelector(".pcov")!;
    expect(wish).toHaveClass("pcov--solved-papers");
    expect(subtypeOf(wish)).toBeNull();
    expect(foot(wish)).toBe("Solved Past Papers");

    const { config, variation } = variationOf(MATHS_SOLVED, "yearly");
    const older = { ...configuredCartItem(product, config, variation), selection: { ...configuredCartItem(product, config, variation).selection, type: ["both"] } };
    expect(lineCover(older)?.solvedType).toBeUndefined();
  });
});

/* ---------- My Library, learner Home and the plan checkout's preview ---------- */

describe("purchases", () => {
  it("show a solved purchase in its type on My Library's card (also learner Home's compact one)", () => {
    const views = ownedProducts({ owner: SAMPLE_OWNER, sample: true, accessState: "active", catalog: buildLibraryCatalog(), from: "/learn/library" });
    const view = views.find((v) => v.product.type === "solved-papers")!;
    expect(view.product.solvedType).toBe("yearly");
    for (const compact of [false, true]) {
      const { container, unmount } = render(
        <ul>
          <LibraryPackCard view={view} downloadNoteId="n" compact={compact} />
        </ul>,
      );
      const cover = container.querySelector(".pcov")!;
      expect(cover).toHaveClass("mlib-pack", "pcov--solved-yearly");
      expect(foot(cover)).toBe("Yearly Solved Past Papers");
      unmount();
    }
  });

  it("show a plan order's solved products in their own types in the access preview", () => {
    const lines = SOLVED_TYPES.map((type) => {
      const { variation } = variationOf(MATHS_SOLVED, type);
      return { id: `included-${MATHS_SOLVED}~${variation.id}`, kind: "included-variant" as const, label: `Mathematics 0580 ${SOLVED_TYPE_TITLES[type]}`, amount: null, included: true, sample: true };
    });
    const plan = { planId: "pro", planName: "Pro", board: "caie", boardCode: "CAIE", level: "igcse", levelName: "IGCSE", billing: "one-time", lines, total: 0, sampleTotal: false } as unknown as DemoPlanSnapshot;
    const items = previewProducts(plan);
    expect(items.map((item) => item.solvedType)).toEqual([...SOLVED_TYPES]);
    for (const item of items) {
      const { container, unmount } = render(
        <ul>
          <LibraryPackCard view={previewProductView(item)} />
        </ul>,
      );
      const cover = container.querySelector(".pcov")!;
      expect(cover).toHaveClass(`pcov--solved-${item.solvedType}`);
      expect(foot(cover)).toBe(item.category);
      unmount();
    }
  });
});

it("leaves every other category's cover as it was", () => {
  for (const product of getStoreProducts().filter((entry) => entry.type !== "solved-papers").slice(0, 40)) {
    const cover = render(<ProductCover product={{ ...product, solvedType: "topical" }} />).container.querySelector(".pcov")!;
    expect(cover.className.split(" ").filter((name) => SUBTYPE_CLASSES.includes(name))).toEqual([]);
    expect(foot(cover)).toBe(product.typeTitle);
  }
});
