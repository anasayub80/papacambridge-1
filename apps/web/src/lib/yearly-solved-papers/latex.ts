import type { MathNode } from "@/data/mcq/model";

/*
 * Pure recursive-descent LaTeX-to-MathNode parser for solved past papers.
 * Reuses the existing `MathNode` AST and `MathRun` renderer (`components/mcq/solver/content.tsx`),
 * so mathematical expressions render as real selectable, accessible, theme-aware text with zero
 * third-party dependencies and zero raw HTML injection.
 */

const SYMBOLS: Readonly<Record<string, string>> = {
  // Greek lowercase
  alpha: "α",
  beta: "β",
  gamma: "γ",
  delta: "δ",
  epsilon: "ε",
  varepsilon: "ε",
  zeta: "ζ",
  eta: "η",
  theta: "θ",
  vartheta: "ϑ",
  iota: "ι",
  kappa: "κ",
  lambda: "λ",
  mu: "μ",
  nu: "ν",
  xi: "ξ",
  pi: "π",
  varpi: "ϖ",
  rho: "ρ",
  varrho: "ϱ",
  sigma: "σ",
  tau: "τ",
  upsilon: "υ",
  phi: "φ",
  varphi: "φ",
  chi: "χ",
  psi: "ψ",
  omega: "ω",
  // Greek uppercase
  Gamma: "Γ",
  Delta: "Δ",
  Theta: "Θ",
  Lambda: "Λ",
  Xi: "Ξ",
  Pi: "Π",
  Sigma: "Σ",
  Upsilon: "Υ",
  Phi: "Φ",
  Psi: "Ψ",
  Omega: "Ω",
  // Operators, relations, arrows, delimiters & misc
  times: "×",
  div: "÷",
  cdot: "·",
  pm: "±",
  mp: "∓",
  approx: "≈",
  neq: "≠",
  ne: "≠",
  leq: "≤",
  le: "≤",
  leqslant: "≤",
  geq: "≥",
  ge: "≥",
  geqslant: "≥",
  equiv: "≡",
  sim: "∼",
  simeq: "≃",
  propto: "∝",
  infty: "∞",
  circ: "°",
  degree: "°",
  ominus: "⊖",
  oplus: "⊕",
  bullet: "•",
  rightarrow: "→",
  longrightarrow: "⟶",
  to: "→",
  leftarrow: "←",
  longleftarrow: "⟵",
  leftrightarrow: "↔",
  longleftrightarrow: "⟷",
  rightleftharpoons: "⇌",
  Rightarrow: "⇒",
  Leftarrow: "⇐",
  Leftrightarrow: "⇔",
  implies: "⇒",
  iff: "⇔",
  langle: "⟨",
  rangle: "⟩",
  vert: "|",
  mid: "|",
  sum: "∑",
  prod: "∏",
  int: "∫",
  partial: "∂",
  nabla: "∇",
  forall: "∀",
  exists: "∃",
  in: "∈",
  notin: "∉",
  subset: "⊂",
  subseteq: "⊆",
  cup: "∪",
  cap: "∩",
  ldots: "…",
  cdots: "⋯",
  quad: "\u2001",
  qquad: "\u2001\u2001",
};

const OPERATORS: Readonly<Record<string, string>> = {
  sin: "sin",
  cos: "cos",
  tan: "tan",
  csc: "csc",
  sec: "sec",
  cot: "cot",
  arcsin: "arcsin",
  arccos: "arccos",
  arctan: "arctan",
  sinh: "sinh",
  cosh: "cosh",
  tanh: "tanh",
  ln: "ln",
  log: "log",
  exp: "exp",
  lim: "lim",
  max: "max",
  min: "min",
  arg: "arg",
  det: "det",
  deg: "deg",
};

const BINARY_SPACING = new Set([
  "=",
  "+",
  "−",
  "×",
  "÷",
  "±",
  "∓",
  "≈",
  "≠",
  "≤",
  "≥",
  "≡",
  "∝",
  "→",
  "⟶",
  "←",
  "⟵",
  "↔",
  "⟷",
  "⇌",
  "⇒",
  "⇐",
  "⇔",
  "<",
  ">",
]);

class LatexParser {
  private readonly src: string;
  private pos = 0;

  constructor(src: string) {
    this.src = src;
  }

  parse(upright = false): MathNode[] {
    return this.parseSequence(upright, null);
  }

  private eof(): boolean {
    return this.pos >= this.src.length;
  }

  private peek(): string {
    return this.src[this.pos] ?? "";
  }

  private skipSpaces(): void {
    while (!this.eof() && /\s/.test(this.peek())) this.pos++;
  }

  private parseSequence(upright: boolean, stopChar: string | null): MathNode[] {
    const out: MathNode[] = [];
    while (!this.eof()) {
      const ch = this.peek();
      if (stopChar && ch === stopChar) {
        this.pos++;
        break;
      }
      if (/\s/.test(ch)) {
        if (upright) {
          this.skipSpaces();
          pushText(out, " ");
        } else {
          this.skipSpaces();
        }
        continue;
      }
      if (ch === "^" || ch === "_") {
        this.pos++;
        const arg = this.parseArg(false);
        out.push(ch === "^" ? { sup: arg } : { sub: arg });
        continue;
      }
      const atom = this.parseAtom(upright);
      for (const node of atom) pushNode(out, node);
    }
    return compact(out);
  }

  private parseArg(upright: boolean): MathNode[] {
    this.skipSpaces();
    if (this.eof()) return [];
    if (this.peek() === "{") {
      this.pos++;
      return this.parseSequence(upright, "}");
    }
    return compact(this.parseAtom(upright));
  }

  private parseOptionalBracket(upright: boolean): MathNode[] | undefined {
    this.skipSpaces();
    if (this.peek() !== "[") return undefined;
    this.pos++;
    return this.parseSequence(upright, "]");
  }

  private parseAtom(upright: boolean): MathNode[] {
    const ch = this.peek();
    if (!ch) return [];

    if (ch === "{") {
      this.pos++;
      return this.parseSequence(upright, "}");
    }

    if (ch === "\\") {
      return this.parseCommand(upright);
    }

    // ASCII hyphen as mathematical minus sign (unless inside plain upright text)
    if (ch === "-") {
      this.pos++;
      return [upright ? "-" : "−"];
    }

    // Letters: upright inside \text/\mathrm/\mathbf, italic variable in math mode
    if (/[A-Za-z]/.test(ch)) {
      if (upright) {
        let word = "";
        while (!this.eof() && /[A-Za-z]/.test(this.peek())) word += this.src[this.pos++];
        return [word];
      }
      this.pos++;
      return [{ v: ch }];
    }

    // Digits & punctuation
    this.pos++;
    return [ch];
  }

  private parseCommand(upright: boolean): MathNode[] {
    this.pos++; // consume '\'
    if (this.eof()) return ["\\"];
    const next = this.peek();

    // Single-character escape commands (\, \; \: \! \  \% \{ \} \$ \_ \& \#)
    if (!/[A-Za-z]/.test(next)) {
      this.pos++;
      if (next === ",") return ["\u2009"]; // thin space
      if (next === ";" || next === ":") return ["\u2005"]; // medium space
      if (next === "!") return [];
      if (next === " ") return [" "];
      if (next === "\\") return [" "];
      return [next];
    }

    let name = "";
    while (!this.eof() && /[A-Za-z]/.test(this.peek())) name += this.src[this.pos++];

    // Sizing prefixes (\left, \right, \big, \Big, etc.): render the following delimiter cleanly.
    if (name === "left" || name === "right" || name === "big" || name === "Big" || name === "bigg" || name === "Bigg") {
      this.skipSpaces();
      if (this.peek() === ".") {
        this.pos++;
        return [];
      }
      if (this.peek() === "\\") return this.parseCommand(upright);
      if (!this.eof()) return [this.src[this.pos++]!];
      return [];
    }

    if (name === "frac" || name === "dfrac" || name === "tfrac") {
      const num = this.parseArg(false);
      const den = this.parseArg(false);
      return [{ frac: [num, den] }];
    }

    if (name === "sqrt") {
      const index = this.parseOptionalBracket(false);
      const body = this.parseArg(false);
      return [index ? { sqrt: body, index } : { sqrt: body }];
    }

    if (name === "mathrm" || name === "text" || name === "textrm" || name === "operatorname" || name === "mathbf" || name === "textbf") {
      return this.parseArg(true);
    }

    if (name === "begin") {
      const envName = this.parseEnvName();
      return this.parseEnvironment(envName);
    }
    if (name === "end") {
      // Stray \end{...}: consume the environment name cleanly without leaking literal text
      this.parseEnvName();
      return [];
    }

    if (name === "vec" || name === "overrightarrow") {
      return [{ over: this.parseArg(false), accent: "vector" }];
    }
    if (name === "bar" || name === "overline") {
      return [{ over: this.parseArg(false), accent: "bar" }];
    }
    if (name === "hat" || name === "widehat") {
      return [{ over: this.parseArg(false), accent: "hat" }];
    }
    if (name === "dot") {
      return [{ over: this.parseArg(false), accent: "dot" }];
    }

    if (name in OPERATORS) {
      return [OPERATORS[name]!];
    }
    if (name in SYMBOLS) {
      return [SYMBOLS[name]!];
    }

    // Fallback: preserve readable name without crashing
    return [name];
  }

  private parseEnvName(): string {
    this.skipSpaces();
    if (this.peek() !== "{") return "";
    this.pos++;
    let env = "";
    while (!this.eof() && this.peek() !== "}") env += this.src[this.pos++];
    if (this.peek() === "}") this.pos++;
    return env.trim();
  }

  private parseEnvironment(envName: string): MathNode[] {
    const endMarker = `\\end{${envName}}`;
    const bodyStart = this.pos;
    // Scan to matching \end{envName}, respecting nested \begin{envName} if any
    let depth = 1;
    let bodyEnd = this.src.length;
    while (this.pos < this.src.length) {
      if (this.src.startsWith(`\\begin{${envName}}`, this.pos)) {
        depth++;
        this.pos += `\\begin{${envName}}`.length;
      } else if (this.src.startsWith(endMarker, this.pos)) {
        depth--;
        if (depth === 0) {
          bodyEnd = this.pos;
          this.pos += endMarker.length;
          break;
        }
        this.pos += endMarker.length;
      } else {
        this.pos++;
      }
    }

    const rawBody = this.src.slice(bodyStart, bodyEnd);
    const rawRows = splitTopLevel(rawBody, "\\\\");
    const isMatrix = /^(?:[pbBvV]?matrix|smallmatrix|array|cases)$/.test(envName);

    const rows: MathNode[][] = [];
    for (const rawRow of rawRows) {
      const trimmedRow = rawRow.trim();
      if (!trimmedRow) continue;
      if (isMatrix) {
        const cols = splitTopLevel(trimmedRow, "&");
        const rowNodes: MathNode[] = [];
        cols.forEach((col, colIdx) => {
          if (colIdx > 0) pushText(rowNodes, "\u2001");
          for (const n of new LatexParser(col.trim()).parse(false)) pushNode(rowNodes, n);
        });
        rows.push(compact(rowNodes));
      } else {
        // Alignment environments (aligned, align, align*, gathered, split, eqnarray):
        // remove unescaped alignment `&` tabs while keeping escaped `\&`.
        const cleaned = trimmedRow.replace(/(?<!\\)&/g, " ");
        rows.push(new LatexParser(cleaned).parse(false));
      }
    }

    if (rows.length === 0) return [];
    const stackNode: MathNode = { stack: rows };
    if (envName === "pmatrix") return ["(", stackNode, ")"];
    if (envName === "bmatrix") return ["[", stackNode, "]"];
    if (envName === "Bmatrix") return ["{", stackNode, "}"];
    if (envName === "vmatrix") return ["|", stackNode, "|"];
    if (envName === "Vmatrix") return ["‖", stackNode, "‖"];
    if (envName === "cases") return ["{", stackNode];
    return [stackNode];
  }
}

/** Split LaTeX source on a delimiter token only at brace/environment depth 0. */
function splitTopLevel(src: string, delim: string): string[] {
  const parts: string[] = [];
  let braceDepth = 0;
  let envDepth = 0;
  let start = 0;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (ch === "\\" && src[i + 1] && delim !== "\\\\") {
      // Skip escaped character like \& when splitting on &
      if (src.startsWith("\\begin{", i)) envDepth++;
      else if (src.startsWith("\\end{", i)) envDepth = Math.max(0, envDepth - 1);
      else i++;
      continue;
    }
    if (src.startsWith("\\begin{", i)) {
      envDepth++;
      continue;
    }
    if (src.startsWith("\\end{", i)) {
      envDepth = Math.max(0, envDepth - 1);
      continue;
    }
    if (ch === "{") {
      braceDepth++;
      continue;
    }
    if (ch === "}") {
      braceDepth = Math.max(0, braceDepth - 1);
      continue;
    }
    if (braceDepth === 0 && envDepth === 0 && src.startsWith(delim, i)) {
      parts.push(src.slice(start, i));
      i += delim.length - 1;
      start = i + 1;
    }
  }
  parts.push(src.slice(start));
  return parts;
}

function pushText(out: MathNode[], text: string): void {
  if (!text) return;
  const last = out[out.length - 1];
  if (typeof last === "string") out[out.length - 1] = last + text;
  else out.push(text);
}

function pushNode(out: MathNode[], node: MathNode): void {
  if (typeof node === "string") pushText(out, node);
  else out.push(node);
}

/** Insert readable spacing around binary operators while keeping unary minus tight (e.g. `−2.4`, `10^{−3}`). */
function compact(nodes: MathNode[]): MathNode[] {
  const out: MathNode[] = [];
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i]!;
    if (typeof node === "string") {
      let buf = "";
      for (let j = 0; j < node.length; j++) {
        const ch = node[j]!;
        if (BINARY_SPACING.has(ch)) {
          const prevChar = buf.trimEnd().slice(-1) || lastCharOf(out);
          const isUnary =
            (ch === "−" || ch === "+" || ch === "±") &&
            (!prevChar || prevChar === "(" || prevChar === "[" || prevChar === "=" || prevChar === "," || prevChar === "×" || prevChar === "÷" || prevChar === "⟨" || BINARY_SPACING.has(prevChar));
          if (isUnary) {
            buf += ch;
          } else {
            buf = buf.replace(/ +$/, "") + ` ${ch} `;
          }
        } else {
          buf += ch;
        }
      }
      pushText(out, buf);
    } else {
      out.push(node);
    }
  }
  // Clean leading/trailing spaces on outer string edges
  if (typeof out[0] === "string") out[0] = out[0].replace(/^ +/, "");
  const lastIdx = out.length - 1;
  if (lastIdx >= 0 && typeof out[lastIdx] === "string") out[lastIdx] = (out[lastIdx] as string).replace(/ +$/, "");
  return out.filter((n) => n !== "");
}

function lastCharOf(nodes: readonly MathNode[]): string {
  for (let i = nodes.length - 1; i >= 0; i--) {
    const n = nodes[i];
    if (typeof n === "string") {
      const t = n.trimEnd();
      if (t) return t[t.length - 1]!;
    } else {
      return "x"; // previous token was a math atom (variable, frac, sup, sub, etc.)
    }
  }
  return "";
}

/** Parse a LaTeX expression string into `MathNode[]` for `MathRun`. */
export function parseLatex(tex: string): MathNode[] {
  const trimmed = tex.trim();
  if (!trimmed) return [];
  return new LatexParser(trimmed).parse(false);
}

/** Spoken plain-text fallback for display equations (`sr-only`). */
export function mathToSpeak(nodes: readonly MathNode[]): string {
  const walk = (list: readonly MathNode[]): string =>
    list
      .map((node) => {
        if (typeof node === "string") return node;
        if ("v" in node) return node.v;
        if ("sup" in node) {
          const p = walk(node.sup).trim();
          return p === "2" ? " squared" : p === "3" ? " cubed" : ` to the power of ${p}`;
        }
        if ("sub" in node) return ` ${walk(node.sub)}`;
        if ("frac" in node) return `(${walk(node.frac[0])}) over (${walk(node.frac[1])})`;
        if ("sqrt" in node) return node.index ? `root ${walk(node.index)} of ${walk(node.sqrt)}` : `square root of ${walk(node.sqrt)}`;
        if ("over" in node) return node.accent === "vector" ? `vector ${walk(node.over)}` : walk(node.over);
        return `(${node.stack.map(walk).join(", ")})`;
      })
      .join("");
  return walk(nodes).replace(/\s+/g, " ").trim();
}
