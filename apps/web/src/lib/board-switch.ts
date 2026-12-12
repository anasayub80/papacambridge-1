import type { BoardSlug } from "@/data/boards";
import { getQualification } from "@/data/curriculum";
import { isBrowseResource, routes, type BrowseResource } from "./routes";

/** Pages every board has (`/boards/{board}/{page}`): switching boards stays on the same page. */
const BOARD_PAGES = new Set(["past-papers", "topical-papers", "revision-notes", "syllabuses", "timetables", "resources"]);

/**
 * A subject's own page (`/boards/{board}/{qualification}/{subject}/{page}`) → the resource that
 * lists the same thing for every subject, since the subject itself does not carry over.
 */
const SUBJECT_TO_RESOURCE: Readonly<Record<string, BrowseResource>> = {
  "past-papers": "past-papers",
  "topical-papers": "topical-papers",
  "revision-notes": "revision-notes",
  syllabus: "syllabuses",
};

/**
 * Where a board change from `pathname` lands: the same kind of page on the new board, so a student
 * reading past papers, topical papers, notes or syllabuses is never asked to choose it again. The
 * qualification is kept when the new board offers one with the same slug (GCSE); anything else
 * opens the new board's page.
 */
export function boardSwitchHref(pathname: string | null, to: BoardSlug): string {
  const [root, , second, third, fourth] = (pathname ?? "").split("/").filter(Boolean);
  if (root !== "boards" || !second) return routes.board(to);
  if (BOARD_PAGES.has(second)) return `/boards/${to}/${second}`;

  const qualification = getQualification(to, second) ? second : null;
  // A level's (or a subject's) past papers, topical papers, notes or syllabus: the same level's list
  // of them when the new board has that level, else the new board's levels for them.
  const resource = isBrowseResource(third) ? third : fourth ? SUBJECT_TO_RESOURCE[fourth] : undefined;
  if (resource) return qualification ? routes.qualificationResource(to, qualification, resource) : routes.boardResource(to, resource);
  return qualification ? routes.qualification(to, qualification) : routes.board(to);
}
