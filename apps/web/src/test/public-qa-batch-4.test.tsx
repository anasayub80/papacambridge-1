import { generateMetadata as courseMetadata } from "@/app/courses/[course]/page";
import { generateMetadata as boardMetadata } from "@/app/boards/[board]/page";
import { generateMetadata as subjectMetadata } from "@/app/boards/[board]/[qualification]/[subject]/page";
import { generateMetadata as previewMetadata } from "@/app/preview/[...slug]/page";
import { generateMetadata as productMetadata } from "@/app/products/[slug]/page";
import WishlistPage from "@/app/wishlist/page";
import { BoardPrompt } from "@/components/board/board-prompt";
import { CourseCatalog } from "@/components/courses/course-catalog";
import { ProVisual } from "@/components/home/pro-visual";
import { AppProviders } from "@/components/providers";
import { SearchResults } from "@/components/search/search-results";
import { StoreCatalog } from "@/components/store/catalog";
import { WishlistContents } from "@/components/wishlist/wishlist-page";
import { PublicFooter } from "@/components/footer/public-footer";
import { navMenus } from "@/components/header/nav-data";
import { MobileNavDrawer } from "@/components/header/mobile-nav-drawer";
import { ProfileMenu } from "@/components/header/profile-menu";
import { BOARD_STORAGE_KEY, EXAM_BOARDS } from "@/data/boards";
import { CATALOG_SECTION_NAMES } from "@/data/catalog-names";
import { COURSE_CATEGORIES, COURSE_MENU_ORDER, getCourseCategory } from "@/data/course-model";
import { CATALOG_SECTIONS } from "@/data/resource-catalog";
import { getStoreProducts } from "@/data/products";
import { PLAN_ACCESS_UNTIL } from "@/data/student-plans";
import { productSavedItem } from "@/lib/commerce/store-product";
import { nextLabel } from "@/lib/next-path";
import { WISHLIST_STORAGE_KEY } from "@/lib/wishlist";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  redirect: (to: string) => {
    throw new Error(`NEXT_REDIRECT ${to}`);
  },
}));

/*
 * Phase 1A.QA Batch 4B (owner approval, 15 Dec 2026): regression tests for the technical group (G1).
 */

const SRC = resolve(import.meta.dirname, "..");
const read = (path: string) => readFileSync(resolve(SRC, path), "utf8");
const renderUi = (ui: ReactNode) => render(<AppProviders>{ui}</AppProviders>);
const params = <T,>(value: T) => ({ params: Promise.resolve(value) }) as never;

afterEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.unstubAllEnvs();
  // A test that imports modules under an ordinary build must not leave them for the next one.
  vi.resetModules();
});

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

describe("focus after choosing a board in a page's prompt (QA-38)", () => {
  const REGIONS: { name: string; ui: () => ReactNode; target: () => HTMLElement }[] = [
    { name: "the shop", ui: () => <StoreCatalog />, target: () => screen.getByRole("heading", { level: 1 }) },
    { name: "courses", ui: () => <CourseCatalog />, target: () => screen.getByRole("region", { name: "Courses" }) },
    { name: "search", ui: () => <SearchResults />, target: () => screen.getByRole("region", { name: "Search results" }) },
  ];

  for (const region of REGIONS) {
    it(`${region.name}: a keyboard choice moves focus to the board's content`, () => {
      renderUi(region.ui());
      const chip = within(screen.getByRole("radiogroup", { name: "Exam board" })).getByRole("radio", { name: "CAIE" });
      chip.focus();
      // Enter and Space on a button fire a click with no pointer detail.
      fireEvent.click(chip, { detail: 0 });
      expect(screen.queryByRole("radiogroup", { name: "Exam board" })).toBeNull();
      const target = region.target();
      expect(target).toHaveFocus();
      expect(target).toHaveAttribute("tabindex", "-1");
      expect(target).toHaveAttribute("data-board-focus");
      expect(window.localStorage.getItem(BOARD_STORAGE_KEY)).toBe("caie");
    });

    it(`${region.name}: a pointer choice leaves focus to the browser`, () => {
      renderUi(region.ui());
      const chip = within(screen.getByRole("radiogroup", { name: "Exam board" })).getByRole("radio", { name: "CAIE" });
      fireEvent.click(chip, { detail: 1 });
      expect(screen.queryByRole("radiogroup", { name: "Exam board" })).toBeNull();
      expect(region.target()).not.toHaveFocus();
      expect(region.target()).not.toHaveAttribute("data-board-focus");
    });
  }

  it("a prompt outside the region (the search dialog's) never moves focus into it", () => {
    renderUi(
      <>
        <StoreCatalog />
        <div data-testid="elsewhere">
          <BoardPrompt title="Choose your exam board to search" />
        </div>
      </>,
    );
    const chip = within(screen.getByTestId("elsewhere")).getByRole("radio", { name: "CAIE" });
    chip.focus();
    fireEvent.click(chip, { detail: 0 });
    expect(screen.getByRole("heading", { level: 1 })).not.toHaveFocus();
  });

  it("hides the ring on the focused heading or region, which is not a control", () => {
    expect(read("app/site.css")).toContain(".board-view [data-board-focus]:focus { outline: none; }");
  });
});

describe("wishlist product actions follow the shop's model (QA-35)", () => {
  const products = getStoreProducts();
  const configurable = products.find((product) => product.purchase.kind === "configurable");
  const unavailable = products.find((product) => product.purchase.kind === "unavailable");

  it("offers Choose papers only for a product with options", async () => {
    expect(configurable && unavailable).toBeTruthy();
    const withOptions = productSavedItem(configurable!);
    const none = productSavedItem(unavailable!);
    window.sessionStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify([withOptions, none]));
    renderUi(<WishlistPage />);
    expect(await screen.findByRole("link", { name: `Choose papers for ${withOptions.title}` })).toHaveAttribute("href", `${withOptions.href}#options`);
    expect(screen.queryByRole("link", { name: `Choose papers for ${none.title}` })).toBeNull();
    const view = screen.getByRole("link", { name: `View ${none.title}` });
    expect(view).toHaveAttribute("href", none.href);
    expect(view.closest("li")).toHaveTextContent("Not available to buy yet");
    expect(screen.getByRole("link", { name: `Choose papers for ${withOptions.title}` }).closest("li")).not.toHaveTextContent("Not available to buy yet");
  });

  it("never links to a missing options section when nothing can be bought", async () => {
    const saved = productSavedItem(products[0]!);
    window.sessionStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify([saved]));
    renderUi(<WishlistContents />);
    expect(await screen.findByRole("link", { name: `View ${saved.title}` })).toHaveAttribute("href", saved.href);
    expect(document.querySelector('a[href$="#options"]')).toBeNull();
  });
});

describe("not-found titles stay after load (QA-14)", () => {
  it("dynamic routes give an unknown address the not-found title, not the site default", async () => {
    for (const metadata of [
      await productMetadata(params({ slug: "nope" })),
      await courseMetadata(params({ course: "nope" })),
      await boardMetadata(params({ board: "nope" })),
      await subjectMetadata(params({ board: "caie", qualification: "igcse", subject: "nope" })),
    ]) {
      expect(metadata).toMatchObject({ title: "Page not found", robots: { index: false, follow: false } });
    }
  });

  it("no public route's generateMetadata returns an empty object", () => {
    const offenders = walk(join(SRC, "app"))
      .filter((file) => file.endsWith("page.tsx") && !file.includes(`${join("app", "admin")}`))
      .filter((file) => {
        const code = readFileSync(file, "utf8");
        return code.includes("generateMetadata") && /return \{\};/.test(code);
      });
    expect(offenders).toEqual([]);
  });
});

describe("not-built preview pages have their own titles (QA-13)", () => {
  it("titles grade thresholds and exam prep guidance, and keeps placeholders out of search", async () => {
    expect(await previewMetadata(params({ slug: ["grade-thresholds"] }))).toMatchObject({ title: "Grade Thresholds", robots: { index: false } });
    expect(await previewMetadata(params({ slug: ["exam-prep-guidance"] }))).toMatchObject({ title: "Exam Prep Guidance", robots: { index: false } });
    expect(await previewMetadata(params({ slug: ["something", "else"] }))).toEqual({ robots: { index: false, follow: false } });
  });
});

describe("board picker names wrap (QA-30)", () => {
  it("lets names and qualifications wrap instead of cutting them off", () => {
    const css = read("app/site.css");
    for (const rule of ["bpanel__name", "bpanel__sub"]) {
      const body = css.match(new RegExp(`^\\.${rule} \\{([^}]*)\\}`, "m"))?.[1] ?? "";
      expect(body).not.toMatch(/nowrap|ellipsis/);
      expect(body).toMatch(/overflow-wrap: anywhere/);
    }
  });
});

describe("reader title switches by its own width (QA-31)", () => {
  it("shows the short title when the title area is narrower than a long title", () => {
    const css = read("app/boards/[board]/[qualification]/[subject]/past-papers/[item]/workspace.css");
    expect(css).toMatch(/\.ws-head__title \{[^}]*container-type: inline-size;/);
    const rule = css.match(/@container \(max-width: 420px\) \{([\s\S]*?)\n {2}\}/)?.[1] ?? "";
    expect(rule).toMatch(/\.ws-head__long \{[^}]*clip-path: inset\(50%\)/);
    expect(rule).toMatch(/\.ws-head__short \{ display: inline; \}/);
  });
});

describe("homepage access date comes from the plan configuration (QA-03)", () => {
  it("shows the confirmed date from PLAN_ACCESS_UNTIL and one renewal phrase", () => {
    render(<ProVisual />);
    expect(screen.getByText(`Access until ${PLAN_ACCESS_UNTIL}`)).toBeInTheDocument();
    for (const file of walk(join(SRC, "components", "home"))) {
      const code = readFileSync(file, "utf8");
      expect(code, file).not.toMatch(/30 June 2027/);
      expect(code, file).not.toMatch(/auto-renewal/i);
    }
  });
});

describe("sample orders are fixture-only (QA-07)", () => {
  it("an ordinary build has no sample orders, order pages or receipt pages", async () => {
    vi.stubEnv("PC_FIXTURES", "0");
    vi.resetModules();
    const orders = await import("@/data/sample-orders");
    expect(orders.ALL_SAMPLE_ORDERS).toEqual([]);
    const orderPage = await import("@/app/learn/(shell)/settings/orders/[order]/page");
    const receiptPage = await import("@/app/learn/(shell)/settings/orders/[order]/receipt/page");
    expect(orderPage.generateStaticParams()).toEqual([]);
    expect(receiptPage.generateStaticParams()).toEqual([]);
    expect(await orderPage.generateMetadata(params({ order: "so-1012" }))).toMatchObject({ title: "Page not found" });
    vi.resetModules();
  });

  it("the fixture environment keeps them, with neutral titles", async () => {
    const orders = await import("@/data/sample-orders");
    expect(orders.ALL_SAMPLE_ORDERS.length).toBeGreaterThan(0);
    const orderPage = await import("@/app/learn/(shell)/settings/orders/[order]/page");
    const receiptPage = await import("@/app/learn/(shell)/settings/orders/[order]/receipt/page");
    const id = orders.ALL_SAMPLE_ORDERS[0]!.id;
    expect(await orderPage.generateMetadata(params({ order: id }))).toEqual({ title: "Order details" });
    expect(await receiptPage.generateMetadata(params({ order: id }))).toEqual({ title: "Sample receipt" });
  });

  it("the bundle check fails a default build that carries an order reference", () => {
    expect(read("../scripts/check-fixtures-bundle.mjs")).toMatch(/MUST_NOT_SHIP = \[[\s\S]*"SMPL-",[\s\S]*\];/);
  });
});

describe("return labels match whole path segments (QA-39)", () => {
  it("never reads a prototype page as Pro", () => {
    expect(nextLabel("/prototype/course-player/igcse-maths?lesson=2")).toBe("the course");
    expect(nextLabel("/pro")).toBe("Student Plans");
    expect(nextLabel("/pro?session=pro-2027-06")).toBe("Student Plans");
    expect(nextLabel("/pricing?level=igcse")).toBe("Student Plans");
    expect(nextLabel("/products/caie-igcse-mathematics-0580-predicted-papers")).toBe("the product");
    expect(nextLabel("/programmes")).toBe("the page you were on");
  });
});

/* ---------- G3 (owner decisions D2 and D3) ---------- */

const ORDINARY_COURSE = "caie-igcse-mathematics-0580-yearly-solved-past-papers";

describe("courses can't be bought outside the fixture environment (D2)", () => {
  it("an ordinary build's course page says so, keeps Save, the previews and the curriculum, and has no Add to cart", async () => {
    vi.stubEnv("PC_FIXTURES", "0");
    vi.resetModules();
    const { AppProviders: Providers } = await import("@/components/providers");
    const { default: Page } = await import("@/app/courses/[course]/page");
    render(<Providers>{await Page({ params: Promise.resolve({ course: ORDINARY_COURSE }) } as never)}</Providers>);
    const access = screen.getByRole("complementary", { name: "Preview and access" });
    expect(within(access).getByText("Not available to buy yet")).toBeInTheDocument();
    expect(within(access).queryByRole("button", { name: "Add to cart" })).toBeNull();
    expect(within(access).getByRole("button", { name: "Save" })).toBeInTheDocument();
    expect(within(access).getByText(/no course can be bought yet\. The previews and the curriculum stay open/)).toBeInTheDocument();
    expect(access.textContent).not.toMatch(/\$|XTS|Not set|Sample amount|Sample price|Demo checkout/);
    expect(screen.getByRole("heading", { level: 2, name: "Course content" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Try the lesson player prototype" })).toBeInTheDocument();
    vi.resetModules();
  });

  it("an ordinary build keeps an old course or printed-copy line visible, out of the totals, with Remove only", async () => {
    vi.stubEnv("PC_FIXTURES", "0");
    vi.resetModules();
    const lines = await import("@/lib/cart-lines");
    const commerce = await import("@/data/commerce");
    const course = { id: "course-a", kind: "course", title: "Course A", boardCode: "CAIE", category: "Course" } as const;
    const printed = { id: "printed-a", kind: "product", title: "Printed A", boardCode: "CAIE", category: "Topical Past Papers", format: "printed" } as const;
    for (const item of [course, printed]) {
      expect(lines.unavailableLine(item)?.label).toBe("Not available to buy yet");
      expect(lines.needsReselection(item)).toBe(true);
      expect(lines.lineSampleAmount(item)).toBeNull();
    }
    expect(lines.COURSES_ON_SALE).toBe(false);
    expect(lines.sampleSubtotal([course, printed])).toBe(0);
    expect(lines.accessText(course)).toBe("Not available to buy yet · no course price is confirmed");
    // The amounts stay defined (the fixture build's), but an ordinary build's cart never uses them.
    expect(commerce.SAMPLE_AMOUNTS.course).toBeGreaterThan(0);
    vi.resetModules();
  });

  it("an ordinary build's wishlist offers a saved course's page, not Add to cart", async () => {
    vi.stubEnv("PC_FIXTURES", "0");
    vi.resetModules();
    const { AppProviders: Providers } = await import("@/components/providers");
    const { WishlistContents: Contents } = await import("@/components/wishlist/wishlist-page");
    const { WISHLIST_STORAGE_KEY: KEY } = await import("@/lib/wishlist");
    const href = `/courses/${ORDINARY_COURSE}`;
    window.sessionStorage.setItem(
      KEY,
      JSON.stringify([{ id: ORDINARY_COURSE, kind: "course", title: "Saved course", board: "caie", boardCode: "CAIE", context: "IGCSE · Mathematics 0580", category: "Course", href }]),
    );
    render(<Providers><Contents /></Providers>);
    const view = await screen.findByRole("link", { name: "View Saved course" });
    expect(view).toHaveAttribute("href", href);
    expect(view.closest("li")).toHaveTextContent("Not available to buy yet");
    expect(screen.queryByRole("button", { name: "Add Saved course to cart" })).toBeNull();
    vi.resetModules();
  });

  it("the fixture environment keeps the labelled sample amount and Add to cart", async () => {
    vi.resetModules();
    const lines = await import("@/lib/cart-lines");
    const course = { id: "course-a", kind: "course", title: "Course A", boardCode: "CAIE", category: "Course" } as const;
    expect(lines.COURSES_ON_SALE).toBe(true);
    expect(lines.unavailableLine(course)).toBeNull();
    expect(lines.lineSampleAmount(course)).toBeGreaterThan(0);
  });
});

describe("one wording for anything that can't be bought (D3)", () => {
  it("every purchase state reads Not available to buy yet, from one constant", async () => {
    const { purchasePriceText } = await import("@/components/store/price");
    for (const reason of ["no-configuration", "no-price", "not-available"] as const) {
      expect(purchasePriceText({ kind: "unavailable", price: { kind: "none" }, reason } as never)).toBe("Not available to buy yet");
    }
    const literal = walk(SRC)
      .filter((file) => /\.(ts|tsx)$/.test(file) && !file.includes("/test/"))
      .filter((file) => readFileSync(file, "utf8").includes("Not available to buy yet"))
      .map((file) => file.slice(SRC.length + 1));
    expect(literal).toEqual(["lib/commerce/availability.ts"]);
    expect(read("components/store/plan-route.tsx")).toContain("{PURCHASE_UNAVAILABLE}: its options and price");
  });
});

/* ---------- G4 (owner decisions D5 to D8, and QA-41) ---------- */

describe("one set of course labels (D5)", () => {
  it("the header and the footer list every course category by the course model's names, in the menu's order", () => {
    const names = COURSE_MENU_ORDER.map((id) => getCourseCategory(id).title);
    expect([...COURSE_MENU_ORDER].sort()).toEqual(COURSE_CATEGORIES.map((category) => category.id).sort());
    // The owner's three categories, in the owner's order (owner brief, 17 Dec 2026).
    expect(names).toEqual(["Full Syllabus Video Courses", "Yearly Solved Past Papers Video Courses", "Topical Solved Past Papers Video Courses"]);
    const courses = navMenus(null).find((menu) => menu.id === "courses")!;
    expect(courses.groups.flatMap((group) => group.items.map((item) => item.label))).toEqual(names);
    renderUi(<PublicFooter />);
    const footer = screen.getByRole("navigation", { name: "Footer" });
    for (const [i, id] of COURSE_MENU_ORDER.entries()) {
      expect(within(footer).getByRole("link", { name: names[i]! })).toHaveAttribute("href", `/courses?category=${id}`);
    }
    expect(document.body.textContent).not.toMatch(/Yearly Past Papers Video Courses|Past-paper solving|Crash courses/);
  });
});

describe("the footer (D6)", () => {
  it("lists every board, the catalogue's six sections by its names, the policy links once and the wordmark once", () => {
    expect(CATALOG_SECTION_NAMES).toEqual(CATALOG_SECTIONS.map((section) => ({ id: section.id, title: section.title })));
    const { container } = renderUi(<PublicFooter />);
    const footer = screen.getByRole("navigation", { name: "Footer" });
    expect(EXAM_BOARDS).toHaveLength(8);
    for (const board of EXAM_BOARDS) expect(within(footer).getByRole("link", { name: board.code })).toHaveAttribute("href", `/boards/${board.slug}`);
    for (const section of CATALOG_SECTION_NAMES) {
      expect(within(footer).getByRole("link", { name: section.title })).toHaveAttribute("href", `/products?type=${section.id}`);
    }
    expect(within(footer).queryByRole("link", { name: /Terms|Privacy/ })).toBeNull();
    const policies = screen.getByRole("navigation", { name: "Policies" });
    expect(within(policies).getAllByRole("link").map((link) => link.textContent)).toEqual(["Privacy", "Terms", "Cookies", "Help"]);
    expect(container.querySelectorAll(".brand")).toHaveLength(1);
    expect(screen.queryByRole("link", { name: "PapaCambridge home" })).toBeNull();
  });
});

describe("the wishlist in the account menus (D7)", () => {
  it("the profile menu offers Your wishlist signed out and signed in", async () => {
    const view = renderUi(<ProfileMenu />);
    fireEvent.click(screen.getByRole("button", { name: "Account menu: sign in or create an account" }));
    expect(await screen.findByRole("menuitem", { name: "Your wishlist" })).toBeInTheDocument();
    view.unmount();
  });

  it("the phone menu lists Your wishlist with the account links", async () => {
    renderUi(<MobileNavDrawer open onOpenChange={() => {}} onOpenSearch={() => {}} />);
    const link = await screen.findByRole("link", { name: "Your wishlist", hidden: true });
    expect(link).toHaveAttribute("href", "/wishlist");
  });
});

describe("homepage mockups and My Library wording (D8, QA-41)", () => {
  it("name the plans, not the retired Pro pass, and products, not study packs", () => {
    const preview = read("components/home/product-preview.tsx");
    expect(preview).toContain('["Past papers", "Resources", "Courses", "Plans"]');
    expect(preview).not.toMatch(/pro \/ workspace|"Pro"\]/);
    expect(read("components/my-library/products-section.tsx")).toContain("includes any product.");
  });
});


describe("the plans page states the confirmed date, not an exam session (D4)", () => {
  it("the access note, the subscription answer and the footer line read until 30 June 2027 from one constant", async () => {
    const plans = await import("@/data/student-plans");
    // Every plan is a one-time payment (owner, 16 Dec 2026), its access ending on the confirmed date.
    expect(plans.PLAN_PAYMENT_TERMS).toBe("One-time payment, access until 30 June 2027, no automatic renewal");
    const note = plans.PLAN_NOTES.find((item) => item.label === "Access period")!;
    expect(note.text).toBe("Every plan is a one-time payment and gives access until 30 June 2027, shown on the plan before you pay.");
    const faq = plans.PLAN_FAQS.find((item) => item.id === "subscription")!;
    expect(faq.a).toMatch(/^No\. Each Student Plan is a one-time payment, for one subject at one exam board and level, with access until 30 June 2027\./);
    const visible = [...plans.PLAN_NOTES.map((item) => item.text), ...plans.PLAN_FAQS.map((item) => item.a)].join(" ");
    expect(visible).not.toMatch(/exam session/);
    expect(read("components/pricing/plan-configurator.tsx")).toMatch(/Each plan is a one-time payment and covers it until \{PLAN_ACCESS_UNTIL\}\./);
  });
});

describe("draft Terms and Refunds name the Student Plans, keeping every open question (D1c)", () => {
  it("replaces only the product name and model, and adds no terms", async () => {
    const { getLegalDoc } = await import("@/data/legal");
    const text = (id: string) => JSON.stringify(getLegalDoc(id));
    for (const id of ["terms", "refunds"]) expect(text(id)).not.toMatch(/PapaCambridge Pro|exam-session|session pass/);
    // A one-time payment, Go included (owner, 16 Dec 2026), so Go's terms are no longer an open question.
    expect(text("terms")).toContain("Each is a one-time payment, with access until 30 June 2027.");
    expect(text("terms")).not.toMatch(/per session|Payment terms for Go/);
    expect(text("terms")).toContain("Prices and currencies for products and courses, taxes, board coverage and how long course access lasts are not decided.");
    expect(text("refunds")).toContain("Refund rules for Student Plans, and what happens if a plan is bought while another is still running, are not decided.");
  });
});
