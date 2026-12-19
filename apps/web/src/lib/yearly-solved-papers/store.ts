import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, resolve, sep } from "node:path";
import { getBoardBySlug, type BoardSlug } from "@/data/boards";
import { getAllSubjects, getQualification, type Subject } from "@/data/curriculum";
import { YEARLY_SOLVED_ID } from "@/data/solved-past-papers";
import { routes } from "@/lib/routes";
import {
  groupSolvedParts,
  parseQuestionLabel,
  sessionToSlug,
  SOLVED_PAPER_SCHEMA_VERSION,
  type SolvedPaperDocument,
  type SolvedPaperGap,
  type SolvedPaperMeta,
  type SolvedPaperPart,
  type SolvedPaperSource,
  type SolvedPaperSubjectGroup,
  type SolvedPaperSummary,
  type SolvedPaperVisual,
  type SolvedQuestionCrop,
} from "./model";

/*
 * Server-only loader for actual Yearly Solved Past Papers in `<repoRoot>/subjects/`.
 *
 * Scans for compatible JSON files dynamically so additional subjects, years, sessions and papers
 * can be dropped into `subjects/` without duplicating frontend code or editing registries.
 * Never reads PDFs as website content (PDFs are only reference files for CI checks).
 * Never import this file from a client component.
 */

interface RawSolvedPaperJson {
  readonly schema_version?: unknown;
  readonly status?: unknown;
  readonly paper?: Partial<SolvedPaperMeta>;
  readonly sources?: readonly SolvedPaperSource[];
  readonly questions?: readonly {
    readonly id?: unknown;
    readonly label?: unknown;
    readonly marks?: unknown;
    readonly command?: unknown;
    readonly task_summary?: unknown;
    readonly status?: unknown;
    readonly answer_markdown?: unknown;
    readonly marking_note?: unknown;
    readonly evidence?: readonly { readonly source_id: string; readonly locator: string }[];
    readonly visual_ids?: readonly unknown[];
  }[];
  readonly visuals?: readonly {
    readonly id?: unknown;
    readonly question_ids?: readonly unknown[];
    readonly required?: unknown;
    readonly caption?: unknown;
    readonly alt_text?: unknown;
    readonly render_status?: unknown;
    readonly asset_path?: unknown;
    readonly evidence?: readonly { readonly source_id: string; readonly locator: string }[];
  }[];
  readonly gaps?: readonly {
    readonly description?: unknown;
    readonly affected_question_ids?: readonly unknown[];
  }[];
}

interface IndexedPaper {
  readonly jsonPath: string;
  readonly jsonDir: string;
  readonly summary: SolvedPaperSummary;
  readonly visualFiles: ReadonlyMap<string, { readonly path: string; readonly contentType: string }>;
}

const IMAGE_MIME: Readonly<Record<string, string>> = {
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

interface QuestionCropManifest {
  readonly referencePages?: readonly SolvedQuestionCrop[];
  readonly questionIntros?: Readonly<Record<string, readonly SolvedQuestionCrop[]>>;
  readonly partIntros?: Readonly<Record<string, readonly SolvedQuestionCrop[]>>;
  readonly partCrops?: Readonly<Record<string, readonly SolvedQuestionCrop[]>>;
}

function publicQuestionsRoot(): string {
  const fromApp = resolve(/*turbopackIgnore: true*/ join(process.cwd(), "public", "yearly-solved-questions"));
  if (existsSync(fromApp)) return fromApp;
  return resolve(/*turbopackIgnore: true*/ join(process.cwd(), "apps", "web", "public", "yearly-solved-questions"));
}

function loadCropManifest(
  board: BoardSlug,
  qualificationSlug: string,
  subjectSlug: string,
  paperSlug: string,
): QuestionCropManifest | null {
  const manifestPath = join(publicQuestionsRoot(), board, qualificationSlug, subjectSlug, paperSlug, "manifest.json");
  if (!existsSync(manifestPath)) return null;
  try {
    return JSON.parse(readFileSync(manifestPath, "utf8")) as QuestionCropManifest;
  } catch {
    return null;
  }
}
/** Resolve the `subjects/` directory (env override, repo root when cwd is `apps/web`, or cwd). */
export function subjectsDir(): string {
  const override = process.env.PC_SUBJECTS_DIR;
  if (override) return resolve(/*turbopackIgnore: true*/ override);
  const fromApp = resolve(/*turbopackIgnore: true*/ join(process.cwd(), "..", "..", "subjects"));
  if (existsSync(fromApp)) return fromApp;
  return resolve(/*turbopackIgnore: true*/ join(process.cwd(), "subjects"));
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

function mapQualificationSlug(board: BoardSlug, qualificationName: string): string | null {
  const s = qualificationName.toLowerCase();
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

function resolveCurriculumSubject(meta: SolvedPaperMeta): Subject | null {
  const board = mapBoardSlug(meta.board);
  if (!board) return null;
  const qual = mapQualificationSlug(board, meta.qualification);
  const code = String(meta.syllabus_code ?? "").trim().toUpperCase();
  const nameNorm = meta.subject.trim().toLowerCase();
  const all = getAllSubjects().filter((subject) => subject.boardSlug === board);

  // 1. Exact board + qualification + syllabus code
  if (qual && code) {
    const exact = all.find(
      (s) => s.qualificationSlug === qual && (s.code?.toUpperCase() === code || s.aliasCodes?.some((c) => c.toUpperCase() === code)),
    );
    if (exact) return exact;
  }
  // 2. Exact board + syllabus code
  if (code) {
    const byCode = all.find((s) => s.code?.toUpperCase() === code || s.aliasCodes?.some((c) => c.toUpperCase() === code));
    if (byCode) return byCode;
  }
  // 3. Exact board + qualification + subject name
  if (qual) {
    const byName = all.find((s) => s.qualificationSlug === qual && s.name.toLowerCase() === nameNorm);
    if (byName) return byName;
  }
  return all.find((s) => s.name.toLowerCase() === nameNorm) ?? null;
}

function walkJsonFiles(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || entry.name === "PDFs" || entry.name === "visuals" || entry.name === "notes") continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      walkJsonFiles(full, out);
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".json")) {
      out.push(full);
    }
  }
  return out;
}

function safeVisualPath(rootDir: string, jsonDir: string, assetPath: string): { path: string; contentType: string } | null {
  if (!assetPath || typeof assetPath !== "string") return null;
  const resolved = resolve(jsonDir, assetPath);
  if (!resolved.startsWith(rootDir + sep)) return null;
  const ext = extname(resolved).toLowerCase();
  const contentType = IMAGE_MIME[ext];
  if (!contentType) return null;
  if (!existsSync(resolved) || !statSync(resolved).isFile()) return null;
  return { path: resolved, contentType };
}

function parseRawPaper(
  raw: unknown,
  jsonPath: string,
  rootDir: string,
): { indexed: IndexedPaper; doc: SolvedPaperDocument } | null {
  if (!raw || typeof raw !== "object") return null;
  const data = raw as RawSolvedPaperJson;
  const p = data.paper;
  if (
    !p ||
    typeof p.board !== "string" ||
    typeof p.qualification !== "string" ||
    typeof p.subject !== "string" ||
    typeof p.syllabus_code !== "string" ||
    typeof p.year !== "number" ||
    typeof p.session !== "string" ||
    typeof p.component !== "string" ||
    !Array.isArray(data.questions) ||
    data.questions.length === 0
  ) {
    return null;
  }

  const subject = resolveCurriculumSubject(p as SolvedPaperMeta);
  if (!subject) return null;
  const board = getBoardBySlug(subject.boardSlug);
  const qualification = getQualification(subject.boardSlug, subject.qualificationSlug);
  if (!qualification) return null;

  const sessionSlug = sessionToSlug(p.session);
  const component = String(p.component).trim();
  const paperSlug = `${p.year}-${sessionSlug}-${component.toLowerCase()}`;
  const productSlug = `${subject.boardSlug}-${subject.qualificationSlug}-${subject.slug}-${YEARLY_SOLVED_ID}`;
  const href = routes.yearlySolvedPaper(subject.boardSlug, subject.qualificationSlug, subject.slug, paperSlug);
  const jsonDir = resolve(jsonPath, "..");

  const visualFiles = new Map<string, { readonly path: string; readonly contentType: string }>();
  const visualsMap: Record<string, SolvedPaperVisual> = {};

  for (const v of data.visuals ?? []) {
    if (!v || typeof v.id !== "string" || typeof v.asset_path !== "string") continue;
    const file = safeVisualPath(rootDir, jsonDir, v.asset_path);
    if (file) visualFiles.set(v.id, file);
    const assetUrl = file
      ? `/yearly-solved-papers/assets/${subject.boardSlug}/${subject.qualificationSlug}/${subject.slug}/${paperSlug}/${encodeURIComponent(v.id)}`
      : null;
    visualsMap[v.id] = {
      id: v.id,
      question_ids: Array.isArray(v.question_ids) ? v.question_ids.filter((q: unknown): q is string => typeof q === "string") : [],
      ...(typeof v.required === "boolean" ? { required: v.required } : {}),
      caption: typeof v.caption === "string" ? v.caption : "",
      alt_text: typeof v.alt_text === "string" ? v.alt_text : typeof v.caption === "string" ? v.caption : "Solution diagram",
      ...(typeof v.render_status === "string" ? { render_status: v.render_status } : {}),
      asset_path: v.asset_path,
      assetUrl,
      ...(Array.isArray(v.evidence) ? { evidence: v.evidence } : {}),
    };
  }

  const cropManifest = loadCropManifest(subject.boardSlug, subject.qualificationSlug, subject.slug, paperSlug);

  const parts: SolvedPaperPart[] = [];
  for (let idx = 0; idx < data.questions.length; idx++) {
    const q = data.questions[idx];
    if (!q || typeof q.id !== "string" || typeof q.label !== "string" || typeof q.answer_markdown !== "string") continue;
    const { questionNumber, partLabel } = parseQuestionLabel(q.label, idx + 1);
    const introCrops = cropManifest?.partIntros?.[q.id];
    const questionCrops = cropManifest?.partCrops?.[q.id];
    parts.push({
      id: q.id,
      label: q.label,
      questionNumber,
      partLabel,
      marks: typeof q.marks === "number" ? q.marks : 0,
      ...(typeof q.command === "string" ? { command: q.command } : {}),
      task_summary: typeof q.task_summary === "string" ? q.task_summary : "",
      status: typeof q.status === "string" ? q.status : "verified",
      answer_markdown: q.answer_markdown,
      ...(typeof q.marking_note === "string" && q.marking_note.trim() ? { marking_note: q.marking_note } : {}),
      ...(Array.isArray(q.evidence) ? { evidence: q.evidence } : {}),
      visual_ids: Array.isArray(q.visual_ids) ? q.visual_ids.filter((id: unknown): id is string => typeof id === "string") : [],
      ...(introCrops?.length ? { introCrops } : {}),
      ...(questionCrops?.length ? { questionCrops } : {}),
    });
  }

  if (parts.length === 0) return null;

  const questions = groupSolvedParts(parts).map((group) => {
    const introCrops = cropManifest?.questionIntros?.[group.id];
    return introCrops?.length ? { ...group, introCrops } : group;
  });
  const gaps: SolvedPaperGap[] = (data.gaps ?? [])
    .filter((g): g is { description: string; affected_question_ids?: unknown[] } => Boolean(g && typeof g.description === "string"))
    .map((g) => ({
      description: g.description,
      affected_question_ids: Array.isArray(g.affected_question_ids)
        ? g.affected_question_ids.filter((id: unknown): id is string => typeof id === "string")
        : [],
    }));

  const meta: SolvedPaperMeta = {
    board: p.board,
    qualification: p.qualification,
    subject: p.subject,
    syllabus_code: p.syllabus_code,
    ...(typeof p.syllabus_version === "string" ? { syllabus_version: p.syllabus_version } : {}),
    year: p.year,
    session: p.session,
    component,
    ...(typeof p.variant_or_tier === "string" ? { variant_or_tier: p.variant_or_tier } : {}),
    ...(typeof p.language === "string" ? { language: p.language } : {}),
    ...(typeof p.scope === "string" ? { scope: p.scope } : {}),
    total_marks: typeof p.total_marks === "number" ? p.total_marks : parts.reduce((sum, part) => sum + part.marks, 0),
  };

  const summary: SolvedPaperSummary = {
    id: `${subject.boardSlug}/${subject.qualificationSlug}/${subject.slug}/${paperSlug}`,
    boardSlug: subject.boardSlug,
    boardCode: board.code,
    qualificationSlug: subject.qualificationSlug,
    qualificationName: qualification.name,
    subjectSlug: subject.slug,
    subjectName: subject.name,
    syllabusCode: meta.syllabus_code,
    productSlug,
    paperSlug,
    year: meta.year,
    session: meta.session,
    sessionSlug,
    component,
    variant: meta.variant_or_tier ?? null,
    title: `Paper ${component}`,
    scope: meta.scope ?? `Paper ${component}`,
    totalMarks: meta.total_marks,
    questionCount: questions.length,
    partCount: parts.length,
    visualCount: Object.keys(visualsMap).length,
    status: typeof data.status === "string" ? data.status : "ready",
    gapCount: gaps.length,
    href,
  };

  const doc: SolvedPaperDocument = {
    schemaVersion: typeof data.schema_version === "string" ? data.schema_version : SOLVED_PAPER_SCHEMA_VERSION,
    status: summary.status,
    summary,
    meta,
    sources: Array.isArray(data.sources) ? data.sources : [],
    parts,
    questions,
    visuals: visualsMap,
    gaps,
    ...(cropManifest?.referencePages?.length ? { referencePages: cropManifest.referencePages } : {}),
  };

  return { indexed: { jsonPath, jsonDir, summary, visualFiles }, doc };
}

interface StoreCache {
  readonly rootDir: string;
  readonly fingerprint: string;
  readonly byId: ReadonlyMap<string, { readonly indexed: IndexedPaper; readonly doc: SolvedPaperDocument }>;
  readonly summaries: readonly SolvedPaperSummary[];
}

let cached: StoreCache | null = null;

function loadStore(): StoreCache {
  const rootDir = subjectsDir();
  const files = walkJsonFiles(rootDir).sort();
  const fingerprint = files
    .map((file) => {
      try {
        return `${file}:${statSync(file).mtimeMs}`;
      } catch {
        return `${file}:0`;
      }
    })
    .join("|");

  if (cached && cached.rootDir === rootDir && cached.fingerprint === fingerprint) {
    return cached;
  }

  const byId = new Map<string, { readonly indexed: IndexedPaper; readonly doc: SolvedPaperDocument }>();
  for (const file of files) {
    try {
      const parsed: unknown = JSON.parse(readFileSync(file, "utf8"));
      const entry = parseRawPaper(parsed, file, rootDir);
      if (entry) byId.set(entry.indexed.summary.id, entry);
    } catch {
      // Skip malformed JSON files gracefully without breaking valid papers.
    }
  }

  const summaries = [...byId.values()]
    .map((entry) => entry.indexed.summary)
    .sort(
      (a, b) =>
        a.subjectName.localeCompare(b.subjectName) ||
        b.year - a.year ||
        a.session.localeCompare(b.session) ||
        a.component.localeCompare(b.component, undefined, { numeric: true }),
    );

  cached = { rootDir, fingerprint, byId, summaries };
  return cached;
}

/** Clear the in-memory cache (used by tests with temporary fixture directories). */
export function resetSolvedPapersCache(): void {
  cached = null;
}

/** All valid integrated Yearly Solved Past Papers across every subject. */
export function listSolvedPapers(): readonly SolvedPaperSummary[] {
  return loadStore().summaries;
}

/** All integrated Yearly Solved Past Papers grouped by subject (optionally filtered to one board). */
export function listSolvedPapersBySubject(board?: BoardSlug): SolvedPaperSubjectGroup[] {
  const bySubject = new Map<string, SolvedPaperSummary[]>();
  for (const paper of loadStore().summaries) {
    if (board && paper.boardSlug !== board) continue;
    const key = `${paper.boardSlug}/${paper.qualificationSlug}/${paper.subjectSlug}`;
    const list = bySubject.get(key) ?? [];
    list.push(paper);
    bySubject.set(key, list);
  }
  return [...bySubject.values()].map((papers) => {
    const first = papers[0]!;
    return {
      boardSlug: first.boardSlug,
      boardCode: first.boardCode,
      qualificationSlug: first.qualificationSlug,
      qualificationName: first.qualificationName,
      subjectSlug: first.subjectSlug,
      subjectName: first.subjectName,
      syllabusCode: first.syllabusCode,
      productSlug: first.productSlug,
      listHref: routes.yearlySolvedPapers(first.boardSlug, first.qualificationSlug, first.subjectSlug),
      productHref: routes.product(first.productSlug),
      papers,
    };
  });
}

/** All integrated Yearly Solved Past Papers for a specific subject. */
export function getSolvedPapersForSubject(
  board: BoardSlug,
  qualificationSlug: string,
  subjectSlug: string,
): readonly SolvedPaperSummary[] {
  return loadStore().summaries.filter(
    (paper) => paper.boardSlug === board && paper.qualificationSlug === qualificationSlug && paper.subjectSlug === subjectSlug,
  );
}

/** All integrated Yearly Solved Past Papers matching a storefront product slug (`…-yearly-solved-papers`). */
export function getSolvedPapersForProduct(productSlug: string): readonly SolvedPaperSummary[] {
  return loadStore().summaries.filter((paper) => paper.productSlug === productSlug);
}

/** Full solved paper document for one board/qualification/subject/paperSlug, or null if not available. */
export function getSolvedPaper(
  board: BoardSlug,
  qualificationSlug: string,
  subjectSlug: string,
  paperSlug: string,
): SolvedPaperDocument | null {
  const id = `${board}/${qualificationSlug}/${subjectSlug}/${paperSlug}`;
  return loadStore().byId.get(id)?.doc ?? null;
}

/** Resolve a visual asset file for a solved paper, verified inside `subjects/`. */
export function getSolvedPaperVisualFile(
  board: BoardSlug,
  qualificationSlug: string,
  subjectSlug: string,
  paperSlug: string,
  visualId: string,
): { readonly path: string; readonly contentType: string } | null {
  const id = `${board}/${qualificationSlug}/${subjectSlug}/${paperSlug}`;
  return loadStore().byId.get(id)?.indexed.visualFiles.get(visualId) ?? null;
}
