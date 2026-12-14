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

/**
 * Listings off the board routes that hold the board in their query (`?board=`): the shop, courses,
 * search and the plans page. Each also holds selections that belong to one board (a level, a
 * subject, a syllabus code, a plan level), which a board change clears.
 */
const BOARD_SCOPED_PATHS = new Set(["/products", "/courses", "/search", "/pricing"]);
const BOARD_SPECIFIC_PARAMS = ["qualification", "subject", "code", "level", "plan", "variants", "edit"];

/**
 * Where a board change from a board-scoped listing lands: the same listing on the new board, with the
 * old board's level, subject and code dropped (the category, search words and sort stay). Null for
 * any other page, which simply re-renders with the new board.
 */
export function boardScopedSwitchHref(pathname: string, search: string, to: BoardSlug): string | null {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (!BOARD_SCOPED_PATHS.has(path)) return null;
  const params = new URLSearchParams(search);
  for (const key of BOARD_SPECIFIC_PARAMS) params.delete(key);
  params.set("board", to);
  return `${path}?${params.toString()}`;
}

/** True on the listings whose board lives in `?board=` (see `boardScopedSwitchHref`). */
export function isBoardScopedPath(pathname: string | null): boolean {
  return BOARD_SCOPED_PATHS.has((pathname ?? "").replace(/\/+$/, "") || "/");
}
