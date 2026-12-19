import PricingPage from "@/app/pricing/page";
import { AppProviders } from "@/components/providers";
import { Configurator, missingText } from "@/components/store/configurator";
import { getProducts, productConfiguration } from "@/data/products";
import { STUDENT_PLAN_TIERS } from "@/data/student-plans";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { startTransition, useEffect, useState, type Context, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/*
 * The owner's brief of 19 Dec 2026 for the Predicted Papers step (`qa/briefs/predicted-papers-labels-cleanup-brief.md`,
 * with a screenshot of the step and five red boxes): no choice repeated after the Exam Session, Variant and Plan
 * headings; no "Predicted Papers:" before the subject in the summary's "Your Predicted Papers"; no Continue under the
 * card (the summary's button is the step's one, as on the Subjects step); "Exam Session" for the session's name; and
 * "Plan" for Predicted Papers' Basic / Standard / Premium, which every other product still calls "Package". Then, asked
 * about a Pro student seeing "Pro" twice, the owner said "Name them apart": the Predicted Papers "Pro" is "Standard"
 * (id `pkg-pro` kept), and the Student Plan is named as one wherever a bare "plan" could now mean either.
 *
 * The router really changes the URL, the page's one record of the choices, as in predicted-papers-live-pricing.test.tsx.
 * Prices and lines come from the fixture data (PC_FIXTURES=1), never here.
 */

type Url = URLSearchParams | Promise<URLSearchParams>;
const nav = vi.hoisted(() => ({
  search: new URLSearchParams(),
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
  nav.search = next;
  startTransition(() => nav.setUrl!(next));
});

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
  vi.stubEnv("PC_FIXTURES", "1");
  return () => vi.unstubAllEnvs();
});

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

/** The owner's screenshot: two O Level subjects on Plus. */
const TWO = "board=caie&level=o-level&plan=plus&step=add-ons&subject=mathematics-syllabus-d-4024&answers=variants%3Av1&subject2=additional-mathematics-4037&answers2=variants%3Av2";
const ONE = "board=caie&level=igcse&plan=plus&step=add-ons&subject=mathematics-0580&answers=variants%3Av2";
const MATHS = "Mathematics (Syllabus D) 4024";
const ADD_MATHS = "Additional Mathematics 4037";

const picker = () => screen.getByRole("group", { name: "Choose your Predicted Papers" });
const groupsOf = () => [...picker().querySelectorAll<HTMLFieldSetElement>("fieldset.cfg__group")];
const pick = (subject: string, group: string, value: RegExp) =>
  fireEvent.click(within(within(picker()).getByRole("group", { name: `${subject} Predicted Papers: ${group}` })).getByRole("radio", { name: value }));
const summary = () => screen.getByRole("complementary", { name: "Your purchase" });
const tabOf = (name: string) => screen.getByRole("tab", { name: new RegExp(`^${name.replace(/[()]/g, "\\$&")}`) });
const stepSection = () => picker().closest<HTMLElement>(".spcw-cols > section")!;

/** Every legend in the open subject's card: the group's name and nothing after it. */
function expectNoEcho(names: readonly string[]) {
  const groups = groupsOf();
  expect(groups.map((group) => group.querySelector("legend")!.textContent)).toEqual(names);
  expect(picker().querySelector(".cfg__legend-val")).toBeNull();
}

describe("Predicted Papers step: the owner's five boxes (19 Dec 2026)", () => {
  it("repeats no choice after the Exam Session, Variant and Plan headings, before or after choosing", async () => {
    renderPage(TWO);
    await screen.findByRole("group", { name: "Choose your Predicted Papers" });
    expectNoEcho(["Exam Session", "Variant", "Plan"]);
    pick(MATHS, "Exam Session", /^May June 2027/);
    pick(MATHS, "Variant", /^Variant 1/);
    pick(MATHS, "Plan", /^Basic/);
    // The choice is in the purchase, and shown only by its chosen tiles.
    expect(nav.search.get("variants")).toBeTruthy();
    expectNoEcho(["Exam Session", "Variant", "Plan"]);
    for (const group of groupsOf()) expect(within(group).getAllByRole("radio").filter((radio) => (radio as HTMLInputElement).checked)).toHaveLength(1);
    // The other subject's card too.
    fireEvent.click(tabOf(ADD_MATHS));
    pick(ADD_MATHS, "Variant", /^Variant 2/);
    expectNoEcho(["Exam Session", "Variant", "Plan"]);
  });

  it("names a subject's Predicted Papers by the subject alone under Your Predicted Papers, with Added after it; Remove still says what it removes", async () => {
    renderPage(TWO);
    await screen.findByRole("group", { name: "Choose your Predicted Papers" });
    pick(MATHS, "Exam Session", /^May June 2027/);
    pick(MATHS, "Variant", /^Variant 1/);
    pick(MATHS, "Plan", /^Basic/);
    const cart = within(summary()).getByRole("list", { name: "Your Predicted Papers" });
    const [row, ...rest] = within(cart).getAllByRole("listitem");
    expect(rest).toEqual([]);
    const name = row!.querySelector(".spcw-line > span")!;
    expect(name.textContent).toBe(`${MATHS} , Added`);
    expect(cart).not.toHaveTextContent("Predicted Papers:");
    expect(within(row!).getByRole("button", { name: /^Remove Predicted Papers: Mathematics \(Syllabus D\) 4024, May June 2027/ })).toBeInTheDocument();
  });

  it("has no Continue or Next subject under the card: the summary's button is the step's one, Next subject until the last subject, and it still stops a half-made choice", async () => {
    renderPage(TWO);
    await screen.findByRole("group", { name: "Choose your Predicted Papers" });
    const navRow = stepSection().querySelector<HTMLElement>(".spcw-nav")!;
    expect(within(navRow).getAllByRole("button").map((button) => button.textContent)).toEqual(["Back to subjects"]);
    expect(within(stepSection()).queryByRole("button", { name: /^(Next subject|Continue to review)$/ })).toBeNull();
    // The summary's own button, the one Tab and screen readers reach; the phone bar's copy stays hidden from them.
    const next = within(summary()).getByRole("button", { name: "Next subject" });
    expect(next.closest(".spcw-sum__act")).not.toBeNull();
    expect(screen.getAllByRole("button", { name: /^(Next subject|Continue to review)$/ })).toEqual([next]);
    const bar = document.querySelector(".spcw-bar")!;
    expect(bar).toHaveAttribute("aria-hidden", "true");
    expect(bar.querySelector("button")).toHaveAttribute("tabindex", "-1");
    // A half-made choice stops it, as before.
    pick(MATHS, "Exam Session", /^May June 2027/);
    fireEvent.click(next);
    expect(tabOf(MATHS)).toHaveAttribute("aria-selected", "true");
    expect(within(picker()).getByText(/to add these Predicted Papers, or clear your choices to continue without them\.$/)).toBeInTheDocument();
    fireEvent.click(within(picker()).getByRole("button", { name: "Clear choices" }));
    fireEvent.click(within(summary()).getByRole("button", { name: "Next subject" }));
    expect(tabOf(ADD_MATHS)).toHaveAttribute("aria-selected", "true");
    // From the last subject: Continue to review, still in the summary only.
    const review = within(summary()).getByRole("button", { name: "Continue to review" });
    expect(within(stepSection()).queryByRole("button", { name: /^(Next subject|Continue to review)$/ })).toBeNull();
    fireEvent.click(review);
    expect(nav.search.get("step")).toBe("review");
  });

  it("with one subject, keeps only Back to subjects under the card, and the summary's Continue to review", async () => {
    renderPage(ONE);
    await screen.findByRole("group", { name: "Choose your Predicted Papers" });
    const navRow = stepSection().querySelector<HTMLElement>(".spcw-nav")!;
    expect(within(navRow).getAllByRole("button").map((button) => button.textContent)).toEqual(["Back to subjects"]);
    const side = screen.getByRole("complementary", { name: "Your Plus plan" });
    expect(screen.getAllByRole("button", { name: "Continue to review" })).toEqual([within(side).getByRole("button", { name: "Continue to review" })]);
  });

  it("shows the summary's button at every width on this step: no rule hides it", () => {
    const css = readFileSync(resolve(import.meta.dirname, "..", "app/pricing/pricing.css"), "utf8");
    expect(css).not.toMatch(/\.spcw-sum__act[^{]*\{[^}]*display: none/);
    // The echo's own colour rule for this card is gone with it.
    expect(css).not.toMatch(/\.spcw-pred \.cfg__legend-val/);
  });
});

describe("Exam Session (owner, 19 Dec 2026)", () => {
  const predicted = () => getProducts().filter((product) => product.type === "predicted-papers");

  it("names the session Exam Session on every CAIE Predicted Papers product, and the other boards' terms the same way", () => {
    const labels = new Map<string, string>();
    for (const product of predicted()) {
      const session = productConfiguration(product.slug)?.groups.find((group) => group.attribute === "session");
      if (session) labels.set(product.slug, session.label);
    }
    expect(labels.size).toBeGreaterThan(10);
    for (const [slug, label] of labels) {
      expect(label, slug).toMatch(/^Exam (Session|Series|Diet)$/);
      if (slug.startsWith("caie-")) expect(label, slug).toBe("Exam Session");
    }
    expect([...labels.values()]).not.toContain("Exam session");
  });

  it("says exam session in lower case inside a sentence", () => {
    const groups = productConfiguration("caie-igcse-mathematics-0580-predicted-papers")!.groups;
    expect(missingText(groups)).toBe("Choose exam session, variant and plan to see the exact price.");
  });

  it("names the plans page's group Exam Session for screen readers, and asks for the exam session in the card's words", async () => {
    renderPage(TWO);
    await screen.findByRole("group", { name: "Choose your Predicted Papers" });
    expect(within(picker()).getByRole("group", { name: `${MATHS} Predicted Papers: Exam Session` })).toBeInTheDocument();
    expect(within(picker()).queryByRole("group", { name: /Exam session/ })).toBeNull();
    pick(MATHS, "Variant", /^Variant 1/);
    expect(picker().closest<HTMLElement>(".spcw-pred__card")!).toHaveTextContent(/Choose the exam session and plan/);
  });
});

describe("Plan (owner, 19 Dec 2026: \"Replace “Package” with “Plan”\" across all Predicted Papers products)", () => {
  it("names Predicted Papers' Basic / Standard / Premium group Plan on every Predicted Papers product, and Package on every other", () => {
    let predicted = 0;
    let others = 0;
    for (const product of getProducts()) {
      const group = productConfiguration(product.slug)?.groups.find((g) => g.attribute === "package");
      if (!group) continue;
      if (product.type === "predicted-papers") {
        predicted += 1;
        expect(group.label, product.slug).toBe("Plan");
      } else {
        others += 1;
        expect(group.label, product.slug).toBe("Package");
      }
      // The values keep their names and ids, and their help still says they are not Student Plans.
      const names = product.type === "predicted-papers" ? ["Basic", "Standard", "Premium"] : ["Basic", "Pro", "Premium"];
      expect(group.values.map((value) => value.label).every((label) => names.includes(label)), product.slug).toBe(true);
      expect(group.values.every((value) => value.id.startsWith("pkg-")), product.slug).toBe(true);
      expect(group.help, product.slug).toBe("Versions of this product only. They are not Student Plans.");
    }
    expect(predicted).toBeGreaterThan(10);
    expect(others).toBeGreaterThan(10);
  });

  it("asks for the Plan on the plans page, by that name for screen readers, with Basic, Standard and Premium", async () => {
    renderPage(TWO);
    await screen.findByRole("group", { name: "Choose your Predicted Papers" });
    const plan = within(picker()).getByRole("group", { name: `${MATHS} Predicted Papers: Plan` });
    expect(plan.querySelector("legend")!.textContent).toBe("Plan");
    expect(within(plan).getAllByRole("radio").map((radio) => radio.closest("label")!.querySelector(".cfg__tile-name, span")!.textContent)).toEqual(["Basic", "Standard", "Premium"]);
    expect(within(picker()).queryByRole("group", { name: /Package/ })).toBeNull();
  });
});

describe("Standard: Predicted Papers plans named apart from the Student Plans (owner, 19 Dec 2026: \"Name them apart\")", () => {
  const STUDENT_PLAN_NAMES = STUDENT_PLAN_TIERS.map((tier) => tier.name);
  /** A Pro student, Mathematics on Standard: the case where "Pro" showed twice. */
  const PRO = TWO.replace("plan=plus", "plan=pro");
  const STANDARD_LINE = "caie-o-level-mathematics-syllabus-d-4024-predicted-papers~caie-o-level-mathematics-syllabus-d-4024-pred-2027-may-jun-v1-pkg-pro";

  it("names no Predicted Papers plan like a Student Plan, on any product; Standard keeps Pro's id, words and contents", () => {
    expect(STUDENT_PLAN_NAMES).toEqual(["Go", "Plus", "Pro", "Ultra"]);
    let products = 0;
    for (const product of getProducts().filter((entry) => entry.type === "predicted-papers")) {
      const plans = productConfiguration(product.slug)?.groups.find((g) => g.attribute === "package");
      if (!plans) continue;
      products += 1;
      for (const value of plans.values) {
        for (const name of STUDENT_PLAN_NAMES) expect(value.label, product.slug).not.toMatch(new RegExp(`\\b${name}\\b`, "i"));
      }
      const standard = plans.values.find((value) => value.id === "pkg-pro")!;
      expect(standard.label, product.slug).toBe("Standard");
      expect(standard.note).toBe("Questions with Mark Scheme and Detailed Answers");
      expect(standard.includes).toEqual(["Predicted papers for the chosen session", "Mark Scheme", "Detailed Answers"]);
    }
    expect(products).toBeGreaterThan(10);
  });

  it("leaves the other products' own Pro package as it is (only Predicted Papers were renamed)", () => {
    const solved = productConfiguration("caie-igcse-mathematics-0580-yearly-solved-papers")!.groups.find((g) => g.attribute === "package")!;
    expect(solved.label).toBe("Package");
    expect(solved.values.map((value) => value.label)).toEqual(["Basic", "Pro", "Premium"]);
  });

  it("shows a Pro student their Pro Student Plan and a Standard Predicted Papers plan, and names the Student Plan in the note", async () => {
    renderPage(PRO);
    await screen.findByRole("group", { name: "Choose your Predicted Papers" });
    pick(MATHS, "Exam Session", /^May June 2027/);
    pick(MATHS, "Variant", /^Variant 1/);
    pick(MATHS, "Plan", /^Standard/);
    const sum = summary();
    const line = await within(sum).findByRole("list", { name: "Your Predicted Papers" });
    expect(line).toHaveTextContent("May June 2027 · Variant 1 · Standard");
    expect(line.textContent).not.toMatch(/\bPro\b/);
    expect(sum).toHaveTextContent("Pro Student Plan");
    expect(sum).toHaveTextContent("Includes sample Predicted Papers prices for this demo. The Student Plan price is the real price.");
    expect(sum.textContent).not.toContain("The plan price");
  });

  it("labels the Student Plan as one on the review, beside the Standard Predicted Papers line", async () => {
    renderPage(`${PRO.replace("step=add-ons", "step=review")}&variants=${encodeURIComponent(STANDARD_LINE)}`);
    const block = await screen.findByRole("region", { name: "Student Plan" });
    const terms = [...block.querySelectorAll("dt")].map((term) => term.textContent);
    expect(terms[0]).toMatch(/^Student Plans?$/);
    expect(terms).not.toContain("Plan");
    expect(document.body.textContent).toMatch(/May June 2027 · Variant 1 · Standard/);
    expect(document.body.textContent).not.toMatch(/Variant 1 · Pro\b/);
  });

  it("never labels the Student Plan a bare \"Plan\" on a purchase screen that lists Predicted Papers", () => {
    const read = (path: string) => readFileSync(resolve(import.meta.dirname, "..", path), "utf8");
    for (const path of ["components/pricing/plan-configurator.tsx", "components/checkout/plan-access-preview.tsx", "components/parent/plan-checkout.tsx", "components/parent/child-plan.tsx"]) {
      expect(read(path), path).not.toMatch(/<dt>\{?(only \? )?"?Plans?"?/);
    }
    for (const path of ["components/pricing/plan-configurator.tsx", "components/checkout/checkout-flow.tsx"]) {
      expect(read(path), path).not.toMatch(/The plan price is|subject's plan price/);
    }
  });
});

describe("the shop's own option picker", () => {
  it("still repeats the choice after its heading by default (product pages), and leaves it out when asked (the plans page)", () => {
    const config = productConfiguration("caie-igcse-mathematics-0580-predicted-papers")!;
    const selection = { session: ["2027-may-jun"] };
    const { container, rerender } = render(<Configurator config={config} selection={selection} onChoose={() => {}} />);
    expect(container.querySelector('[data-group="session"] .cfg__legend-val')).toHaveTextContent("May June 2027");
    rerender(<Configurator config={config} selection={selection} onChoose={() => {}} showChosen={false} />);
    expect(container.querySelector(".cfg__legend-val")).toBeNull();
    expect(container.querySelector('[data-group="session"] legend')!.textContent).toBe("Exam Session");
  });
});
