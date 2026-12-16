/*
 * The demo payment step's outcomes (Phase 1A.7B, Batch 5), shared by the student's checkout and the
 * Parent / Guardian prototype's plan checkout (1D.3C), so both offer the same outcomes and timing.
 * Reviewer choices only: no provider, card, bank or wallet exists anywhere, and nothing is charged.
 * A plain module that loads no account, cart or learner state.
 */

/** How long the simulated processing state shows. Labelled as a simulation; never a real wait. */
export const DEMO_PROCESSING_MS = 1200;

export type DemoOutcome = "approve" | "decline" | "cancel" | "unavailable";

export interface DemoOutcomeOption {
  readonly id: DemoOutcome;
  readonly label: string;
  readonly hint: string;
}

/** The outcomes, worded for the student's checkout (its wording since Batch 5). */
export const DEMO_OUTCOMES: readonly DemoOutcomeOption[] = [
  { id: "approve", label: "Demo payment succeeds", hint: "Shows the demo confirmation. Nothing is charged." },
  { id: "decline", label: "Demo payment fails", hint: "Shows the failure message and Try again." },
  { id: "cancel", label: "Demo payment cancelled", hint: "Shows what students see if they cancel at the payment step." },
  { id: "unavailable", label: "Payment unavailable", hint: "Shows what students see if payments are down." },
];
