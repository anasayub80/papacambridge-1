import { screen, within } from "@testing-library/react";
import { expect } from "vitest";

/*
 * The plans flow shows each step's primary action twice for a pointer or keyboard user: under the step and at the
 * foot of the purchase summary beside it (owner brief "Checkout Flow & Predicted Papers", 18 Dec 2026). Both are the
 * same button with the same handler; the phone and tablet bar's copy is hidden from assistive technology.
 */

/** The step's own action, under the step (not the purchase summary's copy). */
export function stepAction(name: string | RegExp): HTMLElement {
  const outside = screen.getAllByRole("button", { name }).filter((button) => !button.closest("aside"));
  expect(outside, String(name)).toHaveLength(1);
  return outside[0]!;
}

/** The same action at the foot of the purchase summary beside the step. */
export function summaryAction(name: string | RegExp, summary: HTMLElement): HTMLElement {
  return within(summary).getByRole("button", { name });
}
