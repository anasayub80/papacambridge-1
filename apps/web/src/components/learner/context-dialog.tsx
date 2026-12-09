"use client";

import { BoardCheck } from "@/components/header/board-check";
import { rememberStudyContext } from "@/context/board-provider";
import { BOARD_SLUGS, EXAM_BOARDS, type BoardSlug } from "@/data/boards";
import { getQualifications } from "@/data/curriculum";
import { contextLabel, resolveSubject } from "@/data/learner";
import { updateProfile } from "@/lib/learner-state";
import { plural } from "@/data/pro-sessions";
import { ModalDialog, useRadioGroup } from "@papacambridge/ui";
import { useState } from "react";
import { useLearnerUi, useMaybeLearner } from "./learner-context";

/** Board and qualification pickers, shared by the context dialog and onboarding. */
export function BoardRadios({ value, onChange, name }: { value: BoardSlug | null; onChange: (board: BoardSlug) => void; name: string }) {
  const radio = useRadioGroup({ values: BOARD_SLUGS, value: value ?? BOARD_SLUGS[0]!, onChange });
  return (
    <div className="lctx__chips" role="radiogroup" aria-label={name}>
      {EXAM_BOARDS.map((board) => {
        const props = radio(board.slug);
        const checked = board.slug === value;
        return (
          <button
            key={board.slug}
            type="button"
            className="bchip lctx__chip"
            {...props}
            role="radio"
            aria-checked={checked}
            tabIndex={value ? props.tabIndex : board.slug === BOARD_SLUGS[0] ? 0 : -1}
            onClick={() => onChange(board.slug)}
            title={board.name}
          >
            {board.code}
            {checked ? <BoardCheck /> : null}
          </button>
        );
      })}
    </div>
  );
}

export function QualificationRadios({
  board,
  value,
  onChange,
  name,
}: {
  board: BoardSlug;
  value: string | null;
  onChange: (qualification: string) => void;
  name: string;
}) {
  const qualifications = getQualifications(board);
  const slugs = qualifications.map((q) => q.slug);
  const radio = useRadioGroup({ values: slugs, value: value ?? slugs[0] ?? "", onChange });
  return (
    <div className="lctx__chips" role="radiogroup" aria-label={name}>
      {qualifications.map((qualification, index) => {
        const props = radio(qualification.slug);
        const checked = qualification.slug === value;
        return (
          <button
            key={qualification.slug}
            type="button"
            className="bchip lctx__chip"
            {...props}
            role="radio"
            aria-checked={checked}
            tabIndex={value ? props.tabIndex : index === 0 ? 0 : -1}
            onClick={() => onChange(qualification.slug)}
          >
            {qualification.name}
            {checked ? <BoardCheck /> : null}
          </button>
        );
      })}
    </div>
  );
}

function ContextForm({ onDone }: { onDone: () => void }) {
  const session = useMaybeLearner();
  const profile = session?.profile ?? null;
  const [board, setBoard] = useState<BoardSlug | null>(profile?.board ?? null);
  const [qualification, setQualification] = useState<string | null>(profile?.qualification ?? null);
  if (!profile) return null;

  const pickBoard = (next: BoardSlug) => {
    setBoard(next);
    const offered = getQualifications(next);
    // Keep the qualification when the new board offers the same one (e.g. GCSE), else the only one.
    setQualification(offered.some((q) => q.slug === qualification) ? qualification : offered.length === 1 ? offered[0]!.slug : null);
  };
  const ready = board !== null && qualification !== null;
  const subjectsThere = ready
    ? profile.subjects.filter((key) => {
        const s = resolveSubject(key);
        return s?.board === board && s.qualification.slug === qualification;
      }).length
    : 0;

  return (
    <form
      className="lctx"
      onSubmit={(event) => {
        event.preventDefault();
        if (!ready) return;
        updateProfile(profile, { board, qualification });
        rememberStudyContext(board, qualification);
        onDone();
      }}
    >
      <fieldset className="lctx__set">
        <legend className="lctx__legend">Exam board</legend>
        <BoardRadios value={board} onChange={pickBoard} name="Exam board" />
      </fieldset>
      {board ? (
        <fieldset className="lctx__set">
          <legend className="lctx__legend">Qualification</legend>
          <QualificationRadios key={board} board={board} value={qualification} onChange={setQualification} name="Qualification" />
        </fieldset>
      ) : null}
      <p className="lctx__hint" aria-live="polite">
        {ready
          ? subjectsThere
            ? `${contextLabel(board, qualification)}: ${plural(subjectsThere, "subject")} already in your list.`
            : `${contextLabel(board, qualification)}: no subjects yet. You can add them from My subjects.`
          : "Choose a qualification to continue."}{" "}
        Subjects you chose for other boards stay saved.
      </p>
      <div className="lctx__actions">
        <button type="button" className="btn btn--neutral btn--md" onClick={onDone}>
          Cancel
        </button>
        <button type="submit" className="btn btn--primary btn--md" aria-disabled={!ready || undefined}>
          Switch
        </button>
      </div>
    </form>
  );
}

/** "Exam board and qualification": the study context the dashboard and subjects follow. */
export function ContextDialog() {
  const { contextOpen, setContextOpen } = useLearnerUi();
  return (
    <ModalDialog
      open={contextOpen}
      onOpenChange={setContextOpen}
      title="Exam board and qualification"
      description="Your dashboard and subject list follow this choice. The public site remembers it too."
      className="lctx-dialog"
    >
      {contextOpen ? <ContextForm onDone={() => setContextOpen(false)} /> : null}
    </ModalDialog>
  );
}
