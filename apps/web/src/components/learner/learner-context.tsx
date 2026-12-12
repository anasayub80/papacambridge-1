"use client";

import type { BoardSlug } from "@/data/boards";
import { contextLabel } from "@/data/learner";
import { demoAccountStore } from "@/lib/demo-state";
import { useLearnerSession, type LearnerSession, type LearnerSessionState } from "@/lib/learner-state";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";

interface LearnerUi {
  readonly state: LearnerSessionState;
  /** The board and qualification dialog (sidebar, phone top bar and dashboard all open the same one). */
  readonly contextOpen: boolean;
  readonly setContextOpen: (open: boolean) => void;
  /** The navigation drawer on tablets and phones. */
  readonly drawerOpen: boolean;
  readonly setDrawerOpen: (open: boolean) => void;
  /** Sign out of the demo and go to the public homepage (the gate does not send you to sign in). */
  readonly signOut: () => void;
  readonly signingOut: RefObject<boolean>;
}

const LearnerContext = createContext<LearnerUi | null>(null);

/** One read of the demo session for the whole portal, plus the shell's shared dialogs. */
export function LearnerProvider({ children }: { children: ReactNode }) {
  const state = useLearnerSession();
  const [contextOpen, setContextOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const router = useRouter();
  const signingOut = useRef(false);
  const signOut = useCallback(() => {
    signingOut.current = true;
    router.push("/");
    demoAccountStore.write(null);
  }, [router]);
  const value = useMemo(
    () => ({ state, contextOpen, setContextOpen, drawerOpen, setDrawerOpen, signOut, signingOut }),
    [state, contextOpen, drawerOpen, signOut],
  );
  return <LearnerContext.Provider value={value}>{children}</LearnerContext.Provider>;
}

export function useLearnerUi(): LearnerUi {
  const ui = useContext(LearnerContext);
  if (!ui) throw new Error("useLearnerUi must be used inside LearnerProvider");
  return ui;
}

/** The ready session, for components that only render behind the session gate. */
export function useLearner(): LearnerSession {
  const { state } = useLearnerUi();
  if (state.status !== "ready") throw new Error("useLearner is only available behind the session gate");
  return state.session;
}

/**
 * "Board · Qualification" for a page's eyebrow, only when the subject is from another board than the
 * student's: the sidebar already names their own (1B.11D/F). Null otherwise, and before the session loads.
 */
export function useOtherBoardLabel(board: BoardSlug, qualification: string): string | null {
  const learner = useMaybeLearner();
  const profile = learner?.profile;
  if (!profile || (profile.board === board && profile.qualification === qualification)) return null;
  return contextLabel(board, qualification);
}

/** The ready session, or null while loading or signed out (for shell parts that render either way). */
export function useMaybeLearner(): LearnerSession | null {
  const { state } = useLearnerUi();
  return state.status === "ready" ? state.session : null;
}
