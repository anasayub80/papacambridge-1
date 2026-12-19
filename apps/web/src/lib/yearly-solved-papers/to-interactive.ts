import type { ContentBlock, PartScheme } from "@/data/learning/model";
import type { Block, Inline } from "@/data/mcq/model";
import type { InteractivePaper, PaperField, PaperPart, PaperQuestion, PaperScheme } from "@/data/papers/interactive/model";
import { parseSolvedMarkdown, type SolvedInline } from "./markdown";
import { formatVariantLabel, solvedSeriesLabel, type SolvedPaperDocument, type SolvedPaperPart, type SolvedPaperVisual, type SolvedQuestionCrop } from "./model";

/*
 * Adapts any supplied Yearly Solved Past Paper (`subjects/` JSON) into the interactive Solve Online
 * (`PaperAnswerWorkspace`) contract so students can answer every question online, check their work
 * against the actual provided solution (with full LaTeX math, aligned tables, diagrams and marking
 * notes), self-mark each part (or get instant right/wrong grading on MCQs), and track progress.
 *
 * Pure and deterministic — automatically supports any future subject/paper added to `subjects/`.
 */

export interface SolvedPartSolution {
  readonly partId: string;
  readonly label: string;
  readonly marks: number;
  readonly command?: string;
  readonly status: string;
  readonly answerMarkdown: string;
  readonly markingNote?: string;
  readonly visuals: readonly SolvedPaperVisual[];
  /** Extracted correct option letter ("A" | "B" | "C" | "D") for multiple-choice questions. */
  readonly correctChoice: string | null;
}

export type SolvedPaperSolutionMap = Readonly<Record<string, SolvedPartSolution>>;

export interface InteractiveSolvedBundle {
  readonly paper: InteractivePaper;
  readonly scheme: PaperScheme;
  readonly solutions: SolvedPaperSolutionMap;
}

const MCQ_OPTIONS = [
  { id: "A", content: ["Option A"] },
  { id: "B", content: ["Option B"] },
  { id: "C", content: ["Option C"] },
  { id: "D", content: ["Option D"] },
] as const;

const MCQ_ANSWER_RE = /^\*\*([A-D])\.?\*\*(?:\s|$)/;

/** Extract leading bold MCQ option letter (e.g. `**C.** ...` or `**B** ...`) from `answer_markdown`. */
export function extractCorrectChoice(part: SolvedPaperPart): string | null {
  if (!isMcqPart(part)) return null;
  const match = part.answer_markdown.trim().match(MCQ_ANSWER_RE);
  if (match) return match[1]!;
  const alt = part.answer_markdown.trim().match(/^(?:Option\s+)?([A-D])(?:\.|\s|—|-|:)/);
  return alt ? alt[1]! : null;
}

export function isMcqPart(part: SolvedPaperPart): boolean {
  if (part.marks !== 1 || part.partLabel !== "") return false;
  const cmd = part.command?.trim().toLowerCase() ?? "";
  if (cmd === "choose" || cmd === "select") return true;
  return MCQ_ANSWER_RE.test(part.answer_markdown.trim());
}

const CALC_COMMAND_RE = /^(calculate|find|determine|compute|show|deduce|estimate|derive|verify)/i;
const SHORT_COMMAND_RE = /^(state|define|name|give|identify|list|write)/i;

function flattenSolvedInlines(items: readonly SolvedInline[]): Inline[] {
  const out: Inline[] = [];
  const walk = (list: readonly SolvedInline[], style?: "b" | "i") => {
    for (const item of list) {
      if (typeof item === "string") {
        if (!item) continue;
        if (style === "b") out.push({ b: item });
        else if (style === "i") out.push({ i: item });
        else out.push(item);
      } else if (item.kind === "br") {
        out.push(" ");
      } else if (item.kind === "m") {
        out.push({ m: item.nodes });
      } else if (item.kind === "b") {
        walk(item.children, "b");
      } else if (item.kind === "i") {
        walk(item.children, "i");
      }
    }
  };
  walk(items);
  return out;
}

/** Convert a JSON question's `task_summary` markdown into `ContentBlock[]` for `PaperQuestionView`. */
function promptBlocks(text: string): ContentBlock[] {
  const parsed = parseSolvedMarkdown(text);
  const blocks: ContentBlock[] = [];
  for (const b of parsed) {
    if (b.kind === "p") {
      blocks.push({ t: "p", c: flattenSolvedInlines(b.inlines) } satisfies Block);
    } else if (b.kind === "math") {
      blocks.push({ t: "math", c: b.nodes, speak: b.speak } satisfies Block);
    } else if (b.kind === "ul") {
      blocks.push({ t: "ul", items: b.items.map(flattenSolvedInlines) });
    } else if (b.kind === "ol") {
      blocks.push({ t: "list", numbered: true, items: b.items.map(flattenSolvedInlines) } satisfies Block);
    } else if (b.kind === "table") {
      blocks.push({
        t: "table",
        head: b.head.map(flattenSolvedInlines),
        rows: b.rows.map((row) => row.map(flattenSolvedInlines)),
      } satisfies Block);
    }
  }
  return blocks.length ? blocks : [{ t: "p", c: [text] }];
}

function buildFields(part: SolvedPaperPart): { working: number; fields: PaperField[]; kind: PaperPart["kind"] } {
  if (isMcqPart(part)) {
    return {
      working: 0,
      kind: "short",
      fields: [{ id: "", response: "choice", caption: "Choose the correct option", options: MCQ_OPTIONS }],
    };
  }

  const cmd = part.command?.trim() ?? "";
  if (CALC_COMMAND_RE.test(cmd)) {
    const working = part.marks >= 2 ? Math.min(6, Math.max(3, part.marks)) : 0;
    const response: PaperField["response"] = part.marks <= 2 ? "numeric" : "long-text";
    return {
      working,
      kind: "calculation",
      fields: [
        {
          id: "",
          response,
          ...(response === "long-text" ? { lines: Math.min(8, Math.max(3, part.marks)) } : {}),
          caption: response === "numeric" ? undefined : "Final answer",
        },
      ],
    };
  }

  if (part.marks <= 2 && SHORT_COMMAND_RE.test(cmd)) {
    return {
      working: 0,
      kind: "short",
      fields: [{ id: "", response: "text", lines: Math.max(2, part.marks + 1), caption: "Your answer" }],
    };
  }

  const lines = Math.min(10, Math.max(4, Math.ceil(part.marks * 0.75) + 1));
  return {
    working: 0,
    kind: part.marks >= 6 ? "extended" : "structured",
    fields: [{ id: "", response: "long-text", lines, caption: "Your answer" }],
  };
}

function cropToImageBlocks(crops: readonly SolvedQuestionCrop[] | undefined, alt: string): ContentBlock[] {
  if (!crops?.length) return [];
  return crops.map((crop, idx) => ({
    t: "image",
    src: crop.src,
    width: crop.width,
    height: crop.height,
    alt: crops.length > 1 ? `${alt} (part ${idx + 1})` : alt,
  }));
}

/** Convert a loaded `SolvedPaperDocument` into an interactive Solve Online paper, scheme and solution map. */
export function solvedPaperToInteractive(doc: SolvedPaperDocument): InteractiveSolvedBundle {
  const { meta, summary, questions: groups, visuals } = doc;
  const subjectKey = `${summary.boardSlug}/${summary.qualificationSlug}/${summary.subjectSlug}`;
  const series = solvedSeriesLabel(meta.session, meta.year);
  const solutions: Record<string, SolvedPartSolution> = {};
  const schemeParts: PartScheme[] = [];

  const questions: PaperQuestion[] = groups.map((group) => ({
    id: group.id,
    number: group.number,
    intro: cropToImageBlocks(group.introCrops, `Question ${group.number} information`),
    parts: group.parts.map((part): PaperPart => {
      const { working, fields, kind } = buildFields(part);
      const correctChoice = extractCorrectChoice(part);
      const partVisuals = part.visual_ids
        .map((vid) => visuals[vid])
        .filter((v): v is SolvedPaperVisual => Boolean(v));

      solutions[part.id] = {
        partId: part.id,
        label: part.label,
        marks: part.marks,
        ...(part.command ? { command: part.command } : {}),
        status: part.status,
        answerMarkdown: part.answer_markdown,
        ...(part.marking_note ? { markingNote: part.marking_note } : {}),
        visuals: partVisuals,
        correctChoice,
      };

      const maxMarks = Math.max(1, part.marks);
      schemeParts.push({
        partId: part.id,
        max: part.marks,
        ...(correctChoice ? { correct: correctChoice } : {}),
        points: Array.from({ length: maxMarks }, (_, idx) => ({
          id: `${part.id}-m${idx + 1}`,
          c: [`Mark ${idx + 1}`],
          marks: 1,
        })),
      });

      const introImgs = cropToImageBlocks(part.introCrops, `Question ${part.label} background`);
      const qImgs = cropToImageBlocks(part.questionCrops, part.task_summary || `Question ${part.label}`);
      const stem: ContentBlock[] = qImgs.length ? [...introImgs, ...qImgs] : [...introImgs, ...promptBlocks(part.task_summary)];

      return {
        id: part.id,
        label: part.partLabel,
        marks: part.marks,
        kind,
        topicId: `${summary.subjectSlug}.paper-${meta.component}`,
        subtopicId: `${summary.subjectSlug}.paper-${meta.component}.${group.id}`,
        stem,
        working,
        fields,
      };
    }),
  }));

  const instructions: string[] = [];
  if (meta.scope) instructions.push(meta.scope);
  instructions.push(
    "Write or select your answer under each question. Your work saves automatically on this device as you go.",
  );
  instructions.push(
    "Click Check answer on any part to reveal the provided worked solution and mark your attempt.",
  );

  const paper: InteractivePaper = {
    id: summary.id,
    version: `${doc.schemaVersion}-${meta.year}-${summary.sessionSlug}-${meta.component}`,
    subjectKey,
    syllabusVersion: meta.syllabus_version ?? `${meta.syllabus_code} (${series})`,
    item: summary.paperSlug,
    title: `${meta.subject} ${meta.syllabus_code}/${meta.component}`,
    timeNote: `${series}${formatVariantLabel(meta.variant_or_tier) ? ` · ${formatVariantLabel(meta.variant_or_tier)}` : ""}`,
    calculatorNote: `${meta.board} · ${meta.qualification}`,
    instructions,
    totalMarks: meta.total_marks,
    questions,
    transcription: {
      source: `Yearly Solved Past Papers JSON (${meta.syllabus_code}/${meta.component} ${series})`,
      proofreadBy: null,
    },
  };

  const scheme: PaperScheme = {
    paperId: summary.id,
    version: paper.version,
    parts: schemeParts,
    notes: [],
  };

  return { paper, scheme, solutions };
}
