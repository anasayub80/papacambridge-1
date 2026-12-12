import { InlineRun } from "@/components/mcq/solver/content";
import type { NoteSection, RevisionNote } from "@/data/learning/model";
import type { ReactNode } from "react";
import { ContentBlocks } from "../content/blocks";

/*
 * The revision note article (Phase 1B.4): one renderer for the public note page and the learner
 * topic workspace. Sections follow the syllabus subtopics, with stable anchors (`<prefix><id>`)
 * that the "On this page" list, search results and reading records share. No hooks, so it renders
 * on the server (public page) or inside the learner reader, which adds per-section actions.
 */

export const SUMMARY_ID = "key-points";

export function sectionAnchor(prefix: string, id: string): string {
  return `${prefix}${id}`;
}

export function noteMinutes(sections: readonly NoteSection[]): number {
  return sections.reduce((sum, section) => sum + section.minutes, 0);
}

export interface NoteArticleProps {
  /** A written note; its editorial record is the page's to show (sample and imported notes differ). */
  readonly note: Omit<RevisionNote, "editorial">;
  /** The topic's number in the topic list ("3" → sections 3.1, 3.2). */
  readonly number: number;
  /** Sections to show (a subtopic's), in note order; all of them by default. */
  readonly sections?: readonly NoteSection[];
  /** Anchor prefix, so two notes on one page never share ids. */
  readonly prefix?: string;
  /** Show the introduction, objectives and key points (the whole note view). */
  readonly whole?: boolean;
  /** Per-section footer (the learner reader's "Mark as read" and practice links). */
  readonly sectionEnd?: (section: NoteSection) => ReactNode;
  /** Rendered after each section's end (an observer sentinel in the reader). */
  readonly sectionMarker?: (section: NoteSection, edge: "start" | "end") => ReactNode;
}

export function NoteArticle({ note, number, sections = note.sections, prefix = "n-", whole = true, sectionEnd, sectionMarker }: NoteArticleProps) {
  return (
    <div className="lnote">
      {whole ? (
        <div className="lnote__intro">
          <p className="lnote__lede">
            <InlineRun content={note.intro} />
          </p>
          {note.objectives.length ? (
            <div className="lnote__aims">
              <p className="lnote__aims-h">In this note</p>
              <ul>
                {note.objectives.map((objective, index) => (
                  <li key={index}>
                    <InlineRun content={objective} />
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}

      {sections.map((section) => {
        const index = note.sections.findIndex((entry) => entry.id === section.id);
        const id = sectionAnchor(prefix, section.id);
        return (
          <section key={section.id} id={id} className="ndoc__sec lnote__sec" aria-labelledby={`${id}-h`} data-section={section.id}>
            {sectionMarker?.(section, "start")}
            <h2 id={`${id}-h`} className="ndoc__h lnote__h" tabIndex={-1}>
              <span className="ndoc__n pc-tabular" aria-hidden="true">
                {number}.{index + 1}
              </span>
              <span className="lnote__h-text">{section.title}</span>
              <span className="lnote__mins">{section.minutes} min</span>
            </h2>
            <ContentBlocks blocks={section.blocks} />
            {sectionMarker?.(section, "end")}
            {sectionEnd?.(section)}
          </section>
        );
      })}

      {whole && note.summary.length ? (
        <section id={sectionAnchor(prefix, SUMMARY_ID)} className="ndoc__sec lnote__sec lnote__summary" aria-labelledby={`${prefix}${SUMMARY_ID}-h`}>
          <h2 id={`${prefix}${SUMMARY_ID}-h`} className="ndoc__h lnote__h" tabIndex={-1}>
            Key points
          </h2>
          <ul className="lnote__points">
            {note.summary.map((point, index) => (
              <li key={index}>
                <InlineRun content={point} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

/** The plain label every synthetic note carries (public page and learner area). */
export function NoteProvenance() {
  return (
    <p className="lnote__prov">
      <span className="tag tag--amber">Sample note</span>
      <span>
        Original synthetic content written for this prototype. It has not been written or reviewed by a teacher or
        examiner and is not matched to an official syllabus.
      </span>
    </p>
  );
}
