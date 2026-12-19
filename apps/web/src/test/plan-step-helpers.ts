import { screen, within } from "@testing-library/react";
import { expect } from "vitest";

/*
 * The plans flow shows each step's primary action twice for a pointer or keyboard user: under the step and at the
 * foot of the purchase summary beside it (owner brief "Checkout Flow & Predicted Papers", 18 Dec 2026). Both are the
 * same button with the same handler; the phone and tablet bar's copy is hidden from assistive technology. The
 * Subjects step has none under it (owner brief, 19 Dec 2026): the summary's is its one.
 */

/** The step's own action: under the step, or on the Subjects step the purchase summary's (and none under the step). */
export function stepAction(name: string | RegExp): HTMLElement {
  const all = screen.getAllByRole("button", { name });
  const outside = all.filter((button) => !button.closest("aside"));
  if (document.querySelector('.spcw[data-step="subjects"] .spcw-cols')) {
    expect(outside, `${String(name)} under the Subjects step`).toEqual([]);
    const summary = all.filter((button) => button.closest("aside")?.getAttribute("aria-label") === "Your purchase");
    expect(summary, String(name)).toHaveLength(1);
    return summary[0]!;
  }
  expect(outside, String(name)).toHaveLength(1);
  return outside[0]!;
}

/** The same action at the foot of the purchase summary beside the step. */
export function summaryAction(name: string | RegExp, summary: HTMLElement): HTMLElement {
  return within(summary).getByRole("button", { name });
}
