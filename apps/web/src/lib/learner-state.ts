"use client";

import { isBoardSlug, type BoardSlug } from "@/data/boards";
import { getQualification } from "@/data/curriculum";
import { resolveSubject, SAMPLE_STUDENT_CONTEXT, SAMPLE_STUDENT_SUBJECTS, type SubjectKey } from "@/data/learner";
import { SAMPLE_PASSES, type AccessStateId, type SessionPass } from "@/data/pro-sessions";
import { useCallback, useSyncExternalStore } from "react";
import { isSignedIn, SAMPLE_STUDENT, useDemoAccount, type DemoAccount } from "./demo-state";
import { RAIL_ATTRIBUTE, SIDEBAR_KEY } from "./learner-paths";
import { createTabStore, useHydrated, useTabStore } from "./tab-store";

/*
 * Learner portal prototype state (Phase 1B.1), kept in this tab like the demo account
 * (sessionStorage) and never sent anywhere. It is not a session or an authorization check: any
 * signed-in demo account sees the portal, and the server enforces nothing.
 *
 * - Profiles: study preferences per demo address (board, qualification, subjects, whether
 *   onboarding was finished or skipped). Signing out keeps them, so signing back in with the same
 *   address skips onboarding. Only study choices are kept: no school, phone or date of birth.
 * - Prototype fixtures: which sample Pro state and sample activity the portal shows. Reviewers
 *   change them with the dev-only "Prototype states" panel; there is no production control.
 */

/* ---------- Profiles ---------- */

export interface LearnerProfile {
  readonly email: string;
  readonly onboarding: "done" | "skipped";
  readonly board: BoardSlug | null;
  readonly qualification: string | null;
  readonly subjects: readonly SubjectKey[];
}

export const LEARNER_PROFILES_KEY = "pc_learner_profiles_v1";
const MAX_PROFILES = 8;
const MAX_SUBJECTS = 60;

function cleanProfile(value: unknown): LearnerProfile | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  if (typeof raw.email !== "string" || raw.email.length > 120) return null;
  if (raw.onboarding !== "done" && raw.onboarding !== "skipped") return null;
  const board = isBoardSlug(raw.board) ? raw.board : null;
  const qualification =
    board && typeof raw.qualification === "string" && getQualification(board, raw.qualification) ? raw.qualification : null;
  const subjects = Array.isArray(raw.subjects)
    ? [...new Set(raw.subjects.filter((key): key is string => typeof key === "string" && resolveSubject(key) !== null))].slice(0, MAX_SUBJECTS)
    : [];
  return { email: raw.email, onboarding: raw.onboarding, board, qualification, subjects };
}

export function parseProfiles(raw: string): LearnerProfile[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(cleanProfile).filter((p): p is LearnerProfile => p !== null).slice(0, MAX_PROFILES);
  } catch {
    return [];
  }
}

export const learnerProfilesStore = createTabStore<LearnerProfile[]>(LEARNER_PROFILES_KEY, parseProfiles, (list) =>
  list.length ? JSON.stringify(list) : null,
);

/** The ready-made returning student: finished onboarding with three CAIE IGCSE subjects. */
export const SAMPLE_PROFILE: LearnerProfile = {
  email: SAMPLE_STUDENT.email,
  onboarding: "done",
  board: SAMPLE_STUDENT_CONTEXT.board,
  qualification: SAMPLE_STUDENT_CONTEXT.qualification,
  subjects: SAMPLE_STUDENT_SUBJECTS,
};

/** A stored profile for this address, else the sample student's, else none (a new student). */
export function profileFor(email: string | null | undefined, profiles: readonly LearnerProfile[]): LearnerProfile | null {
  if (!email) return null;
  const address = email.toLowerCase();
  return profiles.find((p) => p.email === address) ?? (address === SAMPLE_PROFILE.email ? SAMPLE_PROFILE : null);
}

export function saveProfile(profile: LearnerProfile): void {
  const email = profile.email.toLowerCase();
  learnerProfilesStore.update((list) => [{ ...profile, email }, ...list.filter((p) => p.email !== email)].slice(0, MAX_PROFILES));
}

/** A copy of the profile with one change, for the profile's own address. */
export function updateProfile(profile: LearnerProfile, change: Partial<Omit<LearnerProfile, "email">>): void {
  saveProfile({ ...profile, ...change });
}

/* ---------- Prototype fixtures (dev-only controls) ---------- */

export type ActivityFixture = "sample" | "none";
export type SectionFixture = "ready" | "loading" | "error";
/** Progress views (1B.9): the student's own records, or generated sample progress shown instead. */
export type ProgressFixture = "records" | "sample" | "early";

export interface LearnerFixtures {
  readonly access?: AccessStateId;
  readonly activity?: ActivityFixture;
  readonly sections?: SectionFixture;
  readonly progress?: ProgressFixture;
}

export const LEARNER_FIXTURES_KEY = "pc_learner_fixtures_v1";
const ACCESS_IDS: readonly AccessStateId[] = ["free", "active", "expiring", "expired"];

export function parseFixtures(raw: string): LearnerFixtures {
  if (!raw) return {};
  try {
    const value = JSON.parse(raw) as Record<string, unknown> | null;
    if (!value || typeof value !== "object") return {};
    return {
      ...(ACCESS_IDS.includes(value.access as AccessStateId) ? { access: value.access as AccessStateId } : {}),
      ...(value.activity === "sample" || value.activity === "none" ? { activity: value.activity } : {}),
      ...(value.sections === "ready" || value.sections === "loading" || value.sections === "error" ? { sections: value.sections } : {}),
      ...(value.progress === "sample" || value.progress === "early" ? { progress: value.progress } : {}),
    };
  } catch {
    return {};
  }
}

export const learnerFixturesStore = createTabStore<LearnerFixtures>(LEARNER_FIXTURES_KEY, parseFixtures, (value) =>
  Object.keys(value).length ? JSON.stringify(value) : null,
);

/* ---------- The session the portal renders ---------- */

export interface LearnerSession {
  readonly account: DemoAccount;
  /** Null until onboarding is finished or skipped. */
  readonly profile: LearnerProfile | null;
  readonly accessState: AccessStateId;
  /** The sample exam-session pass for that state (fixed sample dates). Null for a free student. */
  readonly access: SessionPass | null;
  /** Whether the sample activity, purchases and progress show. */
  readonly activity: ActivityFixture;
  readonly sections: SectionFixture;
}

export type LearnerSessionState =
  | { readonly status: "loading" }
  | { readonly status: "signed-out" }
  | { readonly status: "ready"; readonly session: LearnerSession };

/**
 * The demo account plus its learner profile and fixtures. "loading" during the server render and
 * hydration (tab state is only known afterwards); "signed-out" without a verified demo account.
 */
export function useLearnerSession(): LearnerSessionState {
  const hydrated = useHydrated();
  const account = useDemoAccount();
  const profiles = useTabStore(learnerProfilesStore, parseProfiles);
  const fixtures = useTabStore(learnerFixturesStore, parseFixtures);
  if (!hydrated) return { status: "loading" };
  if (!account || !isSignedIn(account)) return { status: "signed-out" };
  const sample = account.email.toLowerCase() === SAMPLE_STUDENT.email;
  const accessState = fixtures.access ?? "free";
  return {
    status: "ready",
    session: {
      account,
      profile: profileFor(account.email, profiles),
      accessState,
      access: SAMPLE_PASSES[accessState],
      activity: fixtures.activity ?? (sample ? "sample" : "none"),
      sections: fixtures.sections ?? "ready",
    },
  };
}

/* ---------- Desktop sidebar: expanded or rail (a display preference, kept on this device) ---------- */

const SIDEBAR_EVENT = "pc:learn-sidebar";

function readRail(): boolean {
  return document.documentElement.hasAttribute(RAIL_ATTRIBUTE);
}

function subscribeRail(callback: () => void): () => void {
  window.addEventListener(SIDEBAR_EVENT, callback);
  return () => window.removeEventListener(SIDEBAR_EVENT, callback);
}

/** [collapsed, toggle]: false on the server, so the first paint is the expanded sidebar. */
export function useSidebarRail(): [boolean, () => void] {
  const rail = useSyncExternalStore(subscribeRail, readRail, () => false);
  const toggle = useCallback(() => {
    const next = !readRail();
    document.documentElement.toggleAttribute(RAIL_ATTRIBUTE, next);
    try {
      if (next) window.localStorage.setItem(SIDEBAR_KEY, "rail");
      else window.localStorage.removeItem(SIDEBAR_KEY);
    } catch {
      /* storage blocked: the rail still changes for this visit */
    }
    window.dispatchEvent(new Event(SIDEBAR_EVENT));
  }, []);
  return [rail, toggle];
}
