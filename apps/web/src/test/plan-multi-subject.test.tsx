/**
 * Several subjects in one Student Plan purchase (owner brief "Multi-Subject Student Plans & Unified Checkout",
 * 16 Dec 2026): each subject is its own plan of the chosen tier, set up on its own in its own tab, and every
 * subject is paid together in one demo checkout. Fixture products and sample prices only (PC_FIXTURES=1).
 */
import PricingPage from "@/app/pricing/page";
import { AppProviders } from "@/components/providers";
import { PlanOrderSummary } from "@/components/checkout/plan-order-summary";
import {
  NO_ADDONS,
  PLAN_MAX_SUBJECTS,
  planLevels,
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

/* Synthetic fixture lines for IGCSE Mathematics 0580 and Accounting 0452 (sample prices, never real). */
const MATHS = {
  subject: "mathematics-0580",
  variants: "+caie-igcse-mathematics-0580-predicted-papers~0580-pred-2027-may-jun-v1-pkg-basic",
  includes: ["caie-igcse-mathematics-0580-compiled-past-papers~0580-yr-y5-p1-v1", "caie-igcse-mathematics-0580-topical-papers~0580-top-y3-p1-v1"].join(","),
};
const ACCOUNTING = {
  subject: "accounting-0452",
  variants: "+caie-igcse-accounting-0452-predicted-papers~caie-igcse-accounting-0452-pred-2027-may-jun-v1-pkg-basic",
  includes: ["caie-igcse-accounting-0452-compiled-past-papers~caie-igcse-accounting-0452-yr-y5-p1-v1", "caie-igcse-accounting-0452-topical-papers~caie-igcse-accounting-0452-top-p1-y3"].join(","),
};
const ACCOUNTING_V2 = "caie-igcse-accounting-0452-predicted-papers~caie-igcse-accounting-0452-pred-2027-may-jun-v2-pkg-basic";

/** Plus for IGCSE with each subject's own keys (the first bare, then `subject2`, `variants2`…). */
function plusQuery(subjects: readonly Record<string, string>[], extra: Record<string, string> = {}): URLSearchParams {
  const params = new URLSearchParams({ board: "caie", level: "igcse", plan: "plus", ...extra });
  subjects.forEach((entry, index) => {
    for (const [key, value] of Object.entries(entry)) params.set(subjectParamKey(key as "subject", index), value);
  });
  return params;
}

describe("multi-subject Student Plans: the URL and the one combined quote", () => {
  it("reads each subject's own keys, keeps the first subject's bare keys for older links, and writes every subject back", () => {
    const params = plusQuery([MATHS, { ...ACCOUNTING, variants: `${ACCOUNTING.variants},${ACCOUNTING_V2}` }]);
    const { selections, ignored } = subjectSelectionsFromParams(params);
    expect(ignored).toBe(false);
    expect(selections.map((entry) => entry.subject)).toEqual(["mathematics-0580", "accounting-0452"]);
    expect(selections[1]!.added).toEqual([ACCOUNTING_V2]);
    // A one-subject link from before is exactly one subject.
    expect(subjectSelectionsFromParams(plusQuery([MATHS])).selections).toHaveLength(1);
    // Written back: each subject's keys at its own place, and the keys of a subject taken out cleared.
    const written = subjectSelectionsToParams([selections[1]!]);
    expect(written.subject).toBe("accounting-0452");
    expect(written.subject2).toBeNull();
    expect(written.variants2).toBeNull();
  });

  it("drops a subject listed twice, or a later entry with no subject, and says so (never two plans for one subject)", () => {
    const twice = subjectSelectionsFromParams(plusQuery([MATHS, MATHS]));
    expect(twice.selections).toHaveLength(1);
    expect(twice.ignored).toBe(true);
    const empty = subjectSelectionsFromParams(plusQuery([MATHS, { variants: ACCOUNTING.variants }]));
    expect(empty.selections).toHaveLength(1);
    expect(empty.ignored).toBe(true);
    const tooMany = new URLSearchParams({ [subjectParamKey("subject", PLAN_MAX_SUBJECTS)]: "biology-0610" });
    expect(subjectSelectionsFromParams(tooMany).ignored).toBe(true);
  });

  it("prices each subject on its own, then adds them up once: the plan per subject, each subject's add-ons, no invented discount", () => {
    const plus = studentPlan("plus");
    const level = planLevels("caie").find((entry) => entry.id === "igcse")!;
    const quoteFor = (search: URLSearchParams, index: number) => {
      const selection = subjectSelectionsFromParams(search).selections[index]!;
      return planQuote(plus, selection, planAddonOffer("caie", level, plus, selection));
    };
    const search = plusQuery([MATHS, { ...ACCOUNTING, variants: `${ACCOUNTING.variants},${ACCOUNTING_V2}` }]);
    const quotes = [quoteFor(search, 0), quoteFor(search, 1)];
    const subjectOf = (id: string) => (id.includes("accounting-0452") ? "accounting-0452" : id.includes("mathematics-0580") ? "mathematics-0580" : null);
    const order = purchaseQuote(plus, quotes, subjectOf);
    expect(order.planTotal?.amount).toBe(258);
    expect(order.hasAddons).toBe(true);
    expect(order.savings).toBeNull();
    expect(order.total?.amount).toBe(258 + (order.addonTotal?.amount ?? NaN));
    expect(order.total?.amount).toBe((quotes[0]!.total?.amount ?? NaN) + (quotes[1]!.total?.amount ?? NaN));
    expect(purchaseReady(order)).toBe(true);
    // A subject not set up keeps the whole purchase from checkout.
    const unset = purchaseQuote(plus, [quotes[0]!, planQuote(plus, { ...NO_ADDONS, subject: "biology-0610" }, planAddonOffer("caie", level, plus, { ...NO_ADDONS, subject: "biology-0610" }))], subjectOf);
    expect(purchaseReady(unset)).toBe(false);
    expect(unset.problems).toContain("configuration-required");
    // A product of one subject in the purchase, listed under the other: flagged, never charged to the wrong plan.
    const underMaths = { ...quotes[0]!.selection, added: [ACCOUNTING_V2] };
    const misplaced = planQuote(plus, underMaths, planAddonOffer("caie", level, plus, underMaths));
    const wrong = purchaseQuote(plus, [misplaced, quotes[1]!], subjectOf);
    expect(wrong.misplaced).toEqual([{ index: 0, lineId: `added-${ACCOUNTING_V2}` }]);
    expect(wrong.problems).toContain("other-subject");
    expect(purchaseReady(wrong)).toBe(false);
  });
});

describe("multi-subject Student Plans: one demo checkout for every subject", () => {
  it("checks out every subject together: one total, each line tagged with its subject, and the plan line once per subject", () => {
    const result = planCheckoutFromParams(plusQuery([MATHS, { ...ACCOUNTING, variants: `${ACCOUNTING.variants},${ACCOUNTING_V2}` }]), planAddonOffer, { multiSubject: true });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const { snapshot } = result;
    expect(snapshot.subjects).toEqual(["Mathematics 0580", "Accounting 0452"]);
    expect(snapshot.subjectName).toBeUndefined();
    const plans = snapshot.lines.filter((line) => line.kind === "plan");
    expect(plans.map((line) => [line.subject, line.amount])).toEqual([
      ["Mathematics 0580", 12900],
      ["Accounting 0452", 12900],
    ]);
    // Line ids stay unique across subjects.
    expect(new Set(snapshot.lines.map((line) => line.id)).size).toBe(snapshot.lines.length);
    expect(snapshot.lines.every((line) => snapshot.subjects!.includes(line.subject!))).toBe(true);
    const paid = snapshot.lines.filter((line) => !line.included && line.kind !== "plan");
    expect(paid.map((line) => line.subject)).toEqual(["Accounting 0452"]);
    expect(snapshot.total).toBe(25800 + paid.reduce((sum, line) => sum + line.amount!, 0));
    expect(snapshot.sampleTotal).toBe(true);
    expect(planOrderTitle(snapshot)).toBe("Plus plan for 2 subjects, CAIE IGCSE: Mathematics 0580, Accounting 0452");
    // What the confirmation stores reads back the same.
    expect(parsePlanSnapshot(JSON.parse(JSON.stringify(snapshot)))).toEqual(snapshot);
    // And the link the review sends there carries every subject.
    const href = planCheckoutHref({ board: "caie", level: "igcse", plan: "plus", selection: result.selection, more: result.more });
    expect(new URLSearchParams(href.split("?")[1]).get("subject2")).toBe("accounting-0452");
  });

  it("refuses a purchase the plans page wouldn't allow: a subject twice, one not set up, a product under the wrong subject", () => {
    const options = { multiSubject: true };
    expect(planCheckoutFromParams(plusQuery([MATHS, MATHS]), planAddonOffer, options)).toMatchObject({
      ok: false,
      reason: "One of your subjects is listed twice or has no subject. Review your subjects.",
    });
    expect(planCheckoutFromParams(plusQuery([MATHS, { subject: "accounting-0452" }]), planAddonOffer, options)).toMatchObject({
      ok: false,
      reason: "Set up every product Plus includes before checkout.",
    });
    const wrong = plusQuery([{ ...MATHS, variants: `${MATHS.variants},${ACCOUNTING_V2}` }, ACCOUNTING]);
    expect(planCheckoutFromParams(wrong, planAddonOffer, options)).toMatchObject({
      ok: false,
      reason: "A product for one of your subjects is listed under another subject. Remove it, then add it in its own subject’s tab.",
    });
    // Without the plans page's option (a Parent / Guardian purchase), one subject at a time.
    expect(planCheckoutFromParams(plusQuery([MATHS, ACCOUNTING]), planAddonOffer)).toMatchObject({ ok: false, reason: "This checkout takes one subject at a time." });
    // One subject still checks out as before.
    const one = planCheckoutFromParams(plusQuery([MATHS]), planAddonOffer, options);
    expect(one.ok && one.snapshot.subjectName).toBe("Mathematics 0580");
    expect(one.ok && one.snapshot.subjects).toBeUndefined();
  });

  it("groups the order summary by subject, each with its subtotal", () => {
    const result = planCheckoutFromParams(plusQuery([MATHS, { ...ACCOUNTING, variants: `${ACCOUNTING.variants},${ACCOUNTING_V2}` }]), planAddonOffer, { multiSubject: true });
    if (!result.ok) throw new Error(result.reason);
    render(<PlanOrderSummary plan={result.snapshot} />);
    const maths = screen.getByRole("region", { name: "Mathematics 0580" });
    const accounting = screen.getByRole("region", { name: "Accounting 0452" });
    expect(maths).toHaveTextContent("Subject subtotal$129.00");
    expect(accounting).toHaveTextContent("Predicted Papers: Accounting 0452");
    expect(within(maths).queryByText(/Accounting 0452/)).toBeNull();
  });
});

describe("multi-subject Student Plans: step 2's subject tabs and combined summary", () => {
  const twoSubjects = () => `step=add-ons&${plusQuery([MATHS, ACCOUNTING]).toString()}`;

  it("shows a tab per subject with how far it is set up, and one summary for the purchase with one total", async () => {
    renderPage(twoSubjects());
    const list = await screen.findByRole("tablist", { name: "Your subjects" });
    const tabs = within(list).getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Mathematics 0580, Ready for checkout", "Accounting 0452, Ready for checkout"]);
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveAttribute("aria-labelledby", tabs[0]!.id);
    const summary = screen.getByRole("complementary", { name: "Your purchase" });
    expect(summary).toHaveTextContent("2 subjects");
    expect(summary).toHaveTextContent("Student Plans (2 × $129)$258.00");
    expect(within(summary).getByRole("region", { name: "Mathematics 0580" })).toBeInTheDocument();
    expect(within(summary).getByRole("region", { name: "Accounting 0452" })).toBeInTheDocument();
  });

  it("opens one subject's group in the summary at a time (owner, 17 Dec 2026)", async () => {
    renderPage(`step=add-ons&${plusQuery([MATHS, ACCOUNTING, { subject: "biology-0610" }]).toString()}`);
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

  it("switches subjects without losing anything, by click or arrow keys, and each subject's products are its own", async () => {
    renderPage(twoSubjects());
    const list = await screen.findByRole("tablist", { name: "Your subjects" });
    fireEvent.keyDown(within(list).getByRole("tab", { name: /Mathematics 0580/ }), { key: "ArrowRight" });
    const accounting = within(list).getByRole("tab", { name: /Accounting 0452/ });
    expect(accounting).toHaveAttribute("aria-selected", "true");
    expect(document.activeElement).toBe(accounting);
    expect(screen.getByText("Set each one up for Accounting 0452, at no extra charge.")).toBeInTheDocument();
    expect(nav.replace).not.toHaveBeenCalled();
    fireEvent.click(within(list).getByRole("tab", { name: /Mathematics 0580/ }));
    expect(screen.getByText("Set each one up for Mathematics 0580, at no extra charge.")).toBeInTheDocument();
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
    expect(written.get("includes")).toBe(MATHS.includes);
    expect(written.get("subject2")).toBe("accounting-0452");
    expect(written.get("variants2")).toBeNull();
    expect(written.get("includes2")).toBeNull();
  });

  it("asks before removing a subject with set-ups, then keeps every other subject as it is", async () => {
    renderPage(twoSubjects().replace("step=add-ons", "step=subjects"));
    const chosen = await screen.findByRole("list", { name: "Selected subjects" });
    fireEvent.click(within(chosen).getByRole("button", { name: "Remove Mathematics 0580" }));
    const confirm = screen.getByRole("group", { name: "Remove Mathematics 0580?" });
    expect(confirm).toHaveTextContent("This takes its Plus plan ($129) and 3 set-up products out of this purchase. Your other subjects stay as they are.");
    expect(nav.replace).not.toHaveBeenCalled();
    // "Keep it" changes nothing; unticking the subject asks the same.
    fireEvent.click(within(confirm).getByRole("button", { name: "Keep it" }));
    expect(screen.queryByRole("group", { name: "Remove Mathematics 0580?" })).toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: "Mathematics 0580" }));
    const again = screen.getByRole("group", { name: "Remove Mathematics 0580?" });
    expect(nav.replace).not.toHaveBeenCalled();
    fireEvent.click(within(again).getByRole("button", { name: "Remove Mathematics 0580" }));
    const written = new URLSearchParams(nav.replace.mock.lastCall![0].split("?")[1]);
    expect(written.get("subject")).toBe("accounting-0452");
    expect(written.get("includes")).toBe(ACCOUNTING.includes);
    expect(written.get("subject2")).toBeNull();
    expect(written.get("step")).toBe("subjects");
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
    expect(screen.getByText("Select the subjects you want your Student Plan to cover. You can configure each subject and personalize your purchase in the next step.")).toBeInTheDocument();
    const facts = document.querySelector(".spcw-facts")!;
    expect(facts).toHaveTextContent("Exam boardCAIEQualificationIGCSEStudent PlanPlus · $129 per subject");
    // No product, variant or add-on on this page.
    expect(screen.queryByRole("region", { name: "Predicted Paper variants" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Compiled Past Papers" })).toBeNull();
    // None chosen: nothing to pay, never "$0.00".
    const empty = screen.getByRole("complementary", { name: "Your purchase" });
    expect(empty).toHaveTextContent("No subjects selected yet");
    expect(empty.querySelector(".spcw-totals__total")).toHaveTextContent(/^TotalNone yet$/);
    expect(document.body.textContent).not.toMatch(/\$0\.00/);
    // Search by name or syllabus code.
    const search = screen.getByRole("searchbox", { name: "Search subjects" });
    fireEvent.change(search, { target: { value: "062" } });
    expect(screen.getAllByRole("checkbox").map((box) => box.closest("label")!.textContent)).toEqual(["Chemistry 0620", "Physics 0625"]);
    fireEvent.change(search, { target: { value: "accounting" } });
    expect(screen.getAllByRole("checkbox").map((box) => box.closest("label")!.textContent)).toEqual(["Accounting 0452"]);
    fireEvent.change(search, { target: { value: "zzz" } });
    expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
    expect(screen.getByText("No CAIE IGCSE subject matches “zzz”.")).toBeInTheDocument();
    // Continue without a subject says so, at the search.
    fireEvent.click(screen.getByRole("button", { name: "Continue to add-ons" }));
    expect(nav.replace).not.toHaveBeenCalled();
    expect(screen.getByText("Choose at least one subject to continue.")).toBeInTheDocument();
  });

  it("prices every subject chosen as its own plan, and goes on to the add-ons with a tab for each and Edit subjects back", async () => {
    const three = plusQuery([MATHS, ACCOUNTING, { subject: "additional-mathematics-0606" }]);
    const { unmount } = renderPage(`step=subjects&${three.toString()}`);
    await screen.findByRole("list", { name: "Selected subjects" });
    const summary = screen.getByRole("complementary", { name: "Your purchase" });
    expect(summary).toHaveTextContent("Student Plans (3 × $129)$387.00");
    expect(summary).toHaveTextContent("DiscountsNone");
    expect(summary.querySelector(".spcw-totals__total")).toHaveTextContent("$387.00");
    const steps = screen.getByRole("navigation", { name: "Plan steps" });
    expect(within(steps).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["Student Plan (done)", "2Subjects", "3Add-ons", "4Review & checkout"]);
    fireEvent.click(screen.getByRole("button", { name: "Continue to add-ons" }));
    // The first subject still to set up opens.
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

  it("won't review while a subject is still to set up: opens that subject's tab at what is missing", async () => {
    renderPage(`step=add-ons&${plusQuery([MATHS, { subject: "accounting-0452" }]).toString()}`);
    const list = await screen.findByRole("tablist", { name: "Your subjects" });
    fireEvent.click(screen.getByRole("button", { name: "Continue to review" }));
    expect(nav.replace).not.toHaveBeenCalled();
    expect(within(list).getByRole("tab", { name: /Accounting 0452/ })).toHaveAttribute("aria-selected", "true");
    await waitFor(() => expect(document.activeElement?.id).toBe("plan-slot-predicted-papers"));
    // A link straight to the review while one subject is unfinished opens step 2 instead.
    renderPage(`step=review&${plusQuery([MATHS, { subject: "accounting-0452" }]).toString()}`);
    expect(await screen.findAllByRole("heading", { level: 2, name: "Add-ons for Plus" })).not.toHaveLength(0);
  });

  it("reviews every subject with its subtotal, then one payment summary and one checkout link for all of them", async () => {
    renderPage(`step=review&${plusQuery([MATHS, { ...ACCOUNTING, variants: `${ACCOUNTING.variants},${ACCOUNTING_V2}` }]).toString()}`);
    expect(await screen.findByRole("heading", { level: 2, name: "Review your order" })).toBeInTheDocument();
    expect(screen.getByText("2: Mathematics 0580, Accounting 0452")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Mathematics 0580" })).toHaveTextContent("Subject subtotal$129.00");
    expect(screen.getByRole("region", { name: "Accounting 0452" })).toHaveTextContent("Predicted Papers: Accounting 0452");
    const pay = screen.getByRole("complementary", { name: "Payment summary" });
    expect(pay).toHaveTextContent("Student Plans (2 × $129)$258.00");
    const link = within(pay).getByRole("link", { name: "Continue to demo checkout" });
    const href = new URLSearchParams(link.getAttribute("href")!.split("?")[1]);
    expect([href.get("subject"), href.get("subject2")]).toEqual(["mathematics-0580", "accounting-0452"]);
    expect(href.get("variants2")).toContain(ACCOUNTING_V2);
    // Edit subjects goes back to the subjects step, everything kept.
    fireEvent.click(screen.getByRole("button", { name: "Edit subjects" }));
    const written = new URLSearchParams(nav.replace.mock.lastCall![0].split("?")[1]);
    expect(written.get("step")).toBe("subjects");
    expect([written.get("subject"), written.get("subject2")]).toEqual(["mathematics-0580", "accounting-0452"]);
    expect(written.get("variants2")).toContain(ACCOUNTING_V2);
  });
});
