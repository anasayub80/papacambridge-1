import { sectionMarks, type PaperCrop, type PaperDocument } from "@/lib/content/model";

/*
 * A predicted or practice paper in review mode: its sections, and for each question the source's own
 * images of the question and its mark scheme (cropped per question by the importer). `view` shows
 * the questions, the mark schemes or both.
 */

export type PaperViewMode = "both" | "questions" | "schemes";

const marksLabel = (n: number) => `${n} ${n === 1 ? "mark" : "marks"}`;

function Crops({ crops, alt }: { crops: readonly PaperCrop[]; alt: string }) {
  if (!crops.length) return <p className="ndoc__todo">Not found in the source.</p>;
  return (
    <div className="rv-crops">
      {crops.map((crop, index) => (
        // eslint-disable-next-line @next/next/no-img-element -- review-only images from a route handler; sizes are known
        <img
          key={crop.src}
          src={crop.src}
          width={crop.width}
          height={crop.height}
          alt={crops.length > 1 ? `${alt}, part ${index + 1} of ${crops.length}` : alt}
          loading="lazy"
          decoding="async"
          className="rv-crop"
        />
      ))}
    </div>
  );
}

export function PaperView({ paper, view }: { paper: PaperDocument; view: PaperViewMode }) {
  return (
    <>
      {paper.sections.map((section, si) => {
        const headingId = `sec-${si + 1}-h`;
        return (
          <section key={section.title} id={`sec-${si + 1}`} className="ndoc__sec rv-sec" aria-labelledby={headingId}>
            <h2 id={headingId} className="ndoc__h">
              <span className="lnote__h-text">{section.title}</span>
              <span className="lnote__mins">
                <span className="sr-only">, </span>
                {section.questions.length} questions · {marksLabel(sectionMarks(section))}
              </span>
            </h2>
            <ol className="rv-qs">
              {section.questions.map((q) => {
                const name = `Question ${q.number} of ${paper.label}${paper.sections.length > 1 ? `, ${section.title}` : ""}`;
                const schemeDiffers = q.markSchemeMarks !== null && q.marks !== null && q.markSchemeMarks !== q.marks;
                return (
                  <li key={q.id} id={q.id} className="rv-q">
                    <h3 className="rv-q__h">
                      Question {q.number}
                      {q.marks !== null ? (
                        <span className="rv-q__marks">
                          <span className="sr-only">, </span>
                          {marksLabel(q.marks)}
                        </span>
                      ) : null}
                    </h3>
                    {q.topic ? <p className="rv-q__meta">Topic (reviewer&rsquo;s reading): {q.topic}</p> : null}
                    {view !== "schemes" ? <Crops crops={q.question} alt={`${name}, as printed in the source`} /> : null}
                    {view !== "questions" ? (
                      <div className="rv-ms">
                        <p className="rv-ms__h">
                          Mark scheme
                          {schemeDiffers ? (
                            <span className="tag tag--amber">
                              <span className="sr-only">, </span>
                              {marksLabel(q.markSchemeMarks!)} in the scheme, {q.marks} on the question
                            </span>
                          ) : null}
                        </p>
                        <Crops crops={q.markScheme} alt={`Mark scheme for ${name}, as printed in the source`} />
                      </div>
                    ) : null}
                    {q.notes.length ? (
                      <details className="rv-q__notes">
                        <summary>Reviewer notes ({q.notes.length})</summary>
                        <ul className="rv-list">
                          {q.notes.map((note) => (
                            <li key={note}>{note}</li>
                          ))}
                        </ul>
                      </details>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
    </>
  );
}
