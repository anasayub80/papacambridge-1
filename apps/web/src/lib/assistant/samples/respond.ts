import type { ContentBlock, Inline, NoteSection, QuestionScheme, RevisionNote, TopicQuestion } from "@/data/learning/model";
import type { McqKey } from "@/data/mcq/model";
import type { StudyContext } from "../context";
import { ACTIONS, bullets, isValidReply, numbered, para, type AssistActionId, type AssistReply, type AssistRequest, type AssistResult, type ResourceLink, type SourceRef } from "../reply";
import { actionForText } from "../suggest";
import { CHECKS, GUIDED, HINTS, SIMPLER, type WrittenCheck } from "./written";

/*
 * The prototype's LOCAL SAMPLE ADAPTER (Phase 1B.7): answers a suggested action from what is open,
 * by fixed rules over reviewed sample content (note sections, mark schemes, written MCQ
 * explanations) and the prewritten samples in `written.ts`. It never generates text, never calls a
 * network service and never pretends to understand typed questions: typed text that isn't a
 * suggested action gets an honest "can't answer that yet" with suggestions. Loaded only when a
 * student asks something. A future AI adapter would return the same `AssistResult` shape, checked
 * by `isValidReply`, from a server that re-checks access and the study mode.
 */

/** Where the topic's resources are, built by the page (same-site paths only). */
export interface TopicLinks {
  readonly note?: string;
  readonly flashcards?: string;
  readonly questions?: string;
  readonly videos?: string;
  readonly mcq?: string;
}

/** A question on a past paper the prototype can map to a topic (MCQ papers in the sample bank). */
export interface MappedQuestion {
  readonly number: number;
  readonly topic: string;
  readonly subtopic: string;
  readonly noteHref: string | null;
  readonly solveHref: string;
  /** A solution video covers this question (opened with the reader's Solution panel). */
  readonly video: boolean;
}

export interface VideoChapterInfo {
  readonly id: string;
  readonly title: string;
  /** The note section this chapter covers, when mapped. */
  readonly noteSection: string | null;
  readonly question: { readonly label: string; readonly href: string } | null;
}

/** What the open surface already has: the assistant answers from this and nothing else. */
export type AssistMaterial =
  | { readonly kind: "note"; readonly subjectKey: string; readonly topicId: string; readonly note: RevisionNote | null; readonly links: TopicLinks }
  | {
      readonly kind: "question";
      readonly subjectKey: string;
      readonly question: TopicQuestion;
      readonly scheme: QuestionScheme | null;
      /** Self-marking: point ids the student awarded, per part (review only). */
      readonly awarded: Readonly<Record<string, readonly string[]>> | null;
      /** Multiple-choice parts: the option the student chose, per part. */
      readonly chosen: Readonly<Record<string, string>> | null;
      readonly note: RevisionNote | null;
      readonly links: TopicLinks;
    }
  | {
      readonly kind: "mcq";
      readonly subjectKey: string;
      readonly questionId: string;
      readonly number: number;
      readonly topic: { readonly topicId: string; readonly subtopicId: string; readonly title: string };
      readonly key: McqKey | null;
      readonly chosen: string | null;
      readonly note: RevisionNote | null;
      readonly links: TopicLinks;
      readonly video: { readonly title: string; readonly href: string } | null;
    }
  | { readonly kind: "paper"; readonly subject: string; readonly paper: string; readonly mapped: readonly MappedQuestion[]; readonly solveHref: string | null }
  | {
      readonly kind: "video";
      readonly subjectKey: string;
      readonly title: string;
      readonly chapters: readonly VideoChapterInfo[];
      readonly note: RevisionNote | null;
      readonly links: TopicLinks;
    };

/* ---------- Helpers ---------- */

const NO_TYPED =
  "This prototype can't read typed questions yet: its replies are written in advance or taken from the sample notes and mark schemes, so it would only be guessing. Pick one of these instead:";

function reply(input: Omit<AssistReply, "links" | "followUps" | "sources"> & Partial<Pick<AssistReply, "links" | "followUps" | "sources">>): AssistResult {
  const value: AssistReply = { links: [], followUps: [], sources: [], ...input };
  // Every reply passes the same shape check a future AI reply would; a failure is never shown.
  if (!isValidReply(value)) return { kind: "unsupported", text: "This sample couldn't be shown. Try another option.", suggestions: [] };
  return { kind: "reply", reply: value };
}

function unsupported(text: string, suggestions: readonly AssistActionId[]): AssistResult {
  return { kind: "unsupported", text, suggestions };
}

const sectionKey = (topicId: string, sectionId: string) => `${topicId}#${sectionId}` as const;

function sectionOf(note: RevisionNote | null, id: string | undefined): NoteSection | null {
  if (!note) return null;
  return (id ? note.sections.find((section) => section.id === id) : null) ?? null;
}

function sectionForSubtopic(note: RevisionNote | null, subtopicId: string | undefined): NoteSection | null {
  if (!note || !subtopicId) return null;
  return note.sections.find((section) => section.subtopicId === subtopicId) ?? null;
}

const noteSource = (note: RevisionNote, links: TopicLinks): SourceRef => ({ kind: "note", label: `Revision note: ${note.title}`, ...(links.note ? { href: links.note } : {}) });

function sectionSource(note: RevisionNote, section: NoteSection, links: TopicLinks): SourceRef {
  return { kind: "note-section", label: `${note.title} · ${section.title}`, ...(links.note ? { href: `${links.note}#n-${section.id}` } : {}) };
}

function topicLinks(links: TopicLinks, section?: NoteSection | null): ResourceLink[] {
  const out: ResourceLink[] = [];
  if (links.note) out.push({ kind: "note", label: section ? `Read “${section.title}”` : "Read the revision note", href: section ? `${links.note}#n-${section.id}` : links.note });
  if (links.flashcards) out.push({ kind: "flashcards", label: "Review the flashcards", href: links.flashcards });
  if (links.questions) out.push({ kind: "questions", label: "Practise topical questions", href: links.questions });
  return out;
}

/** The parts of a section that explain it: definitions, equations, tables, the first paragraphs and key points. */
function explainingBlocks(section: NoteSection): ContentBlock[] {
  const out: ContentBlock[] = [];
  let paragraphs = 0;
  for (const block of section.blocks) {
    if (block.t === "def" || block.t === "math" || block.t === "table") out.push(block);
    else if (block.t === "p" && paragraphs < 2) {
      out.push(block);
      paragraphs++;
    } else if (block.t === "callout" && (block.kind === "key" || block.kind === "fact")) out.push(block);
  }
  return out.slice(0, 12);
}

const formulaBlocks = (section: NoteSection) => section.blocks.filter((block) => block.t === "math" || (block.t === "table" && block.head.some((cell) => cell[0] === "Symbol")));
const adviceBlocks = (section: NoteSection) => section.blocks.filter((block) => block.t === "callout" && (block.kind === "mistake" || block.kind === "tip"));

function checkReply(sampleId: string, intro: readonly Inline[] | null, check: WrittenCheck, basis: string, sources: readonly SourceRef[]): AssistResult {
  return reply({
    sampleId,
    blocks: intro ? [para(...intro)] : [para("Quick check: pick an answer.")],
    check: { id: sampleId, question: check.question, choices: check.choices.map(({ label, correct }) => ({ label, correct })) },
    basis,
    sources,
  });
}

/* ---------- Notes (and videos, through the note section a chapter covers) ---------- */

function respondNote(note: RevisionNote | null, links: TopicLinks, request: AssistRequest, offered: readonly AssistActionId[], basisPrefix = ""): AssistResult {
  if (!note) {
    return { kind: "no-context", text: "There is no revision note for this topic yet, so there is nothing for the assistant to explain from.", links: topicLinks(links) };
  }
  const section = sectionOf(note, request.params?.section ?? request.params?.chapter);
  const id = request.action;
  const from = (s: NoteSection) => `${basisPrefix}From the note section “${s.title}” (sample content).`;
  const fromNote = `${basisPrefix}From the revision note “${note.title}” (sample content).`;
  const needsSection = (action: AssistActionId) =>
    unsupported("Pick a section first: choose “Ask about this section” at the end of a section, or pick one of these.", offered.filter((entry) => entry !== action));

  switch (id) {
    case "explain-topic":
      return reply({
        sampleId: `note:${note.topicId}/explain-topic`,
        blocks: [para(...note.intro), para("In this topic you'll learn to:"), bullets(...note.objectives), para("The note has these sections:"), numbered(...note.sections.map((s) => [s.title]))],
        sources: [noteSource(note, links)],
        links: topicLinks(links),
        followUps: ["summarize", "test-me"],
        basis: fromNote,
      });
    case "summarize":
    case "summarize-lesson":
      return reply({
        sampleId: `note:${note.topicId}/summary`,
        blocks: [para("The key points of ", { b: note.title }, ":"), bullets(...note.summary)],
        sources: [noteSource(note, links)],
        links: topicLinks(links),
        followUps: ["test-me", "mistakes"].filter((entry) => offered.includes(entry as AssistActionId)) as AssistActionId[],
        basis: fromNote,
      });
    case "explain-section":
    case "explain-chapter": {
      if (!section) return id === "explain-chapter" ? noChapterSection(links) : needsSection(id);
      return reply({
        sampleId: `note:${note.topicId}#${section.id}/explain`,
        blocks: explainingBlocks(section),
        sources: [sectionSource(note, section, links)],
        links: topicLinks(links, section),
        followUps: (["simplify", "example", "test-me"] as const).filter((entry) => offered.includes(entry)),
        basis: from(section),
      });
    }
    case "simplify": {
      if (!section) return needsSection(id);
      const simple = SIMPLER[sectionKey(note.topicId, section.id)];
      if (!simple) return unsupported(`No simpler version is written for “${section.title}” yet.`, offered.filter((entry) => entry !== id));
      return reply({
        sampleId: `note:${note.topicId}#${section.id}/simplify`,
        blocks: simple.map((line) => para(...line)),
        sources: [sectionSource(note, section, links)],
        links: topicLinks(links, section),
        followUps: (["example", "test-me"] as const).filter((entry) => offered.includes(entry)),
        basis: `${basisPrefix}A plainer version of the note section “${section.title}”, written in advance for this prototype.`,
      });
    }
    case "example": {
      if (!section) return needsSection(id);
      const example = section.blocks.find((block) => block.t === "worked");
      if (!example) {
        return unsupported(`“${section.title}” has no worked example. Practise with the topical questions instead, or pick another option.`, offered.filter((entry) => entry !== id));
      }
      return reply({
        sampleId: `note:${note.topicId}#${section.id}/example`,
        blocks: [example],
        sources: [sectionSource(note, section, links)],
        links: topicLinks(links, section),
        followUps: (["test-me", "mistakes"] as const).filter((entry) => offered.includes(entry)),
        basis: from(section),
      });
    }
    case "formula":
    case "video-formula": {
      const sections = section ? [section] : note.sections;
      const found = sections.flatMap((s) => formulaBlocks(s).map((block) => ({ s, block })));
      if (!found.length) {
        return unsupported(section ? `“${section.title}” has no formula. It's about definitions and explanations.` : "This note has no formulas.", offered.filter((entry) => entry !== id));
      }
      const blocks: ContentBlock[] = [];
      for (const s of sections) {
        const own = found.filter((entry) => entry.s === s).map((entry) => entry.block);
        if (!own.length) continue;
        if (!section) blocks.push(para({ b: s.title }));
        blocks.push(...own);
      }
      blocks.push(para("Write the equation first, then substitute with units, then give the answer with its unit."));
      return reply({
        sampleId: `note:${note.topicId}${section ? `#${section.id}` : ""}/formula`,
        blocks,
        sources: section ? [sectionSource(note, section, links)] : [noteSource(note, links)],
        links: topicLinks(links, section),
        followUps: (["example", "test-me"] as const).filter((entry) => offered.includes(entry)),
        basis: section ? from(section) : fromNote,
      });
    }
    case "mistakes": {
      const sections = section ? [section] : note.sections;
      const blocks = sections.flatMap(adviceBlocks);
      if (!blocks.length) return unsupported("No common mistakes are written for this part of the note.", offered.filter((entry) => entry !== id));
      return reply({
        sampleId: `note:${note.topicId}${section ? `#${section.id}` : ""}/mistakes`,
        blocks,
        sources: section ? [sectionSource(note, section, links)] : [noteSource(note, links)],
        links: topicLinks(links, section),
        followUps: (["test-me"] as const).filter((entry) => offered.includes(entry)),
        basis: section ? from(section) : fromNote,
      });
    }
    case "test-me": {
      const index = section ? note.sections.indexOf(section) : (request.params?.check ? Number(request.params.check) : 0);
      const target = note.sections[index] ?? note.sections[0]!;
      const check = CHECKS[sectionKey(note.topicId, target.id)];
      if (!check) return unsupported(`No quick check is written for “${target.title}” yet.`, offered.filter((entry) => entry !== id));
      const next = (index + 1) % note.sections.length;
      const result = checkReply(
        `check:${note.topicId}#${target.id}`,
        [`Quick check on “${target.title}”. Pick an answer:`],
        check,
        `${basisPrefix}A quick check written in advance for this note section. Nothing is recorded.`,
        [sectionSource(note, target, links)],
      );
      if (result.kind !== "reply" || section || note.sections.length < 2) return result;
      return { kind: "reply", reply: { ...result.reply, more: { label: "Another question", request: { action: "test-me", text: "Another question", params: { check: String(next) } } } } };
    }
    case "related-note": {
      if (!links.note) return { kind: "no-context", text: "There is no revision note for this topic yet.", links: [] };
      return reply({
        sampleId: `note:${note.topicId}/related`,
        blocks: [para(section ? `This part is covered in “${section.title}” in the ${note.title} revision note.` : `The ${note.title} revision note covers this topic.`)],
        links: topicLinks(links, section),
        sources: [section ? sectionSource(note, section, links) : noteSource(note, links)],
        basis: fromNote,
      });
    }
    case "practise":
      return reply({
        sampleId: `note:${note.topicId}/practise`,
        blocks: [para(`Practise ${note.title} with topical questions, then check yourself with the flashcards.`)],
        links: topicLinks(links, section).filter((link) => link.kind !== "note"),
        basis: "Links to this topic's practice.",
      });
    default:
      return unsupported(NO_TYPED, offered);
  }
}

function noChapterSection(links: TopicLinks): AssistResult {
  return {
    kind: "no-context",
    text: "This chapter isn't mapped to a note section, so there is nothing written to explain it from. The assistant doesn't watch or transcribe videos.",
    links: topicLinks(links),
  };
}

/** A quick check or guided step answer. */
function respondCheck(note: RevisionNote | null, request: AssistRequest, links: TopicLinks): AssistResult {
  const checkId = request.params?.check ?? "";
  const choice = request.params?.choice ?? -1;
  const guided = /^guided:(.+)\/(\d+)$/.exec(checkId);
  if (guided) {
    const plan = GUIDED[guided[1]!];
    const index = Number(guided[2]);
    const step = plan?.steps[index];
    const picked = step?.check.choices[choice];
    if (!plan || !step || !picked) return unsupported("That step isn't available any more. Start again with “Work through it with me”.", ["guided"]);
    if (!picked.correct) {
      return checkReply(checkId, [...picked.why, " Try again:"], step.check, "A guided step written in advance for this question. Nothing is recorded.", []);
    }
    const nextStep = plan.steps[index + 1];
    if (nextStep) {
      return checkReply(`guided:${guided[1]}/${index + 1}`, [...picked.why, " ", ...nextStep.say], nextStep.check, "A guided step written in advance for this question. Nothing is recorded.", []);
    }
    return reply({
      sampleId: `guided:${guided[1]}/done`,
      blocks: [para(...picked.why), para(...plan.finish)],
      controls: ["review-answer"],
      basis: "A guided step written in advance for this question. Your answer is yours to write.",
    });
  }
  const quick = /^check:(.+)#(.+)$/.exec(checkId);
  if (quick) {
    const check = CHECKS[sectionKey(quick[1]!, quick[2]!)];
    const picked = check?.choices[choice];
    if (!check || !picked) return unsupported("That check isn't available any more.", ["test-me"]);
    const section = sectionOf(note, quick[2]);
    const index = note && section ? note.sections.indexOf(section) : -1;
    const next = note && index >= 0 && note.sections.length > 1 ? (index + 1) % note.sections.length : null;
    return reply({
      sampleId: `${checkId}/${choice}`,
      blocks: [para({ b: picked.correct ? "Correct. " : "Not quite. " }, ...picked.why)],
      links: section && !picked.correct ? topicLinks(links, section).slice(0, 1) : [],
      ...(next !== null ? { more: { label: "Another question", request: { action: "test-me" as const, text: "Another question", params: { check: String(next) } } } } : {}),
      basis: "A quick check written in advance. Nothing is recorded.",
    });
  }
  return unsupported("That check isn't available any more.", []);
}

/* ---------- Questions ---------- */

const RESPONSE_HELP: Readonly<Record<string, string>> = {
  choice: "choose one option",
  text: "a short written answer",
  "long-text": "a longer written explanation, in a clear order",
  numeric: "a calculation: show the equation, the substitution and the answer with its unit",
  drawing: "a sketch on the axes",
};

function questionSection(material: Extract<AssistMaterial, { kind: "question" }>): NoteSection | null {
  return sectionForSubtopic(material.note, material.question.topic.subtopicId);
}

function respondQuestion(context: StudyContext, material: Extract<AssistMaterial, { kind: "question" }>, request: AssistRequest, offered: readonly AssistActionId[]): AssistResult {
  const { question, scheme, links } = material;
  const section = questionSection(material);
  const questionSource: SourceRef = { kind: "question", label: "Your self-marking of this question" };
  const choicePart = question.parts.find((part) => part.response === "choice");
  const id = request.action;

  switch (id) {
    case "explain-question":
      return reply({
        sampleId: `q:${question.id}/explain`,
        blocks: [
          para("What this question asks for:"),
          bullets(...question.parts.map((part) => [part.label ? `${part.label} ` : "", `${part.marks} mark${part.marks === 1 ? "" : "s"}: ${RESPONSE_HELP[part.response] ?? "an answer"}.`] as Inline[])),
          para("The number of marks is a guide to how much to write: each mark usually needs one clear point or step."),
          ...(section ? [para("It tests “", { b: section.title }, "”.")] : []),
        ],
        sources: section && material.note ? [sectionSource(material.note, section, links)] : [],
        links: topicLinks(links, section).slice(0, 1),
        followUps: (["hint", "guided"] as const).filter((entry) => offered.includes(entry)),
        basis: "From the question itself. Nothing about the answer is given.",
      });
    case "hint":
      return questionHint(material, request, offered);
    case "guided": {
      const plan = GUIDED[question.id];
      if (!plan) return unsupported("Guided steps are written for three sample questions only. Try a hint instead.", ["hint"]);
      const first = plan.steps[0]!;
      return checkReply(`guided:${question.id}/0`, [`Let's work through part ${plan.part} together. `, ...first.say], first.check, "Guided steps written in advance for this question. Nothing is recorded.", []);
    }
    case "topic-of":
      return reply({
        sampleId: `q:${question.id}/topic`,
        blocks: [para("This question is about ", { b: section?.title ?? context.title }, material.note ? ` in ${material.note.title}.` : ".")],
        sources: section && material.note ? [sectionSource(material.note, section, links)] : [],
        links: topicLinks(links, section),
        basis: "From the question's topic tag.",
      });
    case "related":
      return reply({
        sampleId: `q:${question.id}/related`,
        blocks: [para(section ? `Revise “${section.title}”, then try more questions on it.` : "Revise this topic, then try more questions on it.")],
        links: topicLinks(links, section),
        basis: "Links to this topic's resources.",
      });
    case "method": {
      if (!scheme) return pendingScheme();
      const blocks = scheme.worked.length ? scheme.worked : scheme.explanation;
      return reply({
        sampleId: `q:${question.id}/method`,
        blocks: [...blocks],
        sources: [{ kind: choicePart ? "mcq-explanation" : "mark-scheme", label: choicePart ? "The question's written explanation" : "The question's sample mark scheme" }],
        links: topicLinks(links, section).slice(0, 1),
        followUps: (["marking-points", "explain-mistake"] as const).filter((entry) => offered.includes(entry)),
        basis: "From the sample mark scheme's worked solution and explanation.",
      });
    }
    case "marking-points": {
      if (!scheme) return pendingScheme();
      if (choicePart) return respondQuestion(context, material, { ...request, action: "explain-mistake" }, offered);
      const blocks: ContentBlock[] = [];
      for (const part of scheme.parts) {
        const label = question.parts.find((entry) => entry.id === part.partId)?.label;
        blocks.push(para({ b: `${label ? `${label} ` : ""}${part.max} mark${part.max === 1 ? "" : "s"}` }, part.anyOf ? ` · any ${part.anyOf} from ${part.points.length}` : ""));
        blocks.push(bullets(...part.points.map((point) => [...point.c, ...(point.reject?.length ? [" (not: ", ...point.reject[0]!, ")"] : [])] as Inline[])));
      }
      blocks.push(para("Each point is one idea the examiner looks for. Your wording can differ if the idea is the same."));
      return reply({
        sampleId: `q:${question.id}/points`,
        blocks,
        sources: [{ kind: "mark-scheme", label: "The question's sample mark scheme" }],
        followUps: (["explain-mistake"] as const).filter((entry) => offered.includes(entry)),
        basis: "From the sample mark scheme.",
      });
    }
    case "explain-mistake": {
      if (!scheme) return pendingScheme();
      if (choicePart) {
        const chosen = material.chosen?.[choicePart.id] ?? null;
        const correct = scheme.parts.find((part) => part.partId === choicePart.id)?.correct ?? null;
        return mistakeForChoice(chosen, correct, scheme.explanation, links, section, `q:${question.id}`);
      }
      const missed: Inline[][] = [];
      for (const part of scheme.parts) {
        const given = new Set(material.awarded?.[part.partId] ?? []);
        const label = question.parts.find((entry) => entry.id === part.partId)?.label ?? "";
        for (const point of part.points) if (!given.has(point.id)) missed.push([label ? `${label} ` : "", ...point.c]);
      }
      const marked = material.awarded && Object.keys(material.awarded).length > 0;
      const blocks: ContentBlock[] = [];
      if (!marked) blocks.push(para("You haven't marked this answer yet. Tick the points your answer makes in the mark scheme, then ask again: the points you leave unticked are the ones to work on."));
      else if (!missed.length) blocks.push(para("You gave yourself every marking point. Compare your wording with the scheme once more to be sure."));
      else blocks.push(para("These are the marking points you didn't give yourself:"), bullets(...missed));
      if (scheme.mistakes.length) blocks.push(para("Common mistakes on this question, from the mark scheme. Check whether any of them are in your answer:"), bullets(...scheme.mistakes));
      return reply({
        sampleId: `q:${question.id}/mistake`,
        blocks,
        sources: [{ kind: "mark-scheme", label: "The question's sample mark scheme" }, questionSource],
        links: topicLinks(links, section).slice(0, 1),
        basis: "From your own marking and the sample mark scheme. The assistant doesn't read your answer.",
      });
    }
    default:
      return unsupported(NO_TYPED, offered);
  }
}

function pendingScheme(): AssistResult {
  return unsupported("The mark scheme hasn't loaded yet. Choose Review answer first, then ask again.", []);
}

function questionHint(material: Extract<AssistMaterial, { kind: "question" }>, request: AssistRequest, offered: readonly AssistActionId[]): AssistResult {
  const { question, scheme, links } = material;
  const level = request.params?.level ?? 1;
  const written = HINTS[question.id];
  const section = questionSection(material);
  const base = { sources: [] as SourceRef[], basis: "Hints written in advance for this question. They never give the final answer." };
  const nextHint = (to: 2 | 3 | 4) => ({ label: to === 4 ? "Show the full explanation" : "Next hint", request: { action: "hint" as const, text: to === 4 ? "Show the full explanation" : "Next hint", params: { level: to } } });

  if (level >= 4) {
    return reply({
      sampleId: `hint:${question.id}/4`,
      blocks: [para("The full explanation is the mark scheme's worked solution. Choose Review answer to see it beside your answer. You then mark your answer yourself; nothing is marked for you.")],
      hint: { level: 4, of: 4 },
      controls: ["review-answer"],
      basis: "The fourth step opens the existing mark scheme review.",
    });
  }
  if (written) {
    const text = written[level - 1]!;
    return reply({
      ...base,
      sampleId: `hint:${question.id}/${level}`,
      blocks: [para(...text)],
      hint: { level: level as 1 | 2 | 3, of: 4 },
      more: nextHint((level + 1) as 2 | 3 | 4),
      followUps: level === 3 && offered.includes("guided") ? ["guided"] : [],
    });
  }
  // No written levels: the scheme's own reviewed hint, or the idea from the note section, then stop.
  if (level === 1 && (scheme?.hint || section)) {
    return reply({
      sampleId: `hint:${question.id}/1`,
      blocks: scheme?.hint ? [para(...scheme.hint)] : explainingBlocks(section!).filter((block) => block.t === "def" || block.t === "math").slice(0, 3),
      hint: { level: 1, of: 4 },
      sources: section && material.note ? [sectionSource(material.note, section, links)] : [],
      more: nextHint(4),
      basis: scheme?.hint ? "The question's written hint (sample content)." : "The key idea from the note section this question tests.",
    });
  }
  return reply({
    sampleId: `hint:${question.id}/none`,
    blocks: [para("No further hints are written for this question in the prototype. Read the note section it tests, or choose Review answer to see the mark scheme.")],
    links: topicLinks(links, section).slice(0, 1),
    controls: ["review-answer"],
    basis: "Nothing more is written for this question.",
  });
}

function mistakeForChoice(chosen: string | null, correct: string | null, explanation: readonly ContentBlock[], links: TopicLinks, section: NoteSection | null, id: string): AssistResult {
  const blocks: ContentBlock[] = [];
  if (!chosen) blocks.push(para("You didn't choose an answer for this question. The correct answer is ", { b: correct ?? "in the explanation" }, "."));
  else if (chosen === correct) blocks.push(para("You chose ", { b: chosen }, ", which is correct. Here's why:"));
  else blocks.push(para("You chose ", { b: chosen }, ". The correct answer is ", { b: correct ?? "?" }, ". The written explanation:"));
  blocks.push(...explanation);
  if (chosen && chosen !== correct) blocks.push(para("Read the explanation for the step that leads to ", { b: correct ?? "the answer" }, ", then compare it with how you got ", { b: chosen }, "."));
  return reply({
    sampleId: `${id}/mistake`,
    blocks,
    sources: [{ kind: "mcq-explanation", label: "The question's written explanation (sample)" }],
    links: topicLinks(links, section).slice(0, 1),
    basis: "From your answer and the question's reviewed written explanation. The assistant doesn't guess why you chose it.",
  });
}

/* ---------- Multiple-choice solver ---------- */

function respondMcq(context: StudyContext, material: Extract<AssistMaterial, { kind: "mcq" }>, request: AssistRequest, offered: readonly AssistActionId[]): AssistResult {
  const section = sectionForSubtopic(material.note, material.topic.subtopicId);
  const id = request.action;
  const revision = section ?? null;
  switch (id) {
    case "explain-question":
      return reply({
        sampleId: `mcq:${material.questionId}/explain`,
        blocks: [
          para("Question ", String(material.number), " is a multiple-choice question about ", { b: material.topic.title }, ". Choose one option."),
          para("Work it out before you look at the options, then find the option that matches. If you're unsure, rule out the options you know are wrong."),
        ],
        sources: section && material.note ? [sectionSource(material.note, section, material.links)] : [],
        links: topicLinks(material.links, revision).slice(0, 1),
        followUps: (["hint"] as const).filter((entry) => offered.includes(entry)),
        basis: "From the question's topic tag. Nothing about the answer is given.",
      });
    case "hint": {
      const level = request.params?.level ?? 1;
      if (level === 1 && section) {
        return reply({
          sampleId: `hint:${material.questionId}/1`,
          blocks: [para("The idea this question tests, from the revision note:"), ...explainingBlocks(section).filter((block) => block.t === "def" || block.t === "math" || block.t === "table").slice(0, 3)],
          hint: { level: 1, of: 2 },
          sources: material.note ? [sectionSource(material.note, section, material.links)] : [],
          more: { label: "Next hint", request: { action: "hint", text: "Next hint", params: { level: 2 } } },
          basis: "The key idea from the note section this question's topic maps to. It doesn't give the answer.",
        });
      }
      return reply({
        sampleId: `hint:${material.questionId}/none`,
        blocks: [para("No further hints are written for multiple-choice questions in the prototype. Check your answer when you're ready, or reveal it (a revealed answer earns no mark).")],
        hint: { level: 2, of: 2 },
        controls: ["reveal-answer"],
        links: topicLinks(material.links, revision).slice(0, 1),
        basis: "Nothing more is written for this question.",
      });
    }
    case "topic-of":
      return reply({
        sampleId: `mcq:${material.questionId}/topic`,
        blocks: [para("This question is about ", { b: material.topic.title }, section ? `: “${section.title}”.` : ".")],
        sources: section && material.note ? [sectionSource(material.note, section, material.links)] : [],
        links: topicLinks(material.links, revision),
        basis: "From the question's topic tag.",
      });
    case "related":
      return reply({
        sampleId: `mcq:${material.questionId}/related`,
        blocks: [para("Resources for ", { b: material.topic.title }, ":")],
        links: [...topicLinks(material.links, revision), ...(material.video ? [{ kind: "video" as const, label: `Watch: ${material.video.title}`, href: material.video.href }] : [])],
        basis: "Links to this topic's resources.",
      });
    case "explain-mistake":
    case "method":
      if (!material.key) return unsupported("The explanation hasn't loaded yet. Try again in a moment.", []);
      return mistakeForChoice(material.chosen, material.key.correct, material.key.explanation as readonly ContentBlock[], material.links, revision, `mcq:${material.questionId}`);
    default:
      return unsupported(NO_TYPED, offered);
  }
}

/* ---------- Past papers (reader) ---------- */

function respondPaper(material: Extract<AssistMaterial, { kind: "paper" }>, request: AssistRequest, offered: readonly AssistActionId[]): AssistResult {
  const study = "General study advice written in advance. It holds for any paper and says nothing about this paper's answers.";
  switch (request.action) {
    case "paper-approach":
      return reply({
        sampleId: "paper/approach",
        blocks: [
          para(`One way to work through ${material.subject}, ${material.paper}:`),
          numbered(
            ["Skim the whole paper first and note how many marks each question carries."],
            ["Start with the questions you feel surest about, then come back to the rest."],
            ["Show your working: marks are often given for the method, not only the answer."],
            ["Afterwards, check each answer against the mark scheme and note what it rewards."],
          ),
        ],
        sources: [{ kind: "study-advice", label: "Study advice (sample)" }],
        followUps: ["paper-marks", "paper-plan"],
        basis: study,
      });
    case "paper-marks":
      return reply({
        sampleId: "paper/marks",
        blocks: [
          para("A mark scheme lists the points or steps that earn marks. Open Split view to read it beside the question paper, then compare your answer line by line:"),
          bullets(["the method or reasoning it expects"], ["the final answer, with any units or form the question asks for"], ["notes on answers that are accepted or not accepted"]),
        ],
        sources: [{ kind: "study-advice", label: "Study advice (sample)" }],
        followUps: ["paper-plan"],
        basis: study,
      });
    case "paper-plan":
      return reply({
        sampleId: "paper/plan",
        blocks: [
          para(`A short plan built around this ${material.subject} paper:`),
          numbered(
            ["Mark the paper with its mark scheme and list the questions where you lost marks."],
            ["Group those questions by topic, then practise each topic with its topical questions."],
            ["Finish with another full paper under timed conditions."],
          ),
        ],
        sources: [{ kind: "study-advice", label: "Study advice (sample)" }],
        followUps: ["paper-topics"],
        basis: study,
      });
    case "paper-topics": {
      if (!material.mapped.length) {
        return {
          kind: "no-context",
          text: "This paper's questions aren't mapped to topics in the prototype, so the assistant can't say what it covers. Only the sample multiple-choice papers are mapped.",
          links: [],
        };
      }
      const byTopic = new Map<string, MappedQuestion[]>();
      for (const entry of material.mapped) byTopic.set(entry.topic, [...(byTopic.get(entry.topic) ?? []), entry]);
      return reply({
        sampleId: "paper/topics",
        blocks: [
          {
            t: "table",
            caption: "Topics on this paper",
            head: [["Topic"], ["Questions"]],
            rows: [...byTopic].map(([topic, list]) => [[topic], [list.map((entry) => entry.number).join(", ")]]),
          },
          para("Pick a question number to see its topic, where to revise it and where to practise it."),
        ],
        sources: [{ kind: "paper", label: `${material.paper}: question topics (sample mapping)` }],
        links: material.solveHref ? [{ kind: "mcq", label: "Answer this paper in the MCQ solver", href: material.solveHref }] : [],
        followUps: ["paper-question"],
        basis: "From the sample topic mapping of this paper's questions. The assistant doesn't read the PDF.",
      });
    }
    case "paper-question": {
      const number = request.params?.question;
      const entry = material.mapped.find((item) => item.number === number);
      if (!entry) {
        return {
          kind: "no-context",
          text: number ? `Question ${number} isn't mapped in the prototype, so there's nothing to explain it from. The assistant doesn't read the PDF.` : "Pick a question number first.",
          links: [],
        };
      }
      const links: ResourceLink[] = [];
      if (entry.noteHref) links.push({ kind: "note", label: `Revise ${entry.subtopic}`, href: entry.noteHref });
      links.push({ kind: "mcq", label: "Answer the paper in the MCQ solver", href: entry.solveHref });
      return reply({
        sampleId: `paper/q${entry.number}`,
        blocks: [
          para("Question ", String(entry.number), " is about ", { b: entry.subtopic }, ` (${entry.topic}).`),
          para("Try it in the MCQ solver: you'll get its written explanation after you check your answer. Revise the topic first if it's new to you."),
          ...(entry.video ? [para("A solution video covers this question.")] : []),
        ],
        sources: [{ kind: "paper", label: `${material.paper}: question ${entry.number} (sample mapping)` }],
        links,
        ...(entry.video ? { controls: ["open-solution" as const] } : {}),
        basis: "From the sample topic mapping. The answer is not given here.",
      });
    }
    case "paper-watch": {
      const videos = material.mapped.filter((entry) => entry.video);
      if (!videos.length) return { kind: "no-context", text: "No solution videos are linked to this paper in the prototype.", links: [] };
      return reply({
        sampleId: "paper/videos",
        blocks: [para(`Solution videos cover question${videos.length === 1 ? "" : "s"} ${videos.map((entry) => entry.number).join(", ")} on this paper.`)],
        controls: ["open-solution"],
        basis: "From the sample video catalogue.",
      });
    }
    default:
      return unsupported(NO_TYPED, offered);
  }
}

/* ---------- Videos and course lessons ---------- */

function respondVideo(material: Extract<AssistMaterial, { kind: "video" }>, request: AssistRequest, offered: readonly AssistActionId[]): AssistResult {
  const chapter = material.chapters.find((entry) => entry.id === request.params?.chapter) ?? null;
  const prefix = "The assistant doesn't watch videos. ";
  switch (request.action) {
    case "summarize-lesson": {
      const blocks: ContentBlock[] = [para({ b: material.title }, ` has ${material.chapters.length} chapter${material.chapters.length === 1 ? "" : "s"}:`), numbered(...material.chapters.map((entry) => [entry.title]))];
      if (material.note) blocks.push(para("The key points of the ", { b: material.note.title }, " revision note it goes with:"), bullets(...material.note.summary));
      return reply({
        sampleId: `video:${material.title}/summary`,
        blocks,
        sources: material.note ? [noteSource(material.note, material.links)] : [],
        links: topicLinks(material.links),
        followUps: (["explain-chapter", "practise"] as const).filter((entry) => offered.includes(entry)),
        basis: `${prefix}From the video's chapter list${material.note ? " and the revision note it goes with" : ""}.`,
      });
    }
    case "explain-chapter":
    case "video-formula": {
      if (!chapter) return unsupported("Pick a chapter first: choose one in the chapter list, or play the video to the part you want.", offered.filter((entry) => entry !== request.action));
      if (!chapter.noteSection || !material.note) return noChapterSection(material.links);
      return respondNote(material.note, material.links, { ...request, action: request.action, params: { section: chapter.noteSection } }, offered, `${prefix}`);
    }
    case "related-note": {
      const section = chapter?.noteSection ? sectionOf(material.note, chapter.noteSection) : null;
      if (!material.note || !material.links.note) return { kind: "no-context", text: "There is no revision note for this video's topic yet.", links: topicLinks(material.links) };
      return reply({
        sampleId: `video:${material.title}/note`,
        blocks: [para(section ? `This chapter is covered in “${section.title}” in the ${material.note.title} revision note.` : `The ${material.note.title} revision note covers this video's topic.`)],
        links: topicLinks(material.links, section).slice(0, 1),
        sources: [section ? sectionSource(material.note, section, material.links) : noteSource(material.note, material.links)],
        basis: "From the video's chapter mapping.",
      });
    }
    case "practise":
      return reply({
        sampleId: `video:${material.title}/practise`,
        blocks: [para("Practise this topic with questions, then check yourself with the flashcards.")],
        links: topicLinks(material.links).filter((link) => link.kind !== "note"),
        basis: "Links to this topic's practice.",
      });
    case "review-question": {
      const question = chapter?.question ?? material.chapters.find((entry) => entry.question)?.question ?? null;
      if (!question) return { kind: "no-context", text: "This video isn't linked to a question.", links: topicLinks(material.links) };
      return reply({
        sampleId: `video:${material.title}/question`,
        blocks: [para("This video works through a question. Try it yourself first, then compare with the video.")],
        links: [{ kind: "questions", label: question.label, href: question.href }],
        basis: "From the video's question link.",
      });
    }
    default:
      return unsupported(NO_TYPED, offered);
  }
}

/* ---------- Entry point ---------- */

/** Answers one request. Deterministic: the same request always gets the same reply. */
export function respond(context: StudyContext, material: AssistMaterial, request: AssistRequest, offered: readonly AssistActionId[]): AssistResult {
  const typed = request.action === null ? actionForText(request.text, offered) : null;
  const effective: AssistRequest = typed ? { ...request, action: typed } : request;
  if (effective.action === null) return unsupported(NO_TYPED, offered);
  if (effective.action !== "check-answer" && !context.capabilities.includes(ACTIONS[effective.action].capability)) {
    return unsupported("That kind of help isn't available here.", offered);
  }

  if (effective.action === "check-answer") {
    const note = material.kind === "note" || material.kind === "question" || material.kind === "mcq" || material.kind === "video" ? material.note : null;
    const links = material.kind === "paper" ? {} : material.links;
    return respondCheck(note, effective, links);
  }
  switch (material.kind) {
    case "note":
      return respondNote(material.note, material.links, effective, offered);
    case "question":
      return respondQuestion(context, material, effective, offered);
    case "mcq":
      return respondMcq(context, material, effective, offered);
    case "paper":
      return respondPaper(material, effective, offered);
    case "video":
      return respondVideo(material, effective, offered);
  }
}
