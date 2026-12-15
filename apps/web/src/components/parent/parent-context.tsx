"use client";

import type { ChildLink, ChildRecord, EndedLink, GuardianIdentity, PendingRequest, SampleFamily } from "@/data/parent/model";
import { isoDate } from "@/lib/calendar-date";
import { createTabStore, useTabStore } from "@/lib/tab-store";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { loadSampleFamily } from "./family";

/* ---------- Reviewer preview (this tab only): which sample scenario and section state shows ---------- */

/**
 * The brief's states (1D.2 §5) plus ended access, each built from the synthetic family:
 * - signed-out: the portal's entry for someone not signed in (S1);
 * - no-children: a new guardian with no linked children (S3);
 * - pending: a request the student has not answered, and no linked child yet;
 * - one-child: one linked child with study (the portal opens their overview);
 * - two-children: two linked children with study (children at a glance, S6);
 * - no-study: one linked child with no study recorded yet;
 * - ended: one child still linked and one whose link ended (their old address is "not available").
 */
export const SCENARIOS = ["two-children", "one-child", "no-study", "no-children", "pending", "ended", "signed-out"] as const;
export type GuardianScenario = (typeof SCENARIOS)[number];

/** How the data sections behave: load, keep loading, or fail once with Try again (the rest still loads). */
export const SECTION_MODES = ["ready", "loading", "error"] as const;
export type SectionMode = (typeof SECTION_MODES)[number];

export interface ParentPreview {
  readonly scenario: GuardianScenario;
  readonly sections: SectionMode;
}

export const DEFAULT_PREVIEW: ParentPreview = { scenario: "two-children", sections: "ready" };

/** The saved preview, honoured only in the fixture environment; elsewhere the default (ignored there). */
export function parsePreview(raw: string): ParentPreview {
  if (process.env.PC_FIXTURES !== "1" || !raw) return DEFAULT_PREVIEW;
  try {
    const value = JSON.parse(raw) as Partial<ParentPreview>;
    return {
      scenario: SCENARIOS.includes(value.scenario as GuardianScenario) ? (value.scenario as GuardianScenario) : DEFAULT_PREVIEW.scenario,
      sections: SECTION_MODES.includes(value.sections as SectionMode) ? (value.sections as SectionMode) : DEFAULT_PREVIEW.sections,
    };
  } catch {
    return DEFAULT_PREVIEW;
  }
}

/** Tab-only (sessionStorage) and separate from every learner and admin store: the portal never reads the student's records. */
export const PARENT_PREVIEW_KEY = "pc_parent_preview_v1";
export const parentPreviewStore = createTabStore<ParentPreview>(PARENT_PREVIEW_KEY, parsePreview, (value) =>
  value.scenario === DEFAULT_PREVIEW.scenario && value.sections === DEFAULT_PREVIEW.sections ? null : JSON.stringify(value),
);

/* ---------- The guardian's view, as a server would answer it ---------- */

export interface GuardianView {
  /** loading: the sample family is still on its way (the shell is already usable). */
  readonly status: "loading" | "signed-out" | "signed-in";
  readonly guardian: GuardianIdentity | null;
  /** Active links only: the child switcher and the only children whose information shows. */
  readonly linked: readonly ChildLink[];
  readonly pending: readonly PendingRequest[];
  readonly ended: readonly EndedLink[];
  /** The sample's last day, for "this week". */
  readonly asOf: string | null;
  readonly note: string | null;
}

const LOADING: GuardianView = { status: "loading", guardian: null, linked: [], pending: [], ended: [], asOf: null, note: null };
const SIGNED_OUT: GuardianView = { status: "signed-out", guardian: null, linked: [], pending: [], ended: [], asOf: null, note: null };

/** One scenario's view of the sample family. Pure, so tests can check each state. */
export function guardianView(family: SampleFamily | null, scenario: GuardianScenario): GuardianView {
  if (!family || scenario === "signed-out") return SIGNED_OUT;
  const [first, second, third] = family.children;
  const base = { status: "signed-in" as const, guardian: family.guardian, pending: [] as PendingRequest[], ended: [] as EndedLink[], asOf: family.asOf, note: family.note };
  switch (scenario) {
    case "no-children":
      return { ...base, linked: [] };
    case "pending":
      return { ...base, linked: [], pending: [family.pending] };
    case "one-child":
      return { ...base, linked: [first!] };
    case "no-study":
      return { ...base, linked: [third!] };
    case "ended":
      return { ...base, linked: [first!], ended: [{ id: second!.id, name: second!.name, ended: isoDate("2026-12-12") }] };
    default:
      return { ...base, linked: [first!, second!] };
  }
}

/** A child's information as the guardian may see it: only through an active link, otherwise "not available". */
export type ChildAccess =
  | { readonly status: "loading" }
  | { readonly status: "unavailable" }
  | { readonly status: "ready"; readonly link: ChildLink; readonly record: ChildRecord | null };

/* ---------- Portal state ---------- */

interface ParentUi {
  readonly preview: ParentPreview;
  setPreview(next: Partial<ParentPreview>): void;
  readonly view: GuardianView;
  /** Fail closed: an ended, unknown or another guardian's link reads the same as a missing one. */
  childAccess(linkId: string): ChildAccess;
  /** Notices the guardian dismissed (this page visit only). */
  readonly dismissed: ReadonlySet<string>;
  dismiss(id: string): void;
  /** Says something to screen readers through the shell's polite live region. */
  announce(message: string): void;
  readonly announcement: string;
}

const ParentContext = createContext<ParentUi | null>(null);

export function ParentProvider({ children }: { children: ReactNode }) {
  const preview = useTabStore(parentPreviewStore, parsePreview);
  const [family, setFamily] = useState<{ ready: boolean; value: SampleFamily | null }>({ ready: false, value: null });
  const [dismissed, setDismissed] = useState<ReadonlySet<string>>(() => new Set());
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    let live = true;
    loadSampleFamily().then(
      (value) => live && setFamily({ ready: true, value }),
      () => live && setFamily({ ready: true, value: null }),
    );
    return () => {
      live = false;
    };
  }, []);

  const setPreview = useCallback((next: Partial<ParentPreview>) => {
    parentPreviewStore.update((current) => ({ ...current, ...next }));
  }, []);

  // Without fixtures there is no guardian at all: the entry shows from the first paint.
  const view = useMemo<GuardianView>(() => {
    if (process.env.PC_FIXTURES !== "1") return SIGNED_OUT;
    return family.ready ? guardianView(family.value, preview.scenario) : LOADING;
  }, [family, preview.scenario]);

  const childAccess = useCallback(
    (linkId: string): ChildAccess => {
      if (view.status === "loading") return { status: "loading" };
      const link = view.linked.find((item) => item.id === linkId);
      if (!link || !family.value) return { status: "unavailable" };
      return { status: "ready", link, record: family.value.records[link.id] ?? null };
    },
    [view, family.value],
  );

  const dismiss = useCallback((id: string) => setDismissed((current) => new Set(current).add(id)), []);
  const announce = useCallback((message: string) => {
    // Cleared first so the same words are read again.
    setAnnouncement("");
    requestAnimationFrame(() => setAnnouncement(message));
  }, []);

  const value = useMemo<ParentUi>(
    () => ({ preview, setPreview, view, childAccess, dismissed, dismiss, announce, announcement }),
    [preview, setPreview, view, childAccess, dismissed, dismiss, announce, announcement],
  );
  return <ParentContext.Provider value={value}>{children}</ParentContext.Provider>;
}

export function useParentUi(): ParentUi {
  const value = useContext(ParentContext);
  if (!value) throw new Error("useParentUi must be used inside ParentProvider");
  return value;
}

/* ---------- Sections that load and fail on their own ---------- */

export type SectionStatus = "loading" | "error" | "ready";

/**
 * One data section's state. `failsInPreview`: this section is one of those the "fail" preview
 * breaks; it fails on its first load and loads on Try again, while every other section is
 * unaffected. Nothing is delayed on purpose: in the ordinary state a section shows as soon as the
 * sample family has arrived.
 */
export function useSectionStatus(failsInPreview = false): { status: SectionStatus; retry: () => void } {
  const { preview, view } = useParentUi();
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  let status: SectionStatus = "ready";
  if (view.status === "loading" || preview.sections === "loading") status = "loading";
  else if (preview.sections === "error" && failsInPreview && attempt === 0) status = "error";
  return { status, retry };
}
