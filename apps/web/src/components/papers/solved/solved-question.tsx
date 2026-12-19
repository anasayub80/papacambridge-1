import type { SolvedPaperPart, SolvedPaperQuestionGroup, SolvedPaperVisual } from "@/lib/yearly-solved-papers/model";
import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { SolvedInlineText, SolvedMarkdown } from "./solved-content";

/*
 * One numbered question of a Yearly Solved Past Paper. Reuses the exact printed-page layout of
 * Solve Online (`PaperQuestionView`: `.pa-q`, `.pa-part`, number gutter, part label, marks in
 * brackets), replacing the answer-writing area underneath each part with the actual provided
 * solution, its diagrams/figures and any marking note from the supplied JSON.
 */

export const solvedPartDomId = (partId: string) => `sp-part-${partId}`;
export const solvedPartHeadingId = (partId: string) => `sp-h-${partId}`;

const marksText = (n: number) => `${n} mark${n === 1 ? "" : "s"}`;

function SolvedPartView({
  part,
  visuals,
}: {
  part: SolvedPaperPart;
  visuals: Readonly<Record<string, SolvedPaperVisual>>;
}) {
  const Heading = part.partLabel ? "h3" : "h2";
  const partVisuals = part.visual_ids
    .map((id) => visuals[id])
    .filter((v): v is SolvedPaperVisual => Boolean(v));
  const blocked = part.status !== "verified";

  return (
    <section
      id={solvedPartDomId(part.id)}
      className="pa-part sp-part"
      aria-labelledby={solvedPartHeadingId(part.id)}
      data-status={blocked ? "review" : "verified"}
    >
      <div className="pa-part__head">
        <Heading id={solvedPartHeadingId(part.id)} className="pa-part__label" tabIndex={-1}>
          <span className="sr-only">Question {part.label}</span>
          {part.partLabel ? <span aria-hidden="true">{part.partLabel}</span> : null}
        </Heading>
        <div className="pa-part__stem">
          <SolvedInlineText text={part.task_summary} />
        </div>
        <span className="pa-part__marks pc-tabular" aria-label={marksText(part.marks)}>
          [{part.marks}]
        </span>
      </div>

      <div className="pa-part__body">
        <div className="sp-sol" aria-label={`Solution for question ${part.label}`}>
          <div className="sp-sol__head">
            <span className="sp-sol__label">
              <CheckCircle2 width={15} height={15} strokeWidth={2.2} aria-hidden="true" />
              <span>Solution</span>
            </span>
            {part.command ? <span className="sp-sol__cmd">{part.command}</span> : null}
            {blocked ? (
              <span className="tag tag--amber sp-sol__status">
                <AlertTriangle width={13} height={13} strokeWidth={2.2} aria-hidden="true" />
                <span>Source gap noted</span>
              </span>
            ) : null}
          </div>

          <div className="sp-sol__body">
            <SolvedMarkdown markdown={part.answer_markdown} />
          </div>

          {partVisuals.length > 0 ? (
            <div className="sp-figs">
              {partVisuals.map((visual) => (
                <figure key={visual.id} className="sp-fig">
                  {visual.assetUrl ? (
                    <div className="sp-fig__frame">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={visual.assetUrl}
                        alt={visual.alt_text}
                        loading="lazy"
                        decoding="async"
                      />
                    </div>
                  ) : null}
                  {visual.caption ? <figcaption className="sp-fig__cap">{visual.caption}</figcaption> : null}
                </figure>
              ))}
            </div>
          ) : null}

          {part.marking_note ? (
            <aside className="sp-note" aria-label={`Marking note for question ${part.label}`}>
              <p className="sp-note__head">
                <Info width={15} height={15} strokeWidth={2} aria-hidden="true" />
                <span>Marking note</span>
              </p>
              <div className="sp-note__body">
                <SolvedInlineText text={part.marking_note} />
              </div>
            </aside>
          ) : null}
        </div>
      </div>
    </section>
  );
}

export function SolvedQuestionView({
  group,
  visuals,
}: {
  group: SolvedPaperQuestionGroup;
  visuals: Readonly<Record<string, SolvedPaperVisual>>;
}) {
  const headingId = `sp-q-${group.number}`;
  const firstPart = group.parts[0];
  return (
    <article
      className="pa-q sp-q"
      aria-labelledby={group.single && firstPart ? solvedPartHeadingId(firstPart.id) : headingId}
      data-single={group.single ? "" : undefined}
    >
      {!group.single ? (
        <h2 id={headingId} className="pa-q__num">
          <span className="pa-q__word">Question </span>
          {group.number}
        </h2>
      ) : (
        <span className="pa-q__num" aria-hidden="true">
          <span className="pa-q__word">Question </span>
          {group.number}
        </span>
      )}
      <div className="pa-q__body">
        {group.parts.map((part) => (
          <SolvedPartView key={part.id} part={part} visuals={visuals} />
        ))}
      </div>
    </article>
  );
}
