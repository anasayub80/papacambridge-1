#!/usr/bin/env node
/**
 * Checks a finished production build for imported study content (real-content integration).
 *
 * Imported notes, solved answers and paper packs are read from the private `content/` folder at
 * request time, and only in local review mode (`PC_CONTENT_REVIEW=1 pnpm dev`, never in a
 * production build). So no build file should hold any of it. This script reads the build output
 * (.next/static and .next/server, without source maps) and fails if it finds:
 *   - text taken from the private content bundles (checksums, source wording, answer text), or
 *   - the review-mode entry points in a page or a browser script.
 * Without a private content folder it checks the entry points only, and says so.
 *
 * Usage, after `pnpm build`:
 *   pnpm check:content-bundle [path-to-.next] [path-to-content]
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = process.argv[2] ?? join(here, "..", ".next");
const contentRoot = process.argv[3] ?? process.env.PC_CONTENT_DIR ?? join(here, "..", "..", "..", "content");

/** Review-mode UI: may exist in server code, but never in a page's HTML or payload, or in browser code. */
const PAGE_MARKERS = ["Imported content to review", "Review copy on this computer only", "Counted from the owner", "/content-review/caie-"];

/** Text of an inline run or block from the bundle. */
function textOf(value) {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(textOf).join("");
  if (value && typeof value === "object") {
    if ("b" in value) return value.b;
    if ("i" in value) return value.i;
    if ("c" in value) return textOf(value.c);
    if ("items" in value) return value.items.map(textOf).join(" ");
  }
  return "";
}

/** Distinctive strings from each private bundle: checksums, issues, intros, answers and mark points. */
function contentMarkers() {
  const dir = join(contentRoot, "build");
  if (!existsSync(dir)) return null;
  const markers = new Set();
  const add = (text) => {
    const clean = String(text ?? "").replace(/\s+/g, " ").trim();
    if (clean.length >= 32) markers.add(clean.slice(0, 48));
  };
  for (const folder of readdirSync(dir)) {
    const file = join(dir, folder, "bundle.json");
    if (!existsSync(file)) continue;
    const bundle = JSON.parse(readFileSync(file, "utf8"));
    const editorials = [];
    for (const note of bundle.notes ?? []) {
      editorials.push(note.editorial);
      add(textOf(note.intro));
      for (const section of note.sections ?? []) for (const block of section.blocks ?? []) add(textOf(block));
    }
    for (const set of bundle.solved ?? []) {
      editorials.push(set.editorial);
      for (const part of set.parts ?? []) {
        for (const block of part.answer ?? []) add(textOf(block));
        for (const group of part.guidelines ?? []) for (const point of group.points ?? []) add(textOf(point));
        for (const mistake of part.mistakes ?? []) add(textOf(mistake));
      }
    }
    for (const pack of bundle.packs ?? []) {
      for (const paper of pack.papers ?? []) {
        editorials.push(paper.editorial);
        for (const section of paper.sections ?? []) for (const q of section.questions ?? []) for (const note of q.notes ?? []) add(note);
      }
    }
    for (const editorial of editorials) {
      if (!editorial) continue;
      markers.add(editorial.source.sha256);
      for (const issue of editorial.issues ?? []) add(issue);
    }
  }
  return [...markers];
}

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      if (name !== "cache") yield* files(path);
    } else if (/\.(js|mjs|cjs|html|rsc|json|body|txt|css)$/.test(name) && !name.endsWith(".map")) {
      yield path;
    }
  }
}

const scanned = [];
for (const dir of ["static", "server"]) {
  try {
    scanned.push(...files(join(root, dir)));
  } catch {
    console.error(`No build output at ${join(root, dir)}. Run a production build first.`);
    process.exit(2);
  }
}

const content = contentMarkers();
const hits = new Map();
const hit = (marker, path) => hits.set(marker, [...(hits.get(marker) ?? []), relative(root, path)]);
for (const path of scanned) {
  const text = readFileSync(path, "utf8");
  // Server code may hold the review components' own wording; pages and browser code may not.
  const isServerCode = path.startsWith(join(root, "server")) && /\.(js|mjs|cjs)$/.test(path);
  if (!isServerCode) for (const marker of PAGE_MARKERS) if (text.includes(marker)) hit(marker, path);
  for (const marker of content ?? []) if (text.includes(marker)) hit(marker, path);
}

console.log(`Scanned ${scanned.length} build files in ${root}.`);
if (content) console.log(`Checked ${content.length} strings from the private content in ${contentRoot}.`);
else console.log(`No private content at ${contentRoot}: checked the review-mode entry points only.`);
if (hits.size) {
  console.error("Imported content or review-mode UI found in the build:");
  for (const [marker, paths] of hits) {
    console.error(`  ${JSON.stringify(marker.slice(0, 48))}: ${paths.slice(0, 5).join(", ")}${paths.length > 5 ? ` and ${paths.length - 5} more` : ""}`);
  }
  process.exit(1);
}
console.log(`No imported content found (${PAGE_MARKERS.length} entry-point markers${content ? ` and ${content.length} content markers` : ""}).`);
