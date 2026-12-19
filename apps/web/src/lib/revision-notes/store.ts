import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, extname, join, resolve, sep } from "node:path";
import { getBoardBySlug, type BoardSlug } from "@/data/boards";
import { getAllSubjects, getQualification, type Subject } from "@/data/curriculum";
import { REVISION_NOTES_ID } from "@/data/revision-notes-product";
import { routes } from "@/lib/routes";
import type {
  SuppliedNoteBlock,
  SuppliedNoteDocument,
  SuppliedNoteKind,
  SuppliedNoteSection,
  SuppliedNoteSubjectGroup,
  SuppliedNoteTopicBundle,
  SuppliedNoteTopicSummary,
} from "./model";

/*
 * Server-only loader for supplied Revision Notes & Cheat Sheets under `<repoRoot>/subjects/notes/`
 * (or any future notes JSONs placed under `subjects/`). Automatically discovers regular notes,
 * matching cheat sheets, and local SVG/PNG diagram files without touching PDFs.
 */

interface ParsedEntry {
  readonly boardSlug: BoardSlug;
  readonly qualificationSlug: string;
  readonly subject: Subject;
  readonly topicNumber: number;
  readonly topicSlug: string;
  readonly stage: string;
  readonly doc: SuppliedNoteDocument;
  readonly visualFiles: ReadonlyMap<string, string>;
}

interface NotesCache {
  readonly root: string;
  readonly byTopicKey: ReadonlyMap<string, { summary: SuppliedNoteTopicSummary; regular: ParsedEntry | null; cheatSheet: ParsedEntry | null }>;
  readonly bySubjectKey: ReadonlyMap<string, SuppliedNoteSubjectGroup>;
  readonly byProductSlug: ReadonlyMap<string, SuppliedNoteSubjectGroup>;
  readonly orderedSubjects: readonly SuppliedNoteSubjectGroup[];
}

let cached: NotesCache | null = null;

export function resetRevisionNotesCache(): void {
  cached = null;
}

function resolveNotesRoot(): string | null {
  if (process.env.PC_NOTES_DIR) {
    const envDir = resolve(process.env.PC_NOTES_DIR);
    return existsSync(/* turbopackIgnore: true */ envDir) ? envDir : null;
  }
  const cwd = process.cwd();
  const candidates = [
    resolve(cwd, "subjects/notes"),
    resolve(cwd, "../../subjects/notes"),
    resolve(cwd, "../subjects/notes"),
  ];
  for (const dir of candidates) {
    if (existsSync(/* turbopackIgnore: true */ dir)) return dir;
  }
  return null;
}

function mapBoardSlug(boardName: string): BoardSlug | null {
  const s = boardName.toLowerCase();
  if (s.includes("cambridge") || s.includes("caie")) return "caie";
  if (s.includes("edexcel") || s.includes("pearson")) return "edexcel";
  if (s.includes("aqa")) return "aqa";
  if (s.includes("ocr")) return "ocr";
  if (s.includes("international baccalaureate") || s === "ib") return "ib";
  if (s.includes("wjec") || s.includes("eduqas")) return "wjec";
  if (s.includes("ccea")) return "ccea";
  if (s.includes("sqa") || s.includes("scottish")) return "sqa";
  return null;
}

function mapQualificationSlug(board: BoardSlug, level: string): string | null {
  const s = level.toLowerCase();
  if (board === "caie") {
    if (s.includes("as") || s.includes("a level") || s.includes("a-level")) return "as-a-level";
    if (s.includes("igcse")) return "igcse";
    if (s.includes("o level") || s.includes("o-level")) return "o-level";
    if (s.includes("pre-u")) return "pre-u";
  }
  if (board === "edexcel") {
    if (s.includes("international a")) return "international-a-level";
    if (s.includes("international gcse") || s.includes("igcse")) return "international-gcse";
    if (s.includes("a level") || s.includes("a-level")) return "a-level";
    if (s.includes("gcse")) return "gcse";
  }
  if (s.includes("as") || s.includes("a level") || s.includes("a-level")) return "as-a-level";
  if (s.includes("gcse")) return "gcse";
  return null;
}

function matchCurriculumSubject(board: BoardSlug, qualificationSlug: string, subjectName: string, code: string): Subject | null {
  const all = getAllSubjects().filter((s) => s.boardSlug === board && s.qualificationSlug === qualificationSlug);
  const cleanCode = code.trim().toLowerCase();
  if (cleanCode) {
    const byCode = all.find((s) => (s.code ?? "").toLowerCase() === cleanCode || s.slug.endsWith(`-${cleanCode}`));
    if (byCode) return byCode;
  }
  const cleanName = subjectName.trim().toLowerCase();
  return all.find((s) => s.name.toLowerCase() === cleanName) ?? null;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function walkNoteJsonFiles(dir: string, out: string[] = []): string[] {
  let entries;
  try {
    entries = readdirSync(/* turbopackIgnore: true */ dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    if (entry.name.startsWith(".") || entry.name === "PDFs" || entry.name === "visuals") continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walkNoteJsonFiles(full, out);
    else if (entry.isFile() && entry.name.toLowerCase().endsWith(".json")) out.push(full);
  }
  return out;
}

const ALLOWED_VISUAL_EXTS = new Set([".svg", ".png", ".webp", ".jpg", ".jpeg"]);

function safeAssetPath(jsonDir: string, relAsset: string): string | null {
  if (!relAsset || relAsset.includes("\0")) return null;
  const resolved = resolve(jsonDir, relAsset);
  const base = resolve(jsonDir);
  if (resolved !== base && !resolved.startsWith(base + sep)) return null;
  if (!ALLOWED_VISUAL_EXTS.has(extname(resolved).toLowerCase())) return null;
  return existsSync(/* turbopackIgnore: true */ resolved) ? resolved : null;
}

function parseNoteFile(jsonPath: string): ParsedEntry | null {
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(readFileSync(/* turbopackIgnore: true */ jsonPath, "utf8")) as Record<string, unknown>;
  } catch {
    return null;
  }
  const kind = raw.kind === "cheat_sheet" ? "cheat_sheet" : raw.kind === "regular" ? "regular" : null;
  const qual = raw.qualification as Record<string, unknown> | undefined;
  const topic = raw.topic as Record<string, unknown> | undefined;
  const rawSections = raw.sections;
  if (!kind || !qual || !topic || !Array.isArray(rawSections) || rawSections.length === 0) return null;

  const boardName = typeof qual.board === "string" ? qual.board : "";
  const levelName = typeof qual.level === "string" ? qual.level : "";
  const subjectName = typeof qual.subject === "string" ? qual.subject : "";
  const code = typeof qual.code === "string" ? qual.code : "";
  const boardSlug = mapBoardSlug(boardName);
  const qualificationSlug = boardSlug ? mapQualificationSlug(boardSlug, levelName) : null;
  if (!boardSlug || !qualificationSlug) return null;

  const subject = matchCurriculumSubject(boardSlug, qualificationSlug, subjectName, code);
  if (!subject) return null;

  const topicNumber = Number(topic.number) || 0;
  const topicTitle = typeof topic.title === "string" ? topic.title.trim() : "";
  if (!topicTitle) return null;
  const topicSlug = `topic-${String(topicNumber).padStart(2, "0")}-${slugify(topicTitle)}`;
  const jsonDir = dirname(jsonPath);
  const visualFiles = new Map<string, string>();

  const sections: SuppliedNoteSection[] = rawSections.map((secRaw: Record<string, unknown>, sIdx: number) => {
    const secId = typeof secRaw.id === "string" && secRaw.id ? secRaw.id : `sec-${sIdx + 1}`;
    const rawBlocks = Array.isArray(secRaw.blocks) ? secRaw.blocks : [];
    const blocks: SuppliedNoteBlock[] = [];

    for (const bRaw of rawBlocks as Record<string, unknown>[]) {
      if (!bRaw || typeof bRaw.type !== "string") continue;
      if (bRaw.type === "figure") {
        const figId = typeof bRaw.id === "string" && bRaw.id ? bRaw.id : `fig-${visualFiles.size + 1}`;
        const relFile = typeof bRaw.file === "string" ? bRaw.file : "";
        const absFile = safeAssetPath(jsonDir, relFile);
        const assetUrl = absFile
          ? `/revision-notes-assets/${boardSlug}/${qualificationSlug}/${subject.slug}/${topicSlug}/${encodeURIComponent(figId)}`
          : null;
        if (absFile) visualFiles.set(figId, absFile);
        blocks.push({
          type: "figure",
          id: figId,
          file: relFile,
          ...(typeof bRaw.caption === "string" ? { caption: bRaw.caption } : {}),
          ...(typeof bRaw.alt === "string" ? { alt: bRaw.alt } : {}),
          ...(typeof bRaw.width_mm === "number" ? { width_mm: bRaw.width_mm } : {}),
          assetUrl,
        });
      } else {
        blocks.push(bRaw as unknown as SuppliedNoteBlock);
      }
    }

    return {
      id: secId,
      ref: typeof secRaw.ref === "string" ? secRaw.ref : "",
      title: typeof secRaw.title === "string" ? secRaw.title : `Section ${sIdx + 1}`,
      ...(Array.isArray(secRaw.objectives) ? { objectives: secRaw.objectives.map(String) } : {}),
      blocks,
    };
  });

  const stage = typeof qual.stage === "string" && qual.stage.trim() ? qual.stage.trim() : levelName;
  const doc: SuppliedNoteDocument = {
    kind: kind as SuppliedNoteKind,
    status: typeof raw.status === "string" ? raw.status : "ready",
    qualification: {
      board: boardName,
      level: levelName,
      subject: subjectName,
      code,
      ...(typeof qual.syllabus_version === "string" ? { syllabus_version: qual.syllabus_version } : {}),
      ...(stage ? { stage } : {}),
      ...(Array.isArray(qual.papers) ? { papers: qual.papers.map(String) } : {}),
    },
    topic: {
      number: String(topic.number ?? topicNumber),
      title: topicTitle,
      ...(Array.isArray(topic.refs) ? { refs: topic.refs.map(String) } : {}),
      ...(Array.isArray(topic.key_concepts) ? { key_concepts: topic.key_concepts.map(String) } : {}),
      ...(typeof topic.overview === "string" ? { overview: topic.overview } : {}),
      ...(Array.isArray(topic.builds_on) ? { builds_on: topic.builds_on.map(String) } : {}),
    },
    sections,
  };

  return { boardSlug, qualificationSlug, subject, topicNumber, topicSlug, stage, doc, visualFiles };
}

function loadCache(): NotesCache {
  const root = resolveNotesRoot() ?? "";
  if (cached && cached.root === root) return cached;

  const byTopicKey = new Map<string, { regular: ParsedEntry | null; cheatSheet: ParsedEntry | null }>();
  if (root) {
    for (const file of walkNoteJsonFiles(root).sort()) {
      const parsed = parseNoteFile(file);
      if (!parsed) continue;
      const key = `${parsed.boardSlug}/${parsed.qualificationSlug}/${parsed.subject.slug}/${parsed.topicSlug}`;
      const existing = byTopicKey.get(key) ?? { regular: null, cheatSheet: null };
      if (parsed.doc.kind === "cheat_sheet") existing.cheatSheet = parsed;
      else existing.regular = parsed;
      byTopicKey.set(key, existing);
    }
  }

  const finalByTopic = new Map<string, { summary: SuppliedNoteTopicSummary; regular: ParsedEntry | null; cheatSheet: ParsedEntry | null }>();
  const subjectTopics = new Map<string, { meta: ParsedEntry; topics: SuppliedNoteTopicSummary[] }>();

  for (const [key, pair] of byTopicKey.entries()) {
    const primary = pair.regular ?? pair.cheatSheet;
    if (!primary) continue;
    const board = getBoardBySlug(primary.boardSlug);
    const qual = getQualification(primary.boardSlug, primary.qualificationSlug);
    const productSlug = `${primary.boardSlug}-${primary.qualificationSlug}-${primary.subject.slug}-${REVISION_NOTES_ID}`;
    const href = routes.note(primary.boardSlug, primary.qualificationSlug, primary.subject.slug, primary.topicSlug);
    const figureCount = primary.doc.sections.reduce(
      (sum, sec) => sum + sec.blocks.filter((b) => b.type === "figure").length,
      0,
    );

    const summary: SuppliedNoteTopicSummary = {
      id: key,
      boardSlug: primary.boardSlug,
      boardCode: board.code,
      qualificationSlug: primary.qualificationSlug,
      qualificationName: qual?.name ?? primary.doc.qualification.level,
      subjectSlug: primary.subject.slug,
      subjectName: primary.subject.name,
      syllabusCode: primary.subject.code ?? primary.doc.qualification.code,
      productSlug,
      stage: primary.stage,
      papers: primary.doc.qualification.papers ?? [],
      syllabusVersion: primary.doc.qualification.syllabus_version ?? null,
      topicNumber: primary.topicNumber,
      topicSlug: primary.topicSlug,
      title: primary.doc.topic.title,
      refs: primary.doc.topic.refs ?? [],
      sectionCount: primary.doc.sections.length,
      figureCount,
      hasRegular: Boolean(pair.regular),
      hasCheatSheet: Boolean(pair.cheatSheet),
      href,
      cheatSheetHref: pair.cheatSheet ? `${href}?mode=cheat-sheet` : null,
    };

    finalByTopic.set(key, { summary, regular: pair.regular, cheatSheet: pair.cheatSheet });

    const subjKey = `${primary.boardSlug}/${primary.qualificationSlug}/${primary.subject.slug}`;
    const bucket = subjectTopics.get(subjKey) ?? { meta: primary, topics: [] };
    bucket.topics.push(summary);
    subjectTopics.set(subjKey, bucket);
  }

  const bySubjectKey = new Map<string, SuppliedNoteSubjectGroup>();
  const byProductSlug = new Map<string, SuppliedNoteSubjectGroup>();
  const orderedSubjects: SuppliedNoteSubjectGroup[] = [];

  for (const [subjKey, { topics }] of subjectTopics.entries()) {
    topics.sort((a, b) => a.topicNumber - b.topicNumber || a.title.localeCompare(b.title));
    const first = topics[0]!;
    const group: SuppliedNoteSubjectGroup = {
      boardSlug: first.boardSlug,
      boardCode: first.boardCode,
      qualificationSlug: first.qualificationSlug,
      qualificationName: first.qualificationName,
      subjectSlug: first.subjectSlug,
      subjectName: first.subjectName,
      syllabusCode: first.syllabusCode,
      productSlug: first.productSlug,
      productHref: routes.product(first.productSlug),
      topics,
    };
    bySubjectKey.set(subjKey, group);
    byProductSlug.set(first.productSlug, group);
    orderedSubjects.push(group);
  }

  orderedSubjects.sort((a, b) => a.subjectName.localeCompare(b.subjectName));
  cached = { root, byTopicKey: finalByTopic, bySubjectKey, byProductSlug, orderedSubjects };
  return cached;
}

export function listRevisionNotesBySubject(boardSlug?: BoardSlug): readonly SuppliedNoteSubjectGroup[] {
  const all = loadCache().orderedSubjects;
  return boardSlug ? all.filter((g) => g.boardSlug === boardSlug) : all;
}

export function getRevisionNotesForProduct(productSlug: string): SuppliedNoteSubjectGroup | null {
  return loadCache().byProductSlug.get(productSlug) ?? null;
}

export function getRevisionNotesForSubject(boardSlug: BoardSlug, qualificationSlug: string, subjectSlug: string): SuppliedNoteSubjectGroup | null {
  return loadCache().bySubjectKey.get(`${boardSlug}/${qualificationSlug}/${subjectSlug}`) ?? null;
}

export function getRevisionNoteTopic(
  boardSlug: BoardSlug,
  qualificationSlug: string,
  subjectSlug: string,
  topicSlug: string,
): SuppliedNoteTopicBundle | null {
  const cache = loadCache();
  const key = `${boardSlug}/${qualificationSlug}/${subjectSlug}/${topicSlug}`;
  const entry = cache.byTopicKey.get(key);
  if (!entry) return null;
  const siblings = cache.bySubjectKey.get(`${boardSlug}/${qualificationSlug}/${subjectSlug}`)?.topics ?? [];
  return {
    summary: entry.summary,
    regular: entry.regular?.doc ?? null,
    cheatSheet: entry.cheatSheet?.doc ?? null,
    siblings,
  };
}

export function getRevisionNoteVisualFile(
  boardSlug: BoardSlug,
  qualificationSlug: string,
  subjectSlug: string,
  topicSlug: string,
  visualId: string,
): { readonly filePath: string; readonly contentType: string } | null {
  const entry = loadCache().byTopicKey.get(`${boardSlug}/${qualificationSlug}/${subjectSlug}/${topicSlug}`);
  if (!entry) return null;
  const filePath = entry.regular?.visualFiles.get(visualId) ?? entry.cheatSheet?.visualFiles.get(visualId) ?? null;
  if (!filePath || !existsSync(/* turbopackIgnore: true */ filePath)) return null;
  const ext = extname(filePath).toLowerCase();
  const contentType =
    ext === ".svg"
      ? "image/svg+xml; charset=utf-8"
      : ext === ".png"
        ? "image/png"
        : ext === ".webp"
          ? "image/webp"
          : "image/jpeg";
  return { filePath, contentType };
}
