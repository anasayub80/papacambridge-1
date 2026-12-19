import PricingPage from "@/app/pricing/page";
import { AppProviders } from "@/components/providers";
import { formatMoney } from "@/data/commerce";
import { productConfiguration } from "@/data/products";
import { planLevel, studentPlan } from "@/data/student-plans";
import { planCheckoutFromParams } from "@/lib/plan-checkout";
import { planAddonOffer, planPredictedCatalogue } from "@/lib/plan-addons";
import { stepAction } from "@/test/plan-step-helpers";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { startTransition, useEffect, useState, type Context, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/*
 * The owner brief "Fix Real-Time Pricing Updates — Predicted Papers Checkout" (19 Dec 2026,
 * `qa/briefs/predicted-papers-live-pricing-brief.md`): a complete Predicted Papers choice is in the purchase the moment
 * it is made, and the summary's line, the subject's subtotal, the total and the phone bar's total follow at once; Clear
 * choices takes it out at once; each subject keeps its own; nothing is added twice by moving on or coming back.
 *
 * Unlike the other plans tests, the router here really changes the URL, the page's one record of the choices, as
 * Next.js does: `router.replace` starts a transition that waits for the page's new query (a server round trip), and
 * `useSearchParams` gives the new URL once it arrives. With `nav.held`, URLs wait until `arrive()`, to check what the
 * page shows meanwhile. Prices are read from the fixture data (synthetic samples, PC_FIXTURES=1), never written here.
 */

type Url = URLSearchParams | Promise<URLSearchParams>;
const nav = vi.hoisted(() => ({
  /** The URL as it last arrived. */
  search: new URLSearchParams(),
  held: false,
  /** URLs written and not arrived yet, in order. */
  queue: [] as (() => void)[],
  replace: vi.fn<(href: string, options?: unknown) => void>(),
  setUrl: null as ((next: Url) => void) | null,
  Context: null as unknown as Context<Url>,
}));
vi.mock("next/navigation", async () => {
  const React = await import("react");
  nav.Context = React.createContext<Url>(new URLSearchParams());
  return {
    useRouter: () => ({ push: vi.fn(), replace: nav.replace, back: vi.fn(), prefetch: vi.fn() }),
    useParams: () => ({}),
    useSearchParams: () => {
      const url = React.useContext(nav.Context);
      return url instanceof Promise ? React.use(url) : url;
    },
    usePathname: () => "/pricing",
  };
});
nav.replace.mockImplementation((href) => {
  const next = new URLSearchParams(href.split("?")[1] ?? "");
  if (!nav.held) {
    nav.search = next;
    startTransition(() => nav.setUrl!(next));
    return;
  }
  let resolve: (url: URLSearchParams) => void = () => {};
  const arriving = new Promise<URLSearchParams>((done) => {
    resolve = done;
  });
  startTransition(() => nav.setUrl!(arriving));
  nav.queue.push(() => {
    nav.search = next;
    resolve(next);
  });
});
/** The next URL written arrives. */
const arrive = () => act(async () => nav.queue.shift()!());

/** The router's state, as Next.js keeps it: the URL, or a promise of the next one while it is on its way. */
function Router({ initial, children }: { initial: URLSearchParams; children: ReactNode }) {
  const [url, setUrl] = useState<Url>(initial);
  useEffect(() => {
    nav.setUrl = setUrl;
    return () => {
      nav.setUrl = null;
    };
  }, []);
  return <nav.Context value={url}>{children}</nav.Context>;
}

beforeEach(() => {
  nav.replace.mockClear();
  nav.search = new URLSearchParams();
  nav.held = false;
  nav.queue = [];
  vi.stubEnv("PC_FIXTURES", "1");
  return () => vi.unstubAllEnvs();
});

/** The owner's screenshot: CAIE O Level, Plus, Mathematics (Syllabus D) 4024 (Variant 1) and Additional Mathematics 4037 (Variant 2). */
const OWNER = "board=caie&level=o-level&plan=plus&step=add-ons&subject=mathematics-syllabus-d-4024&answers=variants%3Av1&subject2=additional-mathematics-4037&answers2=variants%3Av2";
const MATHS = { name: "Mathematics (Syllabus D) 4024", subject: "mathematics-syllabus-d-4024", key: "variants" } as const;
const ADD_MATHS = { name: "Additional Mathematics 4037", subject: "additional-mathematics-4037", key: "variants2" } as const;
type Subject = typeof MATHS | typeof ADD_MATHS;

const catalogue = () => planPredictedCatalogue("caie", planLevel("caie", "o-level")!);
const slugOf = (subject: Subject) => catalogue().find((product) => product.subjectId === subject.subject)!.slug;
/** A fixture variation's price, in cents, by its options. */
function variationOf(subject: Subject, options: Readonly<Record<string, string>>) {
  const config = productConfiguration(slugOf(subject))!;
  return config.variations.find((variation) => Object.entries(options).every(([group, value]) => variation.options[group] === value))!;
}
const lineOf = (subject: Subject, options: Readonly<Record<string, string>>) => `${slugOf(subject)}~${variationOf(subject, options).id}`;
const priceOf = (subject: Subject, options: Readonly<Record<string, string>>) => variationOf(subject, options).price!.amount;
/** Plus, in cents, as the data prices it. */
const PLAN = () => studentPlan("plus").price.amount! * 100;
const usd = (cents: number) => formatMoney({ amount: cents, currency: "USD" });

function renderPage(search: string) {
  nav.search = new URLSearchParams(search);
  window.localStorage.setItem("pc_selected_board", "caie");
  return render(
    <Router initial={nav.search}>
      <AppProviders>
        <PricingPage />
      </AppProviders>
    </Router>,
  );
}

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** A subject's tab, by its name (the tab also says whether Predicted Papers are added). */
const tabName = (subject: Subject) => new RegExp(`^${escaped(subject.name)}`);
const picker = () => screen.getByRole("group", { name: "Choose your Predicted Papers" });
const card = () => picker().closest<HTMLElement>(".spcw-pred__card")!;
const pick = (subject: Subject, group: "Exam Session" | "Variant" | "Plan", value: RegExp) =>
  fireEvent.click(within(within(picker()).getByRole("group", { name: `${subject.name} Predicted Papers: ${group}` })).getByRole("radio", { name: value }));
const checkedValues = () => within(picker()).queryAllByRole("radio").filter((radio) => (radio as HTMLInputElement).checked).map((radio) => (radio as HTMLInputElement).value);
const summary = () => screen.getByRole("complementary", { name: "Your purchase" });
/** A subject's group in the summary: its own Predicted Papers lines and subtotal. */
const groupOf = (subject: Subject) => [...summary().querySelectorAll<HTMLElement>(".spcw-sgroup")].find((group) => group.querySelector(".spcw-sgroup__name")?.textContent === subject.name)!;
const cartOf = (subject: Subject) => [...groupOf(subject).querySelectorAll(".spcw-cart li")].map((row) => row.textContent);
const subtotalOf = (subject: Subject) => groupOf(subject).querySelector(".spcw-sgroup__sub")!.textContent;
/** The URL's lines for a subject: what is bought. */
const urlLines = (subject: Subject) => (nav.search.get(subject.key) ?? "").split(",").filter(Boolean);

/** Everything the brief lists, from one quote: the subject's line and subtotal, the Predicted Papers total, the total at the top and foot, and the phone bar. */
function expectPurchase(lines: { readonly maths: number | null; readonly addMaths: number | null }) {
  const plans = 2 * PLAN();
  const predicted = (lines.maths ?? 0) + (lines.addMaths ?? 0);
  const total = usd(plans + predicted);
  const sum = summary();
  expect(sum.querySelector(".spcw-sum__base")).toHaveTextContent(`${total} USD · one-time`);
  for (const [subject, amount] of [[MATHS, lines.maths], [ADD_MATHS, lines.addMaths]] as const) {
    expect(subtotalOf(subject), subject.name).toBe(`Subject subtotal${usd(PLAN() + (amount ?? 0))}`);
    expect(groupOf(subject).querySelector(".spcw-sgroup__amount"), subject.name).toHaveTextContent(usd(PLAN() + (amount ?? 0)));
    if (amount === null) expect(cartOf(subject), subject.name).toEqual([]);
    else expect(cartOf(subject).map((row) => row!.endsWith(usd(amount))), subject.name).toEqual([true]);
  }
  const rows = [...sum.querySelectorAll(".spcw-totals > p")].map((row) => row.textContent);
  expect(rows).toContain(`Predicted Papers${predicted ? usd(predicted) : "None"}`);
  expect(sum.querySelector(".spcw-totals__total")).toHaveTextContent(new RegExp(`${escaped(total)}$`));
  expect(document.querySelector(".spcw-bar__total b")).toHaveTextContent(total);
}

describe("Predicted Papers in the purchase the moment they are chosen (owner brief, 19 Dec 2026)", () => {
  it("follows the owner's example: Pro, then Premium, then Clear choices, each at once, with no button and no 'when you continue'", async () => {
    renderPage(OWNER);
    await screen.findByRole("group", { name: "Choose your Predicted Papers" });
    expectPurchase({ maths: null, addMaths: null });
    // Session and variant only: nothing charged, and the line says what is still to choose.
    pick(MATHS, "Exam Session", /^May June 2027/);
    pick(MATHS, "Variant", /^All variants/);
    expect(urlLines(MATHS)).toEqual([]);
    expect(within(picker()).getByText("Choose the plan to add them")).toBeInTheDocument();
    expectPurchase({ maths: null, addMaths: null });
    // Pro: in the purchase at once, with its options and price, no Next subject or Continue needed.
    pick(MATHS, "Plan", /^Standard/);
    const pro = { session: "2027-may-jun", variant: "all", package: "pkg-pro" };
    expect(urlLines(MATHS)).toEqual([lineOf(MATHS, pro)]);
    expectPurchase({ maths: priceOf(MATHS, pro), addMaths: null });
    expect(cartOf(MATHS)[0]).toMatch(/May June 2027 · All variants.* · Standard/);
    expect(within(picker()).getByText("In your purchase")).toBeInTheDocument();
    expect(picker().querySelector(".spcw-prod__price")).toHaveTextContent(usd(priceOf(MATHS, pro)));
    // Premium: replaces Pro at once, never beside it.
    pick(MATHS, "Plan", /^Premium/);
    const premium = { ...pro, package: "pkg-premium" };
    expect(urlLines(MATHS)).toEqual([lineOf(MATHS, premium)]);
    expectPurchase({ maths: priceOf(MATHS, premium), addMaths: null });
    // Clear choices: out of the purchase at once, back to the plans' total; the plans and the other subject unchanged.
    fireEvent.click(within(picker()).getByRole("button", { name: "Clear choices" }));
    expect(urlLines(MATHS)).toEqual([]);
    expect(checkedValues()).toEqual([]);
    expectPurchase({ maths: null, addMaths: null });
    expect(nav.search.get("plan")).toBe("plus");
    expect(nav.search.get("answers")).toBe("variants:v1");
    expect(nav.search.get("answers2")).toBe("variants:v2");
    // No confirmation step and no line about adding later, anywhere on the page.
    expect(screen.queryByRole("button", { name: /Add to purchase|Replace in purchase|Confirm/ })).toBeNull();
    expect(document.body).not.toHaveTextContent(/when you continue/i);
  });

  it("keeps the purchase the same as the options after every click, whatever is chosen, changed or left incomplete", async () => {
    renderPage(OWNER);
    await screen.findByRole("group", { name: "Choose your Predicted Papers" });
    const config = productConfiguration(slugOf(MATHS))!;
    // Every option of every group in turn, twice over: complete, changed, and back.
    const clicks = [...config.groups, ...config.groups].flatMap((group) => group.values.map((value) => ({ group, value })));
    for (const { group, value } of clicks) {
      fireEvent.click(within(picker()).getAllByRole("radio").find((radio) => (radio as HTMLInputElement).value === value.id)!);
      const chosen = Object.fromEntries(config.groups.flatMap((entry) => checkedValues().filter((id) => entry.values.some((option) => option.id === id)).map((id) => [entry.id, id])));
      const complete = config.groups.every((entry) => chosen[entry.id]);
      const where = `${group.id}=${value.id}`;
      expect(urlLines(MATHS), where).toEqual(complete ? [lineOf(MATHS, chosen)] : []);
      expectPurchase({ maths: complete ? priceOf(MATHS, chosen) : null, addMaths: null });
    }
  });

  it("keeps each subject's own choice across its tabs, and totals both once", async () => {
    renderPage(OWNER);
    await screen.findByRole("group", { name: "Choose your Predicted Papers" });
    const maths = { session: "2027-may-jun", variant: "all", package: "pkg-pro" };
    pick(MATHS, "Exam Session", /^May June 2027/);
    pick(MATHS, "Variant", /^All variants/);
    pick(MATHS, "Plan", /^Standard/);
    // The other subject's tab: nothing chosen there, and Mathematics' line stays in the purchase.
    fireEvent.click(screen.getByRole("tab", { name: tabName(ADD_MATHS) }));
    expect(checkedValues()).toEqual([]);
    expectPurchase({ maths: priceOf(MATHS, maths), addMaths: null });
    const addMaths = { session: "2027-oct-nov", variant: "v2", package: "pkg-basic" };
    pick(ADD_MATHS, "Exam Session", /^October November 2027/);
    pick(ADD_MATHS, "Variant", /^Variant 2/);
    pick(ADD_MATHS, "Plan", /^Basic/);
    expect(urlLines(ADD_MATHS)).toEqual([lineOf(ADD_MATHS, addMaths)]);
    expect(urlLines(MATHS)).toEqual([lineOf(MATHS, maths)]);
    expectPurchase({ maths: priceOf(MATHS, maths), addMaths: priceOf(ADD_MATHS, addMaths) });
    // Back to Mathematics: its own options, as it left them.
    fireEvent.click(screen.getByRole("tab", { name: tabName(MATHS) }));
    expect(checkedValues()).toEqual(["2027-may-jun", "all", "pkg-pro"]);
    expect(within(picker()).getByText("In your purchase")).toBeInTheDocument();
  });

  it("Apply to both subjects puts the choice in both at once, each at its own price, and each can then change on its own", async () => {
    renderPage(OWNER);
    await screen.findByRole("group", { name: "Choose your Predicted Papers" });
    const choice = { session: "2027-may-jun", variant: "v1", package: "pkg-premium" };
    pick(MATHS, "Exam Session", /^May June 2027/);
    pick(MATHS, "Variant", /^Variant 1/);
    pick(MATHS, "Plan", /^Premium/);
    fireEvent.click(within(card()).getByRole("button", { name: "Apply these options to both subjects" }));
    expect(within(card()).getByRole("status")).toHaveTextContent(`Applied to ${ADD_MATHS.name} at ${usd(priceOf(ADD_MATHS, choice))}. Added to your purchase.`);
    expect(urlLines(MATHS)).toEqual([lineOf(MATHS, choice)]);
    expect(urlLines(ADD_MATHS)).toEqual([lineOf(ADD_MATHS, choice)]);
    // No discount for several subjects (owner, 19 Dec 2026): each at its own price.
    expectPurchase({ maths: priceOf(MATHS, choice), addMaths: priceOf(ADD_MATHS, choice) });
    // The other tab shows the same options, in the purchase.
    fireEvent.click(screen.getByRole("tab", { name: tabName(ADD_MATHS) }));
    expect(checkedValues()).toEqual(["2027-may-jun", "v1", "pkg-premium"]);
    expect(within(picker()).getByText("In your purchase")).toBeInTheDocument();
    // Changing it there changes that subject's line only.
    pick(ADD_MATHS, "Plan", /^Basic/);
    const basic = { ...choice, package: "pkg-basic" };
    expect(urlLines(ADD_MATHS)).toEqual([lineOf(ADD_MATHS, basic)]);
    expect(urlLines(MATHS)).toEqual([lineOf(MATHS, choice)]);
    expectPurchase({ maths: priceOf(MATHS, choice), addMaths: priceOf(ADD_MATHS, basic) });
  });

  it("removes one subject's Predicted Papers, by Clear choices or by the summary's ×, and keeps the other's", async () => {
    renderPage(OWNER);
    await screen.findByRole("group", { name: "Choose your Predicted Papers" });
    const choice = { session: "2027-may-jun", variant: "v2", package: "pkg-pro" };
    pick(MATHS, "Exam Session", /^May June 2027/);
    pick(MATHS, "Variant", /^Variant 2/);
    pick(MATHS, "Plan", /^Standard/);
    fireEvent.click(within(card()).getByRole("button", { name: "Apply these options to both subjects" }));
    expectPurchase({ maths: priceOf(MATHS, choice), addMaths: priceOf(ADD_MATHS, choice) });
    // Clear choices on Mathematics: its line goes, Additional Mathematics' stays.
    fireEvent.click(within(picker()).getByRole("button", { name: "Clear choices" }));
    expect(urlLines(MATHS)).toEqual([]);
    expect(urlLines(ADD_MATHS)).toEqual([lineOf(ADD_MATHS, choice)]);
    expectPurchase({ maths: null, addMaths: priceOf(ADD_MATHS, choice) });
    // The summary's × on Additional Mathematics' line: gone, and its tab then shows nothing chosen.
    const group = groupOf(ADD_MATHS);
    fireEvent.click(within(group).getByRole("button", { name: `${group.querySelector(".spcw-sgroup__name")!.textContent}` }));
    fireEvent.click(within(group).getByRole("button", { name: /^Remove Predicted Papers/ }));
    expect(urlLines(ADD_MATHS)).toEqual([]);
    expectPurchase({ maths: null, addMaths: null });
    fireEvent.click(screen.getByRole("tab", { name: tabName(ADD_MATHS) }));
    expect(checkedValues()).toEqual([]);
    expect(within(picker()).queryByText("In your purchase")).toBeNull();
  });

  it("moves on, goes back and returns from the review without adding anything twice, and the review and demo checkout total the same", async () => {
    renderPage(OWNER);
    await screen.findByRole("group", { name: "Choose your Predicted Papers" });
    const maths = { session: "2027-may-jun", variant: "all", package: "pkg-pro" };
    const addMaths = { session: "2027-may-jun", variant: "v2", package: "pkg-premium" };
    pick(MATHS, "Exam Session", /^May June 2027/);
    pick(MATHS, "Variant", /^All variants/);
    pick(MATHS, "Plan", /^Standard/);
    // Next subject only opens the next tab: nothing more is written.
    const writes = nav.replace.mock.calls.length;
    fireEvent.click(stepAction("Next subject"));
    expect(nav.replace.mock.calls.length).toBe(writes);
    expect(screen.getByRole("tab", { name: tabName(ADD_MATHS) })).toHaveAttribute("aria-selected", "true");
    pick(ADD_MATHS, "Exam Session", /^May June 2027/);
    pick(ADD_MATHS, "Variant", /^Variant 2/);
    pick(ADD_MATHS, "Plan", /^Premium/);
    const total = usd(2 * PLAN() + priceOf(MATHS, maths) + priceOf(ADD_MATHS, addMaths));
    expectPurchase({ maths: priceOf(MATHS, maths), addMaths: priceOf(ADD_MATHS, addMaths) });
    // Continue to review: one line each, as in the summary.
    fireEvent.click(stepAction("Continue to review"));
    expect(nav.search.get("step")).toBe("review");
    expect(urlLines(MATHS)).toEqual([lineOf(MATHS, maths)]);
    expect(urlLines(ADD_MATHS)).toEqual([lineOf(ADD_MATHS, addMaths)]);
    const payment = await screen.findByRole("complementary", { name: "Payment summary" });
    expect(payment.querySelector(".spcw-totals__total")).toHaveTextContent(new RegExp(`${escaped(total)}$`));
    // The demo checkout the review links to prices the same order to the cent.
    const link = screen.getAllByRole("link", { name: "Continue to demo checkout" })[0]!;
    const result = planCheckoutFromParams(new URLSearchParams(link.getAttribute("href")!.split("?")[1]), planAddonOffer, { multiSubject: true });
    if (!result.ok) throw new Error(result.reason);
    expect(usd(result.snapshot.total)).toBe(total);
    expect(result.snapshot.lines.filter((line) => line.id.startsWith("added-")).map((line) => line.id)).toEqual([`added-${lineOf(MATHS, maths)}`, `added-${lineOf(ADD_MATHS, addMaths)}`]);
    // Back to Predicted Papers: each subject's options as chosen, nothing doubled; on again, still one line each.
    fireEvent.click(within(screen.getByRole("navigation", { name: "Plan steps" })).getByRole("button", { name: /^Predicted Papers/ }));
    await screen.findByRole("group", { name: "Choose your Predicted Papers" });
    // The tab open before the review is open again.
    expect(screen.getByRole("tab", { name: tabName(ADD_MATHS) })).toHaveAttribute("aria-selected", "true");
    expect(checkedValues()).toEqual(["2027-may-jun", "v2", "pkg-premium"]);
    expectPurchase({ maths: priceOf(MATHS, maths), addMaths: priceOf(ADD_MATHS, addMaths) });
    fireEvent.click(screen.getByRole("tab", { name: tabName(MATHS) }));
    expect(checkedValues()).toEqual(["2027-may-jun", "all", "pkg-pro"]);
    fireEvent.click(stepAction("Next subject"));
    expect(checkedValues()).toEqual(["2027-may-jun", "v2", "pkg-premium"]);
    fireEvent.click(stepAction("Continue to review"));
    expect(urlLines(MATHS)).toEqual([lineOf(MATHS, maths)]);
    expect(urlLines(ADD_MATHS)).toEqual([lineOf(ADD_MATHS, addMaths)]);
    // Back to the subjects and on again: the same.
    fireEvent.click(within(screen.getByRole("navigation", { name: "Plan steps" })).getByRole("button", { name: /^Subjects/ }));
    fireEvent.click(stepAction("Continue to Predicted Papers"));
    await screen.findByRole("group", { name: "Choose your Predicted Papers" });
    expectPurchase({ maths: priceOf(MATHS, maths), addMaths: priceOf(ADD_MATHS, addMaths) });
  });

  it("still stops Next subject for a choice only part made, which is never charged, and Clear choices lets the student go on", async () => {
    renderPage(OWNER);
    await screen.findByRole("group", { name: "Choose your Predicted Papers" });
    pick(MATHS, "Exam Session", /^May June 2027/);
    fireEvent.click(stepAction("Next subject"));
    expect(screen.getByRole("tab", { name: tabName(MATHS) })).toHaveAttribute("aria-selected", "true");
    expect(within(picker()).getByText(/to add these Predicted Papers, or clear your choices to continue without them\.$/)).toBeInTheDocument();
    expect(urlLines(MATHS)).toEqual([]);
    expectPurchase({ maths: null, addMaths: null });
    fireEvent.click(within(picker()).getByRole("button", { name: "Clear choices" }));
    fireEvent.click(stepAction("Next subject"));
    expect(screen.getByRole("tab", { name: tabName(ADD_MATHS) })).toHaveAttribute("aria-selected", "true");
  });

  it("shows each choice and its price at once while the URL is on its way, and never loses a quick change", async () => {
    const basic = { session: "2027-may-jun", variant: "v1", package: "pkg-basic" };
    const pro = { ...basic, package: "pkg-pro" };
    const premium = { ...basic, package: "pkg-premium" };
    renderPage(`${OWNER}&variants=${encodeURIComponent(lineOf(MATHS, basic))}`);
    await screen.findByRole("group", { name: "Choose your Predicted Papers" });
    expect(checkedValues()).toEqual(["2027-may-jun", "v1", "pkg-basic"]);
    expectPurchase({ maths: priceOf(MATHS, basic), addMaths: null });
    nav.held = true;
    // Pro, then Premium, before either URL arrives: the options, the summary and the totals show each at once.
    pick(MATHS, "Plan", /^Standard/);
    expect(nav.search.get("variants")).toBe(lineOf(MATHS, basic));
    expect(checkedValues()).toEqual(["2027-may-jun", "v1", "pkg-pro"]);
    expectPurchase({ maths: priceOf(MATHS, pro), addMaths: null });
    pick(MATHS, "Plan", /^Premium/);
    expect(checkedValues()).toEqual(["2027-may-jun", "v1", "pkg-premium"]);
    expectPurchase({ maths: priceOf(MATHS, premium), addMaths: null });
    // Pro's URL arrives first, then Premium's: the page never steps back to Pro.
    await arrive();
    expect(checkedValues()).toEqual(["2027-may-jun", "v1", "pkg-premium"]);
    expectPurchase({ maths: priceOf(MATHS, premium), addMaths: null });
    await arrive();
    expect(urlLines(MATHS)).toEqual([lineOf(MATHS, premium)]);
    expectPurchase({ maths: priceOf(MATHS, premium), addMaths: null });
    // Pro and straight back to Basic before Pro's URL arrives: Basic is what is bought.
    pick(MATHS, "Plan", /^Standard/);
    pick(MATHS, "Plan", /^Basic/);
    expect(checkedValues()).toEqual(["2027-may-jun", "v1", "pkg-basic"]);
    expectPurchase({ maths: priceOf(MATHS, basic), addMaths: null });
    while (nav.queue.length) await arrive();
    expect(urlLines(MATHS)).toEqual([lineOf(MATHS, basic)]);
    expect(checkedValues()).toEqual(["2027-may-jun", "v1", "pkg-basic"]);
    expectPurchase({ maths: priceOf(MATHS, basic), addMaths: null });
    // Clear choices before its URL arrives: out of the summary at once.
    fireEvent.click(within(picker()).getByRole("button", { name: "Clear choices" }));
    expectPurchase({ maths: null, addMaths: null });
    await arrive();
    expect(urlLines(MATHS)).toEqual([]);
    expectPurchase({ maths: null, addMaths: null });
  });
});
