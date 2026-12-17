"use client";

import type { ChildLink, ChildRecord, GuardianIdentity, RelationshipLabel, SampleFamily, SampleInvitation, ShareCategory } from "@/data/parent/model";
import { isoDate } from "@/lib/calendar-date";
import { createTabStore, useTabStore } from "@/lib/tab-store";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useCheckoutInvitations } from "@/lib/guardian-invitation";
import {
  acceptInvitation,
  accountKey,
  accountLinks,
  ensureAccount,
  findAccount,
  initialsOf,
  invitationChild,
  invitationStatus,
  moveAccountKey,
  sampleAccountKeys,
  type AccountKeys,
  type InvitationStatus,
} from "./accounts";
import { loadSampleFamily } from "./family";
import { applyLinkAction, EMPTY_LINKS, normalizeAddress, type LinkAction, type LinkOutcome, type LinkState } from "./links";
import {
  DEFAULT_PREFERENCES,
  guardianNotifications,
  invitationsTo,
  unreadCount,
  type GuardianNotification,
  type NotificationGroup,
  type NotificationPreferences,
} from "./notifications";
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
  /**
   * The account's own key (1D.6; 1D.7): the sample guardian's is the address their account was made
   * with, a new account's an opaque one (never shown). It stands in for an account id, so an email
   * change never moves the guardian's purchases or links to another account.
   */
  readonly accountAddress: string | null;
  /** The sample's last day, for "this week" and for every simulated change. */
  readonly asOf: string | null;
  readonly note: string | null;
  /** The label of the sample's earlier weeks (1D.4), shown under them. */
  readonly weeksNote: string | null;
}

const LOADING: GuardianView = { status: "loading", guardian: null, accountAddress: null, ...EMPTY_LINKS, asOf: null, note: null, weeksNote: null };
const SIGNED_OUT: GuardianView = { status: "signed-out", guardian: null, accountAddress: null, ...EMPTY_LINKS, asOf: null, note: null, weeksNote: null };

/** One scenario's view of the sample family. Pure, so tests can check each state. */
export function guardianView(family: SampleFamily | null, scenario: GuardianScenario): GuardianView {
  if (!family || scenario === "signed-out") return SIGNED_OUT;
  const [first, second, third] = family.children;
  const base: GuardianView = {
    status: "signed-in",
    guardian: family.guardian,
    accountAddress: family.guardian.address,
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

/** The guardian's notifications (1D.6), scoped when they are read: none while signed out. */
export type NotificationsState =
  | { readonly status: "loading" }
  | { readonly status: "signed-out" }
  | { readonly status: "ready"; readonly items: readonly GuardianNotification[]; readonly unread: number };

/** An invitation to the guardian's own address (1D.6, Children): open, or one that ran out of time. */
export type InvitationToYou = ReturnType<typeof invitationsTo>[number];

/** A change of sign-in email waiting for the code sent to the new address (1D.6, simulated). */
export interface EmailChange {
  readonly address: string;
}

/**
 * State that belongs to one scenario's view: a new scenario (or the sample family arriving) starts it
 * again, like the simulated link changes.
 */
function useScenarioState<T>(scenario: unknown, initial: T): [T, (next: (current: T) => T) => void] {
  const [state, setState] = useState<{ from: unknown; value: T }>({ from: scenario, value: initial });
  const value = state.from === scenario ? state.value : initial;
  const update = useCallback(
    (next: (current: T) => T) => setState((current) => ({ from: scenario, value: next(current.from === scenario ? current.value : initial) })),
    [scenario, initial],
  );
  return [value, update];
}

const NO_IDS: ReadonlySet<string> = new Set();
/** Per-account state, by account key (empty until an account has some). */
const NO_ACCOUNTS: Readonly<Record<string, never>> = {};

/** Only the link state of a guardian's view: what the sample server holds for their account. */
function linkStateOf(state: LinkState): LinkState {
  const { linked, pending, notAccepted, ended, sharing, history, failedCodes, usedCodes } = state;
  return { linked, pending, notAccepted, ended, sharing, history, failedCodes, usedCodes };
}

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
  /** Notifications (1D.6): read through the same link state and sharing scope as every page. */
  readonly notifications: NotificationsState;
  /** Marks notifications read (this tab only). */
  markRead(ids: readonly string[]): void;
  /** Which kinds of notification the guardian wants (S19, this tab only): never more than the student shares. */
  readonly preferences: NotificationPreferences;
  setPreference(group: NotificationGroup, on: boolean): void;
  /** Open and expired invitations to the guardian's own address (1D.6, Children). */
  readonly invitationsToYou: readonly InvitationToYou[];
  /** Changes the guardian's display name (1D.6, simulated in this tab). */
  renameGuardian(name: string): void;
  /** A sign-in email change waiting for its code (1D.6, simulated: nothing is sent). */
  readonly emailChange: EmailChange | null;
  startEmailChange(address: string): void;
  cancelEmailChange(): void;
  /** After the new address's code: the account signs in with it from now on (this tab only). */
  confirmEmailChange(): string | null;
  /** Notices the guardian dismissed (this page visit only). */
  readonly dismissed: ReadonlySet<string>;
  dismiss(id: string): void;
  /** Says something to screen readers through the shell's polite live region. */
  announce(message: string): void;
  readonly announcement: string;
  /**
   * Asks the next page to move focus to its title, for an action whose control leaves with the page
   * (ending access goes to Children). The page takes the request once, when it mounts.
   */
  focusTitleOn(page: "children"): void;
  takeTitleFocus(page: "children"): boolean;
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
  // The sample server's accounts, closed invitations and each account's key by the address it signs in
  // with (1D.7), for this tab until reload.
  const [server, setServer] = useState<{
    accounts: readonly GuardianIdentity[];
    closed: Readonly<Record<string, "used" | "declined">>;
    keys: AccountKeys;
  } | null>(null);
  const accounts = useMemo(() => server?.accounts ?? (family.value ? [family.value.guardian] : []), [server, family.value]);
  const closed = useMemo(() => server?.closed ?? {}, [server]);
  const keys = useMemo(() => server?.keys ?? (family.value ? sampleAccountKeys(family.value) : NO_ACCOUNTS), [server, family.value]);
  // Each account's links as it left them (1D.7, PQA-002): kept when it signs out or another account
  // signs in, and given back at its next sign-in, ended links, sharing and history included. A new
  // scenario starts clean.
  const [savedLinks, setSavedLinks] = useScenarioState<Readonly<Record<string, LinkState>>>(scenarioView, NO_ACCOUNTS);
  // Invitations a demo Student Plan purchase made in this tab (lib/guardian-invitation.ts).
  const checkout = useCheckoutInvitations();

  const signedInAs = useCallback(
    (account: GuardianIdentity, links: LinkState, accountAddress: string = account.address): GuardianView => ({
      ...links,
      status: "signed-in",
      guardian: account,
      accountAddress,
      asOf: family.value?.asOf ?? null,
      note: family.value?.note ?? null,
      weeksNote: family.value?.weeksNote ?? null,
    }),
    [family.value],
  );
  const accountFor = useCallback((address: string) => findAccount(accounts, address), [accounts]);
  /** The saved links, with the signed-in account's as they are now (kept before another account signs in). */
  const remember = useCallback(
    (saved: Readonly<Record<string, LinkState>>) => (view.status === "signed-in" && view.accountAddress ? { ...saved, [view.accountAddress]: linkStateOf(view) } : saved),
    [view],
  );
  /**
   * The links an account holds on the sample server, by its key (1D.7): as it left them, else the
   * scenario's own for the sample guardian, else what the sample starts it with. An address an
   * account gave up has a new key, so it never opens the old account's children, plans or notifications.
   */
  const linksFor = useCallback(
    (saved: Readonly<Record<string, LinkState>>, key: string): LinkState => {
      const kept = saved[key];
      if (kept) return kept;
      if (scenarioView.status === "signed-in" && scenarioView.accountAddress === key) return linkStateOf(scenarioView);
      return family.value ? accountLinks(family.value, key) : EMPTY_LINKS;
    },
    [scenarioView, family.value],
  );
  const signIn = useCallback(
    (address: string, name?: string): GuardianIdentity | null => {
      if (!family.value) return null;
      const existing = findAccount(accounts, address);
      if (!existing && !name) return null;
      const made = ensureAccount(accounts, address, name ?? "");
      const keyed = accountKey(keys, made.account.address);
      if (made.created || keyed.keys !== keys) setServer({ accounts: made.accounts, closed, keys: keyed.keys });
      const saved = remember(savedLinks);
      setSavedLinks(remember);
      setChanged({ from: scenarioView, view: signedInAs(made.account, linksFor(saved, keyed.key), keyed.key) });
      return made.account;
    },
    [accounts, closed, keys, family.value, scenarioView, signedInAs, remember, savedLinks, setSavedLinks, linksFor],
  );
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
      const keyed = accountKey(keys, made.account.address);
      // The invited account's own links: as they are now if it is the one signed in, else as it left them.
      const saved = remember(savedLinks);
      const result = acceptInvitation(linksFor(saved, keyed.key), family.value, found.invitation, label, found.child);
      setSavedLinks(remember);
      setServer({ accounts: made.accounts, closed: { ...closed, [token]: "used" }, keys: keyed.keys });
      setChanged({ from: scenarioView, view: signedInAs(made.account, result.links, keyed.key) });
      return result.outcome;
    },
    [invitation, accounts, closed, keys, family.value, scenarioView, signedInAs, remember, savedLinks, setSavedLinks, linksFor],
  );
  const declineInvite = useCallback((token: string) => setServer({ accounts, closed: { ...closed, [token]: "declined" }, keys }), [accounts, closed, keys]);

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
      return { status: "ready", link, ...plansForGuardian(family.value, link.id, view.accountAddress ?? view.guardian.address) };
    },
    [view, family.value],
  );

  /*
   * Notifications (1D.6): read state and preferences belong to the scenario's view, like link changes,
   * and to one account (1D.7): another account signing in never starts with them.
   */
  const ownKey = view.status === "signed-in" ? view.accountAddress : null;
  const [readBy, setReadBy] = useScenarioState<Readonly<Record<string, ReadonlySet<string>>>>(scenarioView, NO_ACCOUNTS);
  const [preferencesBy, setPreferencesBy] = useScenarioState<Readonly<Record<string, NotificationPreferences>>>(scenarioView, NO_ACCOUNTS);
  const readIds = (ownKey && readBy[ownKey]) || NO_IDS;
  const preferences = (ownKey && preferencesBy[ownKey]) || DEFAULT_PREFERENCES;
  const notifications = useMemo<NotificationsState>(() => {
    if (view.status === "loading") return { status: "loading" };
    if (view.status !== "signed-in" || !view.guardian || !family.value) return { status: "signed-out" };
    const items = guardianNotifications({
      links: view,
      address: view.guardian.address,
      account: view.accountAddress ?? view.guardian.address,
      family: family.value,
      checkout,
      closedInvitations: closed,
      readIds,
      preferences,
    });
    return { status: "ready", items, unread: unreadCount(items) };
  }, [view, family.value, checkout, closed, readIds, preferences]);
  const markRead = useCallback(
    (ids: readonly string[]) =>
      setReadBy((current) => {
        if (!ownKey) return current;
        const mine = current[ownKey] ?? NO_IDS;
        if (ids.every((id) => mine.has(id))) return current;
        const next = new Set(mine);
        for (const id of ids) next.add(id);
        return { ...current, [ownKey]: next };
      }),
    [setReadBy, ownKey],
  );
  const setPreference = useCallback(
    (group: NotificationGroup, on: boolean) =>
      setPreferencesBy((current) => (ownKey ? { ...current, [ownKey]: { ...(current[ownKey] ?? DEFAULT_PREFERENCES), [group]: on } } : current)),
    [setPreferencesBy, ownKey],
  );
  const invitationsToYou = useMemo(
    () => (view.status === "signed-in" && view.guardian && family.value ? invitationsTo(family.value, view.guardian.address, view, closed, checkout) : []),
    [view, family.value, closed, checkout],
  );

  /* The guardian's own account (1D.6): name and sign-in email, simulated in this tab. */
  const replaceGuardian = useCallback(
    (next: GuardianIdentity, keysTo?: AccountKeys) => {
      if (view.status !== "signed-in" || !view.guardian) return;
      const before = normalizeAddress(view.guardian.address);
      setServer({ accounts: accounts.map((account) => (normalizeAddress(account.address) === before ? next : account)), closed, keys: keysTo ?? keys });
      setChanged({ from: scenarioView, view: { ...view, guardian: next } });
    },
    [view, accounts, closed, keys, scenarioView],
  );
  const renameGuardian = useCallback(
    (name: string) => {
      if (!view.guardian) return;
      replaceGuardian({ ...view.guardian, name: name.trim(), initials: initialsOf(name) });
    },
    [view.guardian, replaceGuardian],
  );
  // A change waits for its code under the account that started it (1D.7, PQA-004): signing out ends it,
  // and no other account ever sees or confirms it.
  const [pendingEmail, setPendingEmail] = useScenarioState<{ account: string; address: string } | null>(scenarioView, null);
  const emailChange = useMemo<EmailChange | null>(
    () => (pendingEmail && ownKey && pendingEmail.account === ownKey ? { address: pendingEmail.address } : null),
    [pendingEmail, ownKey],
  );
  const startEmailChange = useCallback(
    (address: string) => setPendingEmail(() => (ownKey ? { account: ownKey, address: normalizeAddress(address) } : null)),
    [setPendingEmail, ownKey],
  );
  const cancelEmailChange = useCallback(() => setPendingEmail(() => null), [setPendingEmail]);
  /** Null when the change can't be made: nothing changes, and the guardian keeps their address. */
  const confirmEmailChange = useCallback((): string | null => {
    if (!emailChange || view.status !== "signed-in" || !view.guardian) return null;
    const address = emailChange.address;
    const current = normalizeAddress(view.guardian.address);
    setPendingEmail(() => null);
    // Another account's address is never taken over (said only after the new address is proved).
    const holder = findAccount(accounts, address);
    if (holder && normalizeAddress(holder.address) !== current) return null;
    // The account's key moves with it: the address given up no longer leads to this account.
    replaceGuardian({ ...view.guardian, address }, moveAccountKey(keys, current, address));
    return address;
  }, [emailChange, view, accounts, keys, replaceGuardian, setPendingEmail]);
  const signOut = useCallback(() => {
    setSavedLinks(remember);
    setPendingEmail(() => null);
    setChanged({ from: scenarioView, view: SIGNED_OUT });
  }, [scenarioView, remember, setSavedLinks, setPendingEmail]);

  const dismiss = useCallback((id: string) => setDismissed((current) => new Set(current).add(id)), []);
  const announce = useCallback((message: string) => {
    // Cleared first so the same words are read again.
    setAnnouncement("");
    requestAnimationFrame(() => setAnnouncement(message));
  }, []);
  // A ref, not state: the request changes nothing on screen, and the next page reads it once.
  const titleFocus = useRef<"children" | null>(null);
  const focusTitleOn = useCallback((page: "children") => {
    titleFocus.current = page;
  }, []);
  const takeTitleFocus = useCallback((page: "children") => {
    if (titleFocus.current !== page) return false;
    titleFocus.current = null;
    return true;
  }, []);

  const value = useMemo<ParentUi>(
    () => ({
      preview,
      setPreview,
      view,
      childAccess,
      childPlans,
      act,
      accountFor,
      signIn,
      signOut,
      invitation,
      acceptInvite,
      declineInvite,
      notifications,
      markRead,
      preferences,
      setPreference,
      invitationsToYou,
      renameGuardian,
      emailChange,
      startEmailChange,
      cancelEmailChange,
      confirmEmailChange,
      dismissed,
      dismiss,
      announce,
      announcement,
      focusTitleOn,
      takeTitleFocus,
    }),
    [
      preview,
      setPreview,
      view,
      childAccess,
      childPlans,
      act,
      accountFor,
      signIn,
      signOut,
      invitation,
      acceptInvite,
      declineInvite,
      notifications,
      markRead,
      preferences,
      setPreference,
      invitationsToYou,
      renameGuardian,
      emailChange,
      startEmailChange,
      cancelEmailChange,
      confirmEmailChange,
      dismissed,
      dismiss,
      announce,
      announcement,
      focusTitleOn,
      takeTitleFocus,
    ],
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
