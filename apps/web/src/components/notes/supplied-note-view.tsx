"use client";

import { MathRun } from "@/components/mcq/solver/content";
import { SolvedInlineText, SolvedMarkdown } from "@/components/papers/solved/solved-content";
import type {
  SuppliedNoteBlock,
  SuppliedNoteDocument,
  SuppliedNoteKind,
  SuppliedNoteTopicBundle,
} from "@/lib/revision-notes/model";
import { mathToSpeak, parseLatex } from "@/lib/yearly-solved-papers/latex";
import { BookOpen, ChevronDown, Sparkles } from "lucide-react";
import { Fragment, useState } from "react";

const CALLOUT_LABELS: Readonly<Record<string, { label: string; tone: "neutral" | "warn" | "tip" | "accent" }>> = {
  evaluation: { label: "Evaluation", tone: "accent" },
  common_mistake: { label: "Common mistake", tone: "warn" },
  worked_example: { label: "Worked example", tone: "neutral" },
  real_world: { label: "Real-world example", tone: "neutral" },
  examiner_says: { label: "Examiner guidance", tone: "tip" },
  exam_tip: { label: "Exam tip", tone: "tip" },
  diagram_drill: { label: "Diagram drill", tone: "accent" },
  remember: { label: "Key point to remember", tone: "accent" },
  essay_plan: { label: "Essay plan", tone: "neutral" },
  link: { label: "Syllabus link", tone: "neutral" },
};

function NoteBlockView({ block }: { block: SuppliedNoteBlock }) {
  switch (block.type) {
    case "subheading":
      return (
        <h3 className="rn-subh">
          {block.ref ? <span className="rn-subh__ref pc-tabular">{block.ref}</span> : null}
          <span>{block.text}</span>
        </h3>
      );

    case "text":
      return (
        <div className="rn-body">
          <SolvedMarkdown markdown={block.md} />
        </div>
      );

    case "definition":
      return (
        <div className="rn-def">
          <span className="rn-def__term">{block.term}: </span>
          <SolvedInlineText text={block.md} />
        </div>
      );

    case "equation": {
      const nodes = parseLatex(block.latex);
      const speak = mathToSpeak(nodes);
      return (
        <p className="rn-eq">
          <span aria-hidden="true">
            <MathRun nodes={nodes} />
          </span>
          <span className="sr-only">{speak}</span>
        </p>
      );
    }

    case "figure":
      if (!block.assetUrl) return null;
      return (
        <figure className="rn-fig">
          <div className="rn-fig__frame">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={block.assetUrl}
              alt={block.alt || block.caption || block.id}
              loading="lazy"
              decoding="async"
            />
          </div>
          {block.caption ? (
            <figcaption className="rn-fig__cap">
              <SolvedInlineText text={block.caption} />
            </figcaption>
          ) : null}
        </figure>
      );

    case "chain":
      return (
        <div className="rn-chain" role="list" aria-label="Causal chain">
          {block.steps.map((step, idx) => (
            <Fragment key={idx}>
              {idx > 0 ? (
                <span className="rn-chain__arrow" aria-hidden="true">
                  →
                </span>
              ) : null}
              <span className="rn-chain__step" role="listitem">
                <SolvedInlineText text={step} />
              </span>
            </Fragment>
          ))}
        </div>
      );

    case "callout": {
      const meta = CALLOUT_LABELS[block.style] ?? { label: block.style.replace(/_/g, " "), tone: "neutral" as const };
      return (
        <aside className="rn-callout" data-tone={meta.tone}>
          <p className="rn-callout__head">
            <span>{block.title || meta.label}</span>
            {block.title && block.title.toLowerCase() !== meta.label.toLowerCase() ? (
              <span className="rn-callout__tag">· {meta.label}</span>
            ) : null}
          </p>
          {block.md ? <SolvedMarkdown markdown={block.md} /> : null}
          {block.items?.length ? (
            <ul className="rn-ul">
              {block.items.map((item, idx) => (
                <li key={idx}>
                  <SolvedInlineText text={item} />
                </li>
              ))}
            </ul>
          ) : null}
          {block.steps?.length ? (
            <ol className="rn-ol">
              {block.steps.map((step, idx) => (
                <li key={idx}>
                  <SolvedInlineText text={step} />
                </li>
              ))}
            </ol>
          ) : null}
        </aside>
      );
    }

    case "table":
      return (
        <div className="sp-table-wrap">
          <table className="mqc-table sp-table">
            <thead>
              <tr>
                {block.header.map((cell, idx) => (
                  <th key={idx} scope="col">
                    <SolvedInlineText text={cell} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, rIdx) => (
                <tr key={rIdx}>
                  {row.map((cell, cIdx) => (
                    <td key={cIdx}>
                      <SolvedInlineText text={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );

    case "bullets":
      return (
        <div className="rn-list-wrap">
          {block.title ? <p className="rn-list-title">{block.title}</p> : null}
          <ul className="rn-ul">
            {block.items.map((item, idx) => (
              <li key={idx}>
                <SolvedInlineText text={item} />
              </li>
            ))}
          </ul>
        </div>
      );

    case "numbered":
      return (
        <div className="rn-list-wrap">
          {block.title ? <p className="rn-list-title">{block.title}</p> : null}
          <ol className="rn-ol">
            {block.items.map((item, idx) => (
              <li key={idx}>
                <SolvedInlineText text={item} />
              </li>
            ))}
          </ol>
        </div>
      );

    case "qa":
      return (
        <div className="rn-qa">
          {block.title ? <p className="rn-list-title">{block.title}</p> : null}
          {block.items.map((item, idx) => (
            <details key={idx} className="rn-qa__item">
              <summary className="rn-qa__q">
                <span>
                  <SolvedInlineText text={item.q} />
                </span>
                <ChevronDown width={18} height={18} strokeWidth={2} aria-hidden="true" className="shrink-0" />
              </summary>
              <div className="rn-qa__a">
                <SolvedMarkdown markdown={item.a} />
              </div>
            </details>
          ))}
        </div>
      );

    case "keywords":
      return (
        <div className="rn-kw">
          {block.title ? <p className="rn-list-title">{block.title}</p> : null}
          <dl className="rn-kw__grid">
            {block.items.map((item, idx) => (
              <div key={idx} className="rn-kw__card">
                <dt>{item.term}</dt>
                <dd>
                  <SolvedInlineText text={item.md} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      );
  }
}

export function SuppliedNoteReader({
  bundle,
  initialMode,
}: {
  bundle: SuppliedNoteTopicBundle;
  initialMode: SuppliedNoteKind;
}) {
  const defaultMode: SuppliedNoteKind =
    initialMode === "cheat_sheet" && bundle.cheatSheet
      ? "cheat_sheet"
      : bundle.regular
        ? "regular"
        : "cheat_sheet";
  const [mode, setMode] = useState<SuppliedNoteKind>(defaultMode);
  const doc: SuppliedNoteDocument = (mode === "cheat_sheet" ? bundle.cheatSheet : bundle.regular) ?? bundle.regular ?? bundle.cheatSheet!;
  const hasBoth = Boolean(bundle.regular && bundle.cheatSheet);

  return (
    <>
      <div className="rn-bar">
        {hasBoth ? (
          <div className="rn-tabs" role="group" aria-label="Note view">
            <button
              type="button"
              className="rn-tab"
              aria-pressed={mode === "regular"}
              onClick={() => setMode("regular")}
            >
              <BookOpen width={16} height={16} strokeWidth={2} aria-hidden="true" />
              <span>Revision Notes</span>
            </button>
            <button
              type="button"
              className="rn-tab"
              aria-pressed={mode === "cheat_sheet"}
              onClick={() => setMode("cheat_sheet")}
            >
              <Sparkles width={16} height={16} strokeWidth={2} aria-hidden="true" />
              <span>Cheat Sheet</span>
            </button>
          </div>
        ) : null}
        <div className="rn-meta-pills">
          <span className="rn-meta-pill">{bundle.summary.stage}</span>
          {bundle.summary.papers.length ? <span className="rn-meta-pill">{bundle.summary.papers.join(" & ")}</span> : null}
          {bundle.summary.syllabusVersion ? <span className="rn-meta-pill">Syllabus {bundle.summary.syllabusVersion}</span> : null}
          <span className="rn-meta-pill">{doc.sections.length} sections</span>
        </div>
      </div>

      <div className="ndoc">
        <nav className="ndoc__toc" aria-labelledby="rn-toc-heading">
          <p id="rn-toc-heading" className="ndoc__toc-h">
            On this page
          </p>
          <ol>
            {doc.sections.map((section) => (
              <li key={section.id}>
                <a href={`#rn-${section.id}`}>
                  {section.ref ? `${section.ref} ` : ""}
                  {section.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <article className="ndoc__body rn-article" aria-label={doc.topic.title}>
          {doc.topic.overview || doc.topic.key_concepts?.length || doc.topic.builds_on?.length ? (
            <section className="rn-intro" aria-label="Topic overview">
              {doc.topic.overview ? (
                <div className="rn-intro__body">
                  <SolvedMarkdown markdown={doc.topic.overview} />
                </div>
              ) : null}
              {doc.topic.key_concepts?.length ? (
                <div className="rn-concepts">
                  <span className="rn-concepts__label">Key concepts:</span>
                  {doc.topic.key_concepts.map((c) => (
                    <span key={c} className="rn-meta-pill">
                      {c}
                    </span>
                  ))}
                </div>
              ) : null}
              {doc.topic.builds_on?.length ? (
                <div className="rn-builds">
                  {doc.topic.builds_on.map((b, idx) => (
                    <p key={idx}>
                      <SolvedInlineText text={b} />
                    </p>
                  ))}
                </div>
              ) : null}
            </section>
          ) : null}

          {doc.sections.map((section) => (
            <section key={section.id} id={`rn-${section.id}`} className="rn-sec" aria-labelledby={`rn-h-${section.id}`}>
              <div className="rn-sec__head">
                {section.ref ? <span className="rn-sec__ref pc-tabular">{section.ref}</span> : null}
                <h2 id={`rn-h-${section.id}`} className="rn-sec__title">
                  {section.title}
                </h2>
              </div>
              {section.blocks.map((block, bIdx) => (
                <NoteBlockView key={bIdx} block={block} />
              ))}
            </section>
          ))}
        </article>
      </div>
    </>
  );
}
