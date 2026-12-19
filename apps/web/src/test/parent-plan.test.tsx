import PricingPage from "@/app/pricing/page";
import { CheckoutFlow } from "@/components/checkout/checkout-flow";
import { DEMO_PROCESSING_MS } from "@/components/checkout/demo-payment";
import { ChildPlanPage } from "@/components/parent/child-plan";
import { childPageHref, parentLocation, planStepHref, switchChildHref } from "@/components/parent/nav-config";
import { PARENT_PREVIEW_KEY, useParentUi, type GuardianScenario } from "@/components/parent/parent-context";
import { ParentShell } from "@/components/parent/parent-shell";
import { ParentPlanBuy } from "@/components/parent/plan-buy";
import { ParentPlanCheckout } from "@/components/parent/plan-checkout";
import { activePlanFor, beneficiaryProblem, plansForGuardian, planTarget } from "@/components/parent/plans";
import { PLAN_HERO_ID } from "@/components/pricing/plan-configurator";
import { AppProviders } from "@/components/providers";
import { SAMPLE_FAMILY } from "@/data/parent/sample-family";
import { planAddonOffer } from "@/lib/plan-addons";
import { planCheckoutFromParams, planCheckoutHref, type PlanCheckoutResult } from "@/lib/plan-checkout";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Buying a Student Plan for a linked child (Phase 1D.3C, G25): the child's Student Plan page, the
 * guardian's own purchases, the plans journey at the child's board and level, and the demo checkout
 * with the purchaser apart from the student. Every price comes from `planQuote`, so the same choice
 * costs the same as in the student's journey. Synthetic family only; nothing is bought, sent or saved.
 */

const nav = vi.hoisted(() => ({ pathname: "/parent", search: new URLSearchParams(), push: vi.fn(), replace: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => nav.search,
  usePathname: () => nav.pathname,
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const [AISHA, LEO, MAYA, JONAH] = SAMPLE_FAMILY.children as unknown as [
  (typeof SAMPLE_FAMILY.children)[0],
  (typeof SAMPLE_FAMILY.children)[0],
  (typeof SAMPLE_FAMILY.children)[0],
  (typeof SAMPLE_FAMILY.children)[0],
];
const GUARDIAN = SAMPLE_FAMILY.guardian;

/** The fixture shop's IGCSE Mathematics 0580 Predicted Papers, May June 2027, Variant 2, Basic ($11.50 sample shop price). */
const PREDICTED = "caie-igcse-mathematics-0580-predicted-papers~0580-pred-2027-may-jun-v2-pkg-basic";
/**
 * A Plus plan for IGCSE Mathematics 0580 in Variant 2 (PC_FIXTURES=1), from which what Plus includes is set up for
 * every paper of the subject (owner briefs "Simplify Student Plan Checkout" and 17 Dec 2026), and the one kind of
 * paid add-on: a Predicted Papers variant at its shop price.
 */
const CHOICE = {
  board: "caie",
  level: "igcse",
  plan: "plus",
  subject: "mathematics-0580",
  answers: "variants:v2",
  variants: PREDICTED,
};
const query = (choice: Record<string, string> = CHOICE) => new URLSearchParams(choice);
const priced = (choice: Record<string, string> = CHOICE): PlanCheckoutResult => planCheckoutFromParams(query(choice), planAddonOffer);

function preview(scenario: GuardianScenario) {
  window.sessionStorage.setItem(PARENT_PREVIEW_KEY, JSON.stringify({ scenario, sections: "ready" }));
}

function renderPortal(pathname: string, page: ReactNode, search = "") {
  nav.pathname = pathname;
  nav.search = new URLSearchParams(search);
  return render(
    <AppProviders>
      <ParentShell>{page}</ParentShell>
    </AppProviders>,
  );
}

function renderCheckout(linkId: string, result: PlanCheckoutResult = priced(), extra: ReactNode = null) {
  return renderPortal(
    planStepHref(linkId, "checkout", query().toString()),
    <>
      <ParentPlanCheckout linkId={linkId} result={result} changeQuery={`${query().toString()}&step=review`} />
      {extra}
    </>,
  );
}

/** Stands in for the student ending the link in their own account (reviewer simulation, G28). */
function StudentEnds({ linkId }: { linkId: string }) {
  const { act: run } = useParentUi();
  return (
    <button type="button" onClick={() => run({ type: "student-end", linkId })}>
      Student ends the link
    </button>
  );
}

/** Everything stored in this tab, apart from the portal's own preview. */
function stored() {
  const out: Record<string, string | null> = {};
  for (const storage of [window.localStorage, window.sessionStorage]) {
    for (let index = 0; index < storage.length; index++) {
      const key = storage.key(index)!;
      if (key !== PARENT_PREVIEW_KEY) out[key] = storage.getItem(key);
    }
  }
  return out;
}

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("network disabled in tests"))));
  nav.push.mockReset();
  nav.replace.mockReset();
  window.sessionStorage.clear();
  window.localStorage.clear();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("a child's plans, as one guardian sees them", () => {
  it("sells plans at the child's own board and level only", () => {
    expect(planTarget(AISHA)).toMatchObject({ board: { slug: "caie" }, level: { id: "igcse" } });
    expect(planTarget(LEO)).toMatchObject({ board: { slug: "caie" }, level: { id: "a-level" } });
    expect(planTarget({ board: "Nowhere", level: "IGCSE" })).toBeNull();
    expect(planTarget({ board: AISHA.board, level: "Grade 9" })).toBeNull();
  });

  it("shows every plan the child holds, and only this guardian's own purchases", () => {
    const mine = plansForGuardian(SAMPLE_FAMILY, AISHA.id, GUARDIAN.address.toUpperCase());
    expect(mine.plans.map((plan) => [plan.planId, plan.subject, plan.status, plan.purchaseRef ?? null])).toEqual([
      ["plus", "Mathematics 0580", "active", "DEMO-GD4-81KC"],
      ["pro", "Physics 0625", "active", null],
    ]);
    expect(mine.purchases.map((purchase) => purchase.ref)).toEqual(["DEMO-GD4-81KC"]);
    // Another guardian of the same child sees the plans, never this guardian's purchase or its reference.
    const theirs = plansForGuardian(SAMPLE_FAMILY, AISHA.id, "other.guardian@example.com");
    expect(theirs.purchases).toEqual([]);
    expect(theirs.plans.every((plan) => !("purchaseRef" in plan))).toBe(true);
    // Nothing else: the plans of another child, or of no child, stay apart.
    expect(plansForGuardian(SAMPLE_FAMILY, MAYA.id, GUARDIAN.address)).toEqual({ plans: [], purchases: [] });
    expect(plansForGuardian(SAMPLE_FAMILY, "lk-00000000", GUARDIAN.address)).toEqual({ plans: [], purchases: [] });
  });

  it("refuses a plan for another level, and a second plan for a subject held (not decided yet)", () => {
    const aisha = plansForGuardian(SAMPLE_FAMILY, AISHA.id, GUARDIAN.address).plans;
    const igcse = { board: "caie", level: "igcse", boardCode: "CAIE", levelName: "IGCSE" };
    expect(beneficiaryProblem(planTarget(AISHA), { ...igcse, subject: "mathematics-0580" }, aisha)).toMatchObject({ kind: "held", plan: { planId: "plus" } });
    expect(beneficiaryProblem(planTarget(AISHA), { ...igcse, subject: "biology-0610" }, aisha)).toBeNull();
    expect(beneficiaryProblem(planTarget(LEO), { ...igcse, subject: "biology-0610" }, [])).toEqual({ kind: "other-level", chosen: "CAIE IGCSE" });
    expect(beneficiaryProblem(null, { ...igcse, subject: null }, [])).toEqual({ kind: "no-plans" });
    // An ended plan doesn't hold the subject.
    const leo = plansForGuardian(SAMPLE_FAMILY, LEO.id, GUARDIAN.address).plans;
    expect(activePlanFor(leo, "mathematics-9709")).toBeNull();
  });

  it("keeps a purchase with its child: the plan steps live under that child, and switching child leaves them", () => {
    expect(planStepHref(AISHA.id, "buy")).toBe(`/parent/children/${AISHA.id}/plan/buy`);
    expect(planStepHref(AISHA.id, "checkout", "?plan=plus")).toBe(`/parent/children/${AISHA.id}/plan/checkout?plan=plus`);
    expect(parentLocation(`/parent/children/${AISHA.id}/plan`)).toEqual({ kind: "child-page", linkId: AISHA.id, page: "plan" });
    expect(parentLocation(`/parent/children/${AISHA.id}/plan/buy`)).toEqual({ kind: "child-page", linkId: AISHA.id, page: "plan", step: "buy" });
    expect(parentLocation(`/parent/children/${AISHA.id}/plan/checkout`)).toEqual({ kind: "child-page", linkId: AISHA.id, page: "plan", step: "checkout" });
    expect(parentLocation(`/parent/children/${AISHA.id}/plan/pay`)).toEqual({ kind: "other" });
    expect(parentLocation(`/parent/children/${AISHA.id}/access/buy`)).toEqual({ kind: "other" });
    // The switcher opens the other child's Student Plan page, never the choice or the checkout.
    for (const step of ["buy", "checkout"] as const) expect(switchChildHref(planStepHref(AISHA.id, step), LEO.id)).toBe(childPageHref(LEO.id, "plan"));
    // The choice never names the child.
    expect([...query().keys()]).toEqual(["board", "level", "plan", "subject", "answers", "variants"]);
  });
});

describe("the Student Plan page", () => {
  it("lists the child's plans with access dates and benefits, the guardian's purchase with its details, and what isn't decided", async () => {
    renderPortal(childPageHref(AISHA.id, "plan"), <ChildPlanPage linkId={AISHA.id} />);
    expect(await screen.findByRole("heading", { level: 1, name: "Student Plan" })).toBeInTheDocument();
    expect(screen.getByText(`${AISHA.name} · ${AISHA.board} · ${AISHA.level}`)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: `Buy a Student Plan for ${AISHA.name}` })).toHaveAttribute("href", planStepHref(AISHA.id, "buy"));

    const plans = within(screen.getByRole("list", { name: `${AISHA.name}’s Student Plans` }));
    const rows = plans.getAllByRole("listitem").filter((item) => item.classList.contains("gd-planrow"));
    expect(rows.map((row) => row.querySelector("h3")!.textContent)).toEqual(["Plus · Mathematics 0580", "Pro · Physics 0625"]);
    expect(rows[0]).toHaveTextContent("Active");
    expect(rows[0]).toHaveTextContent("Access until 30 June 2027 · You bought it on 2 December 2026");
    // The plan someone else bought: its access, never who paid or what it cost.
    expect(rows[1]).toHaveTextContent("Access until 30 June 2027");
    expect(rows[1]).not.toHaveTextContent(/bought|\$/);
    // The plan's complete benefits, one click away.
    const benefits = within(rows[0]!).getByRole("button", { name: /What Plus includes/ });
    expect(benefits).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(benefits);
    expect(benefits).toHaveAttribute("aria-expanded", "true");
    expect(document.getElementById(benefits.getAttribute("aria-controls")!)).toBeVisible();

    // The guardian's own purchase, priced by planQuote from its saved choice.
    const purchases = within(screen.getByRole("list", { name: `Your purchases for ${AISHA.name}` }));
    const purchase = purchases.getAllByRole("listitem")[0]!;
    expect(await within(purchase).findByText("Total $99.00")).toBeInTheDocument();
    expect(purchase).toHaveTextContent("Plus · Mathematics 0580 for Aisha");
    expect(purchase).toHaveTextContent("Reference DEMO-GD4-81KC");
    const view = within(purchase).getByRole("button", { name: /View purchase details/ });
    fireEvent.click(view);
    expect(view).toHaveAttribute("aria-expanded", "true");
    const details = document.getElementById(view.getAttribute("aria-controls")!)!;
    const facts = [...details.querySelectorAll(".gd-facts > div")].map((row) => [row.querySelector("dt")!.textContent, row.querySelector("dd")!.textContent]);
    expect(facts).toEqual([
      ["Purchasing as", "Parent / Guardian · Sam Morgan"],
      ["Student receiving the plan", AISHA.name],
      ["Exam board", "CAIE"],
      ["Qualification", "IGCSE"],
      ["Subject", "Mathematics 0580"],
      ["Student Plan", "Plus"],
      ["Receipt sent to", GUARDIAN.address],
      ["Reference", "DEMO-GD4-81KC"],
    ]);
    expect(details.querySelector(".otot__total dd")).toHaveTextContent("$99.00");

    // Upgrade, renewal, cancellation, refund, replacement and overlap: none is decided, none can be done.
    const undecided = within(screen.getByRole("list", { name: "Plan changes not decided yet" })).getAllByRole("listitem");
    expect(undecided).toHaveLength(6);
    for (const row of undecided) expect(row).toHaveTextContent("Not decided yet");
    expect(screen.queryByRole("button", { name: /upgrade|renew|cancel|refund/i })).toBeNull();
  });

  it("shows an ended plan, a child with no plan, and no purchases", async () => {
    const leo = renderPortal(childPageHref(LEO.id, "plan"), <ChildPlanPage linkId={LEO.id} />);
    const row = (await screen.findByRole("heading", { level: 3, name: "Plus · Mathematics 9709" })).closest("li")!;
    expect(row).toHaveTextContent("Ended");
    expect(row).toHaveTextContent("Access ended 30 June 2026");
    expect(screen.getByText(`You haven’t bought a Student Plan for ${LEO.name}.`)).toBeInTheDocument();
    leo.unmount();

    preview("all-states");
    renderPortal(childPageHref(MAYA.id, "plan"), <ChildPlanPage linkId={MAYA.id} />);
    expect(await screen.findByText(`${MAYA.name} doesn’t hold a Student Plan yet.`)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: `Buy a Student Plan for ${MAYA.name}` })).toBeInTheDocument();
  });

  it("is not available for a pending, ended, unknown or unlinked child, and says nothing about them", async () => {
    const cases: [GuardianScenario, string][] = [
      ["all-states", JONAH.id],
      ["all-states", LEO.id],
      ["ended", LEO.id],
      ["two-children", "lk-00000000"],
      ["two-children", MAYA.id],
      ["no-children", AISHA.id],
    ];
    for (const [scenario, linkId] of cases) {
      preview(scenario);
      const view = renderPortal(childPageHref(linkId, "plan"), <ChildPlanPage linkId={linkId} />);
      expect(await screen.findByRole("heading", { level: 1, name: "This isn’t available" })).toBeInTheDocument();
      expect(document.body.textContent).not.toMatch(/Mathematics 9709|Buy a Student Plan|DEMO-GD4/);
      view.unmount();
      window.sessionStorage.clear();
    }
  });
});

describe("buying a plan for a child: the plans journey at their board and level", () => {
  it("names the child, fixes the board and level, and sends the review to this child's checkout with the same choice", async () => {
    window.localStorage.setItem("pc_selected_board", "edexcel");
    const search = `${query().toString()}&step=review`;
    renderPortal(planStepHref(AISHA.id, "buy"), <ParentPlanBuy linkId={AISHA.id} />, search);
    const title = await screen.findByRole("heading", { level: 1, name: "Buy a Student Plan" });
    // Step 1's focus target is this page's title.
    expect(title).toHaveAttribute("id", PLAN_HERO_ID);
    expect(screen.getByText("Paid by you. Aisha would hold the plan.")).toBeInTheDocument();
    expect(document.querySelector(".gd-buy__for")).toHaveTextContent("For Aisha · CAIE IGCSE");
    expect(screen.getByRole("link", { name: /Aisha’s Student Plan/ })).toHaveAttribute("href", childPageHref(AISHA.id, "plan"));
    // The comparison table is the plans page's only.
    expect(screen.queryByRole("link", { name: /Compare all features/ })).toBeNull();
    const go = await screen.findByRole("link", { name: "Continue to demo checkout" });
    const href = go.getAttribute("href")!;
    expect(href.startsWith(`${planStepHref(AISHA.id, "checkout")}?`)).toBe(true);
    // The student's own href for the same choice, with the same query: the child is in the path, never the choice.
    const student = planCheckoutHref({ board: "caie", level: "igcse", plan: "plus", selection: (priced() as Extract<PlanCheckoutResult, { ok: true }>).selection });
    expect(href.split("?")[1]).toBe(student.split("?")[1]);
    // The site's board choice was neither read nor changed.
    expect(window.localStorage.getItem("pc_selected_board")).toBe("edexcel");
  });

  it("says when the child already holds a plan for the chosen subject", async () => {
    renderPortal(planStepHref(AISHA.id, "buy"), <ParentPlanBuy linkId={AISHA.id} />, "plan=plus&step=add-ons&subject=mathematics-0580");
    const status = await screen.findByText(/Aisha already holds Plus · Mathematics 0580, with access until 30 June 2027/);
    expect(status.closest("[role=status]")).not.toBeNull();
    expect(status).toHaveTextContent("isn’t decided yet");
  });

  it("keeps three steps, the subject and its variants chosen beside Predicted Papers, and a Predicted Papers variant waiting, uncharged, until they are given (owner briefs, 16 and 17 Dec 2026)", async () => {
    // An old link's shop product is dropped: Predicted Papers are the only add-on (owner, 17 Dec 2026).
    const compiled = "caie-igcse-mathematics-0580-compiled-past-papers~0580-yr-y5-p1-v1";
    const view = renderPortal(planStepHref(AISHA.id, "buy"), <ParentPlanBuy linkId={AISHA.id} />, `plan=plus&step=add-ons&variants=${PREDICTED}&products=${compiled}`);
    // No subjects step: a child's plan covers one subject, chosen here (the plans page has a step of its own for it).
    const steps = await screen.findByRole("navigation", { name: "Plan steps" });
    expect(within(steps).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["Student Plan (done)", "2Add-ons", "3Review & checkout"]);
    const sum = screen.getByRole("complementary", { name: "Your Plus plan" });
    const cart = await within(sum).findByRole("list", { name: "Your Predicted Papers" });
    expect(within(cart).getAllByRole("listitem")).toHaveLength(1);
    // The subject alone under "Your Predicted Papers" (owner, 19 Dec 2026), waiting, so with no "Added".
    expect(within(cart).getByRole("listitem")).toHaveTextContent(/^Mathematics 0580Sample/);
    expect(within(cart).getByRole("listitem").querySelector(".spcw-line__added")).toBeNull();
    expect(within(cart).getByRole("listitem")).toHaveTextContent("Not charged yet");
    expect(document.body.textContent).not.toContain("Compiled Past Papers");
    expect(sum).toHaveTextContent("Predicted Papers marked “Not charged yet” wait until your subject and its details are chosen");
    expect(sum.querySelector(".spcw-totals__total")).toHaveTextContent("$99.00");
    // Step 3 offers Predicted Papers only: no product cards and nothing about what's included until there is a subject.
    const main = document.querySelector(".spcw-main")!;
    expect(within(main as HTMLElement).getByRole("heading", { level: 3, name: "Predicted Papers" })).toBeInTheDocument();
    expect(main).not.toHaveTextContent("Included in your plan");
    expect(screen.queryByRole("region", { name: "Compiled Past Papers" })).toBeNull();
    // Before the subject, Predicted Papers stay locked, with a way straight to what comes first.
    const picker = main.querySelector(".spcw-pred .spcw-lock")!;
    expect(picker).toHaveTextContent("Opens once your subject's details are given");
    expect(within(picker as HTMLElement).getAllByRole("button").map((button) => button.textContent)).toEqual(["Choose your subject"]);
    fireEvent.click(within(picker as HTMLElement).getByRole("button", { name: "Choose your subject" }));
    await waitFor(() => expect(document.activeElement).toHaveAttribute("id", "plan-subject"));
    expect(screen.getByRole("combobox", { name: "Subject your plan covers" })).toHaveValue("");
    view.unmount();

    // With the subject chosen, the one question shows beside it: which variants (no zone, papers or tier). The variant still waits.
    const chosen = renderPortal(planStepHref(AISHA.id, "buy"), <ParentPlanBuy linkId={AISHA.id} />, `plan=plus&step=add-ons&subject=mathematics-0580&variants=${PREDICTED}`);
    const question = await screen.findByRole("group", { name: /Select variants for your included study resources\./ });
    expect(within(question).getAllByRole("checkbox").map((box) => box.closest("label")!.textContent)).toEqual(["Variant 1", "Variant 2", "Variant 3"]);
    expect(within(question).getAllByRole("checkbox").every((box) => !(box as HTMLInputElement).checked)).toBe(true);
    expect(screen.queryByText(/administrative zone|Which tier|Which papers/i)).toBeNull();
    expect(within(document.querySelector(".spcw-pred .spcw-lock") as HTMLElement).getByRole("button", { name: "Answer the questions about Mathematics 0580" })).toBeInTheDocument();
    expect(within(screen.getByRole("complementary", { name: "Your Plus plan" })).getByRole("list", { name: "Your Predicted Papers" })).toHaveTextContent("Not charged yet");
    chosen.unmount();

    // Variant given: the summary names it (not what Plus includes, owner 17 Dec 2026), and the Predicted Papers variant is charged at its shop price.
    renderPortal(planStepHref(AISHA.id, "buy"), <ParentPlanBuy linkId={AISHA.id} />, `plan=plus&step=add-ons&subject=mathematics-0580&answers=variants:v2&variants=${PREDICTED}`);
    const side = await screen.findByRole("complementary", { name: "Your Plus plan" });
    await waitFor(() => expect(side.querySelector(".spcw-sum__variants")).toHaveTextContent(/^Study resources for Variant 2$/));
    expect(side).not.toHaveTextContent("Included in your plan");
    expect(side).not.toHaveTextContent("Compiled Past Papers");
    // What Plus includes is still set up for every paper of Variant 2, never charged.
    const result = priced();
    expect(result.ok).toBe(true);
    const compiledLines = result.ok ? result.snapshot.lines.filter((line) => line.kind === "included-product" && line.label === "Mathematics 0580 Compiled Past Papers") : [];
    // Bulk Downloading: every available year, 10 for Mathematics 0580 (owner, 18 Dec 2026).
    expect(compiledLines.map((line) => line.detail)).toEqual([1, 2, 3, 4].map((n) => `Latest 10 years · Paper ${n} · Variant 2`));
    for (const line of compiledLines) expect(line).toMatchObject({ included: true, amount: null });
    expect(within(side).getByRole("list", { name: "Your Predicted Papers" })).not.toHaveTextContent("Not charged yet");
    expect(within(side).getByRole("list", { name: "Your Predicted Papers" })).toHaveTextContent("$11.50");
    expect(side.querySelector(".spcw-totals__total")).toHaveTextContent("$110.50");
  });

  it("is not available for a child the guardian isn't linked to", async () => {
    renderPortal(planStepHref(MAYA.id, "buy"), <ParentPlanBuy linkId={MAYA.id} />);
    expect(await screen.findByRole("heading", { level: 1, name: "This isn’t available" })).toBeInTheDocument();
  });
});

describe("the demo checkout for a child", () => {
  it("keeps the purchaser, the student and the plan apart, asks for no parent email and invites no one", async () => {
    preview("all-states");
    renderCheckout(MAYA.id);
    expect(await screen.findByRole("heading", { level: 1, name: "Checkout" })).toBeInTheDocument();
    const who = screen.getByRole("region", { name: /Purchasing as/ });
    expect(who).toHaveTextContent("Parent / Guardian · Sam Morgan");
    const student = screen.getByRole("region", { name: /Student receiving the plan/ });
    expect(student.querySelector(".cko__acct")).toHaveTextContent(`${MAYA.name}CAIE · IGCSE · Linked since`);
    const facts = [...student.querySelectorAll(".gd-facts > div")].map((row) => [row.querySelector("dt")!.textContent, row.querySelector("dd")!.textContent]);
    expect(facts).toEqual([
      ["Exam board", "CAIE"],
      ["Qualification", "IGCSE"],
      ["Subject", "Mathematics 0580"],
      ["Student Plan", "Plus"],
    ]);
    // Included resources and optional add-ons, apart.
    const review = screen.getByRole("region", { name: /Review and place the demo order/ });
    expect(within(review).getByText("Included resources")).toBeInTheDocument();
    expect(within(review).getByText("Optional add-ons")).toBeInTheDocument();
    expect(within(review).getAllByText("Mathematics 0580 Compiled Past Papers").length).toBeGreaterThan(0);
    // The receipt is the guardian's; there is no parent or guardian email field and no invitation.
    expect(screen.getByLabelText("Your email for the receipt")).toHaveValue(GUARDIAN.address);
    expect(screen.queryByLabelText(/parent or guardian email/i)).toBeNull();
    expect(document.body.textContent).not.toMatch(/invit/i);
    expect([...document.querySelectorAll("input:not([type=radio])")].map((input) => input.id)).toEqual(["gpc-name", "gpc-email"]);
  });

  it("succeeds as a preview only: no plan, order, receipt, invitation or stored change", async () => {
    preview("all-states");
    const before = stored();
    renderCheckout(MAYA.id);
    const place = await screen.findByRole("button", { name: /Place demo order · \$/ });
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    fireEvent.click(place);
    expect(screen.getByRole("button", { name: /Processing demo payment/ })).toBeInTheDocument();
    await act(async () => {
      vi.advanceTimersByTime(DEMO_PROCESSING_MS);
    });
    vi.useRealTimers();
    const done = await screen.findByRole("heading", { level: 1, name: "Demo purchase complete" });
    await waitFor(() => expect(done).toHaveFocus());
    expect(screen.getByText("Demo purchase · not a real purchase")).toBeInTheDocument();
    const facts = [...document.querySelectorAll(".ocf__items .gd-facts > div")].map((row) => row.querySelector("dt")!.textContent);
    expect(facts.slice(0, 2)).toEqual(["Purchasing as", "Student receiving the plan"]);
    expect(screen.getByText(`${GUARDIAN.address} (not sent)`)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: `Back to ${MAYA.name}’s Student Plan` })).toHaveAttribute("href", childPageHref(MAYA.id, "plan"));
    expect(stored()).toEqual(before);
    expect(fetch).not.toHaveBeenCalled();
    expect(nav.push).not.toHaveBeenCalled();
  });

  it("fails, is cancelled, or can't be paid, keeping the choice, then succeeds when paid again", async () => {
    preview("all-states");
    renderCheckout(MAYA.id);
    await screen.findByRole("button", { name: /Place demo order/ });
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const pay = async () => {
      fireEvent.click(screen.getByRole("button", { name: /Place demo order|Try again/ }));
      await act(async () => {
        vi.advanceTimersByTime(DEMO_PROCESSING_MS);
      });
    };
    fireEvent.click(screen.getByRole("radio", { name: /Demo payment fails/ }));
    await pay();
    expect(screen.getByRole("alert")).toHaveTextContent("The demo payment didn’t go through.");
    expect(screen.getByRole("button", { name: /^Try again · \$/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("radio", { name: /Demo payment cancelled/ }));
    expect(screen.getByRole("radio", { name: /Shows what you see if you cancel/ })).toBeChecked();
    await pay();
    expect(screen.getByRole("alert")).toHaveTextContent("The demo payment was cancelled.");

    fireEvent.click(screen.getByRole("radio", { name: /Payment unavailable/ }));
    expect(screen.getByRole("alert")).toHaveTextContent("Payment is unavailable right now");
    expect(screen.getByRole("button", { name: /Place demo order/ })).toBeDisabled();

    fireEvent.click(screen.getByRole("radio", { name: /Demo payment succeeds/ }));
    await pay();
    vi.useRealTimers();
    expect(await screen.findByRole("heading", { level: 1, name: "Demo purchase complete" })).toBeInTheDocument();
  });

  it("checks the receipt address", async () => {
    preview("all-states");
    renderCheckout(MAYA.id);
    const email = await screen.findByLabelText("Your email for the receipt");
    fireEvent.change(email, { target: { value: "not an address" } });
    fireEvent.click(screen.getByRole("button", { name: /Place demo order/ }));
    expect(await screen.findByRole("link", { name: /email/i })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Demo purchase complete" })).toBeNull();
  });

  it("refuses a plan for another level, a subject the child already holds, and a choice that can't be checked out", async () => {
    const leo = renderCheckout(LEO.id);
    expect(await screen.findByRole("heading", { level: 1, name: `This plan isn’t for ${LEO.name}’s level` })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Place demo order/ })).toBeNull();
    leo.unmount();

    const aisha = renderCheckout(AISHA.id);
    expect(await screen.findByRole("heading", { level: 1, name: `${AISHA.name} already has a plan for Mathematics 0580` })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Choose another subject" })).toHaveAttribute("href", planStepHref(AISHA.id, "buy", "plan=plus&step=add-ons"));
    aisha.unmount();

    preview("all-states");
    renderCheckout(MAYA.id, priced({ ...CHOICE, subject: "" }));
    expect(await screen.findByRole("heading", { level: 1, name: "This plan choice can’t be checked out" })).toBeInTheDocument();
    expect(screen.getByText(/Choose the subject your Plus plan covers/)).toBeInTheDocument();
  });

  it("can't be paid for a pending, ended or unknown child", async () => {
    for (const [scenario, linkId] of [
      ["all-states", JONAH.id],
      ["all-states", LEO.id],
      ["two-children", "lk-00000000"],
    ] as const) {
      preview(scenario);
      const view = renderCheckout(linkId);
      expect(await screen.findByRole("heading", { level: 1, name: "This isn’t available" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /Place demo order/ })).toBeNull();
      view.unmount();
      window.sessionStorage.clear();
    }
  });

  it("stops if the link ends before or during the demo payment, and charges nothing", async () => {
    preview("all-states");
    const before = renderCheckout(MAYA.id, priced(), <StudentEnds linkId={MAYA.id} />);
    await screen.findByRole("button", { name: /Place demo order/ });
    fireEvent.click(screen.getByRole("button", { name: "Student ends the link" }));
    expect(await screen.findByRole("heading", { level: 1, name: "This purchase can’t go ahead" })).toBeInTheDocument();
    expect(document.querySelector("main")!.textContent).not.toContain(MAYA.name);
    before.unmount();
    window.sessionStorage.clear();

    preview("all-states");
    renderCheckout(MAYA.id, priced(), <StudentEnds linkId={MAYA.id} />);
    const place = await screen.findByRole("button", { name: /Place demo order/ });
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    fireEvent.click(place);
    fireEvent.click(screen.getByRole("button", { name: "Student ends the link" }));
    await act(async () => {
      vi.advanceTimersByTime(DEMO_PROCESSING_MS);
    });
    vi.useRealTimers();
    expect(await screen.findByRole("heading", { level: 1, name: "This purchase can’t go ahead" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Demo purchase complete" })).toBeNull();
  });
});

describe("one price for the same choice (planQuote)", () => {
  it("costs the same in the parent's journey as in the student's, line for line", async () => {
    // The student's plans page and the parent's buy page, at the same review step.
    window.localStorage.setItem("pc_selected_board", "caie");
    const search = `${query().toString()}&step=review`;
    nav.pathname = "/pricing";
    nav.search = new URLSearchParams(search);
    const pricing = render(
      <AppProviders>
        <PricingPage />
      </AppProviders>,
    );
    const studentHref = (await screen.findByRole("link", { name: "Continue to demo checkout" })).getAttribute("href")!;
    pricing.unmount();
    preview("all-states");
    const buy = renderPortal(planStepHref(MAYA.id, "buy"), <ParentPlanBuy linkId={MAYA.id} />, search);
    const parentHref = (await screen.findByRole("link", { name: "Continue to demo checkout" })).getAttribute("href")!;
    buy.unmount();
    expect(studentHref.split("?")[0]).toBe("/checkout/plan");
    expect(parentHref.split("?")[0]).toBe(planStepHref(MAYA.id, "checkout"));

    // Each checkout page reads its URL the same way: the same snapshot, lines and total.
    const student = planCheckoutFromParams(new URLSearchParams(studentHref.split("?")[1]), planAddonOffer);
    const parent = planCheckoutFromParams(new URLSearchParams(parentHref.split("?")[1]), planAddonOffer);
    expect(student.ok && parent.ok).toBe(true);
    expect(parent).toEqual(student);
    if (!student.ok) return;
    expect(student.snapshot.total).toBeGreaterThan(9900);

    // And both checkouts show the same summary.
    const summary = () => [...document.querySelectorAll(".cko__aside .plines__row, .cko__aside .otot > div")].map((row) => row.textContent);
    const studentView = render(
      <AppProviders>
        <CheckoutFlow plan={{ snapshot: student.snapshot, changeHref: "/pricing", here: studentHref }} />
      </AppProviders>,
    );
    await waitFor(() => expect(summary().length).toBeGreaterThan(1));
    const studentSummary = summary();
    studentView.unmount();
    renderCheckout(MAYA.id, parent);
    await screen.findByRole("button", { name: /Place demo order/ });
    expect(summary()).toEqual(studentSummary);
    expect(screen.getByRole("button", { name: /Place demo order/ })).toHaveTextContent(`$${(student.snapshot.total / 100).toFixed(2)}`);
  });
});
