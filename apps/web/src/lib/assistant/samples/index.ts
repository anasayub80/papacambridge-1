import type { RevisionNote } from "@/data/learning/model";
import type { StudyContext } from "../context";
import type { AssistActionId, AssistRequest, AssistResult } from "../reply";
import { respond, type AssistMaterial } from "./respond";

/*
 * The local sample adapter's entry point (Phase 1B.7), loaded as its own chunk the first time a
 * student asks something. Fills in the topic's revision note when the surface doesn't already hold
 * it (the MCQ solver, the course player), then answers with `respond`. Nothing leaves the browser.
 */

type WithOptionalNote<T> = T extends { readonly note: RevisionNote | null } ? Omit<T, "note"> & { readonly note?: RevisionNote | null } : T;

/** What a surface passes: the same material, where `note: undefined` means "look it up". */
export type AssistMaterialInput = WithOptionalNote<AssistMaterial>;

const NOTES: Readonly<Record<string, () => Promise<readonly RevisionNote[]>>> = {
  "caie/igcse/physics-0625": () => import("@/data/learning/physics/notes").then((module) => module.PHYSICS_NOTES),
  "caie/igcse/biology-0610": () => import("@/data/learning/biology/notes").then((module) => module.BIOLOGY_NOTES),
};

async function noteFor(subjectKey: string, topicId: string | null): Promise<RevisionNote | null> {
  if (!topicId) return null;
  const load = NOTES[subjectKey];
  if (!load) return null;
  return (await load()).find((note) => note.topicId === topicId) ?? null;
}

async function complete(material: AssistMaterialInput, topicId: string | null): Promise<AssistMaterial> {
  if (material.kind === "paper" || ("note" in material && material.note !== undefined)) return material as AssistMaterial;
  return { ...material, note: await noteFor(material.subjectKey, topicId) } as AssistMaterial;
}

export async function answer(context: StudyContext, material: AssistMaterialInput, request: AssistRequest, offered: readonly AssistActionId[]): Promise<AssistResult> {
  return respond(context, await complete(material, context.ref.topicId), request, offered);
}

export type { AssistMaterial, MappedQuestion, TopicLinks, VideoChapterInfo } from "./respond";
