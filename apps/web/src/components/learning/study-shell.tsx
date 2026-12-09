"use client";

import { LearnerProvider } from "@/components/learner/learner-context";
import { SessionGate } from "@/components/learner/session-gate";
import dynamic from "next/dynamic";
import type { ReactNode } from "react";

const PrototypeStates =
  process.env.NODE_ENV !== "production"
    ? dynamic(() => import("@/components/learner/prototype-states").then((module) => module.PrototypeStates), { ssr: false })
    : null;

/**
 * Full-window study screens in the learner area (Phase 1B.4): topical practice and flashcards. The
 * learner session and sign-in check as in the shell, without the sidebar and top bar, so the
 * question or card gets the whole screen (like the reader and the MCQ workspace). Each screen has
 * its own way back to the topic it came from.
 */
export function StudyShell({ children }: { children: ReactNode }) {
  return (
    <LearnerProvider>
      <div className="lst">
        <SessionGate>{children}</SessionGate>
      </div>
      {process.env.NODE_ENV !== "production" && PrototypeStates ? <PrototypeStates /> : null}
    </LearnerProvider>
  );
}
