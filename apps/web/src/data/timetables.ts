import type { BoardSlug } from "./boards";
import { getQualifications, getSubjects, type Qualification, type Subject } from "./curriculum";
import { getPastPapers, seriesLabel, type PastPaper, type SeriesGroup } from "./past-papers";

/**
 * Synthetic exam timetables for the Phase 1A.4 prototype. Each board's sample timetable covers the
 * latest summer series in the sample papers (2026, already past), so nothing here can be taken for
 * an upcoming exam date. Dates and morning/afternoon sessions are generated, never copied from a
 * board, and every page that shows them says so. Durations are not part of the sample data.
 */

export type ExamTime = "Morning" | "Afternoon";

export interface TimetableEntry {
  readonly id: string;
  /** ISO date, e.g. "2026-05-12". */
  readonly date: string;
  readonly time: ExamTime;
  readonly qualification: Qualification;
  readonly subject: Subject;
  /** "Paper 2" or "Unit 1". */
  readonly paperLabel: string;
  readonly paper: string;
  readonly tier?: string;
  /** Variant numbers sat in each zone (CAIE only): zone id → variant. */
  readonly zoneVariants?: Readonly<Record<string, number>>;
}

export interface Timetable {
  readonly board: BoardSlug;
  readonly seriesLabel: string;
  readonly entries: readonly TimetableEntry[];
  /** Zones, where the board times its exams by zone (CAIE in the sample). */
  readonly zones: readonly { readonly id: string; readonly label: string }[];
}

/** Sample window for each board's summer series: first and last exam day. */
const WINDOWS: Readonly<Record<BoardSlug, readonly [string, string]>> = {
  caie: ["2026-04-27", "2026-06-12"],
  edexcel: ["2026-05-11", "2026-06-19"],
  aqa: ["2026-05-11", "2026-06-19"],
  ocr: ["2026-05-11", "2026-06-19"],
  ib: ["2026-04-27", "2026-05-22"],
  wjec: ["2026-05-11", "2026-06-19"],
  ccea: ["2026-05-11", "2026-06-19"],
  sqa: ["2026-04-23", "2026-05-29"],
};

/** The legacy site listed CAIE timetables by zone; how zones map to variants is a sample here. */
const CAIE_ZONES = [
  { id: "uk", label: "UK" },
  { id: "1", label: "Zone 1" },
  { id: "2", label: "Zone 2" },
  { id: "3", label: "Zone 3" },
  { id: "4", label: "Zone 4" },
  { id: "5", label: "Zone 5" },
  { id: "6", label: "Zone 6" },
] as const;

function hash(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function weekdays(from: string, to: string): string[] {
  const days: string[] = [];
  const end = new Date(`${to}T00:00:00Z`).getTime();
  for (let t = new Date(`${from}T00:00:00Z`).getTime(); t <= end; t += 86_400_000) {
    const day = new Date(t);
    const dow = day.getUTCDay();
    if (dow !== 0 && dow !== 6) days.push(day.toISOString().slice(0, 10));
  }
  return days;
}

/** The latest summer series (April–June) in a subject's sample papers. */
function summerGroup(groups: readonly SeriesGroup[]): SeriesGroup | undefined {
  return groups.find((group) => group.session.month >= 4 && group.session.month <= 6) ?? groups[0];
}

const CACHE = new Map<BoardSlug, Timetable | null>();

export function getTimetable(board: BoardSlug): Timetable | null {
  if (CACHE.has(board)) return CACHE.get(board) ?? null;
  const days = weekdays(...WINDOWS[board]);
  const entries: TimetableEntry[] = [];
  let label: string | null = null;

  for (const qualification of getQualifications(board)) {
    for (const subject of getSubjects(board, qualification.slug)) {
      const collection = getPastPapers(subject);
      const group = collection ? summerGroup(collection.groups) : undefined;
      if (!collection || !group) continue;
      label ??= seriesLabel(group);
      // One sitting per paper and tier; variants of the same paper are sat by different zones.
      const sittings = new Map<string, PastPaper[]>();
      for (const paper of group.papers) {
        const key = `${paper.paper}|${paper.tier ?? ""}`;
        sittings.set(key, [...(sittings.get(key) ?? []), paper]);
      }
      for (const [key, papers] of sittings) {
        const first = papers[0]!;
        const seed = hash(`${board}/${subject.slug}/${key}`);
        const variants = papers.flatMap((p) => (p.variant ? [p.variant] : []));
        const zoneVariants =
          board === "caie" && variants.length > 0
            ? Object.fromEntries(CAIE_ZONES.map((zone, i) => [zone.id, variants[(i + seed) % variants.length]!]))
            : undefined;
        entries.push({
          id: `${subject.slug}-${key.replace("|", "-").toLowerCase()}`.replace(/-$/, ""),
          date: days[seed % days.length]!,
          time: (seed >>> 5) % 2 === 0 ? "Morning" : "Afternoon",
          qualification,
          subject,
          paperLabel: `${collection.componentTerm} ${first.paper}`,
          paper: first.paper,
          ...(first.tier ? { tier: first.tier } : {}),
          ...(zoneVariants ? { zoneVariants } : {}),
        });
      }
    }
  }

  entries.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      (a.time === b.time ? 0 : a.time === "Morning" ? -1 : 1) ||
      a.subject.name.localeCompare(b.subject.name),
  );
  const timetable =
    entries.length > 0 && label
      ? { board, seriesLabel: label, entries, zones: board === "caie" ? [...CAIE_ZONES] : [] }
      : null;
  CACHE.set(board, timetable);
  return timetable;
}

/** "Tuesday 12 May 2026" (fixed locale and UTC, so server and browser agree). */
export function formatExamDate(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${iso}T00:00:00Z`));
}
