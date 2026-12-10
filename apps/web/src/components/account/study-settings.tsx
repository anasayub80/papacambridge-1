"use client";

import { useMySubjects } from "@/components/learner/home-dashboard";
import { useLearner, useLearnerUi } from "@/components/learner/learner-context";
import { PageHead, SampleFootnote } from "@/components/learner/parts";
import { contextLabel, subjectLabel } from "@/data/learner";
import { setStudyPrefs, useStudyPrefs } from "@/lib/learning/prefs";
import { routes } from "@/lib/routes";
import { AccountNote, Row, Rows, SettingsGroup } from "./rows";
import { Choice } from "./choice";

const ON_OFF = [
  { value: "on", label: "On" },
  { value: "off", label: "Off" },
] as const;

const PRACTICE_VIEWS = [
  { value: "focus", label: "One at a time" },
  { value: "continuous", label: "All in a column" },
] as const;

/**
 * Study preferences (Phase 1B.10B): the exam context, subjects, welcome steps and planner goals,
 * reusing the portal's own dialog and pages, plus the reading and practice choices that the note
 * reader and practice workspace already keep. Changing the board or qualification changes what the
 * portal shows first; it never deletes purchases, saved items, history, attempts, plans or progress.
 */
export function StudySettings() {
  const { profile } = useLearner();
  const { setContextOpen } = useLearnerUi();
  const { current, others } = useMySubjects();
  const subjects = [...current, ...others];
  const prefs = useStudyPrefs();
  const context = profile?.board && profile.qualification ? contextLabel(profile.board, profile.qualification) : null;

  return (
    <div className="lpage">
      <PageHead title="Study preferences" lede="Your exam board and subjects, and how PapaCambridge sets out reading and practice for you." />

      <SettingsGroup
        id="study-context"
        title="What you study"
        lede="Changing these changes what the portal shows first. Your purchases, saved items, history, attempts, plans and video progress for every board stay as they are."
      >
        <Rows>
          <Row
            label="Exam board and qualification"
            value={context ?? "Not chosen"}
            end={
              <button type="button" className="btn btn--neutral btn--sm" aria-haspopup="dialog" onClick={() => setContextOpen(true)}>
                Change
              </button>
            }
          />
          <Row
            label="Subjects"
            value={subjects.length ? subjects.map((s) => subjectLabel(s.subject)).join(", ") : "None yet"}
            note={others.length ? "Subjects from another board or qualification are kept and listed in My subjects." : undefined}
            href={routes.learnSubjects()}
          />
          <Row
            label="Welcome steps"
            value={profile?.onboarding === "skipped" ? "Skipped" : "Finished"}
            note="Run them again to choose a board, qualification and subjects step by step."
            href={routes.learnWelcome(routes.learnSettings("study"))}
          />
          <Row
            label="Exam dates and weekly time"
            value="Set in the study planner"
            note="The planner keeps the exam dates you enter and your free time each week."
            href={routes.learnPlanner({ step: "goals" })}
          />
        </Rows>
      </SettingsGroup>

      <SettingsGroup id="study-reading" title="Reading and practice" lede="The same choices as in the note reader and the practice workspace. This browser remembers them.">
        <Rows>
          <Row
            label="Mark note sections read as you scroll"
            note="When on, a section counts as read once you reach its end. You can mark any section unread again."
            end={<Choice label="Mark note sections read as you scroll" value={prefs.autoRead ? "on" : "off"} options={ON_OFF} onChange={(next) => setStudyPrefs({ autoRead: next === "on" })} />}
          />
          <Row
            label="Question view"
            note="How topical questions are set out in practice."
            end={<Choice label="Question view" value={prefs.practiceLayout} options={PRACTICE_VIEWS} onChange={(next) => setStudyPrefs({ practiceLayout: next })} />}
          />
        </Rows>
      </SettingsGroup>

      <AccountNote>
        PapaCambridge only asks for your study choices: no school, year group, date of birth or exam candidate numbers.
      </AccountNote>
      <SampleFootnote>Your board, qualification and subjects are kept in this browser tab. The reading and practice choices are remembered by this browser.</SampleFootnote>
    </div>
  );
}
