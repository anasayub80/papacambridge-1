"use client";

import { Camera, Check, CircleHelp, Minus } from "lucide-react";
import { useId, useState } from "react";
import { InlineRun } from "@/components/mcq/solver/content";
import { ContentBlocks } from "@/components/learning/content/blocks";
import type { PartScheme } from "@/data/learning/model";
import type { AnswerFeedback, FeedbackPoint } from "@/lib/assistant/marking/feedback";
import { normaliseAnswer } from "@/lib/assistant/marking/feedback";
import { sampleAnswersFor } from "@/lib/assistant/marking/samples";
import { LinkList, Reactions, SampleLabel } from "./assistant-message";
import type { AssistMarking, AssistSession } from "./assistant-session";

/*
 * Written-answer feedback (Phase 1B.7D). Two parts:
 *  - MarkingStart: what will be marked (the question part, its marks, the answer exactly as
 *    written and its version), what the estimate is and isn't, and the choice between the
 *    student's own answer and a synthetic sample answer. Handwriting is shown as a future option.
 *  - FeedbackView: the structured result, always labelled as sample feedback and an estimate.
 *
 * An estimate never changes the student's own marks, the attempt or progress. The student's
 * answer box is never changed: an improved answer is shown here only.
 */

export const ESTIMATE_LABEL = "AI estimate — check the mark scheme";

const STATUS_TEXT: Readonly<Record<AnswerFeedback["status"], string>> = {
  estimate: "Estimate",
  "low-confidence": "Low confidence: some points could go either way",
  unable: "Not assessed",
  "missing-rubric": "No marking information",
};

const POINT_ICON = { awarded: Check, missed: Minus, unclear: CircleHelp } as const;
const POINT_TEXT = { awarded: "Awarded", missed: "Not shown", unclear: "Unclear" } as const;

/** Which version an answer is: the same text as an earlier one keeps its number. */
export function answerVersion(text: string, earlier: readonly AnswerFeedback[]): number {
  const own = earlier.filter((entry) => !entry.answer.sample);
  const same = own.find((entry) => normaliseAnswer(entry.answer.text) === normaliseAnswer(text));
  if (same) return same.answer.version;
  return own.reduce((max, entry) => Math.max(max, entry.answer.version), 0) + 1;
}

export function MarkingStart({
  marking,
  earlier,
  busy,
  onMark,
}: {
  marking: AssistMarking;
  earlier: readonly AnswerFeedback[];
  busy: boolean;
  onMark: (choice: { text: string; sampleId: string | null; version: number }) => void;
}) {
  const groupId = useId();
  const [choice, setChoice] = useState<string>("own");
  const hasOwn = marking.answer.trim().length > 0;
  const version = answerVersion(marking.answer, earlier);
  const samples = sampleAnswersFor(marking.question.id, marking.part.id);
  const sample = samples.find((entry) => entry.id === choice) ?? null;
  const partName = marking.part.label ? `Part ${marking.part.label}` : "This question";

  return (
    <section className="asst__mark" aria-labelledby={`${groupId}-h`}>
      <h3 id={`${groupId}-h`} className="asst__mark-h">
        Get feedback on your answer
      </h3>
      <dl className="asst__mark-meta">
        <div>
          <dt>Question</dt>
          <dd>
            {marking.question.label} · {partName}
          </dd>
        </div>
        <div>
          <dt>Marks</dt>
          <dd>{marking.part.marks}</dd>
        </div>
        <div>
          <dt>Marked against</dt>
          <dd>The sample mark scheme ({marking.scheme.points.length} marking points)</dd>
        </div>
      </dl>

      <fieldset className="asst__mark-pick">
        <legend>Which answer?</legend>
        <label>
          <input type="radio" name={groupId} value="own" checked={choice === "own"} onChange={() => setChoice("own")} />
          <span>
            Your answer{hasOwn ? ` · version ${version}` : ""}
            <small>{hasOwn ? "Exactly as written in the answer box." : "The answer box is empty."}</small>
          </span>
        </label>
        {samples.map((entry) => (
          <label key={entry.id}>
            <input type="radio" name={groupId} value={entry.id} checked={choice === entry.id} onChange={() => setChoice(entry.id)} />
            <span>
              {entry.label}
              <small>A synthetic answer, to see what feedback looks like.</small>
            </span>
          </label>
        ))}
        <label className="asst__mark-future" aria-disabled="true">
          <Camera width={16} height={16} strokeWidth={2} aria-hidden="true" />
          <span>
            Photo of handwritten work
            <small>Not available: the prototype doesn&rsquo;t take photos or uploads.</small>
          </span>
        </label>
      </fieldset>

      <blockquote className="asst__answer" aria-label="Answer to be marked">
        {choice === "own" ? (hasOwn ? marking.answer : <em>No answer yet. Write one first, or pick a sample answer.</em>) : sample?.text}
      </blockquote>

      <p className="asst__fine">
        An estimate against the sample mark scheme, not an examiner&rsquo;s mark. It won&rsquo;t change your own marks or your progress. In this
        prototype, feedback is written in advance for the sample answers; your own answer gets &ldquo;not assessed&rdquo;.
      </p>
      <button
        type="button"
        className="btn btn--primary btn--sm"
        disabled={busy || (choice === "own" && !hasOwn)}
        onClick={() => (choice === "own" ? onMark({ text: marking.answer, sampleId: null, version }) : sample && onMark({ text: sample.text, sampleId: sample.id, version: 1 }))}
      >
        Get sample feedback
      </button>
    </section>
  );
}

function PointRow({ point, scheme }: { point: FeedbackPoint; scheme: PartScheme | null }) {
  const Icon = POINT_ICON[point.status];
  const schemePoint = scheme?.points.find((entry) => entry.id === point.pointId);
  return (
    <li className="asst__pt" data-status={point.status}>
      <Icon className="asst__pt-ic" width={16} height={16} strokeWidth={2.2} aria-hidden="true" />
      <div>
        <p className="asst__pt-h">
          <span className="sr-only">{POINT_TEXT[point.status]}: </span>
          {schemePoint ? <InlineRun content={schemePoint.c} /> : point.pointId}
          <span className="asst__pt-m" aria-hidden="true">
            {POINT_TEXT[point.status]}
          </span>
        </p>
        <p>
          <InlineRun content={point.comment} />
        </p>
        {point.evidence ? <p className="asst__pt-q">&ldquo;{point.evidence}&rdquo;</p> : null}
      </div>
    </li>
  );
}

export function FeedbackView({
  feedback,
  session,
  latest,
  rated,
  reported,
  onRate,
  onReport,
  versions,
}: {
  feedback: AnswerFeedback;
  session: AssistSession;
  latest: boolean;
  rated: "helpful" | "not-helpful" | undefined;
  reported: string | undefined;
  onRate: (value: "helpful" | "not-helpful" | null) => void;
  onReport: (reason: string) => void;
  /** Earlier feedback for the same part (own answers), oldest first. */
  versions: readonly AnswerFeedback[];
}) {
  const [improved, setImproved] = useState(false);
  const improvedId = useId();
  const scheme = session.marking && session.marking.part.id === feedback.ref.partId ? session.marking.scheme : null;
  const assessed = feedback.estimate !== null;
  const compare = session.controls?.["open-scheme"];
  const retry = session.controls?.["try-again"];
  const earlier = versions.filter((entry) => entry !== feedback && entry.estimate !== null && !entry.answer.sample);

  return (
    <article className="asst__msg asst__fb" aria-label="Sample feedback">
      <SampleLabel kind="feedback" />
      <p className="asst__fb-label">{ESTIMATE_LABEL}</p>
      <div className="asst__fb-score" data-status={feedback.status}>
        <p className="asst__fb-num">
          {assessed ? (
            <>
              <span className="sr-only">Estimated mark: </span>
              {feedback.estimate} / {feedback.max}
            </>
          ) : (
            STATUS_TEXT[feedback.status]
          )}
        </p>
        <p className="asst__fb-status">
          {assessed ? STATUS_TEXT[feedback.status] : null}
          <span>{feedback.answer.sample ? feedback.answer.sample.label : `Your answer · version ${feedback.answer.version}`}</span>
        </p>
      </div>

      <div className="asst__content">
        <p>
          <InlineRun content={feedback.summary} />
        </p>
      </div>

      {feedback.points.length ? (
        <section aria-label="Marking points">
          <h4 className="asst__sub">Marking points</h4>
          <ul className="asst__pts">
            {feedback.points.map((point) => (
              <PointRow key={point.pointId} point={point} scheme={scheme} />
            ))}
          </ul>
        </section>
      ) : null}

      {feedback.mistakes.length ? (
        <section aria-label="Mistakes the mark scheme lists">
          <h4 className="asst__sub">Mistakes the mark scheme lists</h4>
          <ul className="asst__list">
            {feedback.mistakes.map((mistake, index) => (
              <li key={index}>
                <InlineRun content={mistake} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {feedback.improvements.length ? (
        <section aria-label="How to improve">
          <h4 className="asst__sub">How to improve</h4>
          <ul className="asst__list">
            {feedback.improvements.map((tip, index) => (
              <li key={index}>
                <InlineRun content={tip} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {feedback.improved ? (
        <div className="asst__improved">
          <button type="button" className="btn btn--outline btn--sm" aria-expanded={improved} aria-controls={improvedId} onClick={() => setImproved(!improved)}>
            {improved ? "Hide improved answer" : "Review improved answer"}
          </button>
          <div id={improvedId} hidden={!improved}>
            <p className="asst__fine">A synthetic improved answer. Your answer box isn&rsquo;t changed: write your own version.</p>
            <blockquote className="asst__answer">
              <ContentBlocks blocks={feedback.improved} headingLevel={4} />
            </blockquote>
          </div>
        </div>
      ) : null}

      {earlier.length ? (
        <p className="asst__fine">
          Earlier versions in this visit:{" "}
          {earlier.map((entry) => `version ${entry.answer.version}: ${entry.estimate} / ${entry.max}`).join("; ")}.
        </p>
      ) : null}

      {latest && (compare || retry) ? (
        <div className="asst__acts">
          {compare ? (
            <button type="button" className="btn btn--primary btn--sm" onClick={compare.run}>
              {compare.label}
            </button>
          ) : null}
          {retry ? (
            <button type="button" className="btn btn--outline btn--sm" onClick={retry.run}>
              {retry.label}
            </button>
          ) : null}
        </div>
      ) : null}

      <LinkList links={feedback.links} />

      <ul className="asst__limits" aria-label="About this feedback">
        {feedback.limitations.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>

      <Reactions rated={rated} reported={reported} onRate={onRate} onReport={onReport} />
    </article>
  );
}
