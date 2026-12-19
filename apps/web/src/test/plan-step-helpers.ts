import { screen, within } from "@testing-library/react";
import { expect } from "vitest";

/*
 * The plans flow shows each step's primary action twice for a pointer or keyboard user: under the step and at the
 * foot of the purchase summary beside it (owner brief "Checkout Flow & Predicted Papers", 18 Dec 2026). Both are the
 * same button with the same handler; the phone and tablet bar's copy is hidden from assistive technology. The
 * Subjects and Predicted Papers steps have none under them (owner briefs, 19 Dec 2026): the summary's is the one.
 */

/** The step's own action: under the step, or on the Subjects and Predicted Papers steps the purchase summary's (and none under the step). */
export function stepAction(name: string | RegExp): HTMLElement {
  const all = screen.getAllByRole("button", { name });
  const outside = all.filter((button) => !button.closest("aside"));
  const step = document.querySelector('.spcw[data-step="subjects"] .spcw-cols, .spcw[data-step="add-ons"] .spcw-cols');
  if (step) {
    expect(outside, `${String(name)} under the step`).toEqual([]);
    const summary = all.filter((button) => button.closest("aside.spcw-side"));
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
