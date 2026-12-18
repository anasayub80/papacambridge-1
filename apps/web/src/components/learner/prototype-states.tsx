"use client";

import { ACCESS_STATE_LABELS, type AccessStateId } from "@/data/pro-sessions";
import {
  learnerFixturesStore,
  learnerProfilesStore,
  parseFixtures,
  type ActivityFixture,
  type LearnerFixtures,
  type ProgressFixture,
  type SectionFixture,
} from "@/lib/learner-state";
import { clearFlashcardProgress, loadSampleFlashcardProgress } from "@/lib/learning/flashcard-samples";
import { useStudyOwner } from "@/lib/owner";
import { useTabStore } from "@/lib/tab-store";
import { demoAccountStore, type DemoAccount } from "@/lib/demo-state";
import { routes } from "@/lib/routes";
import { useRadioGroup } from "@papacambridge/ui";
import { FlaskConical, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { useMaybeLearner } from "./learner-context";

const ACCESS: readonly AccessStateId[] = ["free", "active", "expiring", "expired"];
const ACTIVITY: readonly ActivityFixture[] = ["sample", "none"];
const SECTIONS: readonly SectionFixture[] = ["ready", "loading", "error"];
const ACTIVITY_LABELS: Record<ActivityFixture, string> = { sample: "Returning (sample activity)", none: "New (no activity)" };
const SECTION_LABELS: Record<SectionFixture, string> = { ready: "Loaded", loading: "Loading", error: "Failed" };
// Progress views (1B.9): the tab's own records, or generated sample progress shown in their place.
const PROGRESS: readonly ProgressFixture[] = ["records", "sample", "early"];
const PROGRESS_LABELS: Record<ProgressFixture, string> = { records: "Your records", sample: "Sample progress", early: "Early (little practice)" };
const NEW_STUDENT: DemoAccount = { name: "New Student", email: "new.student@example.com", verified: true };

function Choice<T extends string>({ label, values, value, labels, onChange }: { label: string; values: readonly T[]; value: T; labels: Record<T, string>; onChange: (next: T) => void }) {
  const radio = useRadioGroup({ values, value, onChange });
  return (
    <div className="lproto__set">
      <p className="lproto__k">{label}</p>
      <div className="lproto__opts" role="radiogroup" aria-label={label}>
        {values.map((item) => (
          <button key={item} type="button" className="lproto__opt" {...radio(item)} onClick={() => onChange(item)}>
            {labels[item]}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Reviewer-only fixture switcher (rendered only outside production builds): the sample Pro state,
 * whether sample activity shows, and simulated loading or failed dashboard sections. It changes
 * tab-only prototype data, never an account, and is not a production feature.
 */
export function PrototypeStates() {
  const session = useMaybeLearner();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const button = useRef<HTMLButtonElement>(null);
  const fixtures = useTabStore(learnerFixturesStore, parseFixtures);
  const { owner } = useStudyOwner();
  const [cardsNote, setCardsNote] = useState("");

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!session) return null;
  const set = (change: LearnerFixtures) => learnerFixturesStore.update((current) => ({ ...current, ...change }));

  return (
    <div className="lproto">
      {open ? (
        <section className="lproto__panel" id={panelId} aria-label="Prototype states">
          <div className="lproto__head">
            <p className="lproto__title">Prototype states</p>
            <span className="tag tag--amber">Reviewers only</span>
            <button type="button" className="lproto__close" aria-label="Close prototype states" onClick={() => setOpen(false)}>
              <X width={16} height={16} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
          <p className="lproto__note">Development builds only. Changes sample data in this tab; no account changes.</p>
          <Choice label="Student Plan (sample)" values={ACCESS} value={session.accessState} labels={ACCESS_STATE_LABELS} onChange={(access) => set({ access })} />
          <Choice label="Student" values={ACTIVITY} value={session.activity} labels={ACTIVITY_LABELS} onChange={(activity) => set({ activity })} />
          <Choice label="Dashboard sections" values={SECTIONS} value={session.sections} labels={SECTION_LABELS} onChange={(sections) => set({ sections })} />
          <Choice label="Progress" values={PROGRESS} value={fixtures.progress ?? "records"} labels={PROGRESS_LABELS} onChange={(progress) => set({ progress: progress === "records" ? undefined : progress })} />
          <div className="lproto__actions">
            <button
              type="button"
              className="btn btn--neutral btn--sm"
              onClick={() => {
                // A fresh example address with no study preferences, no activity and no purchases.
                learnerProfilesStore.update((list) => list.filter((p) => p.email !== NEW_STUDENT.email));
                learnerFixturesStore.update((current) => ({ ...current, activity: undefined }));
                demoAccountStore.write(NEW_STUDENT);
                setOpen(false);
                router.push(routes.learnWelcome());
              }}
            >
              Restart as a new student
            </button>
            <button
              type="button"
              className="btn btn--neutral btn--sm"
              onClick={() => learnerFixturesStore.write(null)}
            >
              Reset states
            </button>
          </div>
          {/* Flashcards (owner brief, 17 Dec 2026): sample deck states for the signed-in student, or a fresh start. */}
          <div className="lproto__set">
            <p className="lproto__k">Flashcards</p>
            <div className="lproto__actions">
              <button
                type="button"
                className="btn btn--neutral btn--sm"
                onClick={() => {
                  const written = loadSampleFlashcardProgress(owner);
                  setCardsNote(written ? `Sample progress loaded for ${written} topics.` : "No sample decks in this build.");
                }}
              >
                Load sample flashcard progress
              </button>
              <button
                type="button"
                className="btn btn--neutral btn--sm"
                onClick={() => {
                  clearFlashcardProgress(owner);
                  setCardsNote("Flashcard progress cleared in this tab.");
                }}
              >
                Clear flashcard progress
              </button>
            </div>
            <p className="lproto__note" role="status">
              {cardsNote}
            </p>
          </div>
        </section>
      ) : null}
      <button
        ref={button}
        type="button"
        className="lproto__toggle"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((value) => !value)}
      >
        <FlaskConical width={16} height={16} strokeWidth={2} aria-hidden="true" />
        <span>Prototype states</span>
      </button>
    </div>
  );
}
