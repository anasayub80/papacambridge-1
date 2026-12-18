import { courseCategoryName, type CourseCategoryId } from "./course-model";

/*
 * The course categories before the owner's three (owner brief, 17 Dec 2026): Past Paper Solving &
 * Practice Courses, Crash Courses and Topical Past Papers Video Courses, with their card labels,
 * ids and course addresses. They live only here: nothing shows them, and addresses and saved items
 * from before the change are read as today's. The mapping and its reasons:
 * `qa/course-categories/mapping.md`.
 *
 * The Crash Courses map to nothing: their courses match none of the three categories, so they wait
 * for the owner (`category: null` in `course-list.ts`). Their addresses still end in `-crash-course`.
 */

/** Earlier `/courses?category=` values → today's category, or null where there is none yet. */
export const FORMER_COURSE_CATEGORY_IDS: Readonly<Record<string, CourseCategoryId | null>> = {
  "past-paper-solving": "yearly-solved-past-papers",
  "topical-past-papers": "topical-solved-past-papers",
  "crash-courses": null,
};

/** Earlier category titles and card labels (saved cart, wishlist and order lines) → today's category, or null. */
const FORMER_CATEGORY_NAMES: Readonly<Record<string, CourseCategoryId | null>> = {
  "Past Paper Solving & Practice Courses": "yearly-solved-past-papers",
  "Past Paper Course": "yearly-solved-past-papers",
  "Past-Paper Solving Course": "yearly-solved-past-papers",
  "Topical Past Papers Video Courses": "topical-solved-past-papers",
  "Topical Past Papers Course": "topical-solved-past-papers",
  "Full Syllabus Course": "full-syllabus",
  "Crash Courses": null,
  "Crash Course": null,
};

/** A category name saved before the change; undefined when the text is not one. */
export function formerCourseCategory(name: string): CourseCategoryId | null | undefined {
  return Object.hasOwn(FORMER_CATEGORY_NAMES, name) ? FORMER_CATEGORY_NAMES[name] : undefined;
}

/** Earlier names of the categories that have one today: never shown; a course search that uses one still finds them. */
export const FORMER_COURSE_CATEGORY_TITLES: Readonly<Partial<Record<CourseCategoryId, readonly string[]>>> = {
  "yearly-solved-past-papers": ["Past Paper Solving & Practice Courses", "Past-Paper Solving"],
  "topical-solved-past-papers": ["Topical Past Papers Video Courses"],
};

/** The old course URL ending, at the end of a slug or before a progress owner (`@`), a query or a path. */
const FORMER_SLUG_ENDING = /-past-paper-solving(?=$|[~:?#/@])/;

/** A course slug, cart line id, progress key or course address from before the change, as today's; anything else unchanged. */
export function currentCourseSlug(value: string): string {
  return value.replace(FORMER_SLUG_ENDING, "-yearly-solved-past-papers");
}

/** Sample course titles before the change carried the old category ("Mathematics 0580 — Past-Paper Solving"). */
const FORMER_TITLE_ENDING = / — (?:Past-Paper Solving|(?:Intensive |Pre-Exam |AS )?Crash Course)$/;

/** A course title saved before the change (a cart, wishlist or order line), as today's sample title. */
export function currentCourseTitle(title: string): string {
  return title.replace(FORMER_TITLE_ENDING, "");
}

type Query = Readonly<Record<string, string | string[] | undefined>>;

const withQuery = (path: string, query: Query, replace: Readonly<Record<string, string | null>>) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (key in replace && replace[key] === null) continue;
    for (const one of typeof value === "string" ? [value] : (value ?? [])) params.append(key, replace[key] ?? one);
  }
  const search = params.toString();
  return search ? `${path}?${search}` : path;
};

/**
 * Where an old catalogue address (`/courses?category=past-paper-solving`) now is, keeping the other
 * filters, and whether the move is for good: a renamed category moves permanently (308); a Crash
 * Courses address goes to every course for now (307), since that category may still be mapped.
 * Null for any other address.
 */
export function currentCourseCatalogAddress(query: Query): { readonly href: string; readonly permanent: boolean } | null {
  const { category } = query;
  if (typeof category !== "string" || !Object.hasOwn(FORMER_COURSE_CATEGORY_IDS, category)) return null;
  const next = FORMER_COURSE_CATEGORY_IDS[category]!;
  return next
    ? { href: withQuery("/courses", query, { category: next }), permanent: true }
    : { href: withQuery("/courses", query, { category: null }), permanent: false };
}

/** Where an old course address (`/courses/…-past-paper-solving`, the player too) now is, keeping its query; null for any other. */
export function currentCourseAddress(base: string, slug: string, query: Query): string | null {
  const current = currentCourseSlug(slug);
  return current === slug ? null : withQuery(`${base}/${current}`, query, {});
}

/** A saved cart line or wishlist entry for a course from before the change, with today's address, title and category name. */
export function withCurrentCourseNames<T extends { readonly id: string; readonly kind?: string; readonly title: string; readonly category: string; readonly href?: string }>(
  item: T,
): T {
  if (item.kind !== "course") return item;
  const former = formerCourseCategory(item.category);
  const next = {
    ...item,
    id: currentCourseSlug(item.id),
    title: currentCourseTitle(item.title),
    category: former === undefined ? item.category : courseCategoryName(former),
    ...(item.href !== undefined ? { href: currentCourseSlug(item.href) } : {}),
  };
  const changed = (Object.keys(next) as (keyof T)[]).some((key) => next[key] !== item[key]);
  return changed ? next : item;
}
