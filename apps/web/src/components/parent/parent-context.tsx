"use client";

import type { ChildLink, ChildRecord, GuardianIdentity, RelationshipLabel, SampleFamily, SampleInvitation, ShareCategory } from "@/data/parent/model";
import { isoDate } from "@/lib/calendar-date";
import { createTabStore, useTabStore } from "@/lib/tab-store";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useCheckoutInvitations } from "@/lib/guardian-invitation";
import { acceptInvitation, accountLinks, ensureAccount, findAccount, invitationChild, invitationStatus, type InvitationStatus } from "./accounts";
import { loadSampleFamily } from "./family";
import { applyLinkAction, EMPTY_LINKS, type LinkAction, type LinkOutcome, type LinkState } from "./links";
import { plansForGuardian, type ChildPlansView } from "./plans";
import { hiddenFor, scopeRecord, sharedFor } from "./sharing";

/* ---------- Reviewer preview (this tab only): which sample scenario and section state shows ---------- */

/**
 * The brief's states (1D.2 §5) plus ended access, each built from the synthetic family:
 * - signed-out: the portal's entry for someone not signed in (S1);
 * - no-children: a new guardian with no linked children (S3);
 * - pending: a request the student has not answered, and no linked child yet;
 * - one-child: one linked child with study (the portal opens their overview);
 * - two-children: two linked children with study (children at a glance, S6);
 * - no-study: one linked child with no study recorded yet;
 * - ended: one child still linked and one whose link ended (their old address is "not available");
 * - all-states (1D.3): two linked children, a request waiting, one not accepted and an ended link;
 * - shares-less (1D.3): two linked children, one of whom shares less with this guardian (G21);
 * - shares-nothing (1D.4): two linked children, one of whom shares none of the optional categories;
 * - one-subject (1D.4): one linked child with one subject, little practice and no course;
 * - no-subjects (1D.4): one linked child who hasn't added any subjects yet.
 */
export const SCENARIOS = [
  "two-children",
  "one-child",
  "no-study",
  "no-children",
  "pending",
  "ended",
  "all-states",
  "shares-less",
  "shares-nothing",
  "one-subject",
  "no-subjects",
  "signed-out",
] as const;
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

/** The guardian's links (LinkState: linked, pending, not accepted, ended, sharing, history) and who they are. */
export interface GuardianView extends LinkState {
  /** loading: the sample family is still on its way (the shell is already usable). */
  readonly status: "loading" | "signed-out" | "signed-in";
  readonly guardian: GuardianIdentity | null;
  /** The sample's last day, for "this week" and for every simulated change. */
  readonly asOf: string | null;
  readonly note: string | null;
  /** The label of the sample's earlier weeks (1D.4), shown under them. */
  readonly weeksNote: string | null;
}

const LOADING: GuardianView = { status: "loading", guardian: null, ...EMPTY_LINKS, asOf: null, note: null, weeksNote: null };
const SIGNED_OUT: GuardianView = { status: "signed-out", guardian: null, ...EMPTY_LINKS, asOf: null, note: null, weeksNote: null };

/** One scenario's view of the sample family. Pure, so tests can check each state. */
export function guardianView(family: SampleFamily | null, scenario: GuardianScenario): GuardianView {
  if (!family || scenario === "signed-out") return SIGNED_OUT;
  const [first, second, third] = family.children;
  const base: GuardianView = {
    status: "signed-in",
    guardian: family.guardian,
    ...EMPTY_LINKS,
    history: family.history,
    asOf: family.asOf,
    note: family.note,
    weeksNote: family.weeksNote,
  };
  const endedDay = isoDate("2026-12-12");
  const endSecond = { ended: [{ id: second!.id, name: second!.name, ended: endedDay }], history: { ...family.history, [second!.id]: [...(family.history[second!.id] ?? []), { day: endedDay, kind: "ended" as const }] } };
  switch (scenario) {
    case "no-children":
      return base;
    case "pending":
      return { ...base, pending: [family.pending] };
    case "one-child":
      return { ...base, linked: [first!] };
    case "no-study":
      return { ...base, linked: [third!] };
    case "ended":
      return { ...base, linked: [first!], ...endSecond };
    case "all-states":
      return { ...base, linked: [first!, third!], pending: [family.pending], notAccepted: [family.notAccepted], ...endSecond };
    case "shares-less":
      return { ...base, linked: [first!, second!], sharing: { [family.sharesLess.linkId]: family.sharesLess.shared } };
    case "shares-nothing":
      return { ...base, linked: [first!, second!], sharing: { [first!.id]: [] } };
    case "one-subject":
      return { ...base, linked: family.children.filter((child) => child.subjects.length === 1) };
    case "no-subjects":
      return { ...base, linked: family.children.filter((child) => child.subjects.length === 0) };
    default:
      return { ...base, linked: [first!, second!] };
  }
}

/**
 * A child's information as the guardian may see it: only through an active link, otherwise "not
 * available". `record` holds only what the student shares with this guardian; `hidden` names the
 * categories they turned off, which the page shows as "Not shared".
 */
export type ChildAccess =
  | { readonly status: "loading" }
  | { readonly status: "unavailable" }
  | { readonly status: "ready"; readonly link: ChildLink; readonly record: ChildRecord | null; readonly hidden: ReadonlySet<ShareCategory> };

/**
 * A linked child's Student Plans and this guardian's own purchases for them (1D.3C, G25), only
 * through an active link, like everything else about the child: an ended, unknown or another
 * family's link is "not available".
 */
export type ChildPlansAccess =
  | { readonly status: "loading" }
  | { readonly status: "unavailable" }
  | ({ readonly status: "ready"; readonly link: ChildLink } & ChildPlansView);

/** An invitation link, as the sample server answers it (1D.3B). */
export type InvitationLookup =
  | { readonly status: "loading" }
  | { readonly status: Exclude<InvitationStatus, "open">; readonly invitation: SampleInvitation | null }
  | { readonly status: "open"; readonly invitation: SampleInvitation; readonly child: ChildLink };

/* ---------- Portal state ---------- */

interface ParentUi {
  readonly preview: ParentPreview;
  setPreview(next: Partial<ParentPreview>): void;
  readonly view: GuardianView;
  /** Fail closed: an ended, unknown or another guardian's link reads the same as a missing one. */
  childAccess(linkId: string): ChildAccess;
  /** The child's plans and this guardian's purchases for them (1D.3C); fails closed the same way. */
  childPlans(linkId: string): ChildPlansAccess;
  /**
   * A linking step against the sample service (1D.3): the guardian's own actions and, from the
   * reviewer-only panel, the student's simulated answers. In this tab only until the scenario
   * changes or the page reloads; nothing is sent or saved.
   */
  act(action: LinkAction): LinkOutcome;
  /**
   * Guardian accounts (1D.3B), against the sample service: after the address was proved with a
   * one-time code, find its account (or none), sign in to it, or make it (never a second one).
   */
  accountFor(address: string): GuardianIdentity | null;
  signIn(address: string, name?: string): GuardianIdentity | null;
  signOut(): void;
  invitation(token: string): InvitationLookup;
  /** Accept an invitation whose address was proved: signs in to that address's account (made if new). */
  acceptInvite(token: string, label: RelationshipLabel, name?: string): "linked" | "already-linked" | "unavailable";
  declineInvite(token: string): void;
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
  const scenarioView = useMemo<GuardianView>(() => {
    if (process.env.PC_FIXTURES !== "1") return SIGNED_OUT;
    return family.ready ? guardianView(family.value, preview.scenario) : LOADING;
  }, [family, preview.scenario]);
  // Simulated linking changes apply on top of the scenario they were made in; a new scenario starts clean.
  const [changed, setChanged] = useState<{ from: GuardianView; view: GuardianView } | null>(null);
  const view = changed && changed.from === scenarioView ? changed.view : scenarioView;
  // The sample server's accounts and closed invitations, for this tab until reload.
  const [server, setServer] = useState<{ accounts: readonly GuardianIdentity[]; closed: Readonly<Record<string, "used" | "declined">> } | null>(null);
  const accounts = useMemo(() => server?.accounts ?? (family.value ? [family.value.guardian] : []), [server, family.value]);
  const closed = useMemo(() => server?.closed ?? {}, [server]);
  // Invitations a demo Student Plan purchase made in this tab (lib/guardian-invitation.ts).
  const checkout = useCheckoutInvitations();

  const signedInAs = useCallback(
    (account: GuardianIdentity, links: LinkState): GuardianView => ({
      ...links,
      status: "signed-in",
      guardian: account,
      asOf: family.value?.asOf ?? null,
      note: family.value?.note ?? null,
      weeksNote: family.value?.weeksNote ?? null,
    }),
    [family.value],
  );
  const accountFor = useCallback((address: string) => findAccount(accounts, address), [accounts]);
  const signIn = useCallback(
    (address: string, name?: string): GuardianIdentity | null => {
      if (!family.value) return null;
      const existing = findAccount(accounts, address);
      if (!existing && !name) return null;
      const made = ensureAccount(accounts, address, name ?? "");
      if (made.created) setServer({ accounts: made.accounts, closed });
      setChanged({ from: scenarioView, view: signedInAs(made.account, accountLinks(family.value, made.account)) });
      return made.account;
    },
    [accounts, closed, family.value, scenarioView, signedInAs],
  );
  const signOut = useCallback(() => setChanged({ from: scenarioView, view: SIGNED_OUT }), [scenarioView]);
  const invitation = useCallback(
    (token: string): InvitationLookup => {
      if (!family.ready) return { status: "loading" };
      if (!family.value) return { status: "unknown", invitation: null };
      const found = invitationStatus(family.value, token, closed, checkout);
      const child = found.invitation ? invitationChild(family.value, found.invitation, checkout) : null;
      if (found.status === "open" && child) return { status: "open", invitation: found.invitation!, child };
      if (found.status === "open") return { status: "unknown", invitation: null };
      return { status: found.status, invitation: found.invitation };
    },
    [family, closed, checkout],
  );
  const acceptInvite = useCallback(
    (token: string, label: RelationshipLabel, name?: string) => {
      const found = invitation(token);
      if (found.status !== "open" || !family.value) return "unavailable" as const;
      const made = ensureAccount(accounts, found.invitation.address, name ?? "");
      if (made.created && !name) return "unavailable" as const;
      // Signed in to the invited account already: its links go on; otherwise that account's own links.
      const current = view.status === "signed-in" && view.guardian && findAccount([view.guardian], made.account.address) ? view : accountLinks(family.value, made.account);
      const result = acceptInvitation(current, family.value, found.invitation, label, found.child);
      setServer({ accounts: made.accounts, closed: { ...closed, [token]: "used" } });
      setChanged({ from: scenarioView, view: signedInAs(made.account, result.links) });
      return result.outcome;
    },
    [invitation, accounts, closed, family.value, view, scenarioView, signedInAs],
  );
  const declineInvite = useCallback((token: string) => setServer({ accounts, closed: { ...closed, [token]: "declined" } }), [accounts, closed]);

  const act = useCallback(
    (action: LinkAction): LinkOutcome => {
      if (view.status !== "signed-in" || !family.value) return { kind: "none" };
      const { state, outcome } = applyLinkAction(view, action, family.value);
      if (state !== view) setChanged({ from: scenarioView, view: { ...view, ...state } });
      return outcome;
    },
    [view, scenarioView, family.value],
  );

  const childAccess = useCallback(
    (linkId: string): ChildAccess => {
      if (view.status === "loading") return { status: "loading" };
      const link = view.linked.find((item) => item.id === linkId);
      if (!link || !family.value) return { status: "unavailable" };
      const hidden = hiddenFor(sharedFor(view.sharing, link.id));
      return { status: "ready", link, record: scopeRecord(family.value.records[link.id] ?? null, hidden), hidden };
    },
    [view, family.value],
  );

  const childPlans = useCallback(
    (linkId: string): ChildPlansAccess => {
      if (view.status === "loading") return { status: "loading" };
      const link = view.linked.find((item) => item.id === linkId);
      if (!link || !family.value || !view.guardian) return { status: "unavailable" };
      return { status: "ready", link, ...plansForGuardian(family.value, link.id, view.guardian.address) };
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
    () => ({ preview, setPreview, view, childAccess, childPlans, act, accountFor, signIn, signOut, invitation, acceptInvite, declineInvite, dismissed, dismiss, announce, announcement }),
    [preview, setPreview, view, childAccess, childPlans, act, accountFor, signIn, signOut, invitation, acceptInvite, declineInvite, dismissed, dismiss, announce, announcement],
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
