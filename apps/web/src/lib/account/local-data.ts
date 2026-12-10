import { clearCourseProgress, countCourseProgress } from "@/components/course-player/progress-store";
import { examStore } from "@/lib/assessment/store";
import { testRecords } from "@/lib/assessment/test-store";
import { deckRecords, noteRecords, practiceRecords, type Owned, type RecordStore } from "@/lib/learning/records";
import { mcqAttemptStore } from "@/lib/mcq/attempt-store";
import { GUEST } from "@/lib/owner";
import { planRecords } from "@/lib/planner/model";
import { videoRecords } from "@/lib/video/progress";
import { wishlistStore } from "@/lib/wishlist";

/*
 * "Reset my local demo data" (Phase 1B.10F): what one demo account has made in this browser tab,
 * counted and removed through each store's own interface. Only records whose owner is this account
 * (or one of its sample plan views, "owner~…") go. Nothing else is touched: other demo accounts and
 * guest work, the account and its email, study choices, the sample Pro state, saved study packs and
 * courses, the cart, paper marks, the theme and the device's preferences. Storage is never cleared
 * wholesale. There is no server copy to delete: this prototype keeps nothing anywhere else.
 */

export type LocalDataId = "notes" | "practice" | "flashcards" | "mcq" | "exams" | "tests" | "plans" | "videos" | "courses" | "saved";

export interface LocalDataCount {
  readonly id: LocalDataId;
  readonly label: string;
  readonly count: number;
}

const LABELS: Readonly<Record<LocalDataId, string>> = {
  notes: "Revision note progress",
  practice: "Topical question sets",
  flashcards: "Flashcard rounds",
  mcq: "Multiple-choice attempts",
  exams: "Mock exam and custom test attempts",
  tests: "Custom tests you built",
  plans: "Study plans",
  videos: "Video progress",
  courses: "Course lesson progress and notes",
  saved: "Saved questions, notes and flashcards",
};

/** Whether a record belongs to this account (its own plan views included). */
const mine = (owner: string) => (item: { readonly owner?: string }) => item.owner === owner || (item.owner?.startsWith(`${owner}~`) ?? false);

function countRecords<T extends Owned>(records: RecordStore<T>, owner: string): number {
  return records.store.read().filter(mine(owner)).length;
}

function clearRecords<T extends Owned>(records: RecordStore<T>, owner: string): void {
  const keep = (items: T[]) => items.filter((item) => !mine(owner)(item));
  if (records.store.read().some(mine(owner))) records.store.update(keep);
}

/** What the reset would remove for this account, every kind listed (zero where there is none). */
export function countLocalData(owner: string): LocalDataCount[] {
  if (owner === GUEST) return [];
  const counts: Record<LocalDataId, number> = {
    notes: countRecords(noteRecords, owner),
    practice: countRecords(practiceRecords, owner),
    flashcards: countRecords(deckRecords, owner),
    mcq: mcqAttemptStore.get().attempts.filter(mine(owner)).length,
    exams: examStore.all().filter(mine(owner)).length,
    tests: countRecords(testRecords, owner),
    plans: countRecords(planRecords, owner),
    videos: countRecords(videoRecords, owner),
    courses: countCourseProgress(owner),
    saved: wishlistStore.read().filter((item) => item.owner !== undefined && mine(owner)(item)).length,
  };
  return (Object.keys(LABELS) as LocalDataId[]).map((id) => ({ id, label: LABELS[id], count: counts[id] }));
}

export interface ResetResult {
  readonly removed: number;
  /** The browser refused storage: records lived in this page's memory and are gone from it. */
  readonly blocked: boolean;
}

/** Removes this account's records listed by countLocalData, and nothing else. */
export function resetLocalData(owner: string): ResetResult {
  if (owner === GUEST) return { removed: 0, blocked: false };
  const removed = countLocalData(owner).reduce((sum, item) => sum + item.count, 0);
  clearRecords(noteRecords, owner);
  clearRecords(practiceRecords, owner);
  clearRecords(deckRecords, owner);
  clearRecords(videoRecords, owner);
  clearRecords(planRecords, owner);
  clearRecords(testRecords, owner);
  mcqAttemptStore.removeOwner(owner);
  if (examStore.all().some(mine(owner))) examStore.tab.update((items) => items.filter((item) => !mine(owner)(item)));
  clearCourseProgress(owner);
  if (wishlistStore.read().some((item) => item.owner !== undefined && mine(owner)(item))) {
    wishlistStore.update((items) => items.filter((item) => item.owner === undefined || !mine(owner)(item)));
  }
  const blocked = [noteRecords.store, examStore.tab, wishlistStore].some((store) => store.isBlocked());
  return { removed, blocked };
}
