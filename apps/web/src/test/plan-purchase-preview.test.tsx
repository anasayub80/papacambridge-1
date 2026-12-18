import ConfirmationPage from "@/app/(focus)/checkout/confirmation/page";
import { CheckoutFlow, DEMO_PROCESSING_MS } from "@/components/checkout/checkout-flow";
import { PlanAccessPreview, previewProducts } from "@/components/checkout/plan-access-preview";
import { AppProviders } from "@/components/providers";
import { DEMO_ACCOUNT_KEY, DEMO_ORDER_KEY, DEMO_OWNED_KEY, SAMPLE_STUDENT } from "@/lib/demo-state";
import { planAddonOffer } from "@/lib/plan-addons";
import { planCheckoutFromParams, planCheckoutHref, planDemoReference, planReviewFromSearch, type DemoPlanSnapshot } from "@/lib/plan-checkout";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * The purchase confirmation's access preview (owner brief "Complete End-to-End Purchase Experience",
 * 16 Dec 2026): a demo Student Plan order drawn with My Library's own cards, the plan's benefits, where
 * AI marking would open, and the next steps. A preview only: it grants and stores nothing.
 */

const nav = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/checkout/confirmation",
}));

const SRC = resolve(__dirname, "..");
const PRED = "caie-igcse-mathematics-0580-predicted-papers";
function ultraOrder(): DemoPlanSnapshot {
  const params = new URLSearchParams({
    board: "caie",
    level: "igcse",
    plan: "ultra",
    // A plan covers one subject and includes ALL its papers (owner, 17 Dec 2026: no zone, no paper or tier
    // questions); the one question is which variants. Variant 2 only: Ultra includes the latest 5 years of
    // topicals and 3 of the rest, for Papers 1 to 4 in Variant 2.
    subject: "mathematics-0580",
    answers: "variants:v2",
    // The only paid add-on a plan takes: Predicted Papers, at their full shop price.
    variants: `${PRED}~0580-pred-2027-may-jun-v2-pkg-premium`,
  });
  const result = planCheckoutFromParams(params, planAddonOffer);
  if (!result.ok) throw new Error(result.reason);
  return result.snapshot;
}

beforeEach(() => {
  vi.stubEnv("PC_FIXTURES", "1");
  vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("network disabled in tests"))));
  nav.push.mockClear();
  window.sessionStorage.clear();
  window.localStorage.clear();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("plan purchase access preview", () => {
  it("turns each product line of the order into a library card, never the plan line itself", () => {
    const order = ultraOrder();
    const items = previewProducts(order);
    const included = "Included with your plan";
    // Each included product sold by paper is one card per paper: every paper of the subject (1 to 4), Variant 2.
    const allPapers = (title: string, category: string) => [1, 2, 3, 4].map(() => [title, category, included]);
    expect(items.map((item) => [item.title, item.category, item.terms])).toEqual([
      ...allPapers("Mathematics 0580 Compiled Past Papers", "Compiled Past Papers"),
      ...allPapers("Mathematics 0580 Topical Past Papers", "Topical Past Papers"),
      ...allPapers("Mathematics 0580 Topical Solved Past Papers", "Topical Solved Past Papers"),
      ...allPapers("Mathematics 0580 Yearly Solved Past Papers", "Yearly Solved Past Papers"),
      ["Mathematics 0580 Practice/Mock Papers", "Practice/Mock Papers", included],
      ["Mathematics 0580 Premium Notes/Books", "Premium Notes/Books", included],
      // The paid Predicted Papers variant: never part of a plan (owner, 17 Dec 2026).
      ["Predicted Papers: Mathematics 0580", "Predicted Papers", "Sample terms"],
    ]);
    // No card for the plan line itself.
    expect(items.some((item) => item.id === "ultra" || item.id.startsWith("plan"))).toBe(false);
    // The included compiled papers (Bulk Downloading): every available year, 10 here, of Papers 1 to 4 in the chosen Variant 2.
    for (const [index, paper] of [1, 2, 3, 4].entries()) {
      expect(items[index]!.paperCoverage).toEqual({ papers: [paper], variants: [2], years: { from: 2017, to: 2026 } });
    }
    // Topicals: the latest 5 years.
    expect(items[4]!.paperCoverage).toEqual({ papers: [1], variants: [2], years: { from: 2022, to: 2026 } });
    // The included yearly solved Paper 4, Variant 2: the latest 5 years (Ultra, owner 18 Dec 2026).
    expect(items[15]!.paperCoverage).toEqual({ papers: [4], variants: [2], years: { from: 2022, to: 2026 } });
    // The paid Predicted Papers: the chosen variant, charged at the shop price (never discounted).
    expect(items[18]!.paperCoverage).toEqual({ papers: "all", variants: [2], years: "all" });
    const predicted = order.lines.find((line) => line.kind === "variant")!;
    expect(predicted.included).toBe(false);
    expect(predicted.id).toBe(`added-${PRED}~0580-pred-2027-may-jun-v2-pkg-premium`);
    expect(items.every((item) => item.status === "available" && item.open?.href === `/products/${item.productSlug}`)).toBe(true);
  });

  it("shows the cards, the benefits, AI marking and the next steps, and says plainly that nothing is owned", () => {
    render(<PlanAccessPreview plan={ultraOrder()} />);
    const region = screen.getByRole("region", { name: "How your purchase would appear" });
    expect(region).toHaveTextContent("Preview · nothing is owned");
    expect(region).toHaveTextContent("Ultra · CAIE IGCSE · Mathematics 0580");
    expect(region).toHaveTextContent("One-time payment, access until 30 June 2027, no automatic renewal");
    // The next steps.
    expect(within(region).getByRole("link", { name: "Continue to learning" })).toHaveAttribute("href", "/learn");
    expect(within(region).getByRole("link", { name: "View order" })).toHaveAttribute("href", "/learn/settings/orders#ord-demo");
    expect(within(region).getByRole("link", { name: "My Library" })).toHaveAttribute("href", "/learn/library");
    // My Library's own cards, each tagged as a preview.
    const cards = within(region).getByRole("list", { name: "Products in this order (preview)" });
    expect(within(cards).getAllByRole("listitem")).toHaveLength(19);
    expect(within(cards).getAllByText("Preview · not owned")).toHaveLength(19);
    // Neutral, never the green of a purchase.
    for (const tag of within(cards).getAllByText("Preview · not owned")) expect(tag).not.toHaveClass("tag--green");
    // The plan's benefits.
    const benefits = within(region).getByRole("list", { name: "Ultra benefits (preview)" });
    expect(within(benefits).getByText("Near-Unlimited AI Usage")).toBeInTheDocument();
    expect(within(benefits).getByText("Mark My Answers")).toBeInTheDocument();
    // AI marking: only what the products cover, and the open question about plans said plainly.
    expect(region).toHaveTextContent("This order would include AI marking on these papers");
    expect(within(region).getByRole("link", { name: "May/June 2025 · Paper 4 · Variant 2" })).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/boards\/caie\/igcse\/mathematics-0580\/past-papers\/.+\/answer$/),
    );
    expect(region).toHaveTextContent("Whether a plan on its own opens AI marking is not decided yet");
    // Nothing is written: no owned items, no order.
    expect(window.sessionStorage.getItem(DEMO_OWNED_KEY)).toBeNull();
    expect(window.localStorage.getItem(DEMO_OWNED_KEY)).toBeNull();
    expect(window.sessionStorage.getItem(DEMO_ORDER_KEY)).toBeNull();
  });

  it("says when no product in the order covers an Answer Online paper", () => {
    const order = ultraOrder();
    // Premium Notes/Books only: they cover no paper on Answer Online.
    render(<PlanAccessPreview plan={{ ...order, lines: order.lines.filter((line) => line.kind === "plan" || line.id.includes("notes-and-books")) }} />);
    expect(screen.getByRole("region", { name: "How your purchase would appear" })).toHaveTextContent(
      "No product in this order covers an Answer Online paper, so it would add no AI marking there.",
    );
  });

  it("is a fixture-only preview that writes nothing", () => {
    const source = readFileSync(resolve(SRC, "components/checkout/plan-access-preview.tsx"), "utf8");
    expect(source).not.toMatch(/\.write\(|setItem|demoOwnedStore|demoOrderStore/);
    // Without fixtures there is no AI marking to show.
    const order = ultraOrder();
    vi.stubEnv("PC_FIXTURES", "0");
    render(<PlanAccessPreview plan={order} />);
    expect(screen.queryByRole("heading", { name: "AI marking in Answer Online" })).toBeNull();
  });
});

describe("plan demo checkout: cancelled payment, then the confirmation with its preview", () => {
  it("cancels without placing anything, keeps the plan choice, then confirms and shows the preview", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    window.sessionStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(SAMPLE_STUDENT));
    const snapshot = ultraOrder();
    const { unmount } = render(
      <AppProviders>
        <CheckoutFlow plan={{ snapshot, changeHref: "/pricing", here: "/checkout/plan" }} />
      </AppProviders>,
    );
    fireEvent.click(screen.getByRole("radio", { name: /Demo payment cancelled/ }));
    fireEvent.click(screen.getByRole("button", { name: /Place demo order/ }));
    await act(async () => {
      vi.advanceTimersByTime(DEMO_PROCESSING_MS);
    });
    const alert = screen.getAllByRole("alert").find((element) => /cancelled/.test(element.textContent ?? ""))!;
    expect(alert).toHaveTextContent("The demo payment was cancelled. Nothing was charged and your plan choice is kept.");
    expect(screen.getByRole("button", { name: /^Try again · \$/ })).toBeInTheDocument();
    expect(window.sessionStorage.getItem(DEMO_ORDER_KEY)).toBeNull();
    expect(nav.push).not.toHaveBeenCalled();

    // Retry with success: the confirmation page then shows the order and, below it, the preview.
    fireEvent.click(screen.getByRole("radio", { name: /Demo payment succeeds/ }));
    fireEvent.click(screen.getByRole("button", { name: /Place demo order/ }));
    await act(async () => {
      vi.advanceTimersByTime(DEMO_PROCESSING_MS);
    });
    expect(nav.push).toHaveBeenCalledWith("/checkout/confirmation");
    unmount();
    vi.useRealTimers();

    render(<AppProviders>{ConfirmationPage()}</AppProviders>);
    expect(await screen.findByRole("heading", { level: 1, name: "Demo order complete" })).toBeInTheDocument();
    expect(screen.getByText(planDemoReference(snapshot))).toBeInTheDocument();
    const region = screen.getByRole("region", { name: "How your purchase would appear" });
    expect(within(region).getAllByText("Preview · not owned")).toHaveLength(19);
    // Still nothing owned.
    expect(window.sessionStorage.getItem(DEMO_OWNED_KEY)).toBeNull();
  });

  it("shows no preview without a plan order", async () => {
    render(<AppProviders>{ConfirmationPage()}</AppProviders>);
    expect(await screen.findByText("No demo order to show")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "How your purchase would appear" })).toBeNull();
  });
});

describe("plan demo checkout: Back to plans", () => {
  it("keeps the whole choice, answers and paid Predicted Papers variants included, when going back from the checkout to the review step", () => {
    const selection = {
      subject: "mathematics-0580",
      answers: { variants: ["v1", "v2"] },
      // Derived from the subject and answers: never written into a link.
      included: null,
      added: [`${PRED}~0580-pred-2027-may-jun-v1-pkg-basic`, `${PRED}~0580-pred-2027-may-jun-v3-pkg-premium`],
    };
    const checkout = new URL(planCheckoutHref({ board: "caie", level: "igcse", plan: "ultra", selection }), "http://x");
    // An old link's zone is simply ignored: never carried back.
    checkout.searchParams.set("zone", "1");
    const back = new URL(planReviewFromSearch(checkout.searchParams), "http://x");
    expect(back.pathname).toBe("/pricing");
    expect(back.searchParams.get("step")).toBe("review");
    for (const key of ["board", "level", "plan", "subject", "answers", "variants"]) expect(back.searchParams.get(key), key).toBe(checkout.searchParams.get(key));
    expect(back.searchParams.get("subject")).toBe("mathematics-0580");
    expect(back.searchParams.get("answers")).toBe("variants:v1.v2");
    expect(back.searchParams.has("zone")).toBe(false);
    // Only what was added: what the plan includes is worked out again, never carried in the link.
    expect(back.searchParams.get("variants")).toBe(selection.added.join(","));
    expect(back.searchParams.has("includes")).toBe(false);
    expect(back.searchParams.has("products")).toBe(false);
  });
});

