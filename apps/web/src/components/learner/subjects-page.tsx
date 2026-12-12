"use client";

import { contextLabel, learnerSubjectHref, resolveSubject, subjectLabel, type LearnerSubject } from "@/data/learner";
import { plural } from "@/data/pro-sessions";
import { updateProfile } from "@/lib/learner-state";
import { X } from "lucide-react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useState } from "react";
import { useMySubjects } from "./home-dashboard";
import { useLearner, useLearnerUi } from "./learner-context";
import { EmptyNote, PageHead, SampleFootnote, Section } from "./parts";
import { SubjectPicker } from "./subject-picker";

// The same counts as the subject's progress page (1B.9), loaded after the list.
const SubjectProgressLine = dynamic(() => import("@/components/progress/home-progress").then((module) => module.SubjectProgressLine), { ssr: false, loading: () => null });

// The board shows only under "Other boards and qualifications"; the current one is in the sidebar.
function SubjectRow({ subject, onRemove, showBoard = false }: { subject: LearnerSubject; onRemove: () => void; showBoard?: boolean }) {
  const meta = [showBoard ? contextLabel(subject.board, subject.qualification.slug) : null, subject.subject.tiers].filter(Boolean).join(" · ");
  return (
    <li className="lsrow">
      <div className="lsrow__body">
        <Link className="lsrow__title" href={learnerSubjectHref(subject.key)}>
          {subjectLabel(subject.subject)}
        </Link>
        {meta ? <p className="lsrow__meta">{meta}</p> : null}
        <SubjectProgressLine subjectKey={subject.key} className="lsrow__progress" />
      </div>
      <button type="button" className="lsrow__remove" aria-label={`Remove ${subjectLabel(subject.subject)} from my subjects`} onClick={onRemove}>
        <X width={18} height={18} strokeWidth={2} aria-hidden="true" />
      </button>
    </li>
  );
}

/** My subjects (Phase 1B.1, trimmed in 1B.11D): the list, with add and remove for the current board and qualification. */
export function SubjectsPage() {
  const { profile } = useLearner();
  const { setContextOpen } = useLearnerUi();
  const { current, others } = useMySubjects();
  const [announce, setAnnounce] = useState("");
  if (!profile) return null;
  const selected = new Set(profile.subjects);
  const hasContext = Boolean(profile.board && profile.qualification);

  const toggle = (key: string, checked: boolean, name?: string) => {
    const next = checked ? [...profile.subjects.filter((k) => k !== key), key] : profile.subjects.filter((k) => k !== key);
    updateProfile(profile, { subjects: next });
    if (name) setAnnounce(`${checked ? "Added" : "Removed"} ${name}.`);
  };

  return (
    <div className="lpage">
      <PageHead
        title="My subjects"
        lede="Open a subject to study it, or add and remove subjects."
      />
      <p className="sr-only" role="status" aria-live="polite">
        {announce}
      </p>
      <div className="lsplit">
        <Section id="subjects-mine" title={current.length || others.length ? `Your subjects (${current.length + others.length})` : "Your subjects"}>
          {current.length || others.length ? (
            <>
              {current.length ? (
                <ul className="lsrows">
                  {current.map((subject) => (
                    <SubjectRow key={subject.key} subject={subject} onRemove={() => toggle(subject.key, false, subjectLabel(subject.subject))} />
                  ))}
                </ul>
              ) : (
                <EmptyNote title={`None for ${hasContext && profile.board && profile.qualification ? contextLabel(profile.board, profile.qualification) : "this board"} yet`}>
                  Choose from the list to add them.
                </EmptyNote>
              )}
              {others.length ? (
                <>
                  <p className="lsrows__k">Other boards and qualifications</p>
                  <ul className="lsrows">
                    {others.map((subject) => (
                      <SubjectRow key={subject.key} subject={subject} showBoard onRemove={() => toggle(subject.key, false, subjectLabel(subject.subject))} />
                    ))}
                  </ul>
                </>
              ) : null}
            </>
          ) : (
            <EmptyNote title="No subjects yet">Choose the subjects you&rsquo;re studying. You can change them at any time.</EmptyNote>
          )}
        </Section>
        <Section
          id="subjects-add"
          title={hasContext && profile.board && profile.qualification ? `Add ${contextLabel(profile.board, profile.qualification)} subjects` : "Add subjects"}
        >
          {hasContext && profile.board && profile.qualification ? (
            <>
              <p className="lsec__lede">
                {current.length ? `${plural(current.length, "subject")} chosen. ` : ""}Ticking a subject adds it straight away.
              </p>
              <SubjectPicker
                board={profile.board}
                qualification={profile.qualification}
                selected={selected}
                label="Subjects"
                onToggle={(key, checked) => {
                  const subject = resolveSubject(key);
                  toggle(key, checked, subject ? subjectLabel(subject.subject) : undefined);
                }}
              />
            </>
          ) : (
            <EmptyNote
              title="Choose an exam board first"
              action={
                <button type="button" className="btn btn--primary btn--sm" aria-haspopup="dialog" onClick={() => setContextOpen(true)}>
                  Choose exam board
                </button>
              }
            >
              Subjects are listed per board and qualification.
            </EmptyNote>
          )}
        </Section>
      </div>
      <SampleFootnote />
    </div>
  );
}
