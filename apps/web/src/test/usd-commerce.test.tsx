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
  title: "Mathematics 0580",
  boardCode: "CAIE",
  category: "Courses",
};
/** A line that can't be bought: no amount, so no total either. */
const UNPRICED: PrototypeCartItem = { id: "pro", kind: "pro", title: "PapaCambridge Pro", boardCode: "", category: "Pro access", duration: "3m" };

/** The fixture shop's IGCSE Mathematics 0580 Predicted Papers, May June 2027: a variant at a package (sample prices). */
const PRED = (variant: string, pkg: string) => `caie-igcse-mathematics-0580-predicted-papers~0580-pred-2027-may-jun-${variant}-${pkg}`;
// A plan covers one subject, and what it includes is set up from the subject and the variants chosen (owner briefs
// "Simplify Student Plan Checkout" and 17 Dec 2026), never from the link: Mathematics 0580 has Paper 1 to Paper 4, and
// a plan includes every one of them, so Ultra's products are set up for all four papers in Variant 2. No plan includes
// Predicted Papers, and they are the only add-on (owner, 17 Dec 2026): one Variant 2 Pro set ($16.50, its sample shop
// price, never discounted) on top.
const SUBJECT = "mathematics-0580";
const ULTRA_PRED = PRED("v2", "pkg-pro");
const ULTRA = { board: "caie", level: "igcse", plan: "ultra", subject: SUBJECT, answers: "variants:v2", variants: ULTRA_PRED };
const ULTRA_SELECTION = { subject: SUBJECT, answers: { variants: ["v2"] }, included: null, added: [ULTRA_PRED], products: [] };
/** The same choice without one of its keys. */
const without = (key: keyof typeof ULTRA) => Object.fromEntries(Object.entries(ULTRA).filter(([entry]) => entry !== key));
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
    expect(STUDENT_PLAN_TIERS.map((tier) => priceLabel(tier.price))).toEqual(["$19", "$99", "$149", "$199"]);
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
    expect(pay).toHaveTextContent(/Predicted Papers\s*None/);
    expect(pay).toHaveTextContent(/Total\s*\$199\.00/);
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
  it("prices the plan with planQuote: the plan, its included products free and one Predicted Papers variant at its shop price", () => {
    const { snapshot, selection } = ultra();
    expect(selection).toMatchObject(ULTRA_SELECTION);
    expect(snapshot).toMatchObject({ planId: "ultra", planName: "Ultra", board: "caie", boardCode: "CAIE", level: "igcse", billing: "one-time" });
    expect(snapshot.subjectName).toBe("Mathematics 0580");
    const product = { kind: "included-product", amount: null, included: true, sample: true };
    expect(snapshot.lines.map(({ kind, amount, included, sample }) => ({ kind, amount, included, sample }))).toEqual([
      { kind: "plan", amount: 19900, included: false, sample: false },
      // Ultra's six included products, set up for all four papers (one line per paper where the product is sold by paper): never charged.
      ...Array.from({ length: 18 }, () => product),
      // The Predicted Papers variant at its full shop price ($16.50): no add-on discount.
      { kind: "variant", amount: 1650, included: false, sample: true },
    ]);
    // Every available year of compiled papers (10 here), 5 of topicals, the chosen variant and every paper of the subject: no paper is asked.
    expect(snapshot.lines.filter((line) => line.kind === "included-product" && line.detail).map((line) => line.detail)).toEqual(
      expect.arrayContaining(["Latest 10 years · Paper 1 · Variant 2", "Latest 10 years · Paper 4 · Variant 2", "Latest 5 years · Paper 3 · Variant 2"]),
    );
    expect(snapshot.lines.find((line) => line.kind === "variant")).toMatchObject({ id: `added-${ULTRA_PRED}`, detail: "May June 2027 · Variant 2 · Standard" });
    // $199 and one $16.50 sample Predicted Papers variant: the included products are never charged.
    expect(snapshot.total).toBe(21550);
    expect(snapshot.sampleTotal).toBe(true);
    // Plus with no add-ons: its included products, at the plan price alone.
    const plus = planCheckoutFromParams(params({ board: "caie", level: "igcse", plan: "plus", subject: SUBJECT, answers: "variants:v2" }), planAddonOffer);
    expect(plus.ok && plus.snapshot.total).toBe(9900);
    // Each chosen variant adds the plan's price again: Ultra with Variant 1 and Variant 2 is $398, set up for both.
    const two = planCheckoutFromParams(params({ board: "caie", level: "igcse", plan: "ultra", subject: SUBJECT, answers: "variants:v1.v2" }), planAddonOffer);
    expect(two.ok && two.snapshot.total).toBe(39800);
    expect(two.ok && two.snapshot.lines[0]).toMatchObject({ kind: "plan", amount: 39800, detail: "Study resources for Variant 1, Variant 2 · 2 × $199" });
    expect(two.ok && two.snapshot.lines.filter((line) => line.kind === "included-product")).toHaveLength(34);
  });

  it("refuses an unknown plan, board or level, and a choice the plans page wouldn't allow", () => {
    for (const bad of [
      { ...ULTRA, plan: "premium" },
      { ...ULTRA, board: "nowhere" },
      { ...ULTRA, level: "phd" },
    ]) {
      expect(planCheckoutFromParams(params(bad), planAddonOffer).ok, JSON.stringify(bad)).toBe(false);
    }
    // Without the variants chosen, what Ultra includes isn't known: refused, never assumed.
    expect(planCheckoutFromParams(params(without("answers")), planAddonOffer)).toMatchObject({
      ok: false,
      reason: "Choose the variants and answer the questions for this subject on the Subjects step.",
    });
    // Predicted Papers are the only add-on: any other shop product in the link is refused (owner, 17 Dec 2026).
    expect(
      planCheckoutFromParams(params({ ...ULTRA, products: "caie-igcse-mathematics-0580-yearly-solved-papers~0580-sol-yearly-y5-p4-v2-pkg-basic" }), planAddonOffer),
    ).toMatchObject({ ok: false, reason: "Only Predicted Papers can be added to a Student Plan. Review your add-ons." });
    // An old link's zone is simply ignored: the same choice, the same total.
    const zoned = planCheckoutFromParams(params({ ...ULTRA, zone: "zone-1" }), planAddonOffer);
    expect(zoned.ok && zoned.snapshot.total).toBe(21550);
    // An old link's included set-ups are never read: what Ultra includes comes from the subject and variants alone.
    const old = planCheckoutFromParams(params({ ...ULTRA, includes: "caie-igcse-mathematics-0580-compiled-past-papers~0580-yr-y5-p1-v1" }), planAddonOffer);
    expect(old.ok && old.snapshot.total).toBe(21550);
    expect(old.ok && old.snapshot.lines.some((line) => line.id.includes("0580-yr-y5-p1-v1"))).toBe(false);
    // No subject: refused, never assumed.
    expect(planCheckoutFromParams(params({ ...ULTRA, subject: "" }), planAddonOffer)).toMatchObject({ ok: false, reason: "Choose the subject your Ultra plan covers." });
  });

  it("pays Go once like every plan, never per session (owner, 16 Dec 2026)", () => {
    const go = planCheckoutFromParams(params({ board: "caie", level: "igcse", plan: "go", subject: SUBJECT, answers: "variants:v2" }), planAddonOffer);
    expect(go.ok).toBe(true);
    if (!go.ok) return;
    expect(go.snapshot.billing).toBe("one-time");
    expect(planTermsText(go.snapshot)).toBe("One-time payment, access until 30 June 2027, no automatic renewal");
    expect(planTermsText(ultra().snapshot)).toBe("One-time payment, access until 30 June 2027, no automatic renewal");
  });

  it("links the plans page's review to the demo checkout in the fixture environment only", async () => {
    const href = planCheckoutHref({ board: "caie", level: "igcse", plan: "ultra", selection: ULTRA_SELECTION });
    expect(href).toBe(`/checkout/plan?${new URLSearchParams(ULTRA)}`);
    vi.stubEnv("PC_FIXTURES", "1");
    nav.search = new URLSearchParams({ level: "igcse", plan: "ultra", step: "review", subject: SUBJECT, answers: ULTRA.answers, variants: ULTRA.variants });
    window.localStorage.setItem("pc_selected_board", "caie");
    const { unmount } = renderUi(<PricingPage />);
    expect(await screen.findByRole("link", { name: "Continue to demo checkout" })).toHaveAttribute("href", href);
    expect(screen.getByText(/Demo only: nothing is charged and no plan is activated\. Predicted Papers prices are samples\./)).toBeInTheDocument();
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
    expect(await screen.findByRole("button", { name: "Place demo order · $215.50" })).toBeDisabled();
    expect(screen.getByText(/no plan is\s+activated/)).toBeInTheDocument();
    const summary = screen.getByRole("complementary", { name: "Order summary" });
    expect(within(summary).getByText("Ultra plan · Mathematics 0580")).toBeInTheDocument();
    // Only what is charged (owner, 17 Dec 2026: "remove all unnecessary details repeated"): no included products and no
    // repeated board, level or terms in the card; the terms are in step 4. Only the Predicted Papers add-on carries a sample price.
    expect(within(summary).queryByText("Included")).toBeNull();
    expect(within(summary).queryByText(/Latest 3 years/)).toBeNull();
    expect(within(summary).queryByText(/CAIE IGCSE ·/)).toBeNull();
    expect(screen.getByText(/One-time payment, access until 30 June 2027, no automatic renewal/)).toBeInTheDocument();
    expect(within(summary).getByText("May June 2027 · Variant 2 · Standard")).toBeInTheDocument();
    expect(within(summary).getAllByText("Sample price")).toHaveLength(1);
    expect(within(summary).getByText(/Demo total/).closest(".otot__total")).toHaveTextContent("Demo totalSample$215.50");
    expect(within(summary).getByText("215 US dollars and 50 cents, sample price")).toBeInTheDocument();
    expect(within(summary).getByRole("link", { name: "Change plan or Predicted Papers" })).toHaveAttribute(
      "href",
      `/pricing?${new URLSearchParams({ board: "caie", level: "igcse", plan: "ultra", step: "review", subject: SUBJECT, answers: ULTRA.answers, variants: ULTRA.variants })}`,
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
    expect(screen.getByRole("button", { name: "Try again · $215.50" })).toBeInTheDocument();
    expect(window.sessionStorage.getItem(DEMO_ORDER_KEY)).toBeNull();

    fireEvent.click(screen.getByRole("radio", { name: /Demo payment succeeds/ }));
    fireEvent.click(screen.getByRole("button", { name: /Place demo order · \$215\.50/ }));
    await act(async () => {
      vi.advanceTimersByTime(DEMO_PROCESSING_MS);
    });
    expect(nav.push).toHaveBeenCalledWith("/checkout/confirmation");
    // The cart is untouched, and nothing is owned, ordered or activated.
    expect(parseCart(window.sessionStorage.getItem(CART_STORAGE_KEY) ?? "")).toHaveLength(1);
    expect(window.sessionStorage.getItem(DEMO_OWNED_KEY)).toBeNull();
    const order = demoOrderStore.read();
    expect(order).toMatchObject({ kind: "plan", ref: planDemoReference(snapshot), plan: { planId: "ultra", total: 21550 } });
    unmount();
    vi.useRealTimers();

    renderUi(<DemoConfirmation />);
    expect(await screen.findByRole("heading", { level: 1, name: "Demo order complete" })).toBeInTheDocument();
    expect(screen.getByText("Demo order · not a real purchase")).toBeInTheDocument();
    expect(screen.getByText(/No payment was taken/).closest("p")).toHaveTextContent("no Student Plan has been activated");
    expect(screen.getByText(planDemoReference(snapshot))).toBeInTheDocument();
    expect(screen.getByText("No plan is activated")).toBeInTheDocument();
    expect(screen.getByText(/isn.t added to your account, My Library or your order history/)).toBeInTheDocument();
    expect(document.querySelector(".otot__total")).toHaveTextContent("Demo totalSample$215.50");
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
