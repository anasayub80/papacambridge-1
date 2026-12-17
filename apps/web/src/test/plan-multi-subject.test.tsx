/**
 * Several subjects in one Student Plan purchase (owner brief "Multi-Subject Student Plans & Unified Checkout",
 * 16 Dec 2026): each subject is its own plan of the chosen tier, in its own tab, and every subject is paid
 * together in one demo checkout. What each plan includes is set up from the subject, the purchase's zone and
 * the subject's answers (owner brief "Simplify Student Plan Checkout", 17 Dec 2026). Fixture products, sample
 * zones and sample prices only (PC_FIXTURES=1).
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
 * Synthetic fixture lines and sample zones for IGCSE Mathematics 0580 and Accounting 0452 (sample prices, never
 * real). One zone for the purchase (Zone 1): Mathematics asks only its tier; Accounting's papers and variant are
 * settled by the zone, so it asks nothing. Their included products are worked out, never in a link.
 */
const MATHS = { subject: "mathematics-0580", answers: "tier:extended" };
const ACCOUNTING = { subject: "accounting-0452" };
/** Physics asks its tier and practical paper: without the answers its plan can't be set up. */
const PHYSICS = { subject: "physics-0625" };
/** A paid product Accounting's Plus plan doesn't include: Yearly Solved Past Papers, which only Ultra has (owner, 17 Dec 2026). */
const ACCOUNTING_EXTRA = "caie-igcse-accounting-0452-solved-papers~caie-igcse-accounting-0452-sol-yearly-y3-p1-pkg-basic";

/** Plus for IGCSE in sample Zone 1, with each subject's own keys (the first bare, then `subject2`, `variants2`…). */
function plusQuery(subjects: readonly Record<string, string>[], extra: Record<string, string> = {}): URLSearchParams {
  const params = new URLSearchParams({ board: "caie", level: "igcse", plan: "plus", zone: "1", ...extra });
  subjects.forEach((entry, index) => {
    for (const [key, value] of Object.entries(entry)) params.set(subjectParamKey(key as "subject", index), value);
  });
  return params;
}

describe("multi-subject Student Plans: the URL and the one combined quote", () => {
  it("reads each subject's own keys, keeps the first subject's bare keys for older links, and writes every subject back", () => {
    const params = plusQuery([MATHS, { ...ACCOUNTING, products: ACCOUNTING_EXTRA }]);
    const { selections, ignored } = subjectSelectionsFromParams(params);
    expect(ignored).toBe(false);
    expect(selections.map((entry) => entry.subject)).toEqual(["mathematics-0580", "accounting-0452"]);
    expect(selections[1]!.products).toEqual([ACCOUNTING_EXTRA]);
    // One zone for the purchase, on every subject; each subject's own answers.
    expect(selections.map((entry) => entry.zone)).toEqual(["1", "1"]);
    expect(selections[0]!.answers).toEqual({ tier: ["extended"] });
    // A one-subject link from before is exactly one subject.
    expect(subjectSelectionsFromParams(plusQuery([MATHS])).selections).toHaveLength(1);
    // Written back: each subject's keys at its own place, and the keys of a subject taken out cleared.
    const written = subjectSelectionsToParams([selections[1]!]);
    expect(written.subject).toBe("accounting-0452");
    expect(written.subject2).toBeNull();
    expect(written.variants2).toBeNull();
    expect(written.answers2).toBeNull();
  });

  it("drops a subject listed twice, or a later entry with no subject, and says so (never two plans for one subject)", () => {
    const twice = subjectSelectionsFromParams(plusQuery([MATHS, MATHS]));
    expect(twice.selections).toHaveLength(1);
    expect(twice.ignored).toBe(true);
    const empty = subjectSelectionsFromParams(plusQuery([MATHS, { products: ACCOUNTING_EXTRA }]));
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
    const search = plusQuery([MATHS, { ...ACCOUNTING, products: ACCOUNTING_EXTRA }]);
    const quotes = [quoteFor(search, 0), quoteFor(search, 1)];
    const subjectOf = (id: string) => (id.includes("accounting-0452") ? "accounting-0452" : id.includes("mathematics-0580") ? "mathematics-0580" : null);
    const order = purchaseQuote(plus, quotes, subjectOf);
    expect(order.planTotal?.amount).toBe(198);
    expect(order.hasAddons).toBe(true);
    expect(order.savings).toBeNull();
    expect(order.total?.amount).toBe(198 + (order.addonTotal?.amount ?? NaN));
    expect(order.total?.amount).toBe((quotes[0]!.total?.amount ?? NaN) + (quotes[1]!.total?.amount ?? NaN));
    expect(purchaseReady(order)).toBe(true);
    // A subject whose zone and answers aren't given keeps the whole purchase from checkout.
    const unset = purchaseQuote(plus, [quotes[0]!, planQuote(plus, { ...NO_ADDONS, subject: "biology-0610" }, planAddonOffer("caie", level, plus, { ...NO_ADDONS, subject: "biology-0610" }))], subjectOf);
    expect(purchaseReady(unset)).toBe(false);
    expect(unset.problems).toContain("details-required");
    // A product of one subject in the purchase, listed under the other: flagged, never charged to the wrong plan.
    const underMaths = { ...quotes[0]!.selection, products: [ACCOUNTING_EXTRA] };
    const misplaced = planQuote(plus, underMaths, planAddonOffer("caie", level, plus, underMaths));
    const wrong = purchaseQuote(plus, [misplaced, quotes[1]!], subjectOf);
    expect(wrong.misplaced).toEqual([{ index: 0, lineId: `product-${ACCOUNTING_EXTRA}` }]);
    expect(wrong.problems).toContain("other-subject");
    expect(purchaseReady(wrong)).toBe(false);
  });
});

describe("multi-subject Student Plans: one demo checkout for every subject", () => {
  it("checks out every subject together: one total, each line tagged with its subject, and the plan line once per subject", () => {
    const result = planCheckoutFromParams(plusQuery([MATHS, { ...ACCOUNTING, products: ACCOUNTING_EXTRA }]), planAddonOffer, { multiSubject: true });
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
    const paid = snapshot.lines.filter((line) => !line.included && line.kind !== "plan");
    expect(paid.map((line) => line.subject)).toEqual(["Accounting 0452"]);
    expect(snapshot.total).toBe(19800 + paid.reduce((sum, line) => sum + line.amount!, 0));
    expect(snapshot.sampleTotal).toBe(true);
    expect(planOrderTitle(snapshot)).toBe("Plus plan for 2 subjects, CAIE IGCSE: Mathematics 0580, Accounting 0452");
    // What the confirmation stores reads back the same.
    expect(parsePlanSnapshot(JSON.parse(JSON.stringify(snapshot)))).toEqual(snapshot);
    // And the link the review sends there carries every subject.
    const href = planCheckoutHref({ board: "caie", level: "igcse", plan: "plus", selection: result.selection, more: result.more });
    const back = new URLSearchParams(href.split("?")[1]);
    expect(back.get("subject2")).toBe("accounting-0452");
    // With the zone once and each subject's answers, never what the plans include.
    expect([back.get("zone"), back.get("answers"), back.get("answers2")]).toEqual(["1", "tier:extended", null]);
    expect([...back.keys()].some((key) => key.startsWith("includes"))).toBe(false);
  });

  it("refuses a purchase the plans page wouldn't allow: a subject twice, one without its details, a product under the wrong subject", () => {
    const options = { multiSubject: true };
    expect(planCheckoutFromParams(plusQuery([MATHS, MATHS]), planAddonOffer, options)).toMatchObject({
      ok: false,
      reason: "One of your subjects is listed twice or has no subject. Review your subjects.",
    });
    // Physics without its answers, or every subject without the zone: what its plan includes isn't known.
    for (const unset of [plusQuery([MATHS, PHYSICS]), (() => {
      const params = plusQuery([MATHS, ACCOUNTING]);
      params.delete("zone");
      return params;
    })()]) {
      expect(planCheckoutFromParams(unset, planAddonOffer, options)).toMatchObject({
        ok: false,
        reason: "Choose your zone and answer the questions for this subject on the Subjects step.",
      });
    }
    const wrong = plusQuery([{ ...MATHS, products: ACCOUNTING_EXTRA }, ACCOUNTING]);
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
    const result = planCheckoutFromParams(plusQuery([MATHS, { ...ACCOUNTING, products: ACCOUNTING_EXTRA }]), planAddonOffer, { multiSubject: true });
    if (!result.ok) throw new Error(result.reason);
    render(<PlanOrderSummary plan={result.snapshot} />);
    const maths = screen.getByRole("region", { name: "Mathematics 0580" });
    const accounting = screen.getByRole("region", { name: "Accounting 0452" });
    expect(maths).toHaveTextContent("Subject subtotal$99.00");
    expect(accounting).toHaveTextContent("Accounting 0452 Yearly Solved Past Papers");
    expect(within(maths).queryByText(/Accounting 0452/)).toBeNull();
  });
});

describe("multi-subject Student Plans: step 2's subject tabs and combined summary", () => {
  const twoSubjects = () => `step=add-ons&${plusQuery([MATHS, ACCOUNTING]).toString()}`;

  it("shows a tab per subject saying it is ready, and one summary for the purchase with one total", async () => {
    renderPage(twoSubjects());
    const list = await screen.findByRole("tablist", { name: "Your subjects" });
    const tabs = within(list).getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Mathematics 0580, Ready for checkout", "Accounting 0452, Ready for checkout"]);
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveAttribute("aria-labelledby", tabs[0]!.id);
    const summary = screen.getByRole("complementary", { name: "Your purchase" });
    expect(summary).toHaveTextContent("2 subjects");
    expect(summary).toHaveTextContent("Student Plans (2 × $99)$198.00");
    expect(within(summary).getByRole("region", { name: "Mathematics 0580" })).toBeInTheDocument();
    expect(within(summary).getByRole("region", { name: "Accounting 0452" })).toBeInTheDocument();
  });

  it("opens one subject's group in the summary at a time (owner, 17 Dec 2026)", async () => {
    renderPage(`step=add-ons&${plusQuery([MATHS, ACCOUNTING, { subject: "biology-0610", answers: "papers:p2.p4,variant:v1" }]).toString()}`);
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
    expect(screen.getByRole("heading", { name: "Plus includes for Accounting 0452" })).toBeInTheDocument();
    expect(screen.getByText("Set up for Accounting 0452 in Zone 1, for the May/June 2027 exams. Nothing to choose here.")).toBeInTheDocument();
    expect(nav.replace).not.toHaveBeenCalled();
    fireEvent.click(within(list).getByRole("tab", { name: /Mathematics 0580/ }));
    expect(screen.getByRole("heading", { name: "Plus includes for Mathematics 0580" })).toBeInTheDocument();
    expect(screen.getByText("Set up for Mathematics 0580 in Zone 1, for the May/June 2027 exams. Nothing to choose here.")).toBeInTheDocument();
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
    expect(written.get("zone")).toBe("1");
    expect(written.get("subject2")).toBe("accounting-0452");
    expect(written.get("variants2")).toBeNull();
    expect(written.get("answers2")).toBeNull();
  });

  it("asks before removing a subject with answers, then keeps every other subject as it is", async () => {
    renderPage(twoSubjects().replace("step=add-ons", "step=subjects"));
    const chosen = await screen.findByRole("list", { name: "Selected subjects" });
    fireEvent.click(within(chosen).getByRole("button", { name: "Remove Mathematics 0580" }));
    const confirm = screen.getByRole("group", { name: "Remove Mathematics 0580?" });
    expect(confirm).toHaveTextContent("This takes its Plus plan ($99) and your answer about its papers out of this purchase. Your other subjects stay as they are.");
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
    // Mathematics's answer goes with it; the purchase's zone stays.
    expect(written.get("answers")).toBeNull();
    expect(written.get("zone")).toBe("1");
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
    expect(
      screen.getByText(
        "Select your subjects, choose a Student Plan for each one and your administrative zone. What each plan includes is set up for you; you can add optional products in the next step.",
      ),
    ).toBeInTheDocument();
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
    // Additional Mathematics has no zone details: it asks its papers and variant instead, answered here.
    const three = plusQuery([MATHS, ACCOUNTING, { subject: "additional-mathematics-0606", answers: "papers:p1.p2,variant:v1" }]);
    const { unmount } = renderPage(`step=subjects&${three.toString()}`);
    await screen.findByRole("list", { name: "Selected subjects" });
    const summary = screen.getByRole("complementary", { name: "Your purchase" });
    // A plain bill: the total at the top, each subject with its plan and price, then the total.
    expect(summary.querySelector(".spcw-sum__base")).toHaveTextContent(/^\$297\.00 USD · one-time$/);
    expect([...summary.querySelectorAll(".spcw-bill")].map((row) => row.textContent)).toEqual([
      "Mathematics 0580Plus — $99.00",
      "Accounting 0452Plus — $99.00",
      "Additional Mathematics 0606Plus — $99.00",
    ]);
    expect(summary.querySelector(".spcw-totals__total")).toHaveTextContent(/^Total\$297\.00$/);
    const steps = screen.getByRole("navigation", { name: "Plan steps" });
    expect(within(steps).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["Student Plan (done)", "2Subjects", "3Add-ons", "4Review & checkout"]);
    fireEvent.click(screen.getByRole("button", { name: "Continue to add-ons" }));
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

  it("won't open the add-ons or the review while a subject's details are missing: the subjects step says which and moves there", async () => {
    // A link straight to the add-ons or the review while Physics's answers are missing opens the subjects step instead.
    for (const step of ["add-ons", "review"]) {
      const { unmount } = renderPage(`step=${step}&${plusQuery([MATHS, PHYSICS]).toString()}`);
      expect(await screen.findByRole("heading", { level: 2, name: "Choose your subjects" }), step).toBeInTheDocument();
      unmount();
    }
    renderPage(`step=subjects&${plusQuery([MATHS, PHYSICS]).toString()}`);
    await screen.findByRole("list", { name: "Selected subjects" });
    expect(screen.getByRole("button", { name: "Continue to add-ons" })).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(screen.getByRole("button", { name: "Continue to add-ons" }));
    expect(nav.replace).not.toHaveBeenCalled();
    // Focus moves to Physics's first question, and each unanswered one says so; nothing is chosen for the student.
    await waitFor(() => expect(document.activeElement?.id).toBe("plan-q-physics-0625-tier"));
    // Each question is named with its subject (hidden visually), as several subjects can ask the same one.
    const tier = screen.getByRole("group", { name: /Which tier do you sit\?\s*\(Physics 0625\)/ });
    expect(tier).toHaveTextContent("Choose one.");
    expect(within(tier).getAllByRole("radio").some((radio) => (radio as HTMLInputElement).checked)).toBe(false);
    expect(screen.getByRole("group", { name: /Which practical paper do you sit\?\s*\(Physics 0625\)/ })).toHaveTextContent("Choose one.");
  });

  it("asks for the zone once for every subject, and won't continue without it", async () => {
    const noZone = plusQuery([MATHS, ACCOUNTING]);
    noZone.delete("zone");
    renderPage(`step=subjects&${noZone.toString()}`);
    expect(await screen.findByRole("heading", { name: "Your administrative zone" })).toBeInTheDocument();
    expect(screen.getByText("Sample zones")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Your administrative zone" })).toHaveTextContent("Choose your zone");
    fireEvent.click(screen.getByRole("button", { name: "Continue to add-ons" }));
    expect(nav.replace).not.toHaveBeenCalled();
    await waitFor(() => expect(document.activeElement?.id).toBe("plan-zone"));
    expect(screen.getByText("Choose your zone to continue.")).toBeInTheDocument();
  });

  it("reviews every subject with its subtotal, then one payment summary and one checkout link for all of them", async () => {
    renderPage(`step=review&${plusQuery([MATHS, { ...ACCOUNTING, products: ACCOUNTING_EXTRA }]).toString()}`);
    expect(await screen.findByRole("heading", { level: 2, name: "Review your order" })).toBeInTheDocument();
    expect(screen.getByText("2: Mathematics 0580, Accounting 0452")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Mathematics 0580" })).toHaveTextContent("Subject subtotal$99.00");
    expect(screen.getByRole("region", { name: "Accounting 0452" })).toHaveTextContent("Accounting 0452 Yearly Solved Past Papers");
    const pay = screen.getByRole("complementary", { name: "Payment summary" });
    expect(pay).toHaveTextContent("Student Plans (2 × $99)$198.00");
    const link = within(pay).getByRole("link", { name: "Continue to demo checkout" });
    const href = new URLSearchParams(link.getAttribute("href")!.split("?")[1]);
    expect([href.get("subject"), href.get("subject2")]).toEqual(["mathematics-0580", "accounting-0452"]);
    expect(href.get("products2")).toContain(ACCOUNTING_EXTRA);
    // Edit subjects goes back to the subjects step, everything kept.
    fireEvent.click(screen.getByRole("button", { name: "Edit subjects" }));
    const written = new URLSearchParams(nav.replace.mock.lastCall![0].split("?")[1]);
    expect(written.get("step")).toBe("subjects");
    expect([written.get("subject"), written.get("subject2")]).toEqual(["mathematics-0580", "accounting-0452"]);
    expect(written.get("products2")).toContain(ACCOUNTING_EXTRA);
  });
});

/*
 * Each subject its own plan (owner brief "Simplify the Subject Selection Page and Purchase Summary", 17 Dec 2026):
 * the student picks Go, Plus, Pro or Ultra per subject on the subjects step, whose billing card is a plain bill
 * with the real total on top; the add-ons, the review and the one checkout follow each subject's plan.
 */
describe("Student Plans: each subject on its own plan", () => {
  const igcse = () => planLevels("caie").find((entry) => entry.id === "igcse")!;
  /** Accounting on Go: what Go includes is set up from the subject and zone, as for any plan. */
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
    // A bill, not a set-up: no status, Set up, Edit, included products, add-ons or notes.
    expect(bill).not.toHaveTextContent(/Configuration|Set up|Edit|Included|Predicted|Add-ons|per subject/);
    expect(within(bill).queryAllByRole("button")).toHaveLength(0);
    expect(within(bill).queryAllByRole("link")).toHaveLength(0);
    // The phone's sticky total says the same.
    expect(document.querySelector(".spcw-bar__total")).toHaveTextContent("Total$248.00");
  });

  it("follows each subject's plan in the add-ons and the review, and choosing another plan in step 1 puts every subject on it", async () => {
    const mixed = plusQuery([MATHS, { ...ACCOUNTING, tier: "pro" }]);
    const { unmount } = renderPage(`step=add-ons&${mixed.toString()}`);
    // Different plans: the heading names none; the Pro subject's tab says its plan and lists what Pro includes.
    expect(await screen.findAllByRole("heading", { level: 2, name: "Add-ons" })).not.toHaveLength(0);
    fireEvent.click(within(screen.getByRole("tablist", { name: "Your subjects" })).getByRole("tab", { name: /^Accounting 0452/ }));
    expect(screen.getByRole("heading", { name: "Pro includes for Accounting 0452" })).toBeInTheDocument();
    const summary = screen.getByRole("complementary", { name: "Your purchase" });
    expect(summary).toHaveTextContent("Student Plans (2 subjects)$248.00");
    expect(summary).toHaveTextContent("Pro plan · ");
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
