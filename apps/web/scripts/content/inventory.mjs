#!/usr/bin/env node
/**
 * Content inventory (real-content Batch A). Reads the owner's source files, never changes them,
 * and writes a manifest to the private content folder (gitignored):
 *
 *   node apps/web/scripts/content/inventory.mjs [--source <dir>] [--out <dir>]
 *
 * Defaults: --source <repo>/papacambridge-content, --out $PC_CONTENT_DIR or <repo>/content.
 *
 * Facts come from the files (checksum, size, pages, headings, equations, images, metadata).
 * Curated facts that a person checked (subject, paper, session, rights, review state) come from
 * <out>/curation/*.json, matched by checksum, so a changed source file loses its curation and is
 * flagged instead of silently keeping old facts. Nothing here is educational review.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { docxStats, openDocx, readParagraphs } from "./lib/docx.mjs";
import { inspectPdf, questionIndex } from "./lib/pdf.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, "../../../..");
const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const source = resolve(arg("--source") ?? join(repo, "papacambridge-content"));
const out = resolve(arg("--out") ?? process.env.PC_CONTENT_DIR ?? join(repo, "content"));

export const MANIFEST_SCHEMA = 1;

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    if (name.startsWith(".")) return [];
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

function loadCuration() {
  const dir = join(out, "curation");
  if (!existsSync(dir)) return new Map();
  const map = new Map();
  for (const name of readdirSync(dir).filter((n) => n.endsWith(".json"))) {
    const data = JSON.parse(readFileSync(join(dir, name), "utf8"));
    for (const entry of data.files ?? []) map.set(entry.sha256, { ...entry, curationFile: name });
  }
  return map;
}

async function inspect(path) {
  const buffer = readFileSync(path);
  const sha256 = createHash("sha256").update(buffer).digest("hex");
  const ext = extname(path).toLowerCase();
  const base = { path: relative(source, path), sha256, bytes: buffer.length, kind: ext.slice(1) };
  if (ext === ".docx") {
    const doc = openDocx(buffer);
    const paragraphs = readParagraphs(doc);
    const firstLines = paragraphs
      .map((p) => p.runs.filter((r) => r.t === "text").map((r) => r.text).join("").trim())
      .filter(Boolean)
      .slice(0, 3);
    return {
      ...base,
      docx: {
        ...docxStats(doc),
        media: doc.media,
        oleObjects: doc.oleObjects,
        externalRelationships: doc.external,
        metadata: doc.core,
        firstLines,
      },
    };
  }
  if (ext === ".pdf") {
    const pdf = await inspectPdf(buffer);
    return {
      ...base,
      pdf: {
        pages: pdf.pageCount,
        pageSize: `${pdf.pages[0]?.width}x${pdf.pages[0]?.height}`,
        metadata: pdf.info,
        textChars: pdf.textChars,
        images: pdf.imageCount,
        textLayer: pdf.textChars / Math.max(1, pdf.pageCount) > 400 ? "text" : "mostly-images",
        coverText: pdf.pages[0]?.text.slice(0, 300) ?? "",
        sections: questionIndex(pdf.headings, pdf.pages),
      },
    };
  }
  return { ...base, unsupported: true };
}

function checks(file) {
  const issues = [];
  if (file.docx?.externalRelationships.length) issues.push("Has external relationships (not followed).");
  if (file.docx?.oleObjects.length) issues.push("Has embedded OLE objects (not opened).");
  for (const section of file.pdf?.sections ?? []) {
    const where = section.index === 0 ? "" : `Section ${section.index + 1}: `;
    const numbers = section.questions.map((q) => q.number);
    for (let n = 1; n <= Math.max(0, ...numbers); n++) if (!numbers.includes(n)) issues.push(`${where}Question ${n} heading not found.`);
    for (const q of section.questions) {
      if (!q.question) issues.push(`${where}Question ${q.number}: no question heading.`);
      if (!q.markScheme) issues.push(`${where}Question ${q.number}: no mark-scheme heading.`);
      if (q.question?.duplicate || q.markScheme?.duplicate) issues.push(`${where}Question ${q.number}: heading appears twice.`);
    }
  }
  if (file.unsupported) issues.push("Unsupported file type.");
  return issues;
}

async function main() {
  if (!existsSync(source)) throw new Error(`No source folder at ${source}.`);
  const curation = loadCuration();
  const files = [];
  for (const path of walk(source).sort()) {
    const file = await inspect(path);
    const curated = curation.get(file.sha256) ?? null;
    files.push({ ...file, automatedIssues: checks(file), curation: curated, curationStatus: curated ? "curated" : "not-curated" });
  }
  // Same bytes under two names: flagged, kept once by checksum.
  const seen = new Map();
  for (const file of files) {
    if (seen.has(file.sha256)) file.automatedIssues.push(`Duplicate of ${seen.get(file.sha256)}.`);
    else seen.set(file.sha256, file.path);
  }
  const manifest = {
    schema: MANIFEST_SCHEMA,
    generatedAt: new Date().toISOString(),
    source: relative(repo, source) || source,
    files,
  };
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  for (const f of files) {
    const what = f.pdf ? `${f.pdf.pages} pages, ${f.pdf.sections.map((s) => `${s.questions.length} questions${s.title ? ` (“${s.title}” from p${s.startPage})` : ""}`).join(" + ")}, ${f.pdf.textLayer}` : f.docx ? `${f.docx.paragraphs} paragraphs, ${f.docx.equations} equations, ${f.docx.images} images` : "unsupported";
    console.log(`${f.curationStatus === "curated" ? "✓" : "·"} ${f.path}: ${what}${f.automatedIssues.length ? ` — ${f.automatedIssues.length} issue(s)` : ""}`);
  }
  console.log(`Wrote ${join(out, "manifest.json")} (${files.length} files).`);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
