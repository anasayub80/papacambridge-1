import { ContentBlocks } from "@/components/learning/content/blocks";
import { InlineRun } from "@/components/mcq/solver/content";
import type { SolvedSet } from "@/lib/content/model";

/*
 * Solved answers in review mode (topical and yearly): for each part its answer, the source's
 * "Guidelines to score maximum marks" in their mark groups, and its common mistakes. The source files
 * hold no question text, so the page never pretends to show the question.
 */

const marksLabel = (n: number) => `${n} ${n === 1 ? "mark" : "marks"}`;

export const partAnchor = (id: string) => `p-${id}`;

export function SolvedView({ set }: { set: SolvedSet }) {
  return (
    <>
      {set.parts.map((part) => {
        const anchor = partAnchor(part.id);
        return (
          <section key={part.id} id={anchor} className="ndoc__sec rv-part" aria-labelledby={`${anchor}-h`}>
            <h2 id={`${anchor}-h`} className="ndoc__h">
              <span className="lnote__h-text">Question {part.label}</span>
              {part.marks !== null ? (
                <span className="lnote__mins">
                  <span className="sr-only">, </span>
                  {marksLabel(part.marks)}
                </span>
              ) : null}
            </h2>
            {part.source ? <p className="rv-q__meta">Source as written: {part.source}</p> : null}
            <h3 className="rv-h3">Answer</h3>
            <div className="rv-answer">
              <ContentBlocks blocks={part.answer} headingLevel={4} />
            </div>
            {part.guidelines.length ? (
              <>
                <h3 className="rv-h3">Guidelines to score maximum marks</h3>
                {part.guidelines.map((group, index) => (
                  <div key={index} className="rv-guide">
                    <p className="rv-guide__h">
                      <InlineRun content={group.title} />
                      {group.marks !== null ? (
                        <span className="rv-q__marks">
                          <span className="sr-only">, </span>
                          {marksLabel(group.marks)}
                        </span>
                      ) : null}
                    </p>
                    <ul className="rv-list">
                      {group.points.map((point, i) => (
                        <li key={i}>
                          <InlineRun content={point} />
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </>
            ) : null}
            {part.mistakes.length ? (
              <>
                <h3 className="rv-h3">Common mistakes</h3>
                <ul className="rv-list">
                  {part.mistakes.map((point, i) => (
                    <li key={i}>
                      <InlineRun content={point} />
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </section>
        );
      })}
    </>
  );
}
