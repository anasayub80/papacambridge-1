/**
 * Turns DOCX paragraphs (from docx.mjs) into the app's typed content: paragraph and list blocks with
 * inline maths, then a revision note or a set of solved answers. The source wording is kept as it is;
 * only export artefacts named by the caller are dropped, and every structural guess is reported.
 */
import { convertMath, speakMath } from "./omml.mjs";

/* ---------- Paragraph level ---------- */

const plain = (p) => p.runs.filter((r) => r.t === "text").map((r) => r.text).join("").replace(/\s+/g, " ").trim();

/** A heading in these exports: a paragraph whose text is all bold, with no maths, image or list. */
export function isHeading(p) {
  if (p.list) return false;
  if (p.runs.some((r) => r.t === "math" || r.t === "image")) return false;
  const text = p.runs.filter((r) => r.t === "text" && r.text.trim());
  return text.length > 0 && text.every((r) => r.b);
}

export const headingText = plain;

function mergeInline(parts) {
  const out = [];
  for (const part of parts) {
    const last = out[out.length - 1];
    if (typeof part === "string" && typeof last === "string") out[out.length - 1] = last + part;
    else if (typeof part === "object" && "b" in part && typeof last === "object" && last && "b" in last) out[out.length - 1] = { b: last.b + part.b };
    else out.push(part);
  }
  // Word spaces a maths zone from the words around it; the text itself has no space there.
  for (let i = 0; i < out.length; i++) {
    if (typeof out[i] !== "object" || !("m" in out[i])) continue;
    const before = out[i - 1];
    const after = out[i + 1];
    const textOf = (x) => (typeof x === "string" ? x : x && ("b" in x ? x.b : "i" in x ? x.i : null));
    const b = textOf(before);
    const a = textOf(after);
    if (b && /[\p{L}\p{N},]$/u.test(b)) out[i - 1] = typeof before === "string" ? `${before} ` : "b" in before ? { b: `${before.b} ` } : { i: `${before.i} ` };
    // …except a plural ending ("the x s" stays "the xs").
    if (a && /^[\p{L}\p{N}(]/u.test(a) && !/^s\b/.test(a)) out[i + 1] = typeof after === "string" ? ` ${after}` : "b" in after ? { b: ` ${after.b}` } : { i: ` ${after.i}` };
  }
  // Trim the outer whitespace of the run.
  if (typeof out[0] === "string") out[0] = out[0].replace(/^\s+/, "");
  const end = out.length - 1;
  if (typeof out[end] === "string") out[end] = out[end].replace(/\s+$/, "");
  return out.filter((part) => part !== "");
}

/** Inline content of runs; display maths become inline maths here. */
function inlineOf(runs, warnings) {
  const parts = [];
  for (const run of runs) {
    if (run.t === "text") {
      if (!run.text) continue;
      parts.push(run.b && run.text.trim() ? { b: run.text } : run.i && run.text.trim() ? { i: run.text } : run.text);
    } else if (run.t === "math") {
      const { nodes, warnings: w } = convertMath(run.node);
      warnings.push(...w);
      // Keep a space between a word and the maths that follows it ("cancel ⟦x⟧s").
      parts.push({ m: nodes });
    } else if (run.t === "tab") parts.push(" ");
    else if (run.t === "break") parts.push(" ");
  }
  return mergeInline(parts);
}

/**
 * One paragraph as blocks: text with inline maths, and each display equation as its own block.
 * Images are returned as `{ t: "image", rid }` for the caller to resolve.
 */
export function paragraphBlocks(p, warnings) {
  const blocks = [];
  let pending = [];
  const flush = () => {
    const c = inlineOf(pending, warnings);
    if (c.length) blocks.push({ t: "p", c });
    pending = [];
  };
  for (const run of p.runs) {
    if (run.t === "math" && run.display) {
      flush();
      const { lines, warnings: w } = convertMath(run.node);
      warnings.push(...w);
      // A line break typed inside the equation starts a new display line.
      for (const line of lines) blocks.push({ t: "math", c: line, speak: speakMath(line) });
    } else if (run.t === "image") {
      flush();
      blocks.push({ t: "image", rid: run.rid, target: run.target });
    } else if (run.t === "rule" || run.t === "shape") {
      flush();
    } else pending.push(run);
  }
  flush();
  return blocks;
}

/** Paragraphs as blocks, with each run of list paragraphs grouped into one bulleted list. */
export function blocksOf(paragraphs, warnings) {
  const blocks = [];
  let list = null;
  for (const p of paragraphs) {
    if (p.list) {
      const item = inlineOf(p.runs, warnings);
      if (!item.length) continue;
      if (!list || list.numId !== p.list.numId) {
        list = { numId: p.list.numId, block: { t: "ul", items: [] } };
        blocks.push(list.block);
      }
      list.block.items.push(item);
      continue;
    }
    list = null;
    blocks.push(...paragraphBlocks(p, warnings));
  }
  return blocks;
}

/** Bullet items of list paragraphs (inline content only). */
function items(paragraphs, warnings) {
  return paragraphs.map((p) => inlineOf(p.runs, warnings)).filter((item) => item.length);
}

export function slug(text) {
  return text
    .toLowerCase()
    .replace(/^\d+[.)]\s*/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

/** Splits paragraphs at headings: [{ heading, body }], with any text before the first heading first. */
export function sectionsByHeading(paragraphs) {
  const out = [];
  let current = { heading: null, body: [] };
  for (const p of paragraphs) {
    if (isHeading(p)) {
      if (current.heading !== null || current.body.length) out.push(current);
      current = { heading: headingText(p), body: [] };
    } else current.body.push(p);
  }
  if (current.heading !== null || current.body.length) out.push(current);
  return out;
}

/* ---------- Revision note ---------- */

const words = (blocks) => JSON.stringify(blocks).split(/\s+/).length;

/**
 * A revision note from the "Basiq" note export: a title and description, then headed parts. Known
 * headings take their usual place (Syllabus Coverage → objectives, Common Mistakes → a mistakes
 * callout, Worked Example → a worked example, Fast Recall Checklist → key points); numbered
 * subheadings ("1. Simplifying …") become sections of their own.
 */
export function parseNote(paragraphs, { artefacts = [], image }) {
  const warnings = [];
  const dropped = [];
  const kept = paragraphs.filter((p) => {
    const text = plain(p);
    if (artefacts.includes(text)) {
      dropped.push(text);
      return false;
    }
    return p.runs.length > 0 && (text || p.runs.some((r) => r.t !== "text"));
  });
  const [titleP, introP, ...rest] = kept;
  const title = plain(titleP);
  const intro = inlineOf(introP.runs, warnings);
  // A line naming the subject ("Mathematics 0580") before the first section is a header, not content.
  const parts = sectionsByHeading(rest);
  const note = { title, intro, objectives: [], sections: [], summary: [], syllabusLine: null, subjectLine: null };
  let core = null;
  const resolveImages = (blocks, caption) =>
    blocks.map((b) => (b.t === "image" ? image(b.target, caption) : b));

  for (let i = 0; i < parts.length; i++) {
    const { heading, body } = parts[i];
    if (heading === null) continue;
    const name = heading.toLowerCase();
    const listParas = body.filter((p) => p.list);
    const textParas = body.filter((p) => !p.list);
    if (i === 0 && !body.length && /^\S+ \d{4}$/.test(heading)) {
      note.subjectLine = heading;
      continue;
    }
    if (name === "syllabus coverage") {
      note.syllabusLine = textParas.map(plain).join(" ") || null;
      note.objectives = items(listParas, warnings);
      continue;
    }
    if (name === "fast recall checklist") {
      note.summary = items(listParas, warnings);
      continue;
    }
    if (name === "core explanation") {
      core = { id: "core-explanation", title: "Core explanation", blocks: blocksOf(body, warnings) };
      note.sections.push(core);
      continue;
    }
    if (/^\d+\.\s/.test(heading)) {
      note.sections.push({ id: slug(heading), title: heading.replace(/^\d+\.\s*/, ""), blocks: blocksOf(body, warnings) });
      continue;
    }
    if (name === "diagram") {
      // "Diagram", then the figure's own title as a heading, the image and its caption.
      const next = parts[i + 1];
      const figTitle = next && next.body.some((p) => p.runs.some((r) => r.t === "image")) ? next.heading : null;
      const figBody = figTitle ? next.body : body;
      const caption = figBody.filter((p) => !p.runs.some((r) => r.t === "image")).map(plain).join(" ") || figTitle || undefined;
      const imageParas = figBody.filter((p) => p.runs.some((r) => r.t === "image"));
      const blocks = [...blocksOf(body.filter((p) => !p.runs.some((r) => r.t === "image")), warnings), ...resolveImages(blocksOf(imageParas, warnings), caption)];
      note.sections.push({ id: "diagram", title: figTitle ?? "Diagram", blocks });
      if (figTitle) i++;
      continue;
    }
    if (name === "worked example") {
      // Its "Solution:" line is bold, so it reads as a heading: keep it inside the example.
      const solution = parts[i + 1]?.heading && /^solution:?$/i.test(parts[i + 1].heading) ? parts[i + 1] : null;
      if (solution) i++;
      note.sections.push({ id: "worked-example", title: "Worked example", blocks: workedExample([...body, ...(solution?.body ?? [])], warnings) });
      continue;
    }
    if (name === "common mistakes") {
      note.sections.push({ id: "common-mistakes", title: "Common mistakes", blocks: [{ t: "callout", kind: "mistake", title: "Common mistakes", c: blocksOf(body, warnings) }] });
      continue;
    }
    note.sections.push({ id: slug(heading), title: heading, blocks: resolveImages(blocksOf(body, warnings), undefined) });
  }
  note.sections = note.sections.map((s) => ({ ...s, minutes: Math.max(1, Math.round(words(s.blocks) / 200)) }));
  return { note, warnings, dropped };
}

/**
 * "Question: …" and "Solution:" then numbered steps, each "label: equation". Becomes a worked
 * example when it has that shape; otherwise the paragraphs are kept as they are.
 */
function workedExample(body, warnings) {
  const question = body.find((p) => /^question:?$/i.test(plain(p).split(" ")[0] ?? "") || plain(p).toLowerCase().startsWith("question"));
  const steps = body.filter((p) => p.list);
  const lastMath = (p) => [...p.runs].reverse().find((r) => r.t === "math");
  if (!question || steps.length < 2 || !steps.every((p) => lastMath(p))) {
    warnings.push("Worked example kept as paragraphs (unexpected shape).");
    return blocksOf(body, warnings);
  }
  const problem = inlineOf(question.runs, warnings);
  if (typeof problem[0] === "object" && "b" in problem[0] && /^question:?\s*$/i.test(problem[0].b)) problem.shift();
  if (typeof problem[0] === "string") problem[0] = problem[0].replace(/^\s+/, "");
  const toStep = (p) => {
    const math = lastMath(p);
    const at = p.runs.lastIndexOf(math);
    const label = inlineOf(p.runs.slice(0, at), warnings).map((x) => (typeof x === "string" ? x : "b" in x ? x.b : "i" in x ? x.i : "")).join("").replace(/:\s*$/, "").trim();
    const after = plain({ runs: p.runs.slice(at + 1) });
    const { nodes, warnings: w } = convertMath(math.node);
    warnings.push(...w);
    if (after && after !== ".") warnings.push(`Worked step text after the equation dropped: "${after}".`);
    return { label, m: nodes, speak: speakMath(nodes) };
  };
  const all = steps.map(toStep);
  const final = all[all.length - 1];
  return [{ t: "worked", title: "Worked example", problem, steps: all.slice(0, -1), answer: [{ m: final.m }] }];
}

/* ---------- Solved answers ---------- */

const PART = /^(?:Q|Question\s+)(\d+(?:\([a-z]+\))*(?:\([ivx]+\))?)$/i;
const MARKS = /^(\d+)\s+marks?$/i;
const GUIDE = /^(.*?)\s*\((?:up to\s+)?(\d+)\s+marks?\)\s*$/i;

/**
 * Worked answers in the "Topical Solved" and "Yearly Solved" exports: for each part, its label,
 * marks or source line, the answer, "Guidelines to Score Maximum Marks" (headed groups with marks)
 * and "Common Mistakes". The question text is not part of these files.
 */
export function parseSolved(paragraphs) {
  const warnings = [];
  const header = [];
  const parts = [];
  let part = null;
  let mode = null;
  let group = null;
  for (const p of paragraphs) {
    const text = plain(p);
    const heading = isHeading(p);
    if (!p.runs.length || (!text && !p.runs.some((r) => r.t === "math"))) continue;
    const label = heading ? text.match(PART) : null;
    if (label) {
      part = { label: label[1], marks: null, source: null, answer: [], guidelines: [], mistakes: [], _answer: [] };
      parts.push(part);
      mode = "head";
      group = null;
      continue;
    }
    if (!part) {
      if (heading) header.push(text);
      continue;
    }
    if (mode === "head" && MARKS.test(text)) {
      part.marks = Number(text.match(MARKS)[1]);
      continue;
    }
    if (heading && text === "Answer") {
      mode = "answer";
      continue;
    }
    if (heading && /^Guidelines to Score Maximum Marks$/i.test(text)) {
      mode = "guidelines";
      continue;
    }
    if (heading && /^Common Mistakes$/i.test(text)) {
      mode = "mistakes";
      continue;
    }
    if (mode === "head" && heading) {
      part.source = text;
      continue;
    }
    if (mode === "answer") {
      part._answer.push(p);
      continue;
    }
    if (mode === "guidelines") {
      // Points are list items; anything else is a group heading (which may hold maths).
      if (!p.list) {
        const title = inlineOf(p.runs, warnings).map((x) => (typeof x === "object" && "b" in x ? x.b : x));
        const last = title[title.length - 1];
        const m = typeof last === "string" ? last.match(GUIDE) : null;
        if (m) {
          if (m[1]) title[title.length - 1] = m[1];
          else title.pop();
        }
        group = { title: mergeInline(title), marks: m ? Number(m[2]) : null, points: [] };
        part.guidelines.push(group);
      } else if (group) {
        const item = inlineOf(p.runs, warnings);
        if (item.length) group.points.push(item);
      } else warnings.push(`${part.label}: guideline text before any heading.`);
      continue;
    }
    if (mode === "mistakes") {
      const item = inlineOf(p.runs, warnings);
      if (item.length) part.mistakes.push(item);
      continue;
    }
    warnings.push(`${part.label}: unplaced paragraph "${text.slice(0, 60)}".`);
  }
  for (const p of parts) {
    p.answer = blocksOf(p._answer, warnings);
    delete p._answer;
    const guided = p.guidelines.reduce((sum, g) => sum + (g.marks ?? 0), 0);
    if (p.marks === null) p.marks = guided || null;
    else if (guided && guided !== p.marks) warnings.push(`${p.label}: ${p.marks} marks but guidelines add up to ${guided}.`);
    if (!p.answer.length) warnings.push(`${p.label}: no answer.`);
  }
  return { header, parts, warnings };
}
