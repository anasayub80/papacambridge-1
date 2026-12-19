import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import PricingPage from "@/app/pricing/page";
import { AppProviders } from "@/components/providers";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/*
 * The plans page's Subjects step actions (owner brief, 19 Dec 2026; `qa/briefs/plan-subjects-step-actions-brief.md`):
 * no "Continue to Predicted Papers" under the subject list, so the purchase summary's is the step's one, shown at every
 * width; "Change plan" above the subject cards, at the right of the board and qualification.
 */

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

const QUERY = "board=caie&level=igcse&plan=plus&step=subjects&subject=mathematics-0580&answers=variants:v1";

async function renderSubjectsStep() {
  nav.search = new URLSearchParams(QUERY);
  window.localStorage.setItem("pc_selected_board", "caie");
  render(
    <AppProviders>
      <PricingPage />
    </AppProviders>,
  );
  await screen.findByRole("list", { name: "Selected subjects" });
  return screen.getByRole("region", { name: "Choose your subjects" });
}

const lastQuery = () => new URLSearchParams(nav.replace.mock.lastCall![0].split("?")[1]);
const tabbable = (root: HTMLElement) =>
  [...root.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea, [tabindex]")].filter(
    (element) => element.tabIndex >= 0 && !(element as HTMLButtonElement).disabled,
  );

describe("plans page, Subjects step actions (owner brief, 19 Dec 2026)", () => {
  it("puts Change plan at the right of the board and qualification, first in the Tab order, and goes back to the plans", async () => {
    const step = await renderSubjectsStep();
    const back = screen.getByRole("button", { name: "Change plan" });
    // One row above the subject cards: the board and qualification, then Change plan.
    const row = step.querySelector(".spcw-subjects__top")!;
    expect(row.firstElementChild).toHaveClass("spcw-facts");
    expect(row.firstElementChild).toHaveTextContent(/^Exam boardCAIEQualificationIGCSE$/);
    expect(row.lastElementChild).toBe(back);
    const yours = within(step).getByRole("heading", { level: 3, name: "Your subjects" });
    expect(back.compareDocumentPosition(yours) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // Right after the details in the Tab order: the step's first control, before any subject.
    expect(tabbable(step)[0]).toBe(back);
    // Nothing under the subject list any more.
    expect(step.lastElementChild).toHaveClass("spcw-subjects");
    expect(step.querySelector(".spcw-nav")).toBeNull();
    fireEvent.click(back);
    expect(lastQuery().has("step")).toBe(false);
    expect(lastQuery().get("plan")).toBe("plus");
    expect(lastQuery().get("subject")).toBe("mathematics-0580");
  });

  it("has one Continue to Predicted Papers, at the foot of the purchase summary, and none under the subject list", async () => {
    const step = await renderSubjectsStep();
    const [action, ...others] = screen.getAllByRole("button", { name: "Continue to Predicted Papers" });
    expect(others).toEqual([]);
    expect(action!.closest("aside")).toHaveAttribute("aria-label", "Your purchase");
    expect(action!.closest(".spcw-sum__act")).not.toBeNull();
    expect(within(step).queryByRole("button", { name: /Continue/ })).toBeNull();
    // The phone and tablet bar keeps its copy for pointers only, as before.
    const bar = document.querySelector(".spcw-bar")!;
    expect(bar).toHaveAttribute("aria-hidden", "true");
    expect(bar.querySelector("button")).toHaveAttribute("tabindex", "-1");
    fireEvent.click(action!);
    expect(lastQuery().get("step")).toBe("add-ons");
  });

  it("keeps the summary's Continue shown at 1024px and below on the Subjects step, and Change plan at the row's right", () => {
    const css = readFileSync(resolve(import.meta.dirname, "..", "app/pricing/pricing.css"), "utf8");
    const narrow = css.match(/@media \(max-width: 1024px\) \{[^@]*?\.spcw-sum__act \{ display: none; \}[^@]*?\.spcw-bar \{/)?.[0] ?? "";
    expect(narrow).toContain('.spcw[data-step="subjects"] .spcw-sum__act { display: block; }');
    expect(css).toMatch(/\.spcw-subjects__top > \.spcw-back \{ margin-left: auto; \}/);
  });
});
