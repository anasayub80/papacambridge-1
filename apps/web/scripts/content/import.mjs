#!/usr/bin/env node
/**
 * Content import (real-content Batches B–F). Reads the owner's curated source files (never changes
 * them) and writes one private bundle per subject to the gitignored content folder:
 *
 *   node apps/web/scripts/content/import.mjs [--source <dir>] [--out <dir>] [--skip-crops]
 *
 *   <out>/build/<subject>/bundle.json   notes, solved answers and paper packs (app types in
 *                                       src/lib/content/model.ts)
 *   <out>/build/<subject>/media/…       note images
 *   <out>/build/<subject>/papers/…      one JPEG per question and per mark scheme (PDFKit, macOS)
 *   <out>/build/<subject>/report.json   what was imported, dropped or doubtful
 *
 * Only files whose checksum matches a curation entry are imported: a changed file is reported and
 * skipped until a person curates it again. The app shows the bundle only in local review mode.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { openDocx, readParagraphs } from "./lib/docx.mjs";
import { inspectPdf, questionIndex } from "./lib/pdf.mjs";
import { parseNote, parseSolved } from "./lib/structure.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, "../../../..");
const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const source = resolve(arg("--source") ?? join(repo, "papacambridge-content"));
const out = resolve(arg("--out") ?? process.env.PC_CONTENT_DIR ?? join(repo, "content"));
const skipCrops = process.argv.includes("--skip-crops");

export const BUNDLE_SCHEMA = 1;
/** Headings sit on their baseline; question content starts just below and ends above the next one. */
const BELOW_HEADING = 8;
const ABOVE_HEADING = 18;
/** A section banner's box starts this far above its first line of text. */
const ABOVE_BANNER = 72;
const ABOVE_CLOSING = 30;

const sha256 = (buffer) => createHash("sha256").update(buffer).digest("hex");
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    if (name.startsWith(".")) return [];
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

function loadCuration() {
  const dir = join(out, "curation");
  const files = new Map();
  const questions = new Map();
  let closingText = [];
  let subjectKey = null;
  for (const name of readdirSync(dir).filter((n) => n.endsWith(".json"))) {
    const data = readJson(join(dir, name));
    subjectKey ??= data.subjectKey ?? null;
    if (data.closingText) closingText = [...closingText, ...data.closingText];
    for (const entry of data.files ?? []) {
      if (entry.sections && !entry.id) questions.set(entry.sha256, entry.sections);
      else files.set(entry.sha256, entry);
    }
  }
  return { files, questions, closingText, subjectKey };
}

function pngSize(bytes) {
  if (bytes.readUInt32BE(0) !== 0x89504e47) return null;
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

function editorialOf(curated, file, hash) {
  return {
    status: "imported",
    source: { file, sha256: hash },
    owner: curated.owner,
    thirdParty: curated.thirdParty === "none-known" ? null : curated.thirdParty,
    review: curated.review,
    issues: curated.issues ?? [],
  };
}

/* ---------- Notes and solved answers (DOCX) ---------- */

function importNote(buffer, curated, ctx) {
  const doc = openDocx(buffer);
  const media = new Map(doc.media.map((m) => [m.name, m]));
  const image = (target, caption) => {
    const name = `word/${target}`;
    const bytes = doc.zip.read(name);
    if (!bytes || !media.has(name)) {
      ctx.report.warnings.push(`${curated.id}: image ${target} missing.`);
      return { t: "p", c: ["[Image missing in the source]"] };
    }
    const size = pngSize(bytes) ?? { width: 1200, height: 800 };
    const file = `media/${sha256(bytes).slice(0, 16)}${name.slice(name.lastIndexOf("."))}`;
    ctx.write(file, bytes);
    const alt = curated.imageAlt?.[name];
    if (!alt) ctx.report.warnings.push(`${curated.id}: image ${target} has no alt text.`);
    return { t: "image", src: ctx.url(file), width: size.width, height: size.height, alt: alt ?? "", caption };
  };
  const { note, warnings, dropped } = parseNote(readParagraphs(doc), { artefacts: curated.artefacts ?? [], image });
  ctx.report.dropped.push(...dropped.map((text) => `${curated.id}: "${text}" (export artefact)`));
  ctx.report.warnings.push(...warnings.map((w) => `${curated.id}: ${w}`));
  return {
    id: `note:${ctx.subjectKey}:${curated.id}`,
    version: ctx.version,
    subjectKey: ctx.subjectKey,
    syllabusVersion: "unverified",
    topicId: `imported.${curated.id}`,
    title: note.title,
    intro: note.intro,
    objectives: note.objectives,
    sections: note.sections.map((s) => ({ id: s.id, subtopicId: s.id, title: s.title, minutes: s.minutes, blocks: s.blocks })),
    summary: note.summary,
    related: [],
    video: null,
    sourceTopic: note.syllabusLine,
    tier: curated.tier ?? null,
    editorial: editorialOf(curated, ctx.file, ctx.hash),
  };
}

function importSolved(buffer, curated, ctx) {
  const doc = openDocx(buffer);
  const { header, parts, warnings } = parseSolved(readParagraphs(doc));
  ctx.report.warnings.push(...warnings.map((w) => `${curated.id}: ${w}`));
  const yearly = curated.resource === "yearly-solved";
  return {
    id: curated.id,
    kind: yearly ? "yearly" : "topical",
    version: ctx.version,
    subjectKey: ctx.subjectKey,
    title: curated.title,
    topic: yearly ? null : (header[1] ?? null),
    topicPath: yearly ? null : (header[2] ?? curated.sourceTopic ?? null),
    paper: yearly ? { code: curated.paperCode ?? null, session: curated.sessionLabel ?? null } : null,
    questionText: false,
    totalMarks: parts.reduce((sum, p) => sum + (p.marks ?? 0), 0),
    parts: parts.map((p) => ({ id: p.label.replace(/[()]+/g, "-").replace(/-$/, ""), ...p })),
    editorial: editorialOf(curated, ctx.file, ctx.hash),
  };
}

/* ---------- Paper packs (PDF) ---------- */

/** Page regions for a span from one heading to the next (or the end of its page). */
function regions(span, pages, { endsSection, closingText }) {
  const from = span.from;
  const pageOf = (n) => pages.find((p) => p.page === n);
  let to = span.to;
  if (!to) {
    // The document's last region ends at its page's closing note, if any, or the page end.
    const page = pageOf(from.page);
    const closing = page.items.find((item) => item.y > from.y && closingText.some((t) => item.str.startsWith(t)));
    to = { page: from.page, y: closing ? closing.y - ABOVE_CLOSING : page.height, raw: true };
  } else if (endsSection) {
    // The next heading opens a new section under a banner: stop above the banner.
    const page = pageOf(to.page);
    if (page.leadTop !== null) to = { page: to.page, y: page.leadTop - ABOVE_BANNER, raw: true };
  }
  const out = [];
  for (let n = from.page; n <= to.page; n++) {
    const page = pageOf(n);
    const top = n === from.page ? from.y + BELOW_HEADING : 0;
    const bottom = n === to.page ? (to.raw ? to.y : to.y - ABOVE_HEADING) : page.height;
    if (bottom - top > 4) out.push({ page: n, top, bottom });
  }
  return out;
}

async function importPaper(buffer, curated, ctx, questions) {
  const pdf = await inspectPdf(buffer);
  const sections = questionIndex(pdf.headings, pdf.pages);
  const docId = curated.id;
  const jobs = [];
  const result = sections.map((section, si) => {
    const marks = questions?.[si] ?? [];
    return {
      title: section.title ?? "Main paper",
      questions: section.questions.map((q, qi) => {
        const isLast = qi === section.questions.length - 1;
        const endsSection = isLast && si < sections.length - 1;
        const meta = marks.find((m) => m.number === q.number) ?? null;
        const crops = (kind, span) =>
          span
            ? regions(span, pdf.pages, { endsSection: kind === "ms" && endsSection, closingText: ctx.closingText }).map((r, k) => {
                const file = `papers/${docId}/s${si + 1}-q${q.number}-${kind}${k + 1}.jpg`;
                jobs.push({ file: join(ctx.dir, file), page: r.page, top: r.top, bottom: r.bottom, rel: file });
                return file;
              })
            : [];
        return {
          id: `s${si + 1}-q${q.number}`,
          number: q.number,
          marks: meta?.marks ?? null,
          markSchemeMarks: meta?.markSchemeMarks ?? null,
          topic: meta?.topic ?? null,
          notes: meta?.notes ?? [],
          question: crops("q", q.question),
          markScheme: crops("ms", q.markScheme),
        };
      }),
    };
  });

  // Render every crop in one PDFKit run, then keep only the ones with content.
  const sizes = new Map();
  if (!skipCrops) {
    const jobFile = join(out, "build", ".crop-job.json");
    writeFileSync(jobFile, JSON.stringify({ pdf: join(source, ctx.file), scale: 2, quality: 0.82, crops: jobs.map((j) => ({ file: j.file, page: j.page, top: j.top, bottom: j.bottom })) }));
    const run = spawnSync("swift", [join(here, "crop-pdf.swift"), jobFile], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    rmSync(jobFile, { force: true });
    if (run.status !== 0) throw new Error(`Cropping ${ctx.file} failed: ${run.stderr}`);
    for (const line of run.stdout.trim().split("\n")) {
      const r = JSON.parse(line);
      sizes.set(relative(ctx.dir, r.file), r.empty ? null : { width: r.width, height: r.height });
    }
  }
  const image = (file) => {
    const size = sizes.get(file);
    return size === undefined && skipCrops ? { src: ctx.url(file), width: 1191, height: 400 } : size ? { src: ctx.url(file), ...size } : null;
  };
  for (const section of result)
    for (const q of section.questions) {
      q.question = q.question.map(image).filter(Boolean);
      q.markScheme = q.markScheme.map(image).filter(Boolean);
      if (!q.question.length) ctx.report.warnings.push(`${docId} ${q.id}: no question image.`);
      if (!q.markScheme.length) ctx.report.warnings.push(`${docId} ${q.id}: no mark-scheme image.`);
    }

  return {
    id: docId,
    title: curated.title,
    label: curated.fileLabel,
    paper: curated.paper,
    pages: pdf.pageCount,
    calculatorLine: curated.calculatorLine ? "Calculators must not be used in this paper." : null,
    componentByMarks: curated.componentByMarks,
    sections: result,
    editorial: editorialOf(curated, ctx.file, ctx.hash),
  };
}

/* ---------- Main ---------- */

async function main() {
  const curation = loadCuration();
  if (!curation.subjectKey) throw new Error("No subjectKey in the curation files.");
  const [board, qualification, subject] = curation.subjectKey.split("/");
  const folder = `${board}-${qualification}-${subject}`;
  const dir = join(out, "build", folder);
  // Rebuilt from scratch, so a removed source never lingers.
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });

  const report = { imported: [], skipped: [], dropped: [], warnings: [] };
  const bundle = {
    schema: BUNDLE_SCHEMA,
    subjectKey: curation.subjectKey,
    board,
    qualification,
    subject,
    generatedAt: new Date().toISOString(),
    notes: [],
    solved: [],
    packs: [],
  };
  const packs = new Map();

  for (const path of walk(source).sort()) {
    const file = relative(source, path);
    const buffer = readFileSync(path);
    const hash = sha256(buffer);
    const curated = curation.files.get(hash);
    if (!curated) {
      report.skipped.push(`${file}: not curated (new or changed file; checksum ${hash.slice(0, 12)}).`);
      continue;
    }
    const ctx = {
      file,
      hash,
      dir,
      report,
      subjectKey: curation.subjectKey,
      version: `import-${hash.slice(0, 8)}`,
      closingText: curation.closingText,
      url: (rel) => `/content-review/${folder}/${rel}`,
      write: (rel, bytes) => {
        mkdirSync(dirname(join(dir, rel)), { recursive: true });
        writeFileSync(join(dir, rel), bytes);
      },
    };
    if (curated.resource === "revision-note") bundle.notes.push(importNote(buffer, curated, ctx));
    else if (curated.resource === "topical-solved" || curated.resource === "yearly-solved") bundle.solved.push(importSolved(buffer, curated, ctx));
    else if (curated.resource === "predicted-paper" || curated.resource === "practice-paper") {
      const paper = await importPaper(buffer, curated, ctx, curation.questions.get(hash));
      const kind = curated.resource === "predicted-paper" ? "predicted" : "practice";
      const pack = packs.get(kind) ?? {
        id: `${folder}-${kind}-papers`,
        kind,
        productSlug: curated.productSlug,
        title: kind === "predicted" ? "Predicted papers" : "Practice papers",
        papers: [],
      };
      pack.papers.push(paper);
      packs.set(kind, pack);
    } else {
      report.skipped.push(`${file}: unknown resource type "${curated.resource}".`);
      continue;
    }
    report.imported.push(`${file} → ${curated.id}`);
  }
  bundle.packs = [...packs.values()].map((pack) => ({ ...pack, papers: pack.papers.sort((a, b) => a.paper.localeCompare(b.paper, undefined, { numeric: true })) }));

  writeFileSync(join(dir, "bundle.json"), `${JSON.stringify(bundle)}\n`);
  writeFileSync(join(dir, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  console.log(`Imported ${report.imported.length} file(s) into ${relative(repo, dir) || dir}: ${bundle.notes.length} note(s), ${bundle.solved.length} solved set(s), ${bundle.packs.reduce((n, p) => n + p.papers.length, 0)} paper(s).`);
  if (report.skipped.length) console.log(`Skipped: ${report.skipped.join("; ")}`);
  if (report.warnings.length) console.log(`${report.warnings.length} warning(s): see report.json.`);
}

main().catch((error) => {
  console.error(error.stack ?? error.message);
  process.exit(1);
});
