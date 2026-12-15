import { CartContents } from "@/components/cart/cart-page";
import { PRINTED_SAMPLE } from "@/components/cart/cart-scenarios";
import { CheckoutFlow, DEMO_PROCESSING_MS } from "@/components/checkout/checkout-flow";
import { DemoConfirmation } from "@/components/checkout/demo-confirmation";
import { AppProviders } from "@/components/providers";
import { CART_RULES, COMMERCE_CURRENCY, demoEmailError, formatUsd, isDemoEmail, SAMPLE_AMOUNTS, spokenSampleAmount, spokenUsd } from "@/data/commerce";
import { getPackage } from "@/data/pro-sessions";
import { getProduct } from "@/data/products";
import {
  accessText,
  demoOrderReference,
  editHref,
  lineSampleAmount,
  needsReselection,
  proCartLine,
  proLineState,
  reselectReason,
  sampleSubtotal,
  unavailableLine,
} from "@/lib/cart-lines";
import { CART_STORAGE_KEY, mergeItem, parseCart, type PrototypeCartItem } from "@/lib/cart-model";
import { DEMO_ACCOUNT_KEY, DEMO_ORDER_KEY, DEMO_OWNED_KEY, SAMPLE_STUDENT } from "@/lib/demo-state";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: vi.fn(), back: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/checkout",
}));

/** One configured pack line: a variation, its choices and the (sample) price it was added at. */
const PACK: PrototypeCartItem = {
  id: "caie-igcse-mathematics-0580-topical-papers~0580-top-y3-p2-v1",
  kind: "product",
  productId: "caie-igcse-mathematics-0580-topical-papers",
  variationId: "0580-top-y3-p2-v1",
  configVersion: "fixture-2026-12-12",
  selection: { years: ["y3"], paper: ["p2"], variant: ["v1"] },
  summary: [
    { label: "Years", value: "Latest 3 years" },
    { label: "Paper", value: "Paper 2" },
    { label: "Variant", value: "Variant 1" },
  ],
  detail: "Latest 3 years · Paper 2 · Variant 1",
  price: { amount: SAMPLE_AMOUNTS.pack, currency: "USD" },
  title: "Mathematics 0580 Topical Past Papers",
  board: "caie",
  boardCode: "CAIE",
  category: "Topical Past Papers",
  href: "/products/caie-igcse-mathematics-0580-topical-papers",
};
const COURSE: PrototypeCartItem = { id: "course-a", kind: "course", title: "Course A", boardCode: "CAIE", category: "Course" };
const PRO_JUNE_2027 = proCartLine(getPackage("pro-2027-06")!);
const PRO_NOV_2027 = proCartLine(getPackage("pro-2027-11")!);
/** A Pro line saved before Phase 1B.2, when Pro was chosen by length. */
const LEGACY_PRO: PrototypeCartItem = { id: "pro", kind: "pro", title: "PapaCambridge Pro", boardCode: "", category: "Pro access", duration: "3m" };

/** Amounts are sample prices in US dollars (Batch 5): no other currency or the retired XTS code may appear. */
const OTHER_MONEY = /[£€₹¥]|\b(GBP|EUR|PKR|INR|AED|XTS)\b/;

function seed(items: readonly PrototypeCartItem[]) {
  window.sessionStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
}

function renderUi(ui: ReactNode) {
  return render(<AppProviders>{ui}</AppProviders>);
}

let fetchSpy: ReturnType<typeof vi.fn>;
beforeEach(() => {
  nav.push.mockClear();
  fetchSpy = vi.fn(() => Promise.reject(new Error("network disabled in tests")));
  vi.stubGlobal("fetch", fetchSpy);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("cart rules", () => {
  it("keeps one line per digital item, one Pro line, and counts printed copies", () => {
    let [items, change] = mergeItem([], PACK);
    expect(change).toBe("added");
    [items, change] = mergeItem(items, { ...PACK, detail: "Paper 2" });
    expect(change).toBe("updated");
    expect(items).toHaveLength(1);
    expect(items[0]!.detail).toBe("Paper 2");

    [items] = mergeItem(items, PRO_JUNE_2027);
    [items, change] = mergeItem(items, PRO_NOV_2027);
    expect(change).toBe("updated");
    expect(items.filter((item) => item.kind === "pro")).toEqual([expect.objectContaining({ sessionPackage: "pro-2027-11" })]);

    for (let copy = 0; copy < CART_RULES.maxPrintedQuantity + 2; copy++) [items] = mergeItem(items, PRINTED_SAMPLE);
    expect(items.find((item) => item.id === PRINTED_SAMPLE.id)!.quantity).toBe(CART_RULES.maxPrintedQuantity);
    expect(items).toHaveLength(3);
  });

  it("drops stored lines with a bad quantity or an off-site link", () => {
    const good = { ...PRINTED_SAMPLE, quantity: 2 };
    expect(
      parseCart(
        JSON.stringify([good, { ...good, id: "x", quantity: 0 }, { ...good, id: "y", quantity: 1.5 }, { ...PACK, id: "z", href: "//evil.example" }]),
      ),
    ).toEqual([good]);
  });

  it("prices in US dollars, with cents, as samples, and never a Pro line (Batch 5)", () => {
    expect(COMMERCE_CURRENCY).toBe("USD");
    expect([500, 1000, 2000, 2500, 1150].map(formatUsd)).toEqual(["$5.00", "$10.00", "$20.00", "$25.00", "$11.50"]);
    expect(spokenUsd(1000)).toBe("10 US dollars");
    expect(spokenUsd(1150)).toBe("11 US dollars and 50 cents");
    expect(spokenUsd(1)).toBe("1 US cent");
    expect(spokenSampleAmount(2500)).toBe("25 US dollars, sample price");
    expect(SAMPLE_AMOUNTS).toMatchObject({ printedCopy: 1000, course: 2500 });
    expect(Object.keys(SAMPLE_AMOUNTS)).not.toContain("proPerMonth");
    // Tests run in the fixture environment, where a course has its sample amount (D2).
    expect(sampleSubtotal([PACK, COURSE, PRO_JUNE_2027, { ...PRINTED_SAMPLE, quantity: 2 }])).toBe(
      SAMPLE_AMOUNTS.pack + SAMPLE_AMOUNTS.course + 2 * SAMPLE_AMOUNTS.printedCopy,
    );
    expect(lineSampleAmount(PRO_JUNE_2027)).toBeNull();
  });

  it("names the session on an old Pro line, never a length, and offers nothing to change (D1)", () => {
    expect(PRO_JUNE_2027).toMatchObject({ title: "PapaCambridge Pro, June 2027 session", sessionPackage: "pro-2027-06", href: "/pricing#plans" });
    expect(PRO_JUNE_2027).not.toHaveProperty("duration");
    expect(accessText(PRO_JUNE_2027)).toBe("No longer offered · the Student Plans replace exam-session passes");
    expect(editHref(PRO_JUNE_2027)).toBeNull();
  });

  it("keeps every Pro line visible as no longer offered and out of the totals, converting none (D1)", () => {
    for (const pro of [PRO_JUNE_2027, LEGACY_PRO, { ...PRO_JUNE_2027, sessionPackage: "pro-forever" }]) {
      expect(proLineState(pro)).toEqual({ status: "retired" });
      expect(unavailableLine(pro)?.label).toBe("No longer offered");
      expect(needsReselection(pro)).toBe(true);
      expect(lineSampleAmount(pro)).toBeNull();
      expect(sampleSubtotal([PACK, pro])).toBe(SAMPLE_AMOUNTS.pack);
      expect(reselectReason(pro)).toBe(
        "PapaCambridge Pro exam-session passes are no longer offered: the Student Plans replace them. Remove this line to continue. Nothing was chosen for you.",
      );
    }
    expect(proLineState(PACK)).toBeNull();
    expect(unavailableLine(PACK)).toBeNull();
    expect(needsReselection(PACK)).toBe(false);

    // A saved duration line survives storage as it is: never rewritten as a session or a plan.
    const parsed = parseCart(JSON.stringify([PACK, LEGACY_PRO]));
    expect(parsed).toEqual([PACK, LEGACY_PRO]);
    expect(parsed[1]).not.toHaveProperty("sessionPackage");
    // A line saved before Batch 5 in the XTS test currency reads as US dollars, same amount, and is totalled.
    const legacy = parseCart(JSON.stringify([{ ...PACK, price: { amount: SAMPLE_AMOUNTS.pack, currency: "XTS" } }]));
    expect(legacy[0]?.price).toEqual({ amount: SAMPLE_AMOUNTS.pack, currency: "USD" });
    expect(sampleSubtotal(legacy)).toBe(SAMPLE_AMOUNTS.pack);
    expect(lineSampleAmount({ ...PACK, price: { amount: 700, currency: "XTS" } })).toBe(700);
  });

  it("makes a stable, clearly fake order reference", () => {
    const ref = demoOrderReference([PACK, COURSE]);
    expect(ref).toMatch(/^DEMO-[A-Z0-9]{3}-[A-Z0-9]{4}$/);
    expect(demoOrderReference([PACK, COURSE])).toBe(ref);
    expect(demoOrderReference([COURSE])).not.toBe(ref);
  });

  it("accepts example email addresses only", () => {
    for (const email of ["student@example.com", "a.b@example.org", "x@school.test"]) expect(isDemoEmail(email)).toBe(true);
    for (const email of ["someone@gmail.com", "student@example.co", "no-at-sign"]) expect(isDemoEmail(email)).toBe(false);
    expect(demoEmailError("someone@gmail.com")).toMatch(/Please don.t use a real email/);
  });

  it("the printed scenario item is a real catalogue pack", () => {
    expect(getProduct(PRINTED_SAMPLE.href!.replace("/products/", ""))).toBeDefined();
  });
});

describe("cart page", () => {
  it("shows each line's kind, access and sample amount, and a quantity only for printed copies", async () => {
    seed([PACK, PRO_JUNE_2027, { ...PRINTED_SAMPLE, quantity: 2 }]);
    renderUi(<CartContents />);
    const lines = await screen.findAllByRole("listitem");
    const pro = lines.find((line) => line.textContent?.includes("Pro access"))!;
    expect(pro).toHaveTextContent("No longer offered · the Student Plans replace exam-session passes");
    expect(within(pro).getByText("No amount")).toBeInTheDocument();
    expect(within(pro).queryByRole("link", { name: /^(Choose session|Change session|Edit options)$/ })).toBeNull();
    expect(within(pro).getByRole("button", { name: `Remove ${PRO_JUNE_2027.title} from cart` })).toBeInTheDocument();
    expect(pro.textContent).not.toMatch(/\bmonths?\b|duration/i);

    const steppers = screen.getAllByRole("button", { name: /Increase quantity|Decrease quantity|More copies|Fewer copies/i });
    expect(steppers.length).toBe(2);
    expect(document.body.textContent).not.toMatch(OTHER_MONEY);
    expect(document.body.textContent).toMatch(/\$\d+\.\d{2}/);
  });

  it("keeps an old Pro line visible but out of the order, and holds checkout until it is removed (D1)", async () => {
    seed([PACK, LEGACY_PRO]);
    renderUi(<CartContents />);
    const lines = await screen.findAllByRole("listitem");
    const pro = lines.find((line) => line.textContent?.includes("Pro access"))!;
    expect(pro).toHaveTextContent("PapaCambridge Pro exam-session passes are no longer offered: the Student Plans replace them.");
    expect(within(pro).getByText("No amount")).toBeInTheDocument();
    expect(within(pro).getByText("No longer offered")).toBeInTheDocument();
    expect(within(pro).queryByRole("link", { name: /Choose session/ })).toBeNull();
    expect(screen.getByText("1 line that can’t be bought as it is")).toBeInTheDocument();
    const proceed = screen.getByRole("button", { name: "Proceed to checkout" });
    expect(proceed).toBeDisabled();
    expect(proceed).toHaveAccessibleDescription(/can’t be bought as they are\. Update or remove them to continue/);
    expect(lines.some((line) => line.textContent?.includes(PACK.title))).toBe(true);
    expect(JSON.parse(window.sessionStorage.getItem(CART_STORAGE_KEY) ?? "[]")).toEqual([PACK, LEGACY_PRO]);
    window.sessionStorage.clear();
  });

  it("blocks checkout while the demo account already owns an item", async () => {
    seed([PACK]);
    window.sessionStorage.setItem(DEMO_OWNED_KEY, JSON.stringify([PACK.id]));
    renderUi(<CartContents />);
    const summary = await screen.findByRole("complementary", { name: "Order summary" });
    expect(within(summary).getByRole("button", { name: "Proceed to checkout" })).toBeDisabled();
    expect(screen.getByText(/Remove the item the demo account already owns to continue/)).toBeInTheDocument();
  });
});

describe("demo checkout", () => {
  it("shows the empty state when the cart is empty", async () => {
    renderUi(<CheckoutFlow />);
    expect(await screen.findByRole("heading", { level: 1, name: "Checkout" })).toBeInTheDocument();
    expect(screen.getByText("Your cart is empty")).toBeInTheDocument();
  });

  it("asks for sign-in first, collects no payment details and offers the demo account", async () => {
    seed([PACK]);
    const { container } = renderUi(<CheckoutFlow />);
    const place = await screen.findByRole("button", { name: /Place demo order · \$10\.00/ });
    expect(place).toBeDisabled();
    expect(screen.getByText("Payment provider not chosen")).toBeInTheDocument();
    expect(container.querySelector('input[autocomplete^="cc-"], input[name*="card" i], input[id*="card" i]')).toBeNull();
    expect(screen.getByText(/Nothing to deliver/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/sign-in?next=%2Fcheckout");

    fireEvent.click(screen.getByRole("button", { name: "Use the demo account" }));
    expect(await screen.findByRole("button", { name: "Sign out of demo" })).toBeInTheDocument();
    expect(screen.getByLabelText("Email for the receipt")).toHaveValue(SAMPLE_STUDENT.email);
    expect(screen.getByRole("button", { name: /Place demo order/ })).toBeEnabled();
  });

  it("will not place an order with an old Pro line", async () => {
    seed([PACK, PRO_JUNE_2027]);
    window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(SAMPLE_STUDENT));
    renderUi(<CheckoutFlow />);
    const place = await screen.findByRole("button", { name: /Place demo order/ });
    expect(place).toBeDisabled();
    expect(place).toHaveAccessibleDescription("Update or remove the lines in your cart that can’t be bought as they are first.");
    window.sessionStorage.clear();
  });

  it("never states a Pro session's terms at checkout (D1)", async () => {
    seed([PACK, PRO_JUNE_2027]);
    renderUi(<CheckoutFlow />);
    expect(await screen.findByRole("button", { name: /Place demo order/ })).toBeDisabled();
    expect(screen.queryByText(/whenever you buy it/)).toBeNull();
    window.sessionStorage.clear();
  });

  it("asks for a delivery address only when a printed copy is in the cart, and validates it", async () => {
    seed([PRINTED_SAMPLE]);
    window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(SAMPLE_STUDENT));
    renderUi(<CheckoutFlow />);
    fireEvent.click(await screen.findByRole("button", { name: /Place demo order/ }));
    const summary = await screen.findByRole("alert", { name: /Check \d+ fields?/ });
    await waitFor(() => expect(summary).toHaveFocus());
    expect(screen.getByLabelText("Address")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText(/Postal code/)).not.toHaveAttribute("aria-invalid");
  });

  it("fails, keeps the cart, retries, then shows a labelled demo confirmation without any network call", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    seed([PACK, COURSE]);
    window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(SAMPLE_STUDENT));
    renderUi(<CheckoutFlow />);

    fireEvent.click(screen.getByRole("radio", { name: /Demo payment fails/ }));
    fireEvent.click(screen.getByRole("button", { name: /Place demo order/ }));
    expect(screen.getByRole("button", { name: "Processing demo payment…" })).toHaveAttribute("aria-disabled", "true");
    await act(async () => {
      vi.advanceTimersByTime(DEMO_PROCESSING_MS);
    });
    expect(screen.getByText(/didn.t go through/)).toBeInTheDocument();
    expect(parseCart(window.sessionStorage.getItem(CART_STORAGE_KEY) ?? "")).toHaveLength(2);

    fireEvent.click(screen.getByRole("radio", { name: /Demo payment succeeds/ }));
    fireEvent.click(screen.getByRole("button", { name: /Place demo order/ }));
    await act(async () => {
      vi.advanceTimersByTime(DEMO_PROCESSING_MS);
    });
    expect(nav.push).toHaveBeenCalledWith("/checkout/confirmation");
    expect(window.sessionStorage.getItem(CART_STORAGE_KEY)).toBeNull();
    const order = JSON.parse(window.sessionStorage.getItem(DEMO_ORDER_KEY) ?? "null");
    expect(order.ref).toBe(demoOrderReference([PACK, COURSE]));
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("will not take payment while payments are unavailable", async () => {
    seed([PACK]);
    window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(SAMPLE_STUDENT));
    renderUi(<CheckoutFlow />);
    fireEvent.click(await screen.findByRole("radio", { name: /Payment unavailable/ }));
    expect(screen.getByRole("button", { name: /Place demo order/ })).toBeDisabled();
    expect(screen.getAllByRole("alert").some((alert) => /unavailable/i.test(alert.textContent ?? ""))).toBe(true);
  });
});

describe("demo confirmation", () => {
  it("says there is nothing to show without a demo order", async () => {
    renderUi(<DemoConfirmation />);
    expect(await screen.findByText("No demo order to show")).toBeInTheDocument();
  });

  it("labels the order as a demo, with its reference, items and next steps", async () => {
    const ref = demoOrderReference([COURSE]);
    window.sessionStorage.setItem(
      DEMO_ORDER_KEY,
      JSON.stringify({ ref, items: [COURSE], total: sampleSubtotal([COURSE]), date: "2026-12-08" }),
    );
    renderUi(<DemoConfirmation />);
    const heading = await screen.findByRole("heading", { level: 1, name: "Demo order complete" });
    // Placing the order leaves focus on <body>: the page starts from its heading (QA-21).
    await waitFor(() => expect(heading).toHaveFocus());
    expect(screen.getByText("Demo order · not a real purchase")).toBeInTheDocument();
    expect(screen.getByText(ref)).toBeInTheDocument();
    // 1B.10: the learner area exists, but a demo order is never added to My Library or the order history.
    expect(screen.getByRole("link", { name: "Open My Library" })).toHaveAttribute("href", "/learn/library");
    expect(screen.getByRole("link", { name: "Orders and receipts" })).toHaveAttribute("href", "/learn/settings/orders");
    expect(document.body.textContent).toMatch(/A demo order isn.t added to My Library or to your order history, and it has no receipt/);
    expect(document.body.textContent).not.toMatch(/not built yet|later phase/i);
    expect(document.body.textContent).not.toMatch(/thank you for your (order|purchase)|payment (received|complete)|receipt (sent|emailed)/i);
  });
});

describe("checkout source", () => {
  const read = (path: string) => readFileSync(resolve(import.meta.dirname, path), "utf8");

  it("names no payment provider and uses theme tokens only", () => {
    const source = [
      "../components/checkout/checkout-flow.tsx",
      "../components/checkout/demo-confirmation.tsx",
      "../components/cart/cart-page.tsx",
      "../components/cart/cart-line.tsx",
    ]
      .map(read)
      .join("\n");
    expect(source).not.toMatch(/stripe|paypal|razorpay|braintree|adyen|square|klarna|apple pay|google pay|jazzcash|easypaisa/i);
    expect(source).not.toMatch(/\bfetch\(|XMLHttpRequest|sendBeacon/);
    expect(read("../app/(focus)/focus.css")).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });
});
