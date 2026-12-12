import type { Inline, MathNode } from "../mcq/model";
import type { ContentBlock } from "./model";

/*
 * Plain text of learning content (Phase 1B.4): search within a note, question previews and labels.
 * Mirrors the MCQ renderer's `inlineText`, without importing a component module into data code.
 */

function mathText(nodes: readonly MathNode[]): string {
  return nodes
    .map((node) => {
      if (typeof node === "string") return node;
      if ("v" in node) return node.v;
      if ("sup" in node) return `^${mathText(node.sup)}`;
      if ("sub" in node) return mathText(node.sub);
      if ("frac" in node) return `${mathText(node.frac[0])}/${mathText(node.frac[1])}`;
      if ("sqrt" in node) return `${node.index ? mathText(node.index) : ""}√${mathText(node.sqrt)}`;
      if ("over" in node) return mathText(node.over);
      return `(${node.stack.map(mathText).join(", ")})`;
    })
    .join("");
}

export function inlineToText(content: readonly Inline[] | undefined): string {
  if (!content) return "";
  return content
    .map((part) => (typeof part === "string" ? part : "b" in part ? part.b : "i" in part ? part.i : mathText(part.m)))
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

/** Every searchable word of some blocks, as one string (figures contribute their alt text). */
export function blocksText(blocks: readonly ContentBlock[]): string {
  const parts: string[] = [];
  const inline = (content: readonly Inline[]) => parts.push(inlineToText(content));
  for (const block of blocks) {
    switch (block.t) {
      case "p":
        inline(block.c);
        break;
      case "math":
        parts.push(mathText(block.c));
        break;
      case "list":
      case "ul":
        block.items.forEach(inline);
        break;
      case "table":
        if (block.caption) parts.push(block.caption);
        block.head.forEach(inline);
        block.rows.forEach((row) => row.forEach(inline));
        break;
      case "figure":
        parts.push(block.alt, block.caption ?? "");
        break;
      case "def":
        parts.push(block.term);
        inline(block.c);
        break;
      case "callout":
        if (block.title) parts.push(block.title);
        parts.push(blocksText(block.c));
        break;
      case "worked":
        parts.push(block.title);
        inline(block.problem);
        block.steps.forEach((step) => {
          parts.push(step.label);
          if (step.c) inline(step.c);
          if (step.m) parts.push(mathText(step.m));
        });
        inline(block.answer);
        break;
      case "image":
        parts.push(block.alt, block.caption ?? "");
        break;
    }
  }
  return parts.filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
}

/** Whether some blocks include a drawn figure or image (for the "Diagram" filter and labels). */
export function hasFigure(blocks: readonly ContentBlock[]): boolean {
  return blocks.some((block) => block.t === "figure" || block.t === "image" || (block.t === "callout" && hasFigure(block.c)));
}
