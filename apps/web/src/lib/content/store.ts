import { existsSync, readFileSync, statSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import { CONTENT_BUNDLE_SCHEMA, type ContentBundle, type ImportedNote, type PaperDocument, type PaperPack, type SolvedSet } from "./model";
import { contentReviewEnabled } from "./review";

/*
 * Server-only reader for the private content bundle (`content/build/<subject>/bundle.json`, written by
 * `scripts/content/import.mjs`). It reads the file system, so it can never be bundled for the browser.
 * Everything returns null or an empty list unless local review mode is on, so a normal build renders
 * nothing from it.
 */

/** The private content folder: PC_CONTENT_DIR, or `content/` at the repository root. */
export function contentDir(): string {
  return resolve(/*turbopackIgnore: true*/ process.env.PC_CONTENT_DIR || join(process.cwd(), "..", "..", "content"));
}

/** A subject's build folder name: "caie/igcse/mathematics-0580" → "caie-igcse-mathematics-0580". */
export const subjectFolder = (board: string, qualification: string, subject: string) => `${board}-${qualification}-${subject}`;

const cache = new Map<string, { mtime: number; bundle: ContentBundle | null }>();

function isBundle(value: unknown): value is ContentBundle {
  if (!value || typeof value !== "object") return false;
  const b = value as Partial<ContentBundle>;
  return b.schema === CONTENT_BUNDLE_SCHEMA && typeof b.subjectKey === "string" && Array.isArray(b.notes) && Array.isArray(b.solved) && Array.isArray(b.packs);
}

/** The subject's imported content, or null (review mode off, nothing imported, or an unreadable bundle). */
export function contentBundle(board: string, qualification: string, subject: string): ContentBundle | null {
  if (!contentReviewEnabled()) return null;
  const file = join(contentDir(), "build", subjectFolder(board, qualification, subject), "bundle.json");
  if (!existsSync(file)) return null;
  const mtime = statSync(file).mtimeMs;
  const hit = cache.get(file);
  if (hit && hit.mtime === mtime) return hit.bundle;
  let bundle: ContentBundle | null = null;
  try {
    const parsed: unknown = JSON.parse(readFileSync(file, "utf8"));
    bundle = isBundle(parsed) ? parsed : null;
  } catch {
    bundle = null;
  }
  cache.set(file, { mtime, bundle });
  return bundle;
}

export interface ContentLookup {
  readonly bundle: ContentBundle;
  readonly packs: readonly PaperPack[];
  readonly notes: readonly ImportedNote[];
  readonly solved: readonly SolvedSet[];
}

export function subjectContent(board: string, qualification: string, subject: string): ContentLookup | null {
  const bundle = contentBundle(board, qualification, subject);
  if (!bundle || !(bundle.notes.length || bundle.solved.length || bundle.packs.length)) return null;
  return { bundle, packs: bundle.packs, notes: bundle.notes, solved: bundle.solved };
}

/** The paper pack sold as this storefront product, in review mode. */
export function packForProduct(productSlug: string): { bundle: ContentBundle; pack: PaperPack } | null {
  if (!contentReviewEnabled()) return null;
  // Product slugs are "<board>-<qualification>-<subject>-<type>"; the bundle says which it covers.
  const match = productSlug.match(/^([a-z]+)-([a-z0-9]+)-(.+)-(predicted-papers|practice-papers)$/);
  if (!match) return null;
  const [, board, qualification, subject] = match;
  const bundle = contentBundle(board!, qualification!, subject!);
  const pack = bundle?.packs.find((p) => p.productSlug === productSlug);
  return bundle && pack ? { bundle, pack } : null;
}

export function findPaper(pack: PaperPack, id: string): PaperDocument | null {
  return pack.papers.find((paper) => paper.id === id) ?? null;
}

/**
 * The file behind a review URL path (`/content-review/<folder>/<file>`), or null when review mode is
 * off, the path leaves the build folder, or the file is not an image the importer wrote.
 */
export function reviewFile(parts: readonly string[]): { path: string; type: string } | null {
  if (!contentReviewEnabled()) return null;
  if (!parts.length || parts.some((part) => !/^[a-z0-9][a-z0-9._-]*$/i.test(part) || part.includes(".."))) return null;
  const ext = parts[parts.length - 1]!.split(".").pop()!.toLowerCase();
  const type = ext === "jpg" || ext === "jpeg" ? "image/jpeg" : ext === "png" ? "image/png" : null;
  if (!type) return null;
  const root = join(contentDir(), "build");
  const path = resolve(root, ...parts);
  if (!path.startsWith(root + sep) || !existsSync(path) || !statSync(path).isFile()) return null;
  return { path, type };
}
