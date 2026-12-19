import type { MathNode } from "@/data/mcq/model";
import { mathToSpeak, parseLatex } from "./latex";

/*
 * Pure, zero-dependency Markdown + LaTeX parser for Yearly Solved Past Papers JSON content.
 * Preserves original wording, mathematical expressions ($...$ and $$...$$), currency dollars
 * (\$ and ($)), bold, italic, hard line breaks, aligned GFM tables, bullet lists and ordered lists.
 * Never produces raw HTML strings: outputs a small typed AST rendered directly by React.
 */

export type SolvedInline =
  | string
  | { readonly kind: "b"; readonly children: readonly SolvedInline[] }
  | { readonly kind: "i"; readonly children: readonly SolvedInline[] }
  | { readonly kind: "m"; readonly nodes: readonly MathNode[] }
  | { readonly kind: "br" };

export type TableAlign = "left" | "center" | "right";

export type SolvedBlock =
  | { readonly kind: "p"; readonly inlines: readonly SolvedInline[] }
  | { readonly kind: "math"; readonly nodes: readonly MathNode[]; readonly speak: string }
  | { readonly kind: "ul"; readonly items: readonly (readonly SolvedInline[])[] }
  | { readonly kind: "ol"; readonly items: readonly (readonly SolvedInline[])[] }
  | {
      readonly kind: "table";
      readonly align: readonly TableAlign[];
      readonly head: readonly (readonly SolvedInline[])[];
      readonly rows: readonly (readonly (readonly SolvedInline[])[])[];
    };

const TABLE_SEP_RE = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/;

function splitTableRow(line: string): string[] {
  let trimmed = line.trim();
  if (trimmed.startsWith("|")) trimmed = trimmed.slice(1);
  if (trimmed.endsWith("|")) trimmed = trimmed.slice(0, -1);
  return trimmed.split("|").map((cell) => cell.trim());
}

function parseAlignments(line: string, count: number): TableAlign[] {
  const cells = splitTableRow(line);
  return Array.from({ length: count }, (_, idx) => {
    const spec = (cells[idx] ?? "").trim();
    const left = spec.startsWith(":");
    const right = spec.endsWith(":");
    if (left && right) return "center";
    if (right) return "right";
    return "left";
  });
}

function isTableStart(lines: readonly string[], index: number): boolean {
  const head = lines[index];
  const sep = lines[index + 1];
  if (!head || !sep) return false;
  return head.includes("|") && TABLE_SEP_RE.test(sep);
}

const BULLET_RE = /^\s*[-*]\s+(.*)$/;
const ORDERED_RE = /^\s*\d+\.\s+(.*)$/;

/** Parse block-level markdown (`answer_markdown`, `task_summary`, `marking_note`) into typed blocks. */
export function parseSolvedMarkdown(raw: string): SolvedBlock[] {
  const normalized = raw.replace(/\r\n?/g, "\n");
  const lines = normalized.split("\n");
  const blocks: SolvedBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i]!;
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Display math block: `$$ ... $$` on one line or across multiple lines
    if (trimmed.startsWith("$$")) {
      const rest = trimmed.slice(2);
      const endSameLine = rest.indexOf("$$");
      if (endSameLine !== -1) {
        const tex = rest.slice(0, endSameLine).trim();
        if (tex) {
          const nodes = parseLatex(tex);
          blocks.push({ kind: "math", nodes, speak: mathToSpeak(nodes) });
        }
        const trailing = rest.slice(endSameLine + 2).trim();
        if (trailing) blocks.push({ kind: "p", inlines: parseSolvedInlines(trailing) });
        i++;
        continue;
      }
      const collected: string[] = [rest];
      i++;
      while (i < lines.length) {
        const cur = lines[i]!;
        const closeAt = cur.indexOf("$$");
        if (closeAt !== -1) {
          collected.push(cur.slice(0, closeAt));
          i++;
          break;
        }
        collected.push(cur);
        i++;
      }
      const tex = collected.join("\n").trim();
      if (tex) {
        const nodes = parseLatex(tex);
        blocks.push({ kind: "math", nodes, speak: mathToSpeak(nodes) });
      }
      continue;
    }

    // GFM table
    if (isTableStart(lines, i)) {
      const headCells = splitTableRow(lines[i]!);
      const align = parseAlignments(lines[i + 1]!, headCells.length);
      i += 2;
      const rows: (readonly SolvedInline[])[][] = [];
      while (i < lines.length) {
        const rowLine = lines[i]!;
        if (!rowLine.trim() || !rowLine.includes("|")) break;
        const cells = splitTableRow(rowLine);
        const padded = Array.from({ length: headCells.length }, (_, idx) => parseSolvedInlines(cells[idx] ?? ""));
        rows.push(padded);
        i++;
      }
      blocks.push({
        kind: "table",
        align,
        head: headCells.map((cell) => parseSolvedInlines(cell)),
        rows,
      });
      continue;
    }

    // Bullet list
    if (BULLET_RE.test(line)) {
      const items: (readonly SolvedInline[])[] = [];
      while (i < lines.length) {
        const m = lines[i]!.match(BULLET_RE);
        if (!m) break;
        items.push(parseSolvedInlines(m[1]!));
        i++;
      }
      blocks.push({ kind: "ul", items });
      continue;
    }

    // Ordered list
    if (ORDERED_RE.test(line)) {
      const items: (readonly SolvedInline[])[] = [];
      while (i < lines.length) {
        const m = lines[i]!.match(ORDERED_RE);
        if (!m) break;
        items.push(parseSolvedInlines(m[1]!));
        i++;
      }
      blocks.push({ kind: "ol", items });
      continue;
    }

    // Paragraph (preserve trailing two-space hard line breaks)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const cur = lines[i]!;
      const curTrim = cur.trim();
      if (!curTrim) break;
      if (curTrim.startsWith("$$") || isTableStart(lines, i) || BULLET_RE.test(cur) || ORDERED_RE.test(cur)) break;
      paraLines.push(cur);
      i++;
    }
    const inlines: SolvedInline[] = [];
    for (let k = 0; k < paraLines.length; k++) {
      const cur = paraLines[k]!;
      const hardBreak = /  $/.test(cur);
      const part = parseSolvedInlines(cur.trim());
      inlines.push(...part);
      if (k < paraLines.length - 1) {
        if (hardBreak) inlines.push({ kind: "br" });
        else inlines.push(" ");
      }
    }
    blocks.push({ kind: "p", inlines: mergeAdjacentText(inlines) });
  }

  return blocks;
}

/**
 * Find the closing `$` for an inline LaTeX expression starting at `openPos`, or -1 if `text[openPos]`
 * is a literal currency `$` (e.g. `($)`, `$18,200`, or unmatched).
 */
function findInlineMathEnd(text: string, openPos: number): number {
  const prev = openPos > 0 ? text[openPos - 1] : "";
  const next = text[openPos + 1] ?? "";
  // Never match `$$`, empty, space after `$`, or currency `($)`
  if (!next || next === "$" || /\s/.test(next) || (prev === "(" && next === ")")) return -1;
  for (let i = openPos + 1; i < text.length; i++) {
    if (text[i] === "\\" && i + 1 < text.length) {
      i++;
      continue;
    }
    if (text[i] === "$") {
      if (text[i + 1] === "$") return -1;
      const beforeClose = text[i - 1] ?? "";
      const afterClose = text[i + 1] ?? "";
      // Closing `$` must not follow whitespace or precede a digit (avoids currency pairs like `$10 and $20`).
      if (/\s/.test(beforeClose) || /\d/.test(afterClose)) return -1;
      return i;
    }
  }
  return -1;
}

/** Parse inline markdown: `\$` escaped currency, `$...$` inline LaTeX, `**bold**`, `*italic*`. */
export function parseSolvedInlines(text: string): SolvedInline[] {
  const out: SolvedInline[] = [];
  let i = 0;

  while (i < text.length) {
    // Escaped characters (`\$`, `\*`, `\\`)
    if (text[i] === "\\" && i + 1 < text.length) {
      const next = text[i + 1]!;
      if (next === "$" || next === "*" || next === "\\" || next === "_") {
        out.push(next);
        i += 2;
        continue;
      }
    }

    // Inline math `$ ... $`
    if (text[i] === "$") {
      const end = findInlineMathEnd(text, i);
      if (end !== -1) {
        const tex = text.slice(i + 1, end);
        out.push({ kind: "m", nodes: parseLatex(tex) });
        i = end + 1;
        continue;
      }
      out.push("$");
      i++;
      continue;
    }

    // Bold `**...**` (may contain inline math or escaped currency!)
    if (text[i] === "*" && text[i + 1] === "*") {
      const close = findDelimiter(text, i + 2, "**");
      if (close !== -1) {
        out.push({ kind: "b", children: parseSolvedInlines(text.slice(i + 2, close)) });
        i = close + 2;
        continue;
      }
    }

    // Italic `*...*`
    if (text[i] === "*" && text[i + 1] !== "*" && text[i + 1] !== " ") {
      const close = findSingleItalicEnd(text, i + 1);
      if (close !== -1) {
        out.push({ kind: "i", children: parseSolvedInlines(text.slice(i + 1, close)) });
        i = close + 1;
        continue;
      }
    }

    out.push(text[i]!);
    i++;
  }

  return mergeAdjacentText(out);
}

/** Find matching `**` without crossing inside `$...$` math spans. */
function findDelimiter(text: string, from: number, delim: string): number {
  for (let i = from; i <= text.length - delim.length; i++) {
    if (text[i] === "\\" && i + 1 < text.length) {
      i++;
      continue;
    }
    if (text[i] === "$") {
      const mathEnd = findInlineMathEnd(text, i);
      if (mathEnd !== -1) {
        i = mathEnd;
        continue;
      }
    }
    if (text.startsWith(delim, i) && text[i - 1] !== " ") return i;
  }
  return -1;
}

function findSingleItalicEnd(text: string, from: number): number {
  for (let i = from; i < text.length; i++) {
    if (text[i] === "\\" && i + 1 < text.length) {
      i++;
      continue;
    }
    if (text[i] === "$") {
      const mathEnd = findInlineMathEnd(text, i);
      if (mathEnd !== -1) {
        i = mathEnd;
        continue;
      }
    }
    if (text[i] === "*" && text[i + 1] !== "*" && text[i - 1] !== "*" && text[i - 1] !== " ") {
      return i;
    }
  }
  return -1;
}

function mergeAdjacentText(items: readonly SolvedInline[]): SolvedInline[] {
  const out: SolvedInline[] = [];
  for (const item of items) {
    const prev = out[out.length - 1];
    if (typeof item === "string" && typeof prev === "string") {
      out[out.length - 1] = prev + item;
    } else {
      out.push(item);
    }
  }
  return out;
}
