/**
 * Several subjects in one Student Plan purchase (owner brief "Multi-Subject Student Plans & Unified Checkout",
 * 16 Dec 2026): each subject is its own plan of the chosen tier, in its own tab, and every subject is paid
 * together in one demo checkout. What each plan includes is set up from the subject and the variants chosen
 * for it (owner, 17 Dec 2026: no zone, no paper or tier questions; every paper of the subject is included, and
 * each variant adds the plan's price again). The only paid add-ons are Predicted Papers, at their shop price.
 * Fixture products and sample prices only (PC_FIXTURES=1).
 */
import PricingPage from "@/app/pricing/page";
import { AppProviders } from "@/components/providers";
import { PlanOrderSummary } from "@/components/checkout/plan-order-summary";
import {
  NO_ADDONS,
  PLAN_MAX_SUBJECTS,
  planLevels,
  planOf,
  planQuote,
  purchaseQuote,
  purchaseReady,
  studentPlan,
  subjectParamKey,
  subjectSelectionsFromParams,
  subjectSelectionsToParams,
} from "@/data/student-plans";
import { planAddonOffer } from "@/lib/plan-addons";
import { parsePlanSnapshot, planCheckoutFromParams, planCheckoutHref, planOrderTitle } from "@/lib/plan-checkout";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { stepAction, summaryAction } from "@/test/plan-step-helpers";

const nav = vi.hoisted(() => ({ replace: vi.fn(), search: new URLSearchParams() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: nav.replace, back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => nav.search,
  usePathname: () => "/pricing",
}));

beforeEach(() => {
  nav.replace.mockClear();
  nav.search = new URLSearchParams();
  vi.stubEnv("PC_FIXTURES", "1");
  return () => vi.unstubAllEnvs();
});

function renderPage(search: string) {
  nav.search = new URLSearchParams(search);
  window.localStorage.setItem("pc_selected_board", "caie");
  return render(
    <AppProviders>
      <PricingPage />
    </AppProviders>,
  );
}

/*
 * Synthetic fixture lines for IGCSE Mathematics 0580 and Accounting 0452 (sample prices, never real). Every
 * subject asks one question, which variants (`answers=variants:v1.v2`); their included products are worked out,
 * never in a link.
 */
const MATHS = { subject: "mathematics-0580", answers: "variants:v2" };
const ACCOUNTING = { subject: "accounting-0452", answers: "variants:v1" };
/** Physics with its variants not chosen yet: its plan can't be set up. */
const PHYSICS = { subject: "physics-0625" };
/** A paid Predicted Papers variant for Accounting (May June 2027, Variant 1, Basic): $13.00 in the shop. */
const ACCOUNTING_PRED = "caie-igcse-accounting-0452-predicted-papers~caie-igcse-accounting-0452-pred-2027-may-jun-v1-pkg-basic";
/** A shop product that is not Predicted Papers: it can no longer be added to a plan (owner, 17 Dec 2026). */
const ACCOUNTING_EXTRA = "caie-igcse-accounting-0452-yearly-solved-papers~caie-igcse-accounting-0452-sol-yearly-y3-p1-pkg-basic";

/** Plus for IGCSE, with each subject's own keys (the first bare, then `subject2`, `variants2`…). */
function plusQuery(subjects: readonly Record<string, string>[], extra: Record<string, string> = {}): URLSearchParams {
  const params = new URLSearchParams({ board: "caie", level: "igcse", plan: "plus", ...extra });
  subjects.forEach((entry, index) => {
    for (const [key, value] of Object.entries(entry)) params.set(subjectParamKey(key as "subject", index), value);
  });
  return params;
}

describe("multi-subject Student Plans: the URL and the one combined quote", () => {
  it("reads each subject's own keys, keeps the first subject's bare keys for older links, and writes every subject back", () => {
    // An older link's zone is simply ignored.
    const params = plusQuery([MATHS, { ...ACCOUNTING, variants: ACCOUNTING_PRED }], { zone: "1" });
    const { selections, ignored } = subjectSelectionsFromParams(params);
    expect(ignored).toBe(false);
    expect(selections.map((entry) => entry.subject)).toEqual(["mathematics-0580", "accounting-0452"]);
    expect(selections[1]!.added).toEqual([ACCOUNTING_PRED]);
    // Each subject's own variants; no zone on any subject.
    expect(selections.map((entry) => entry.answers)).toEqual([{ variants: ["v2"] }, { variants: ["v1"] }]);
    expect(selections.every((entry) => !("zone" in entry))).toBe(true);
    // A one-subject link from before is exactly one subject.
    expect(subjectSelectionsFromParams(plusQuery([MATHS])).selections).toHaveLength(1);
    // Written back: each subject's keys at its own place, and the keys of a subject taken out cleared.
    const written = subjectSelectionsToParams([selections[1]!]);
    expect(written.subject).toBe("accounting-0452");
    expect(written.answers).toBe("variants:v1");
    expect(written.variants).toBe(ACCOUNTING_PRED);
    expect(written.subject2).toBeNull();
    expect(written.variants2).toBeNull();
    expect(written.answers2).toBeNull();
    // An older link's zone is cleared when the subjects are written back.
    expect(written.zone).toBeNull();
  });

  it("drops a subject listed twice, or a later entry with no subject, and says so (never two plans for one subject)", () => {
    const twice = subjectSelectionsFromParams(plusQuery([MATHS, MATHS]));
    expect(twice.selections).toHaveLength(1);
    expect(twice.ignored).toBe(true);
    const empty = subjectSelectionsFromParams(plusQuery([MATHS, { variants: ACCOUNTING_PRED }]));
    expect(empty.selections).toHaveLength(1);
    expect(empty.ignored).toBe(true);
    const tooMany = new URLSearchParams({ [subjectParamKey("subject", PLAN_MAX_SUBJECTS)]: "biology-0610" });
    expect(subjectSelectionsFromParams(tooMany).ignored).toBe(true);
  });

  it("prices each subject on its own, then adds them up once: the plan per subject and variant, each subject's Predicted Papers at full price, no invented discount", () => {
    const plus = studentPlan("plus");
    const level = planLevels("caie").find((entry) => entry.id === "igcse")!;
    const quoteFor = (search: URLSearchParams, index: number) => {
      const selection = subjectSelectionsFromParams(search).selections[index]!;
      return planQuote(plus, selection, planAddonOffer("caie", level, plus, selection));
    };
    // Mathematics in Variants 1 and 2: Plus twice. Accounting in Variant 1, with a paid Predicted Papers variant.
    const search = plusQuery([{ ...MATHS, answers: "variants:v1.v2" }, { ...ACCOUNTING, variants: ACCOUNTING_PRED }]);
    const quotes = [quoteFor(search, 0), quoteFor(search, 1)];
    expect(quotes.map((quote) => [quote.planVariants, quote.planPrice.amount])).toEqual([
      [2, 198],
      [1, 99],
    ]);
    const subjectOf = (id: string) => (id.includes("accounting-0452") ? "accounting-0452" : id.includes("mathematics-0580") ? "mathematics-0580" : null);
    const order = purchaseQuote(plus, quotes, subjectOf);
    expect(order.planTotal?.amount).toBe(198 + 99);
    expect(order.hasAddons).toBe(true);
    // Predicted Papers at their full shop price ($13.00): never discounted.
    expect(order.addonTotal?.amount).toBe(13);
    expect(order.savings).toBeNull();
    expect(order.total?.amount).toBe(297 + 13);
    expect(order.total?.amount).toBe((quotes[0]!.total?.amount ?? NaN) + (quotes[1]!.total?.amount ?? NaN));
    expect(purchaseReady(order)).toBe(true);
    // A subject whose variants aren't chosen keeps the whole purchase from checkout.
    const unset = purchaseQuote(plus, [quotes[0]!, planQuote(plus, { ...NO_ADDONS, subject: "biology-0610" }, planAddonOffer("caie", level, plus, { ...NO_ADDONS, subject: "biology-0610" }))], subjectOf);
    expect(purchaseReady(unset)).toBe(false);
    expect(unset.problems).toContain("details-required");
    // Any other shop product is dropped from the quote: it can't be added to a plan.
    const withProduct = { ...quotes[1]!.selection, products: [ACCOUNTING_EXTRA] };
    const dropped = planQuote(plus, withProduct, planAddonOffer("caie", level, plus, withProduct));
    expect(dropped.lines.some((line) => line.id.startsWith("product-"))).toBe(false);
    expect(dropped.total?.amount).toBe(quotes[1]!.total?.amount);
    // Predicted Papers of one subject in the purchase, listed under the other: flagged, never charged to the wrong plan.
    const underMaths = { ...quotes[0]!.selection, added: [ACCOUNTING_PRED] };
    const misplaced = planQuote(plus, underMaths, planAddonOffer("caie", level, plus, underMaths));
    const wrong = purchaseQuote(plus, [misplaced, quotes[1]!], subjectOf);
    expect(wrong.misplaced).toEqual([{ index: 0, lineId: `added-${ACCOUNTING_PRED}` }]);
    expect(wrong.problems).toContain("other-subject");
    expect(purchaseReady(wrong)).toBe(false);
  });
});

describe("multi-subject Student Plans: one demo checkout for every subject", () => {
  it("checks out every subject together: one total, each line tagged with its subject, and the plan line once per subject", () => {
    const result = planCheckoutFromParams(plusQuery([MATHS, { ...ACCOUNTING, variants: ACCOUNTING_PRED }]), planAddonOffer, { multiSubject: true });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const { snapshot } = result;
    expect(snapshot.subjects).toEqual(["Mathematics 0580", "Accounting 0452"]);
    expect(snapshot.subjectName).toBeUndefined();
    const plans = snapshot.lines.filter((line) => line.kind === "plan");
    expect(plans.map((line) => [line.subject, line.amount])).toEqual([
      ["Mathematics 0580", 9900],
      ["Accounting 0452", 9900],
    ]);
    // Line ids stay unique across subjects.
    expect(new Set(snapshot.lines.map((line) => line.id)).size).toBe(snapshot.lines.length);
    expect(snapshot.lines.every((line) => snapshot.subjects!.includes(line.subject!))).toBe(true);
    // The only paid add-on: Accounting's Predicted Papers variant, at its shop price.
    const paid = snapshot.lines.filter((line) => !line.included && line.kind !== "plan");
    expect(paid.map((line) => [line.subject, line.id, line.amount])).toEqual([["Accounting 0452", `added-${ACCOUNTING_PRED}`, 1300]]);
    expect(snapshot.total).toBe(19800 + 1300);
    expect(snapshot.sampleTotal).toBe(true);
    expect(planOrderTitle(snapshot)).toBe("Plus plan for 2 subjects, CAIE IGCSE: Mathematics 0580, Accounting 0452");
    // What the confirmation stores reads back the same.
    expect(parsePlanSnapshot(JSON.parse(JSON.stringify(snapshot)))).toEqual(snapshot);
    // And the link the review sends there carries every subject.
    const href = planCheckoutHref({ board: "caie", level: "igcse", plan: "plus", selection: result.selection, more: result.more });
    const back = new URLSearchParams(href.split("?")[1]);
    expect(back.get("subject2")).toBe("accounting-0452");
    expect(back.get("variants2")).toBe(ACCOUNTING_PRED);
    // With each subject's variants, no zone, and never what the plans include.
    expect([back.get("zone"), back.get("answers"), back.get("answers2")]).toEqual([null, "variants:v2", "variants:v1"]);
    expect([...back.keys()].some((key) => key.startsWith("includes"))).toBe(false);
  });

  it("charges the plan once per chosen variant: Plus with 2 variants is $198, set up for both", () => {
    const result = planCheckoutFromParams(plusQuery([{ ...MATHS, answers: "variants:v1.v2" }]), planAddonOffer, { multiSubject: true });
    if (!result.ok) throw new Error(result.reason);
    const plan = result.snapshot.lines.find((line) => line.kind === "plan")!;
    // Named as the plan's own study resources, never Predicted Papers (owner, 18 Dec 2026).
    expect([plan.amount, plan.detail]).toEqual([19800, "Study resources for Variant 1, Variant 2 · 2 × $99"]);
    expect(result.snapshot.total).toBe(19800);
    // What it includes is set up for both variants, at no charge.
    const included = result.snapshot.lines.filter((line) => line.included);
    expect(included.some((line) => /Variant 1/.test(line.detail ?? ""))).toBe(true);
    expect(included.some((line) => /Variant 2/.test(line.detail ?? ""))).toBe(true);
    expect(included.every((line) => !line.amount)).toBe(true);
  });

  it("refuses a purchase the plans page wouldn't allow: a subject twice, one without its variants, another product, Predicted Papers under the wrong subject", () => {
    const options = { multiSubject: true };
    expect(planCheckoutFromParams(plusQuery([MATHS, MATHS]), planAddonOffer, options)).toMatchObject({
      ok: false,
      reason: "One of your subjects is listed twice or has no subject. Review your subjects.",
    });
    // Physics without its variants: what its plan includes isn't known.
    expect(planCheckoutFromParams(plusQuery([MATHS, PHYSICS]), planAddonOffer, options)).toMatchObject({
      ok: false,
      reason: "Choose the variants and answer the questions for this subject on the Subjects step.",
    });
    // Any shop product other than Predicted Papers.
    expect(planCheckoutFromParams(plusQuery([MATHS, { ...ACCOUNTING, products: ACCOUNTING_EXTRA }]), planAddonOffer, options)).toMatchObject({
      ok: false,
      reason: "Only Predicted Papers can be added to a Student Plan. Review your add-ons.",
    });
    const wrong = plusQuery([{ ...MATHS, variants: ACCOUNTING_PRED }, ACCOUNTING]);
    expect(planCheckoutFromParams(wrong, planAddonOffer, options)).toMatchObject({
      ok: false,
      reason: "A product for one of your subjects is listed under another subject. Remove it, then add it in its own subject’s tab.",
    });
    // Without the plans page's option (a Parent / Guardian purchase), one subject at a time.
    expect(planCheckoutFromParams(plusQuery([MATHS, ACCOUNTING]), planAddonOffer)).toMatchObject({ ok: false, reason: "This checkout takes one subject at a time." });
    // One subject still checks out as before, and an older link's zone changes nothing.
    const one = planCheckoutFromParams(plusQuery([MATHS]), planAddonOffer, options);
    expect(one.ok && one.snapshot.subjectName).toBe("Mathematics 0580");
    expect(one.ok && one.snapshot.subjects).toBeUndefined();
    const withZone = planCheckoutFromParams(plusQuery([MATHS], { zone: "1" }), planAddonOffer, options);
    expect(withZone.ok && one.ok && withZone.snapshot.lines).toEqual(one.ok && one.snapshot.lines);
  });

  it("groups the order summary by subject, each with its subtotal", () => {
    const result = planCheckoutFromParams(plusQuery([MATHS, { ...ACCOUNTING, variants: ACCOUNTING_PRED }]), planAddonOffer, { multiSubject: true });
    if (!result.ok) throw new Error(result.reason);
    render(<PlanOrderSummary plan={result.snapshot} />);
    const maths = screen.getByRole("region", { name: "Mathematics 0580" });
    const accounting = screen.getByRole("region", { name: "Accounting 0452" });
    expect(maths).toHaveTextContent("Subject subtotal$99.00");
    // Under its own subject's heading a line doesn't repeat the subject, and nothing included is listed (owner, 17 Dec 2026).
    expect(within(accounting).getByText("Predicted Papers")).toBeInTheDocument();
    expect(within(accounting).getByText("Plus plan")).toBeInTheDocument();
    expect(accounting).not.toHaveTextContent("Included");
    expect(accounting).toHaveTextContent("Subject subtotal$112.00");
    expect(within(maths).queryByText(/Accounting 0452/)).toBeNull();
  });
});

describe("multi-subject Student Plans: step 2's subject tabs and combined summary", () => {
  const twoSubjects = () => `step=add-ons&${plusQuery([MATHS, ACCOUNTING]).toString()}`;

  it("shows a tab per subject named only by its subject once ready, and one summary for the purchase with one total", async () => {
    renderPage(twoSubjects());
    const list = await screen.findByRole("tablist", { name: "Your subjects" });
    const tabs = within(list).getAllByRole("tab");
    // No "Ready for checkout" (owner, 17 Dec 2026): a ready subject's tab is just its name.
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Mathematics 0580", "Accounting 0452"]);
    expect(document.body.textContent).not.toMatch(/Ready for checkout/);
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveAttribute("aria-labelledby", tabs[0]!.id);
    const summary = screen.getByRole("complementary", { name: "Your purchase" });
    expect(summary).toHaveTextContent("2 subjects");
    expect(summary).toHaveTextContent("Student Plans (2 × $99)$198.00");
    expect(within(summary).getByRole("region", { name: "Mathematics 0580" })).toBeInTheDocument();
    expect(within(summary).getByRole("region", { name: "Accounting 0452" })).toBeInTheDocument();
    // Each group's meta is its plan, never "Ready for checkout"; no Predicted Papers chosen yet.
    expect(within(summary).getByRole("region", { name: "Mathematics 0580" })).toHaveTextContent("Plus plan");
    expect(summary).not.toHaveTextContent(/Ready for checkout|Details needed/);
    expect(summary).toHaveTextContent("No Predicted Papers added yet.");
  });

  it("opens one subject's group in the summary at a time (owner, 17 Dec 2026)", async () => {
    renderPage(`step=add-ons&${plusQuery([MATHS, ACCOUNTING, { subject: "biology-0610", answers: "variants:v1" }]).toString()}`);
    const list = await screen.findByRole("tablist", { name: "Your subjects" });
    const summary = screen.getByRole("complementary", { name: "Your purchase" });
    const group = (name: string) => within(within(summary).getByRole("region", { name })).getByRole("button", { name });
    const expanded = () => ["Mathematics 0580", "Accounting 0452", "Biology 0610"].filter((name) => group(name).getAttribute("aria-expanded") === "true");
    // The subject being set up is the open one.
    expect(expanded()).toEqual(["Mathematics 0580"]);
    // Opening another closes it.
    fireEvent.click(group("Accounting 0452"));
    expect(expanded()).toEqual(["Accounting 0452"]);
    fireEvent.click(group("Biology 0610"));
    expect(expanded()).toEqual(["Biology 0610"]);
    // Closing the open one leaves all closed.
    fireEvent.click(group("Biology 0610"));
    expect(expanded()).toEqual([]);
    // Another tab opens its own group, and only that one.
    fireEvent.click(within(list).getByRole("tab", { name: /Accounting 0452/ }));
    expect(expanded()).toEqual(["Accounting 0452"]);
  });

  it("switches subjects without losing anything, by click or arrow keys, and each subject's Predicted Papers are its own", async () => {
    renderPage(twoSubjects());
    const list = await screen.findByRole("tablist", { name: "Your subjects" });
    fireEvent.keyDown(within(list).getByRole("tab", { name: /Mathematics 0580/ }), { key: "ArrowRight" });
    const accounting = within(list).getByRole("tab", { name: /Accounting 0452/ });
    expect(accounting).toHaveAttribute("aria-selected", "true");
    expect(document.activeElement).toBe(accounting);
    // Step 3 is only Predicted Papers, for the open subject, open at once (no fold).
    const panel = screen.getByRole("tabpanel");
    expect(within(panel).getByRole("heading", { name: "Predicted Papers" })).toBeInTheDocument();
    expect(within(panel).getByText("Up to 99% accurate predictions for Accounting 0452.")).toBeInTheDocument();
    expect(within(panel).queryByRole("button", { name: "Predicted Papers" })).toBeNull();
    expect(within(panel).getByRole("group", { name: "Choose your Predicted Papers" })).toBeInTheDocument();
    expect(within(panel).queryByText(/Mathematics 0580/)).toBeNull();
    // No product cards and no "Included in your plan" card here.
    expect(within(panel).queryByRole("heading", { name: /includes for|Included in your plan/ })).toBeNull();
    expect(nav.replace).not.toHaveBeenCalled();
    fireEvent.click(within(list).getByRole("tab", { name: /Mathematics 0580/ }));
    expect(within(screen.getByRole("tabpanel")).getByText("Up to 99% accurate predictions for Mathematics 0580.")).toBeInTheDocument();
    expect(within(screen.getByRole("tabpanel")).queryByText(/Accounting 0452/)).toBeNull();
  });

  it("adds a subject only once chosen, never one already in the purchase, as its own plan with nothing copied", async () => {
    renderPage(`step=subjects&${plusQuery([MATHS]).toString()}`);
    expect(await screen.findByRole("heading", { level: 2, name: "Choose your subjects" })).toBeInTheDocument();
    // Already in the purchase: ticked, never offered twice.
    expect(screen.getByRole("checkbox", { name: "Mathematics 0580" })).toBeChecked();
    expect(screen.getAllByRole("checkbox", { name: "Mathematics 0580" })).toHaveLength(1);
    fireEvent.click(screen.getByRole("checkbox", { name: "Accounting 0452" }));
    const written = new URLSearchParams(nav.replace.mock.lastCall![0].split("?")[1]);
    expect(written.get("step")).toBe("subjects");
    expect(written.get("subject")).toBe("mathematics-0580");
    expect(written.get("answers")).toBe(MATHS.answers);
    expect(written.get("subject2")).toBe("accounting-0452");
    expect(written.get("variants2")).toBeNull();
    expect(written.get("answers2")).toBeNull();
  });

  it("removes a subject with answers at once, no confirmation, by its remove button or by unticking it, and keeps every other subject as it is (owner, 17 Dec 2026)", async () => {
    renderPage(twoSubjects().replace("step=add-ons", "step=subjects"));
    const chosen = await screen.findByRole("list", { name: "Selected subjects" });
    fireEvent.click(within(chosen).getByRole("button", { name: "Remove Mathematics 0580" }));
    expect(screen.queryByRole("group", { name: /^Remove / })).toBeNull();
    expect(screen.queryByRole("button", { name: "Keep it" })).toBeNull();
    const written = new URLSearchParams(nav.replace.mock.lastCall![0].split("?")[1]);
    expect(written.get("subject")).toBe("accounting-0452");
    // Mathematics's answer goes with it; Accounting's own answer moves to the first place.
    expect(written.get("answers")).toBe(ACCOUNTING.answers);
    expect(written.get("answers2")).toBeNull();
    expect(written.get("subject2")).toBeNull();
    expect(written.get("step")).toBe("subjects");
  });

  it("removes a subject with answers by unticking it, with no confirmation", async () => {
    renderPage(twoSubjects().replace("step=add-ons", "step=subjects"));
    fireEvent.click(await screen.findByRole("checkbox", { name: "Mathematics 0580" }));
    expect(screen.queryByRole("button", { name: "Keep it" })).toBeNull();
    const written = new URLSearchParams(nav.replace.mock.lastCall![0].split("?")[1]);
    expect(written.get("subject")).toBe("accounting-0452");
    expect(written.get("subject2")).toBeNull();
  });

  it("removes a subject with nothing chosen yet straight away", async () => {
    renderPage(`step=subjects&${plusQuery([MATHS, { subject: "biology-0610" }]).toString()}`);
    const chosen = await screen.findByRole("list", { name: "Selected subjects" });
    fireEvent.click(within(chosen).getByRole("button", { name: "Remove Biology 0610" }));
    const written = new URLSearchParams(nav.replace.mock.lastCall![0].split("?")[1]);
    expect(written.get("subject")).toBe("mathematics-0580");
    expect(written.get("subject2")).toBeNull();
  });

  it("chooses subjects in a step of their own: searchable, priced at once in the one billing card, then on to their tabs (owner brief, 17 Dec 2026)", async () => {
    renderPage(`step=subjects&${plusQuery([]).toString()}`);
    expect(await screen.findByRole("heading", { level: 2, name: "Choose your subjects" })).toBeInTheDocument();
    expect(
      screen.getByText(
        "Select your subjects, then choose a Student Plan and your paper variants for each one. What each plan includes is set up for you; you can add Predicted Papers in the next step.",
      ),
    ).toBeInTheDocument();
    // "Your subjects" first, then the subject list below it, so what is chosen shows without scrolling (owner, 18 Dec 2026).
    const list = screen.getByRole("heading", { level: 3, name: "CAIE IGCSE subjects" });
    const yours = screen.getByRole("heading", { level: 3, name: "Your subjects" });
    expect(yours.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const facts = document.querySelector(".spcw-facts")!;
    expect(facts).toHaveTextContent(/^Exam boardCAIEQualificationIGCSE$/);
    // No product, variant or add-on on this page.
    expect(screen.queryByRole("region", { name: "Predicted Paper variants" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Compiled Past Papers" })).toBeNull();
    // None chosen: nothing to pay, never "$0.00".
    const empty = screen.getByRole("complementary", { name: "Your purchase" });
    expect(empty).toHaveTextContent("No subjects selected yet");
    expect(empty.querySelector(".spcw-sum__amount")).toHaveTextContent(/^None yet$/);
    expect(empty.querySelector(".spcw-totals__total")).toHaveTextContent(/^TotalNone yet$/);
    expect(document.body.textContent).not.toMatch(/\$0\.00/);
    // Search by name or syllabus code.
    const search = screen.getByRole("searchbox", { name: "Search subjects" });
    // The real catalogue (18 Dec 2026): every CAIE IGCSE subject, same-name ones told apart by code.
    fireEvent.change(search, { target: { value: "062" } });
    expect(screen.getAllByRole("checkbox").map((box) => box.closest("label")!.textContent)).toEqual([
      "Chemistry 0620",
      "First Language English (UK) 0627",
      "Mathematics (UK) 0626",
      "Physics 0625",
    ]);
    fireEvent.change(search, { target: { value: "accounting" } });
    expect(screen.getAllByRole("checkbox").map((box) => box.closest("label")!.textContent)).toEqual(["Accounting 0452", "Accounting 0985"]);
    fireEvent.change(search, { target: { value: "zzz" } });
    expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
    expect(screen.getByText("No CAIE IGCSE subject matches “zzz”.")).toBeInTheDocument();
    // Continue without a subject says so, at the search.
    fireEvent.click(stepAction("Continue to Predicted Papers"));
    expect(nav.replace).not.toHaveBeenCalled();
    expect(screen.getByText("Choose at least one subject to continue.")).toBeInTheDocument();
  });

  it("prices every subject chosen as its own plan, and goes on to the add-ons with a tab for each and Edit subjects back", async () => {
    // Additional Mathematics in two variants: its Plus plan is charged twice.
    const three = plusQuery([MATHS, ACCOUNTING, { subject: "additional-mathematics-0606", answers: "variants:v1.v3" }]);
    const { unmount } = renderPage(`step=subjects&${three.toString()}`);
    await screen.findByRole("list", { name: "Selected subjects" });
    const summary = screen.getByRole("complementary", { name: "Your purchase" });
    // A plain bill: the total at the top, each subject with its plan and price, then the total.
    expect(summary.querySelector(".spcw-sum__base")).toHaveTextContent(/^\$396\.00 USD · one-time$/);
    expect([...summary.querySelectorAll(".spcw-bill")].map((row) => row.textContent)).toEqual([
      "Mathematics 0580Plus — $99.00",
      "Accounting 0452Plus — $99.00",
      "Additional Mathematics 0606Plus · 2 variants × $99 — $198.00",
    ]);
    expect(summary.querySelector(".spcw-totals__total")).toHaveTextContent(/^Total\$396\.00$/);
    const steps = screen.getByRole("navigation", { name: "Plan steps" });
    expect(within(steps).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["Student Plan (done)", "2Subjects", "3Predicted Papers", "4Review & checkout"]);
    fireEvent.click(stepAction("Continue to Predicted Papers"));
    expect(nav.replace).toHaveBeenLastCalledWith(`/pricing?step=add-ons&${three.toString()}`, { scroll: false });
    // The same action at the foot of the summary does the same (owner brief "Checkout Flow & Predicted Papers", 18 Dec 2026).
    // The page shows a written URL at once; this test's URL never changes, so the step is drawn again: find the summary again.
    nav.replace.mockClear();
    fireEvent.click(summaryAction("Continue to Predicted Papers", screen.getByRole("complementary", { name: "Your purchase" })));
    expect(nav.replace).toHaveBeenLastCalledWith(`/pricing?step=add-ons&${three.toString()}`, { scroll: false });
    unmount();
    nav.replace.mockClear();
    renderPage(`step=add-ons&${three.toString()}`);
    const list = await screen.findByRole("tablist", { name: "Your subjects" });
    expect(within(list).getAllByRole("tab").map((tab) => tab.textContent!.split(",")[0])).toEqual(["Mathematics 0580", "Accounting 0452", "Additional Mathematics 0606"]);
    // No subject menu, Add subject or Remove subject here: only Edit subjects, back to the subjects step.
    expect(screen.queryByRole("combobox", { name: /subject/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /Add subject|Remove subject/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Edit subjects" }));
    expect(nav.replace).toHaveBeenLastCalledWith(`/pricing?step=subjects&${three.toString()}`, { scroll: false });
  });

  it("won't open the add-ons or the review while a subject's variants are missing: the subjects step says which and moves there", async () => {
    // A link straight to the add-ons or the review while Physics's variants are missing shows that step only to see it
    // (owner, 18 Dec 2026: any step, any time): what to finish first and a way there, none of its choices.
    for (const [step, heading] of [["add-ons", "Add Predicted Papers for your subjects and aim for an A*"], ["review", "Review your order"]] as const) {
      const { unmount, container } = renderPage(`step=${step}&${plusQuery([MATHS, PHYSICS]).toString()}`);
      expect(await within(container).findByText("Finish your subjects first"), step).toBeInTheDocument();
      expect(screen.getByRole("heading", { level: 2, name: heading }), step).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /^Continue/ }), step).toBeNull();
      expect(screen.queryByRole("link", { name: /checkout/i }), step).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Go to Subjects" }));
      expect(nav.replace, step).toHaveBeenLastCalledWith(`/pricing?step=subjects&${plusQuery([MATHS, PHYSICS]).toString()}`, { scroll: false });
      unmount();
      nav.replace.mockClear();
    }
    renderPage(`step=subjects&${plusQuery([MATHS, PHYSICS]).toString()}`);
    await screen.findByRole("list", { name: "Selected subjects" });
    expect(stepAction("Continue to Predicted Papers")).toHaveAttribute("aria-disabled", "true");
    // The summary's copy of the action waits too, and pressing it does what the step's own does.
    const side = summaryAction("Continue to Predicted Papers", screen.getByRole("complementary", { name: "Your purchase" }));
    expect(side).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(side);
    expect(nav.replace).not.toHaveBeenCalled();
    await waitFor(() => expect(document.activeElement?.id).toBe("plan-q-physics-0625-variants"));
    (document.activeElement as HTMLElement).blur();
    fireEvent.click(stepAction("Continue to Predicted Papers"));
    expect(nav.replace).not.toHaveBeenCalled();
    // Focus moves to Physics's one question, which variants, and it says so; nothing is chosen for the student.
    await waitFor(() => expect(document.activeElement?.id).toBe("plan-q-physics-0625-variants"));
    // Each question is named with its subject (hidden visually), as several subjects ask it.
    const variants = screen.getByRole("group", { name: /Select variants for your included study resources\.\s*\(Physics 0625\)/ });
    expect(variants).toHaveTextContent("Choose at least one.");
    expect(within(variants).getAllByRole("checkbox").some((box) => (box as HTMLInputElement).checked)).toBe(false);
    // No tier, paper or practical question.
    expect(screen.queryByRole("group", { name: /tier|practical|Which papers/i })).toBeNull();
  });

  it("asks only which variants, as checkboxes under one line on what they are for, never a zone, paper or tier, and writes them to the subject's answers", async () => {
    // An older link's zone changes nothing.
    const { unmount } = renderPage(`step=subjects&${plusQuery([MATHS, { subject: "accounting-0452" }], { zone: "1" }).toString()}`);
    await screen.findByRole("list", { name: "Selected subjects" });
    expect(screen.queryByRole("heading", { name: /administrative zone/i })).toBeNull();
    expect(screen.queryByRole("combobox", { name: /zone/i })).toBeNull();
    const question = screen.getByRole("group", { name: /Select variants for your included study resources\.\s*\(Accounting 0452\)/ });
    expect(within(question).getAllByRole("checkbox").map((box) => box.closest("label")!.textContent)).toEqual(["Variant 1", "Variant 2", "Variant 3"]);
    expect(within(question).queryAllByRole("radio")).toHaveLength(0);
    // The question, one line on what the variants are for (the plan's own study resources, each at its price, never
    // Predicted Papers: owner, 18 Dec 2026), and its options.
    expect(question).toHaveTextContent(/^Select variants for your included study resources\.\s*\(Accounting 0452\)\s*For the study resources Plus includes: each variant adds Plus's price, \$99\. Predicted Papers are optional add-ons, chosen separately\.\s*Variant 1\s*Variant 2\s*Variant 3$/);
    expect(question).toHaveAccessibleDescription(/^For the study resources Plus includes/);
    fireEvent.click(within(question).getByRole("checkbox", { name: "Variant 1" }));
    let written = new URLSearchParams(nav.replace.mock.lastCall![0].split("?")[1]);
    expect(written.get("answers2")).toBe("variants:v1");
    expect(written.get("answers")).toBe(MATHS.answers);
    // With Variant 1 chosen, ticking Variant 2 as well chooses both.
    unmount();
    renderPage(`step=subjects&${plusQuery([MATHS, ACCOUNTING]).toString()}`);
    const again = await screen.findByRole("group", { name: /Select variants for your included study resources\.\s*\(Accounting 0452\)/ });
    expect(within(again).getByRole("checkbox", { name: "Variant 1" })).toBeChecked();
    fireEvent.click(within(again).getByRole("checkbox", { name: "Variant 2" }));
    written = new URLSearchParams(nav.replace.mock.lastCall![0].split("?")[1]);
    expect(written.get("answers2")).toBe("variants:v1.v2");
  });

  it("reviews every subject with its subtotal, then one payment summary and one checkout link for all of them", async () => {
    renderPage(`step=review&${plusQuery([MATHS, { ...ACCOUNTING, variants: ACCOUNTING_PRED }]).toString()}`);
    expect(await screen.findByRole("heading", { level: 2, name: "Review your order" })).toBeInTheDocument();
    expect(screen.getByText("2: Mathematics 0580, Accounting 0452")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Mathematics 0580" })).toHaveTextContent("Subject subtotal$99.00");
    expect(screen.getByRole("region", { name: "Accounting 0452" })).toHaveTextContent("Predicted Papers: Accounting 0452");
    const pay = screen.getByRole("complementary", { name: "Payment summary" });
    expect(pay).toHaveTextContent("Student Plans (2 × $99)$198.00");
    const link = within(pay).getByRole("link", { name: "Continue to demo checkout" });
    const href = new URLSearchParams(link.getAttribute("href")!.split("?")[1]);
    expect([href.get("subject"), href.get("subject2")]).toEqual(["mathematics-0580", "accounting-0452"]);
    expect(href.get("variants2")).toBe(ACCOUNTING_PRED);
    expect(href.get("products2")).toBeNull();
    // Edit subjects goes back to the subjects step, everything kept.
    fireEvent.click(screen.getByRole("button", { name: "Edit subjects" }));
    const written = new URLSearchParams(nav.replace.mock.lastCall![0].split("?")[1]);
    expect(written.get("step")).toBe("subjects");
    expect([written.get("subject"), written.get("subject2")]).toEqual(["mathematics-0580", "accounting-0452"]);
    expect(written.get("variants2")).toBe(ACCOUNTING_PRED);
  });
});

/*
 * Each subject its own plan (owner brief "Simplify the Subject Selection Page and Purchase Summary", 17 Dec 2026):
 * the student picks Go, Plus, Pro or Ultra per subject on the subjects step, whose billing card is a plain bill
 * with the real total on top; the add-ons, the review and the one checkout follow each subject's plan.
 */
describe("Student Plans: each subject on its own plan", () => {
  const igcse = () => planLevels("caie").find((entry) => entry.id === "igcse")!;
  /** Accounting on Go: what Go includes is set up from the subject and its variants, as for any plan. */
  const accountingOnGo = () => ({ ...ACCOUNTING, tier: "go" });

  it("reads and writes a subject's own plan, and prices each subject at its own plan's price", () => {
    const { selections } = subjectSelectionsFromParams(plusQuery([MATHS, { ...ACCOUNTING, tier: "pro" }]));
    expect(selections.map((entry) => entry.plan ?? null)).toEqual([null, "pro"]);
    const written = subjectSelectionsToParams(selections);
    expect(written.tier).toBeNull();
    expect(written.tier2).toBe("pro");
    // A plan a link names that doesn't exist is no plan of its own: the subject is on the purchase's plan.
    expect(subjectSelectionsFromParams(plusQuery([{ ...MATHS, tier: "gold" }])).selections[0]!.plan).toBeNull();
    const plus = studentPlan("plus");
    expect(planOf(selections[0]!, plus)).toBe(plus);
    expect(planOf(selections[1]!, plus)).toBe(studentPlan("pro"));
    const quotes = selections.map((entry) => {
      const own = planOf(entry, plus);
      return planQuote(own, entry, planAddonOffer("caie", igcse(), own, entry));
    });
    const order = purchaseQuote(plus, quotes, () => null);
    expect(order.planTotal?.amount).toBe(99 + 149);
    expect(order.total?.amount).toBe((quotes[0]!.total?.amount ?? NaN) + (quotes[1]!.total?.amount ?? NaN));
  });

  it("gives each chosen subject a Go, Plus, Pro or Ultra choice; another plan is written for that subject only", async () => {
    renderPage(`step=subjects&${plusQuery([MATHS, ACCOUNTING]).toString()}`);
    const chosen = await screen.findByRole("list", { name: "Selected subjects" });
    const accounting = within(chosen).getByRole("radiogroup", { name: "Student Plan for Accounting 0452" });
    expect(within(accounting).getAllByRole("radio").map((radio) => radio.closest("label")!.textContent)).toEqual(["Go $19", "Plus $99", "Pro $149", "Ultra $199"]);
    expect(within(accounting).getByRole("radio", { name: /^Plus/ })).toBeChecked();
    fireEvent.click(within(accounting).getByRole("radio", { name: /^Pro/ }));
    let written = new URLSearchParams(nav.replace.mock.lastCall![0].split("?")[1]);
    expect(written.get("tier2")).toBe("pro");
    expect(written.get("tier")).toBeNull();
    expect(written.get("plan")).toBe("plus");
    expect(written.get("subject")).toBe("mathematics-0580");
    expect(written.get("step")).toBe("subjects");
    // Back to the purchase's own plan: no plan of its own is stored.
    nav.replace.mockClear();
    fireEvent.click(within(within(chosen).getByRole("radiogroup", { name: "Student Plan for Mathematics 0580" })).getByRole("radio", { name: /^Plus/ }));
    fireEvent.click(within(accounting).getByRole("radio", { name: /^Plus/ }));
    written = new URLSearchParams(nav.replace.mock.lastCall?.[0].split("?")[1] ?? "");
    expect(written.get("tier2")).toBeNull();
  });

  it("bills subjects on different plans plainly: the real total on top, each subject with its plan and price, nothing to set up", async () => {
    renderPage(`step=subjects&${plusQuery([MATHS, { ...ACCOUNTING, tier: "pro" }]).toString()}`);
    await screen.findByRole("list", { name: "Selected subjects" });
    expect(screen.getByRole("radiogroup", { name: "Student Plan for Accounting 0452" })).toHaveTextContent("Pro");
    expect(within(screen.getByRole("radiogroup", { name: "Student Plan for Accounting 0452" })).getByRole("radio", { name: /^Pro/ })).toBeChecked();
    const bill = screen.getByRole("complementary", { name: "Your purchase" });
    expect(bill.querySelector(".spcw-sum__eyebrow")).toHaveTextContent("Your purchase");
    expect(bill).toHaveTextContent("CAIE · IGCSE");
    expect(bill).toHaveTextContent("2 subjects");
    expect(bill.querySelector(".spcw-sum__base")).toHaveTextContent(/^\$248\.00 USD · one-time$/);
    expect([...bill.querySelectorAll(".spcw-bill")].map((row) => row.textContent)).toEqual(["Mathematics 0580Plus — $99.00", "Accounting 0452Pro — $149.00"]);
    expect(bill.querySelector(".spcw-totals__total")).toHaveTextContent(/^Total\$248\.00$/);
    // A bill, not a set-up: no status, Set up, Edit, included products, add-ons or notes. Its one button is the step's
    // own action at its foot (owner brief "Checkout Flow & Predicted Papers", 18 Dec 2026).
    const action = summaryAction("Continue to Predicted Papers", bill);
    expect(within(bill).getAllByRole("button")).toEqual([action]);
    expect(bill.textContent!.replace(action.textContent!, "")).not.toMatch(/Configuration|Set up|Edit|Included|Predicted|Add-ons|per subject/);
    expect(within(bill).queryAllByRole("link")).toHaveLength(0);
    // The phone's sticky total says the same.
    expect(document.querySelector(".spcw-bar__total")).toHaveTextContent("Total$248.00");
  });

  it("follows each subject's plan in the add-ons and the review, and choosing another plan in step 1 puts every subject on it", async () => {
    const mixed = plusQuery([MATHS, { ...ACCOUNTING, tier: "pro" }]);
    const { unmount } = renderPage(`step=add-ons&${mixed.toString()}`);
    // Different plans: the heading names none; the summary gives each subject its own plan.
    expect(await screen.findAllByRole("heading", { level: 2, name: "Add Predicted Papers for your subjects and aim for an A*" })).not.toHaveLength(0);
    fireEvent.click(within(screen.getByRole("tablist", { name: "Your subjects" })).getByRole("tab", { name: /^Accounting 0452/ }));
    expect(screen.getByText("Up to 99% accurate predictions for Accounting 0452.")).toBeInTheDocument();
    const summary = screen.getByRole("complementary", { name: "Your purchase" });
    expect(summary).toHaveTextContent("Student Plans (2 subjects)$248.00");
    expect(within(summary).getByRole("region", { name: "Accounting 0452" })).toHaveTextContent("Pro plan");
    expect(within(summary).getByRole("region", { name: "Mathematics 0580" })).toHaveTextContent("Plus plan");
    expect(summary).not.toHaveTextContent(/Ready for checkout/);
    unmount();
    // Step 1: the same plan keeps each subject's own; another one puts them all on it.
    renderPage(mixed.toString());
    fireEvent.click(await screen.findByRole("button", { name: /: Ultra$/ }));
    const written = new URLSearchParams(nav.replace.mock.lastCall![0].split("?")[1]);
    expect(written.get("plan")).toBe("ultra");
    expect(written.get("tier2")).toBeNull();
    expect(written.get("subject2")).toBe("accounting-0452");
  });

  it("checks out subjects on different plans together: each plan line at its own price, the order named Student Plans", () => {
    const result = planCheckoutFromParams(plusQuery([MATHS, accountingOnGo()]), planAddonOffer, { multiSubject: true });
    if (!result.ok) throw new Error(result.reason);
    const { snapshot } = result;
    expect(snapshot.planName).toBe("Student Plans");
    expect(snapshot.planId).toBe("plus");
    expect(snapshot.subjectPlans).toEqual(["plus", "go"]);
    expect(snapshot.lines.filter((line) => line.kind === "plan").map((line) => [line.label, line.amount])).toEqual([
      ["Plus plan · Mathematics 0580", 9900],
      ["Go plan · Accounting 0452", 1900],
    ]);
    expect(planOrderTitle(snapshot)).toBe("Student Plans for 2 subjects, CAIE IGCSE: Mathematics 0580 (Plus), Accounting 0452 (Go)");
    expect(parsePlanSnapshot(JSON.parse(JSON.stringify(snapshot)))).toEqual(snapshot);
    // A stored order whose plans don't match its subjects is refused.
    expect(parsePlanSnapshot({ ...snapshot, subjectPlans: ["plus"] })).toBeNull();
    expect(parsePlanSnapshot({ ...snapshot, subjectPlans: ["plus", "gold"] })).toBeNull();
    // The link back keeps each subject's plan.
    const back = new URLSearchParams(planCheckoutHref({ board: "caie", level: "igcse", plan: snapshot.planId, selection: result.selection, more: result.more }).split("?")[1]);
    expect(back.get("tier")).toBeNull();
    expect(back.get("tier2")).toBe("go");
    // A Parent / Guardian purchase is one subject on the plan in \`plan\`: a subject's own plan there is refused.
    expect(planCheckoutFromParams(plusQuery([{ ...MATHS, tier: "pro" }]), planAddonOffer)).toMatchObject({ ok: false, reason: "Choose a plan first." });
  });
});
