import { Blocks, InlineRun, MathRun } from "@/components/mcq/solver/content";
import type { Block } from "@/data/mcq/model";
import type { CalloutKind, ContentBlock, FlashcardFace } from "@/data/learning/model";
import { Figure } from "@/components/mcq/solver/figures";
import { AlertTriangle, Info, KeyRound, Lightbulb, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/*
 * One renderer for topic learning content (Phase 1B.4): revision notes, topical questions, mark
 * schemes, worked solutions and flashcards. The 1B.3 MCQ blocks (paragraphs, maths, tables, lists,
 * figures) render through the MCQ renderer unchanged; this adds bullet lists, definitions,
 * callouts, worked examples and images. Plain data in, React elements out: no HTML strings.
 * Works in server and client components (no state, no effects).
 */

const CALLOUTS: Readonly<Record<CalloutKind, { label: string; Icon: LucideIcon }>> = {
  key: { label: "Key idea", Icon: KeyRound },
  tip: { label: "Exam tip", Icon: Lightbulb },
  mistake: { label: "Common mistake", Icon: AlertTriangle },
  fact: { label: "Remember", Icon: Info },
};

const isMcqBlock = (block: ContentBlock): block is Block =>
  block.t === "p" || block.t === "math" || block.t === "table" || block.t === "list" || block.t === "figure";

export function ContentBlocks({ blocks, headingLevel = 3 }: { blocks: readonly ContentBlock[]; headingLevel?: 3 | 4 }) {
  // Consecutive MCQ blocks render together, so their spacing rules (`.mqc-p + .mqc-p`) still apply.
  const runs: (readonly Block[] | ContentBlock)[] = [];
  for (const block of blocks) {
    const last = runs[runs.length - 1];
    if (isMcqBlock(block) && Array.isArray(last)) (last as Block[]).push(block);
    else runs.push(isMcqBlock(block) ? [block] : block);
  }
  return (
    <div className="lc-blocks">
      {runs.map((run, index) =>
        Array.isArray(run) ? (
          <div key={index} className="lc-run">
            <Blocks blocks={run as readonly Block[]} />
          </div>
        ) : (
          <ExtraBlock key={index} block={run as ContentBlock} headingLevel={headingLevel} />
        ),
      )}
    </div>
  );
}

function ExtraBlock({ block, headingLevel }: { block: ContentBlock; headingLevel: 3 | 4 }): ReactNode {
  const Heading = headingLevel === 3 ? "h3" : "h4";
  switch (block.t) {
    case "ul":
      return (
        <ul className="lc-ul">
          {block.items.map((item, index) => (
            <li key={index}>
              <InlineRun content={item} />
            </li>
          ))}
        </ul>
      );
    case "def":
      return (
        <p className="lc-def">
          <dfn className="lc-def__term">{block.term}</dfn>
          <span className="lc-def__sep" aria-hidden="true">
            {" "}
            –{" "}
          </span>
          <span className="sr-only">: </span>
          <InlineRun content={block.c} />
        </p>
      );
    case "callout": {
      const { label, Icon } = CALLOUTS[block.kind];
      return (
        <aside className="lc-callout" data-kind={block.kind} aria-label={block.title ? `${label}: ${block.title}` : label}>
          <p className="lc-callout__head">
            <Icon width={16} height={16} strokeWidth={2} aria-hidden="true" />
            <span>{block.title ?? label}</span>
            {block.title ? <span className="lc-callout__kind">{label}</span> : null}
          </p>
          <ContentBlocks blocks={block.c} headingLevel={headingLevel} />
        </aside>
      );
    }
    case "worked":
      return (
        <section className="lc-worked" aria-label={`Worked example: ${block.title}`}>
          <Heading className="lc-worked__title">
            <span className="lc-worked__eyebrow">Worked example</span>
            {block.title.replace(/^worked example:\s*/i, "")}
          </Heading>
          <p className="lc-worked__problem">
            <InlineRun content={block.problem} />
          </p>
          <ol className="lc-worked__steps">
            {block.steps.map((step, index) => (
              <li key={index}>
                <p className="lc-worked__label">{step.label}</p>
                {step.c ? (
                  <p className="lc-worked__text">
                    <InlineRun content={step.c} />
                  </p>
                ) : null}
                {step.m ? (
                  <p className="lc-worked__line">
                    <span aria-hidden="true">
                      <MathRun nodes={step.m} />
                    </span>
                    <span className="sr-only">{step.speak}</span>
                  </p>
                ) : null}
              </li>
            ))}
          </ol>
          <p className="lc-worked__answer">
            <span className="lc-worked__answer-label">Answer</span>
            <InlineRun content={block.answer} />
          </p>
        </section>
      );
    case "image":
      return (
        <figure className="lc-image">
          {/* Rights-cleared images only (Phase 1C); sized from the data so the page never jumps. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={block.src} width={block.width} height={block.height} alt={block.alt} loading="lazy" decoding="async" />
          {block.caption ? <figcaption>{block.caption}</figcaption> : null}
        </figure>
      );
    default:
      return null;
  }
}

/** One side of a flashcard: its text, then a displayed formula or a figure. */
export function FlashcardFaceView({ face, figureWidth = 240 }: { face: FlashcardFace; figureWidth?: number }) {
  return (
    <>
      <p className="lfc-face__text">
        <InlineRun content={face.c} />
      </p>
      {face.math ? (
        <p className="lfc-face__math">
          <span aria-hidden="true">
            <MathRun nodes={face.math.c} />
          </span>
          <span className="sr-only">{face.math.speak}</span>
        </p>
      ) : null}
      {face.figure ? (
        <div className="lfc-face__fig">
          <Figure spec={face.figure.fig} alt={face.figure.alt} width={figureWidth} />
        </div>
      ) : null}
    </>
  );
}

/** Plain text of blocks (search, previews): see `data/learning/text.ts`. */
export { blocksText } from "@/data/learning/text";
