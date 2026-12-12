/**
 * Office Math (OMML) to the app's math tree (`MathNode` in src/data/mcq/model.ts): text, italic
 * variables, powers, subscripts, fractions, roots with an index, accents (vector arrow, recurring
 * dot, bar), stacked rows (column vectors) and brackets. Anything else is kept as its plain text and
 * reported, so an unknown construct is never silently dropped.
 */
import { kid, kids, textOf } from "./xml.mjs";

const ACCENTS = { "⃗": "vector", "→": "vector", "̇": "dot", "˙": "dot", "̅": "bar", "¯": "bar" };
const LETTER = /\p{L}/u;

/** A line break typed inside an equation (`<m:r><w:br/></m:r>`). */
const BREAK = Symbol("break");

/**
 * Converts an m:oMath element. Returns { nodes, lines, warnings }: `lines` splits the equation at
 * the line breaks typed in it ("5x − 3x = −2 − 8 ⏎ 2x = −10"), and `nodes` joins them with a space.
 */
export function convertMath(oMath) {
  const warnings = [];
  const lines = [[]];
  for (const node of rawChildren(oMath, warnings)) {
    if (node === BREAK) lines.push([]);
    else lines[lines.length - 1].push(node);
  }
  const kept = lines.map(normalise).filter((line) => line.length);
  return { nodes: normalise(kept.flatMap((line, i) => (i ? [" ", ...line] : line))), lines: kept, warnings };
}

function rawChildren(node, warnings) {
  return node ? node.children.flatMap((child) => (typeof child === "object" ? element(child, warnings) : [])) : [];
}

/** Children of a nested argument: a line break there cannot split the equation, so it is a space. */
function children(node, warnings) {
  return rawChildren(node, warnings).map((child) => (child === BREAK ? " " : child));
}

/** The content of an argument element (m:e, m:num, m:sup, …). */
const arg = (node, name, warnings) => normalise(children(kid(node, name), warnings));

function element(node, warnings) {
  switch (node.name) {
    case "m:r":
      return run(node);
    case "m:f": {
      const num = arg(node, "m:num", warnings);
      const den = arg(node, "m:den", warnings);
      const type = kid(kid(node, "m:fPr") ?? { children: [] }, "m:type")?.attrs["m:val"];
      if (type === "noBar") return [{ stack: [num, den] }];
      if (type === "lin") return [...num, "/", ...den];
      return [{ frac: [num, den] }];
    }
    case "m:sSup":
      return [...arg(node, "m:e", warnings), { sup: arg(node, "m:sup", warnings) }];
    case "m:sSub":
      return [...arg(node, "m:e", warnings), { sub: arg(node, "m:sub", warnings) }];
    case "m:sSubSup":
      return [...arg(node, "m:e", warnings), { sub: arg(node, "m:sub", warnings) }, { sup: arg(node, "m:sup", warnings) }];
    case "m:rad": {
      const body = arg(node, "m:e", warnings);
      const index = arg(node, "m:deg", warnings);
      return [index.length ? { sqrt: body, index } : { sqrt: body }];
    }
    case "m:d": {
      const pr = kid(node, "m:dPr");
      const val = (name, fallback) => {
        const el = pr ? kid(pr, name) : null;
        return el ? (el.attrs["m:val"] ?? "") : fallback;
      };
      const open = val("m:begChr", "(");
      const close = val("m:endChr", ")");
      const sep = val("m:sepChr", "|");
      const parts = kids(node, "m:e").map((e) => normalise(children(e, warnings)));
      const inner = parts.flatMap((part, i) => (i === 0 ? part : [sep === "," ? ", " : sep, ...part]));
      return [open, ...inner, close].filter((part) => part !== "");
    }
    case "m:func": {
      const name = normalise(children(kid(node, "m:fName"), warnings)).map((n) => (typeof n === "object" && "v" in n ? n.v : n));
      const body = arg(node, "m:e", warnings);
      const first = body[0];
      const spaced = typeof first === "string" && first.startsWith("(") ? body : [" ", ...body];
      return [...name, ...spaced];
    }
    case "m:acc": {
      const chr = kid(kid(node, "m:accPr") ?? { children: [] }, "m:chr")?.attrs["m:val"] ?? "̂";
      const accent = ACCENTS[chr];
      const body = arg(node, "m:e", warnings);
      if (accent) return [{ over: body, accent }];
      warnings.push(`Accent U+${chr.codePointAt(0).toString(16)} kept as text.`);
      return [...body, chr];
    }
    case "m:bar":
      return [{ over: arg(node, "m:e", warnings), accent: "bar" }];
    case "m:m": {
      const rows = kids(node, "m:mr").map((row) => kids(row, "m:e").flatMap((cell, i) => (i ? ["  ", ...normalise(children(cell, warnings))] : normalise(children(cell, warnings)))));
      return [{ stack: rows }];
    }
    case "m:box":
    case "m:borderBox":
    case "m:e":
    case "m:oMath":
      return children(node, warnings);
    case "m:ctrlPr":
    case "m:rPr":
    case "w:rPr":
    case "w:bookmarkStart":
    case "w:bookmarkEnd":
    case "w:proofErr":
      return [];
    default:
      if (node.name.endsWith("Pr")) return [];
      warnings.push(`<${node.name}> kept as plain text.`);
      return [textOf(node)];
  }
}

/** A math run: plain text when styled upright, otherwise letters become italic variables. */
function run(node) {
  // A run can hold text and line breaks in order: convert each piece, with BREAK between them.
  if (kids(node, "w:br").length) {
    const pieces = [];
    for (const child of node.children) {
      if (typeof child !== "object") continue;
      if (child.name === "w:br") pieces.push(BREAK);
      else if (child.name === "m:t") pieces.push(...run({ ...node, children: [kid(node, "m:rPr"), child].filter(Boolean) }));
    }
    return pieces;
  }
  const text = kids(node, "m:t").map(textOf).join("").replace(/-/g, "−");
  if (!text) return [];
  const rPr = kid(node, "m:rPr");
  const upright = !!rPr && (!!kid(rPr, "m:nor") || kid(rPr, "m:sty")?.attrs["m:val"] === "p");
  if (upright) return [text];
  const out = [];
  let letters = "";
  let other = "";
  for (const ch of text) {
    if (LETTER.test(ch)) {
      if (other) {
        out.push(other);
        other = "";
      }
      letters += ch;
    } else {
      if (letters) {
        out.push({ v: letters });
        letters = "";
      }
      other += ch;
    }
  }
  if (letters) out.push({ v: letters });
  if (other) out.push(other);
  return out;
}

/** Joins adjacent strings and adjacent variables, so the tree stays small. */
function normalise(nodes) {
  const out = [];
  for (const node of nodes) {
    const last = out[out.length - 1];
    if (typeof node === "string" && typeof last === "string") out[out.length - 1] = last + node;
    else if (typeof node === "object" && "v" in node && typeof last === "object" && last && "v" in last) out[out.length - 1] = { v: last.v + node.v };
    else out.push(node);
  }
  return out;
}

/** Spoken form of a math tree, for display equations ("x squared minus 2 x over 3"). */
export function speakMath(nodes) {
  const say = (list) => list.map(part).join("").replace(/\s+/g, " ").trim();
  const part = (node) => {
    if (typeof node === "string")
      return node
        .replace(/−/g, " minus ")
        .replace(/\+/g, " plus ")
        .replace(/=/g, " equals ")
        .replace(/×/g, " times ")
        .replace(/÷/g, " divided by ")
        .replace(/\(/g, " open bracket ")
        .replace(/\)/g, " close bracket ");
    if ("v" in node) return ` ${node.v} `;
    if ("sup" in node) {
      const s = say(node.sup);
      return s === "2" ? " squared " : s === "3" ? " cubed " : ` to the power ${s} `;
    }
    if ("sub" in node) return ` sub ${say(node.sub)} `;
    if ("frac" in node) return ` ${say(node.frac[0])} over ${say(node.frac[1])} `;
    if ("sqrt" in node) return node.index ? ` root ${say(node.index)} of ${say(node.sqrt)} ` : ` square root of ${say(node.sqrt)} `;
    if ("over" in node) return node.accent === "vector" ? ` vector ${say(node.over)} ` : node.accent === "dot" ? ` ${say(node.over)} recurring ` : ` ${say(node.over)} bar `;
    return ` column ${node.stack.map(say).join(", ")} `;
  };
  return say(nodes);
}
