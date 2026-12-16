import PlanCheckoutPage from "@/app/(focus)/checkout/plan/page";
import PricingPage from "@/app/pricing/page";
import { CartContents } from "@/components/cart/cart-page";
import { PRINTED_SAMPLE } from "@/components/cart/cart-scenarios";
import { OrderTotals, SampleAmountsNote } from "@/components/cart/order-totals";
import { CheckoutFlow, DEMO_PROCESSING_MS } from "@/components/checkout/checkout-flow";
import { DemoConfirmation } from "@/components/checkout/demo-confirmation";
import { FocusShell } from "@/components/focus/focus-shell";
import { AppProviders } from "@/components/providers";
import { formatMoney, SAMPLE_AMOUNTS, spokenMoney } from "@/data/commerce";
import { priceAmountLabel, priceLabel } from "@/data/pricing";
import { ALL_SAMPLE_ORDERS } from "@/data/sample-orders";
import { STUDENT_PLAN_TIERS } from "@/data/student-plans";
import { CART_STORAGE_KEY, parseCart, type PrototypeCartItem } from "@/lib/cart-model";
import { DEMO_ACCOUNT_KEY, DEMO_ORDER_KEY, DEMO_OWNED_KEY, demoOrderStore, SAMPLE_STUDENT } from "@/lib/demo-state";
import { planAddonOffer } from "@/lib/plan-addons";
import { planCheckoutFromParams, planCheckoutHref, planDemoReference, planTermsText, type DemoPlanSnapshot } from "@/lib/plan-checkout";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Phase 1A.QA Batch 5 (15 Dec 2026): US-dollar commerce and the complete demo purchase journey.
 * Every commerce amount is a sample in US dollars, labelled as one; Student Plan prices are the
 * confirmed ones. The Student Plan demo checkout exists in the fixture environment only, and no
 * demo checkout charges, creates an order or grants anything.
 */

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), search: new URLSearchParams() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => nav.search,
  usePathname: () => "/checkout/plan",
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const SRC = resolve(__dirname, "..");
const read = (path: string) => readFileSync(resolve(SRC, path), "utf8");
const renderUi = (ui: ReactNode) => render(<AppProviders>{ui}</AppProviders>);

/** A printed copy and a course: both sample US-dollar prices in this environment. */
const COURSE: PrototypeCartItem = {
  id: "course:caie-igcse-mathematics-0580-paper-solving",
  kind: "course",
  title: "Mathematics 0580 Past Paper Solving",
  boardCode: "CAIE",
  category: "Courses",
};
/** A line that can't be bought: no amount, so no total either. */
const UNPRICED: PrototypeCartItem = { id: "pro", kind: "pro", title: "PapaCambridge Pro", boardCode: "", category: "Pro access", duration: "3m" };

/** The fixture shop's IGCSE Mathematics 0580 Predicted Papers, May/June 2027: a variant at a package (sample prices). */
const PRED = (variant: string, pkg: string) => `caie-igcse-mathematics-0580-predicted-papers~0580-pred-2027-may-jun-${variant}-${pkg}`;
// Ultra's included variant (Variant 1, Premium) and one paid one ($21.50): every plan includes one variant at its own level.
const ULTRA_INCLUDED = PRED("v1", "pkg-premium");
const ULTRA_EXTRA = PRED("v3", "pkg-premium");
// A plan covers one subject, with each product it includes set up for it (owner brief "Subject-Based Student
// Plans", 16 Dec 2026): Ultra's set-ups for Mathematics 0580 (Practice & Mock Papers and Premium Notes & Books
// have one option each, so need none).
const SUBJECT = "mathematics-0580";
const SOLVED = "caie-igcse-mathematics-0580-solved-papers";
const ULTRA_SETUPS = [
  "caie-igcse-mathematics-0580-compiled-past-papers~0580-yr-y5-p1-v1",
  "caie-igcse-mathematics-0580-topical-papers~0580-top-y3-p1-v1",
  `${SOLVED}~0580-sol-topical-y3-p1-v1-pkg-basic`,
  `${SOLVED}~0580-sol-yearly-y3-p1-v1-pkg-basic`,
];
const PLUS_SETUPS = ULTRA_SETUPS.slice(0, 2);
// Once read, the single-option products count as set up too, and the links carry them.
const ULTRA_INCLUDES = [...ULTRA_SETUPS, "caie-igcse-mathematics-0580-practice-papers", "caie-igcse-mathematics-0580-notes-and-books"];
const ULTRA = { board: "caie", level: "igcse", plan: "ultra", subject: SUBJECT, variants: `+${ULTRA_INCLUDED},${ULTRA_EXTRA}`, includes: ULTRA_SETUPS.join(",") };
const ULTRA_SELECTION = { subject: SUBJECT, included: ULTRA_INCLUDED, added: [ULTRA_EXTRA], includes: ULTRA_INCLUDES };
const params = (values: Record<string, string>) => ({ get: (key: string) => values[key] ?? null });
const ultra = () => {
  const result = planCheckoutFromParams(params(ULTRA), planAddonOffer);
  if (!result.ok) throw new Error(result.reason);
  return result;
};

beforeEach(() => {
  nav.push.mockClear();
  nav.search = new URLSearchParams();
  vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("network disabled in tests"))));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("one US-dollar formatter (Batch 5)", () => {
  it("shows cents on every commerce amount and whole dollars on plan headline prices", () => {
    expect([500, 1000, 2000, 2500].map((amount) => formatMoney({ amount, currency: "USD" }))).toEqual(["$5.00", "$10.00", "$20.00", "$25.00"]);
    expect(STUDENT_PLAN_TIERS.map((tier) => priceLabel(tier.price))).toEqual(["$79", "$129", "$199", "$249"]);
    // Lines and totals in the plan summary and checkout carry cents.
    expect(priceAmountLabel({ amount: 149, currency: "USD" })).toBe("$149.00");
    expect(priceAmountLabel({ amount: 20, currency: "USD" })).toBe("$20.00");
    expect(priceLabel({ amount: null, currency: null })).toBe("Price not set");
  });

  it("names US dollars and the sample to screen readers, and reads old XTS amounts as dollars", () => {
    expect(spokenMoney({ amount: 1000, currency: "USD" })).toBe("10 US dollars, sample price");
    expect(spokenMoney({ amount: 1650, currency: "USD" })).toBe("16 US dollars and 50 cents, sample price");
    // A price stored before Batch 5 keeps its amount; only the code changes (no exchange rate).
    expect(formatMoney({ amount: 900, currency: "XTS" })).toBe("$9.00");
    expect(spokenMoney({ amount: 900, currency: "XTS" })).toBe("9 US dollars, sample price");
  });

  it("leaves no XTS test currency in any screen or data module", () => {
    const files = [
      "data/commerce.ts",
      "data/plan-fixtures.ts",
      "data/product-configuration-fixtures.ts",
      "data/sample-orders.ts",
      "data/help.ts",
      "components/cart/order-totals.tsx",
      "components/cart/cart-line.tsx",
      "components/cart/cart-page.tsx",
      "components/header/cart-drawer.tsx",
      "components/checkout/checkout-flow.tsx",
      "components/checkout/demo-confirmation.tsx",
      "components/account/receipt.tsx",
      "components/account/order-detail.tsx",
      "components/store/buy-box.tsx",
      "components/pricing/plan-configurator.tsx",
      "app/products/[slug]/page.tsx",
      "app/courses/[course]/page.tsx",
    ];
    // Comments may name the old code (the legacy reader explains it); code and copy never use it.
    const code = (path: string) => read(path).replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$|\{\/\*[\s\S]*?\*\/\}/gm, "");
    for (const path of files) expect(code(path).replace('LEGACY_SAMPLE_CURRENCY = "XTS"', ""), path).not.toMatch(/XTS|test currency|reserved for testing/);
    expect(ALL_SAMPLE_ORDERS.length).toBeGreaterThan(0);
    expect(ALL_SAMPLE_ORDERS.every((order) => order.currency === "USD" || order.currency === null)).toBe(true);
  });
});

describe("cart totals (Batch 5)", () => {
  it("adds sample amounts correctly and labels the total a sample", () => {
    renderUi(<OrderTotals items={[COURSE, { ...PRINTED_SAMPLE, quantity: 2 }]} />);
    const total = document.querySelector(".otot__total")!;
    expect(total).toHaveTextContent(/Total\s*Sample/);
    expect(total.querySelector("dd")).toHaveTextContent(`$${((SAMPLE_AMOUNTS.course + 2 * SAMPLE_AMOUNTS.printedCopy) / 100).toFixed(2)}`);
    expect(total.querySelector(".sr-only")).toHaveTextContent("45 US dollars, sample price");
  });

  it("shows no $0.00 subtotal or total when nothing in the cart can be bought (QA-43)", () => {
    renderUi(<OrderTotals items={[UNPRICED]} />);
    const totals = document.querySelector(".otot")!;
    expect(totals).not.toHaveTextContent("$0.00");
    expect(totals).not.toHaveTextContent("Subtotal");
    expect(totals).not.toHaveTextContent("Sample");
    expect(totals).toHaveTextContent("No amount: nothing here can be bought yet");
    expect(totals).toHaveTextContent("Taxes and discountsNot decided");
  });

  it("says what the amounts are: samples in US dollars, taxes not decided, nothing charged", () => {
    const { unmount } = renderUi(<SampleAmountsNote />);
    expect(screen.getByText(/Prices are sample amounts in US dollars for this demo: product and course prices aren.t confirmed yet/)).toBeInTheDocument();
    expect(screen.getByText(/nothing is ever charged/)).toBeInTheDocument();
    unmount();
    // Nothing priced (an ordinary build): no talk of sample prices, only why there is no amount.
    renderUi(<SampleAmountsNote priced={false} />);
    expect(screen.getByText(/nothing here has a price/)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/sample|\$/i);
  });

  it("gives the cart page a quick total only when a line has an amount", async () => {
    window.sessionStorage.setItem(CART_STORAGE_KEY, JSON.stringify([UNPRICED]));
    renderUi(<CartContents />);
    const quick = await screen.findByText("Nothing here can be bought yet");
    expect(quick.closest(".cartp__quick")).not.toHaveTextContent("$");
    expect(screen.getByText(/nothing here has a price/)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/\$0\.00/);
  });

  it("keeps an old XTS cart line's amount and shows it in dollars", async () => {
    window.sessionStorage.setItem(CART_STORAGE_KEY, JSON.stringify([{ ...COURSE, price: { amount: 2500, currency: "XTS" } }]));
    expect(parseCart(window.sessionStorage.getItem(CART_STORAGE_KEY)!)[0]?.price).toEqual({ amount: 2500, currency: "USD" });
    renderUi(<CartContents />);
    await screen.findAllByRole("listitem");
    expect(document.body.textContent).toMatch(/\$25\.00/);
    expect(document.body.textContent).not.toMatch(/XTS/);
  });
});

describe("no $0.00 anywhere (Batch 5)", () => {
  it("checks out a cart with nothing priced without any amount", async () => {
    window.sessionStorage.setItem(CART_STORAGE_KEY, JSON.stringify([UNPRICED]));
    window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(SAMPLE_STUDENT));
    renderUi(<CheckoutFlow />);
    const place = await screen.findByRole("button", { name: "Place demo order" });
    expect(place).toBeDisabled();
    expect(screen.getByText("No amount:").closest("li")).toHaveTextContent("No amount: nothing in your cart can be bought yet.");
    expect(document.body.textContent).not.toMatch(/\$0\.00|\$\d/);
  });

  it("says None for add-ons on the plans review when none is chosen", () => {
    vi.stubEnv("PC_FIXTURES", "0");
    nav.search = new URLSearchParams("level=igcse&plan=ultra&step=review");
    window.localStorage.setItem("pc_selected_board", "caie");
    renderUi(<PricingPage />);
    const pay = document.querySelector(".spcw-totals")!;
    expect(pay).toHaveTextContent(/Add-ons\s*None/);
    expect(pay).toHaveTextContent(/Total\s*\$249\.00/);
    expect(document.body.textContent).not.toMatch(/\$0\.00/);
  });
});

describe("course checkout (Batch 5)", () => {
  it("places a course demo order for its sample price in dollars", async () => {
    window.sessionStorage.setItem(CART_STORAGE_KEY, JSON.stringify([COURSE]));
    window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(SAMPLE_STUDENT));
    renderUi(<CheckoutFlow />);
    expect(await screen.findByRole("button", { name: "Place demo order · $25.00" })).toBeEnabled();
    expect(screen.getByText(/One-time payment of \$25\.00/).closest("li")).toHaveTextContent("(sample prices in US dollars). Nothing is charged in this demo.");
    expect(screen.getByText("Courses: how long course access lasts is not decided.")).toBeInTheDocument();
  });
});

describe("Student Plan demo checkout (fixture environment only, Batch 5)", () => {
  it("prices the plan with planQuote: the plan, its included variant free and one added sample variant", () => {
    const { snapshot, selection } = ultra();
    expect(selection).toMatchObject(ULTRA_SELECTION);
    expect(snapshot).toMatchObject({ planId: "ultra", planName: "Ultra", board: "caie", boardCode: "CAIE", level: "igcse", billing: "per-session" });
    expect(snapshot.subjectName).toBe("Mathematics 0580");
    const product = { kind: "included-product", amount: null, included: true, sample: true };
    expect(snapshot.lines.map(({ kind, amount, included, sample }) => ({ kind, amount, included, sample }))).toEqual([
      { kind: "plan", amount: 24900, included: false, sample: false },
      { kind: "included-variant", amount: null, included: true, sample: true },
      // Ultra's six included products, as set up: never charged.
      ...Array.from({ length: 6 }, () => product),
      { kind: "variant", amount: 2150, included: false, sample: true },
    ]);
    // $249 and one $21.50 sample variant: the included variant and products are never charged.
    expect(snapshot.total).toBe(27050);
    expect(snapshot.sampleTotal).toBe(true);
    // Plus with only its included variant (Basic): the plan price alone.
    const plus = planCheckoutFromParams(params({ board: "caie", level: "igcse", plan: "plus", subject: SUBJECT, variants: `+${PRED("v2", "pkg-basic")}`, includes: PLUS_SETUPS.join(",") }), planAddonOffer);
    expect(plus.ok && plus.snapshot.total).toBe(12900);
  });

  it("refuses an unknown plan, board or level, and a choice the plans page wouldn't allow", () => {
    for (const bad of [
      { ...ULTRA, plan: "premium" },
      { ...ULTRA, board: "nowhere" },
      { ...ULTRA, level: "phd" },
    ]) {
      expect(planCheckoutFromParams(params(bad), planAddonOffer).ok, JSON.stringify(bad)).toBe(false);
    }
    // A plan with variants on offer must have its included one chosen first, and the old add-on links ask for it too.
    for (const variants of ["", `${ULTRA_INCLUDED},${ULTRA_EXTRA}`]) {
      const refused = planCheckoutFromParams(params({ ...ULTRA, variants }), planAddonOffer);
      expect(refused.ok, variants).toBe(false);
      expect(!refused.ok && refused.reason, variants).toBe("Set up every product Ultra includes before checkout.");
    }
    // No subject, or an included product not set up: refused, never assumed.
    expect(planCheckoutFromParams(params({ ...ULTRA, subject: "" }), planAddonOffer)).toMatchObject({ ok: false, reason: "Choose the subject your Ultra plan covers." });
    expect(planCheckoutFromParams(params({ ...ULTRA, includes: PLUS_SETUPS.join(",") }), planAddonOffer)).toMatchObject({ ok: false, reason: "Set up every product Ultra includes before checkout." });
  });

  it("pays Go per session like every plan, never one-time (owner, 16 Dec 2026)", () => {
    const go = planCheckoutFromParams(params({ board: "caie", level: "igcse", plan: "go", subject: SUBJECT, variants: `+${PRED("v1", "pkg-basic")}`, includes: ULTRA_SETUPS[0]! }), planAddonOffer);
    expect(go.ok).toBe(true);
    if (!go.ok) return;
    expect(go.snapshot.billing).toBe("per-session");
    expect(planTermsText(go.snapshot)).toBe("Paid per session, access until 30 June 2027, no automatic renewal");
    expect(planTermsText(ultra().snapshot)).toBe("Paid per session, access until 30 June 2027, no automatic renewal");
  });

  it("links the plans page's review to the demo checkout in the fixture environment only", async () => {
    const href = planCheckoutHref({ board: "caie", level: "igcse", plan: "ultra", selection: ULTRA_SELECTION });
    expect(href).toBe(`/checkout/plan?${new URLSearchParams({ ...ULTRA, includes: ULTRA_INCLUDES.join(",") })}`);
    vi.stubEnv("PC_FIXTURES", "1");
    nav.search = new URLSearchParams({ level: "igcse", plan: "ultra", step: "review", subject: SUBJECT, variants: ULTRA.variants, includes: ULTRA.includes });
    window.localStorage.setItem("pc_selected_board", "caie");
    const { unmount } = renderUi(<PricingPage />);
    expect(await screen.findByRole("link", { name: "Continue to demo checkout" })).toHaveAttribute("href", href);
    expect(screen.getByText(/Demo only: nothing is charged and no plan is activated\. Add-on prices are samples\./)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Proceed to checkout" })).toBeNull();
    unmount();

    // An ordinary build keeps "can't be bought online yet" and no link.
    vi.stubEnv("PC_FIXTURES", "0");
    nav.search = new URLSearchParams("level=igcse&plan=ultra&step=review");
    renderUi(<PricingPage />);
    expect(screen.getByRole("button", { name: "Proceed to checkout" })).toBeDisabled();
    expect(screen.queryByRole("link", { name: "Continue to demo checkout" })).toBeNull();
  });

  it("leads back to the plans review with the same choice, not to the cart", () => {
    nav.search = new URLSearchParams("board=caie&level=igcse&plan=ultra&variants=v1,v3&next=%2Fevil");
    renderUi(
      <FocusShell>
        <p>Checkout</p>
      </FocusShell>,
    );
    expect(screen.getByRole("link", { name: /Back to plans/ })).toHaveAttribute("href", "/pricing?board=caie&level=igcse&plan=ultra&variants=v1%2Cv3&step=review");
    expect(screen.queryByRole("link", { name: /Back to cart/ })).toBeNull();
  });

  it("has no plan checkout page in an ordinary build", async () => {
    vi.stubEnv("PC_FIXTURES", "0");
    await expect(PlanCheckoutPage({ searchParams: Promise.resolve(ULTRA) } as never)).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("sends a missing or wrong choice back to the plans", async () => {
    renderUi(await PlanCheckoutPage({ searchParams: Promise.resolve({ board: "caie" }) } as never));
    expect(screen.getByText("No plan to check out")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See Student Plans" })).toHaveAttribute("href", "/pricing");
  });

  it("shows the plan's summary and terms, asks for no delivery and no payment details", async () => {
    const { container } = renderUi(await PlanCheckoutPage({ searchParams: Promise.resolve(ULTRA) } as never));
    expect(await screen.findByRole("button", { name: "Place demo order · $270.50" })).toBeDisabled();
    expect(screen.getByText(/no plan is\s+activated/)).toBeInTheDocument();
    const summary = screen.getByRole("complementary", { name: "Order summary" });
    expect(within(summary).getByText("Ultra plan · Mathematics 0580")).toBeInTheDocument();
    expect(within(summary).getByText("CAIE IGCSE · Paid per session, access until 30 June 2027, no automatic renewal")).toBeInTheDocument();
    // Ultra's included variant and products are shown as included; only the additional variant carries a sample price.
    expect(within(summary).getAllByText("Included")).toHaveLength(7);
    expect(within(summary).getAllByText("Sample price")).toHaveLength(1);
    expect(within(summary).getByText(/Demo total/).closest(".otot__total")).toHaveTextContent("Demo totalSample$270.50");
    expect(within(summary).getByText("270 US dollars and 50 cents, sample price")).toBeInTheDocument();
    expect(within(summary).getByRole("link", { name: "Change plan or add-ons" })).toHaveAttribute(
      "href",
      `/pricing?${new URLSearchParams({ board: "caie", level: "igcse", plan: "ultra", step: "review", subject: SUBJECT, variants: ULTRA.variants, includes: ULTRA_INCLUDES.join(",") })}`,
    );
    // Four steps: there is nothing to deliver, so no Delivery step and no address fields.
    expect(screen.queryByText("Delivery")).toBeNull();
    expect(screen.queryByLabelText("Address")).toBeNull();
    expect(container.querySelector('input[autocomplete^="cc-"], input[name*="card" i], input[id*="card" i]')).toBeNull();
    // Sign-in returns here, with the same choice.
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", `/sign-in?next=${encodeURIComponent(planCheckoutHref({ board: "caie", level: "igcse", plan: "ultra", selection: ULTRA_SELECTION }))}`);
    expect(document.body.textContent).not.toMatch(/AI credits|AI Pro pass|XTS/);
  });

  it("fails and retries, then confirms a demo order that activates no plan and leaves the cart as it was", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    window.sessionStorage.setItem(CART_STORAGE_KEY, JSON.stringify([COURSE]));
    window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(SAMPLE_STUDENT));
    const { snapshot } = ultra();
    const plan = { snapshot, changeHref: "/pricing", here: "/checkout/plan" };
    const { unmount } = renderUi(<CheckoutFlow plan={plan} />);

    fireEvent.click(screen.getByRole("radio", { name: /Demo payment fails/ }));
    fireEvent.click(screen.getByRole("button", { name: /Place demo order/ }));
    expect(screen.getByRole("button", { name: "Processing demo payment…" })).toHaveAttribute("aria-disabled", "true");
    await act(async () => {
      vi.advanceTimersByTime(DEMO_PROCESSING_MS);
    });
    expect(screen.getByText(/didn.t go through/).parentElement).toHaveTextContent("Nothing was charged and your plan choice is kept.");
    expect(screen.getByRole("button", { name: "Try again · $270.50" })).toBeInTheDocument();
    expect(window.sessionStorage.getItem(DEMO_ORDER_KEY)).toBeNull();

    fireEvent.click(screen.getByRole("radio", { name: /Demo payment succeeds/ }));
    fireEvent.click(screen.getByRole("button", { name: /Place demo order · \$270\.50/ }));
    await act(async () => {
      vi.advanceTimersByTime(DEMO_PROCESSING_MS);
    });
    expect(nav.push).toHaveBeenCalledWith("/checkout/confirmation");
    // The cart is untouched, and nothing is owned, ordered or activated.
    expect(parseCart(window.sessionStorage.getItem(CART_STORAGE_KEY) ?? "")).toHaveLength(1);
    expect(window.sessionStorage.getItem(DEMO_OWNED_KEY)).toBeNull();
    const order = demoOrderStore.read();
    expect(order).toMatchObject({ kind: "plan", ref: planDemoReference(snapshot), plan: { planId: "ultra", total: 27050 } });
    unmount();
    vi.useRealTimers();

    renderUi(<DemoConfirmation />);
    expect(await screen.findByRole("heading", { level: 1, name: "Demo order complete" })).toBeInTheDocument();
    expect(screen.getByText("Demo order · not a real purchase")).toBeInTheDocument();
    expect(screen.getByText(/No payment was taken/).closest("p")).toHaveTextContent("no Student Plan has been activated");
    expect(screen.getByText(planDemoReference(snapshot))).toBeInTheDocument();
    expect(screen.getByText("No plan is activated")).toBeInTheDocument();
    expect(screen.getByText(/isn.t added to your account, My Library or your order history/)).toBeInTheDocument();
    expect(document.querySelector(".otot__total")).toHaveTextContent("Demo totalSample$270.50");
    expect(screen.queryByRole("link", { name: /My Library|Your orders/ })).toBeNull();
  });

  it("won't place a plan demo order while payments are unavailable", async () => {
    window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(SAMPLE_STUDENT));
    renderUi(<CheckoutFlow plan={{ snapshot: ultra().snapshot, changeHref: "/pricing", here: "/checkout/plan" }} />);
    fireEvent.click(await screen.findByRole("radio", { name: /Payment unavailable/ }));
    expect(screen.getByRole("button", { name: /Place demo order/ })).toBeDisabled();
    expect(screen.getAllByRole("alert").some((alert) => /unavailable/i.test(alert.textContent ?? ""))).toBe(true);
    expect(window.sessionStorage.getItem(DEMO_ORDER_KEY)).toBeNull();
  });

  it("ignores a stored plan demo order that doesn't validate", () => {
    const good: DemoPlanSnapshot = ultra().snapshot;
    window.sessionStorage.setItem(DEMO_ORDER_KEY, JSON.stringify({ kind: "plan", ref: "DEMO-ABC-1234", plan: { ...good, total: -1 }, date: "2026-12-15" }));
    expect(demoOrderStore.read()).toBeNull();
    window.sessionStorage.setItem(DEMO_ORDER_KEY, JSON.stringify({ kind: "plan", ref: "DEMO-ABC-1234", plan: good, date: "2026-12-15" }));
    expect(demoOrderStore.read()).toMatchObject({ kind: "plan", plan: { planId: "ultra" } });
  });
});

describe("old demo orders (Batch 5)", () => {
  it("reads a demo order saved with XTS lines as dollars, same amounts", () => {
    window.sessionStorage.setItem(
      DEMO_ORDER_KEY,
      JSON.stringify({ ref: "DEMO-ABC-1234", items: [{ ...COURSE, price: { amount: 2500, currency: "XTS" } }], total: 2500, date: "2026-12-08" }),
    );
    const order = demoOrderStore.read();
    expect(order && "items" in order ? order.items[0]?.price : null).toEqual({ amount: 2500, currency: "USD" });
  });
});
