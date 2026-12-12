import { runningPass } from "@/data/learner-access";
import type { AccessStateId } from "@/data/pro-sessions";

/*
 * Who may use the study assistant, as the prototype shows it (Phase 1B.7). AI study tools are one
 * of Pro's four core benefits (owner, PRODUCT §2): open while a sample Pro pass runs (ending soon
 * included); guests, Free students and students whose pass ended see a short information state with
 * one way on, never a pop-up. A separately bought course never opens it: buying a course is not Pro.
 * Display only: it grants nothing. Production checks access, limits and the study mode on the server
 * for every request (BLUEPRINT §3).
 *
 * Nothing here limits free study: public past papers, the MCQ solver, reviewed written MCQ
 * explanations, notes, flashcards and self-marking stay as they are.
 */

export interface AssistantViewer {
  readonly signedIn: boolean;
  readonly accessState: AccessStateId;
}

export type AssistantAccess =
  | { readonly status: "checking" }
  | { readonly status: "open"; readonly ending: boolean }
  | { readonly status: "locked"; readonly reason: "guest" | "free" | "expired" };

export function assistantAccess(viewer: AssistantViewer | null): AssistantAccess {
  if (!viewer) return { status: "checking" };
  if (viewer.signedIn && runningPass(viewer.accessState)) return { status: "open", ending: viewer.accessState === "expiring" };
  return { status: "locked", reason: !viewer.signedIn ? "guest" : viewer.accessState === "expired" ? "expired" : "free" };
}

/**
 * Availability states a real service would have, shown only through the reviewer menu (PC_FIXTURES=1).
 * No limit, allowance, price or safety rule is set: these are the screens for when they exist.
 */
export type AvailabilityPreview = "normal" | "slow" | "fail" | "unavailable" | "limit" | "safety";

export const AVAILABILITY_PREVIEWS: ReadonlyArray<{ readonly value: AvailabilityPreview; readonly label: string }> = [
  { value: "normal", label: "Reply at once" },
  { value: "slow", label: "Slow reply (loading, Stop)" },
  { value: "fail", label: "Failed reply (error, Retry)" },
  { value: "unavailable", label: "Assistant unavailable" },
  { value: "limit", label: "Future usage limit reached" },
  { value: "safety", label: "Future safety restriction" },
];
