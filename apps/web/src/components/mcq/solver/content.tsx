import type { Block, Inline, MathNode } from "@/data/mcq/model";
import { Fragment, type ReactNode } from "react";
import { Figure } from "./figures";

/*
 * Renders the MCQ content model (Phase 1B.3): paragraphs, maths, tables, numbered lists and figures.
 * Maths is real text (italic variables, <sup>/<sub>, stacked fractions, roots) with a spoken form
 * for display equations, so it scales, selects, wraps and reads aloud without an image or a maths
 * library.
 */

/**
 * Whether the node at `index` is the fraction of a mixed number ("1" then 3/20): it is read as
 * "1 and 3 over 20", never "13 over 20" (QA-18).
 */
export function isMixedFraction(nodes: readonly MathNode[], index: number): boolean {
  const node = nodes[index];
  const before = nodes[index - 1];
  return typeof node === "object" && "frac" in node && typeof before === "string" && /\d$/.test(before);
}

export function MathRun({ nodes }: { nodes: readonly MathNode[] }) {
  return (
    <>
      {nodes.map((node, index) => (
        <Fragment key={index}>
          {isMixedFraction(nodes, index) && <span className="sr-only"> and </span>}
          <MathPart node={node} />
        </Fragment>
      ))}
    </>
  );
}

function MathPart({ node }: { node: MathNode }): ReactNode {
  if (typeof node === "string") return node;
  if ("v" in node) return <i className="mqm-v">{node.v}</i>;
  if ("sup" in node)
    return (
      <sup>
        <MathRun nodes={node.sup} />
      </sup>
    );
  if ("sub" in node)
    return (
      <sub>
        <MathRun nodes={node.sub} />
      </sub>
    );
  if ("frac" in node)
    return (
      <span className="mqm-frac">
        <span className="mqm-frac__n">
          <MathRun nodes={node.frac[0]} />
        </span>
        {/* Read aloud as "3 over 4": a stacked fraction has no spoken form of its own. */}
        <span className="sr-only"> over </span>
        <span className="mqm-frac__d">
          <MathRun nodes={node.frac[1]} />
        </span>
      </span>
    );
  if ("sqrt" in node)
    return (
      <span className="mqm-sqrt">
        {node.index && (
          <>
            <sup className="mqm-sqrt__ix" aria-hidden="true">
              <MathRun nodes={node.index} />
            </sup>
            <span className="sr-only">{node.index.length === 1 && node.index[0] === "3" ? "cube root of " : "root of "}</span>
          </>
        )}
        <span aria-hidden="true">√</span>
        <span className="mqm-sqrt__in">
          <MathRun nodes={node.sqrt} />
        </span>
      </span>
    );
  if ("over" in node)
    return (
      <span className={`mqm-acc mqm-acc--${node.accent}`}>
        {node.accent === "vector" && <span className="sr-only">vector </span>}
        <MathRun nodes={node.over} />
        {node.accent === "dot" && <span className="sr-only"> recurring</span>}
      </span>
    );
  return (
    <span className="mqm-stack">
      {node.stack.map((row, index) => (
        <span key={index} className="mqm-stack__row">
          <MathRun nodes={row} />
          {index < node.stack.length - 1 && <span className="sr-only">, </span>}
        </span>
      ))}
    </span>
  );
}

export function InlineRun({ content }: { content: readonly Inline[] }) {
  return (
    <>
      {content.map((part, index) => {
        if (typeof part === "string") return <Fragment key={index}>{part}</Fragment>;
        if ("b" in part) return <strong key={index}>{part.b}</strong>;
        if ("i" in part) return <em key={index}>{part.i}</em>;
        return (
          <span key={index} className="mqm">
            <MathRun nodes={part.m} />
          </span>
        );
      })}
    </>
  );
}

export function Blocks({ blocks, figureWidth }: { blocks: readonly Block[]; figureWidth?: number }) {
  return (
    <>
      {blocks.map((block, index) => (
        <BlockView key={index} block={block} figureWidth={figureWidth} />
      ))}
    </>
  );
}

function BlockView({ block, figureWidth }: { block: Block; figureWidth?: number }) {
  switch (block.t) {
    case "p":
      return (
        <p className="mqc-p">
          <InlineRun content={block.c} />
        </p>
      );
    case "math":
      return (
        <p className="mqc-math">
          <span aria-hidden="true">
            <MathRun nodes={block.c} />
          </span>
          <span className="sr-only">{block.speak}</span>
        </p>
      );
    case "list":
      return (
        <ol className="mqc-list">
          {block.items.map((item, index) => (
            <li key={index}>
              <InlineRun content={item} />
            </li>
          ))}
        </ol>
      );
    case "table":
      return (
        <table className="mqc-table">
          {block.caption ? <caption>{block.caption}</caption> : null}
          <thead>
            <tr>
              {block.head.map((cell, index) => (
                <th key={index} scope="col">
                  <InlineRun content={cell} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.rows.map((row, r) => (
              <tr key={r}>
                {row.map((cell, c) => (
                  <td key={c}>
                    <InlineRun content={cell} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      );
    case "figure":
      return (
        <figure className="mqc-fig" style={{ width: `${Math.round((block.size ?? 1) * 100)}%` }}>
          <Figure spec={block.fig} alt={block.alt} width={figureWidth} />
          {block.caption ? <figcaption>{block.caption}</figcaption> : null}
        </figure>
      );
  }
}

/** A power as it is read aloud: "squared", "cubed", "to the power of 4" (QA-19). */
function spokenPower(power: string): string {
  return power === "2" ? " squared" : power === "3" ? " cubed" : ` to the power of ${power}`;
}

/** Plain text of inline content, for labels ("Option B: 12 m/s"), worded as it is read aloud. */
export function inlineText(content: readonly Inline[] | undefined): string {
  if (!content) return "";
  const math = (nodes: readonly MathNode[]): string =>
    nodes
      .map((node, index) => {
        if (typeof node === "string") return node;
        if ("v" in node) return node.v;
        if ("sup" in node) return spokenPower(math(node.sup));
        if ("frac" in node && isMixedFraction(nodes, index)) return ` and ${math(node.frac[0])} over ${math(node.frac[1])}`;
        if ("sub" in node) return math(node.sub);
        if ("frac" in node) return `${math(node.frac[0])} over ${math(node.frac[1])}`;
        if ("sqrt" in node) return node.index ? `root ${math(node.index)} of ${math(node.sqrt)}` : `root ${math(node.sqrt)}`;
        if ("over" in node) return node.accent === "vector" ? `vector ${math(node.over)}` : math(node.over);
        return `(${node.stack.map(math).join(", ")})`;
      })
      .join("");
  return content
    .map((part) => (typeof part === "string" ? part : "b" in part ? part.b : "i" in part ? part.i : math(part.m)))
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}
