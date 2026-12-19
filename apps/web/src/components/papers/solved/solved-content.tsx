import { MathRun } from "@/components/mcq/solver/content";
import { parseSolvedInlines, parseSolvedMarkdown, type SolvedBlock, type SolvedInline } from "@/lib/yearly-solved-papers/markdown";
import { Fragment } from "react";

/*
 * Renders parsed Yearly Solved Past Papers markdown + LaTeX AST using PapaCambridge's existing
 * study-content classes (`.mqc-p`, `.mqc-math`, `.mqc-table`, `.mqc-list`, `.lc-ul`, `.mqm`).
 * Pure React elements only — no raw HTML strings.
 */

export function SolvedInlineRun({ items }: { items: readonly SolvedInline[] }) {
  return (
    <>
      {items.map((item, idx) => {
        if (typeof item === "string") return <Fragment key={idx}>{item}</Fragment>;
        if (item.kind === "br") return <br key={idx} />;
        if (item.kind === "b") {
          return (
            <strong key={idx}>
              <SolvedInlineRun items={item.children} />
            </strong>
          );
        }
        if (item.kind === "i") {
          return (
            <em key={idx}>
              <SolvedInlineRun items={item.children} />
            </em>
          );
        }
        return (
          <span key={idx} className="mqm">
            <MathRun nodes={item.nodes} />
          </span>
        );
      })}
    </>
  );
}

/** Inline-only renderer for single-paragraph prompts (`task_summary`) or short notes. */
export function SolvedInlineText({ text }: { text: string }) {
  const blocks = parseSolvedMarkdown(text);
  if (blocks.length === 1 && blocks[0]!.kind === "p") {
    return (
      <p className="mqc-p">
        <SolvedInlineRun items={blocks[0]!.inlines} />
      </p>
    );
  }
  return <SolvedBlocks blocks={blocks} />;
}

/** Block renderer for full worked solutions (`answer_markdown`). */
export function SolvedMarkdown({ markdown }: { markdown: string }) {
  const blocks = parseSolvedMarkdown(markdown);
  return <SolvedBlocks blocks={blocks} />;
}

export function SolvedBlocks({ blocks }: { blocks: readonly SolvedBlock[] }) {
  return (
    <div className="lc-blocks sp-blocks">
      {blocks.map((block, index) => (
        <SolvedBlockView key={index} block={block} />
      ))}
    </div>
  );
}

function SolvedBlockView({ block }: { block: SolvedBlock }) {
  switch (block.kind) {
    case "p":
      return (
        <p className="mqc-p">
          <SolvedInlineRun items={block.inlines} />
        </p>
      );
    case "math":
      return (
        <p className="mqc-math sp-math">
          <span aria-hidden="true">
            <MathRun nodes={block.nodes} />
          </span>
          <span className="sr-only">{block.speak}</span>
        </p>
      );
    case "ul":
      return (
        <ul className="lc-ul">
          {block.items.map((item, idx) => (
            <li key={idx}>
              <SolvedInlineRun items={item} />
            </li>
          ))}
        </ul>
      );
    case "ol":
      return (
        <ol className="mqc-list">
          {block.items.map((item, idx) => (
            <li key={idx}>
              <SolvedInlineRun items={item} />
            </li>
          ))}
        </ol>
      );
    case "table":
      return (
        <div className="sp-table-wrap">
          <table className="mqc-table sp-table">
            <thead>
              <tr>
                {block.head.map((cell, idx) => (
                  <th key={idx} scope="col" data-align={block.align[idx] ?? "left"}>
                    <SolvedInlineRun items={cell} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, r) => (
                <tr key={r}>
                  {row.map((cell, c) => (
                    <td key={c} data-align={block.align[c] ?? "left"}>
                      <SolvedInlineRun items={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}

/** Inline helper when a single line of text needs math/bold parsing without wrapping in `<p>`. */
export function SolvedPlainInline({ text }: { text: string }) {
  return <SolvedInlineRun items={parseSolvedInlines(text)} />;
}
