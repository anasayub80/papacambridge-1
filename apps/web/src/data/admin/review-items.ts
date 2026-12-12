import type { ContentState } from "./lifecycle";

/*
 * SYNTHETIC FIXTURE (admin prototype, Phase 1C.1). Sample content versions for the review queue and
 * the dashboard: invented titles under two sample subjects, sample editors, sample timestamps. They
 * are not PapaCambridge content, not a real review history and not a count of anything. Every
 * screen that shows them carries a "Sample data" label. Never imported by public or learner code.
 */

export type ContentKind = "written" | "mcq" | "note" | "deck" | "video" | "paper" | "mock";

export const CONTENT_KINDS: Readonly<Record<ContentKind, { readonly label: string; readonly prefix: string }>> = {
  written: { label: "Written question", prefix: "Q" },
  mcq: { label: "MCQ", prefix: "M" },
  note: { label: "Revision note", prefix: "N" },
  deck: { label: "Flashcard deck", prefix: "F" },
  video: { label: "Video", prefix: "V" },
  paper: { label: "Past paper", prefix: "P" },
  mock: { label: "Mock", prefix: "X" },
};

export const KIND_ORDER: readonly ContentKind[] = ["written", "mcq", "note", "deck", "video", "paper", "mock"];

export const isQuestion = (kind: ContentKind): boolean => kind === "written" || kind === "mcq";

export interface AdminReviewItem {
  /** Stable sample id, e.g. "Q-PHY-1040". */
  readonly id: string;
  readonly title: string;
  readonly kind: ContentKind;
  readonly subject: string;
  readonly topic: string;
  readonly state: ContentState;
  /** Sample time, "YYYY-MM-DDTHH:MM" (no time zone: a sample, formatted without a clock). */
  readonly updated: string;
  readonly editor: string;
  /** Questions only: whether a second person has verified the key or mark scheme. */
  readonly keyVerified: boolean | null;
  /** The sample rights record for this item's source. */
  readonly rights: "cleared" | "not-cleared";
  /** Past papers only: session, component and variant all set. */
  readonly metadataComplete: boolean | null;
  /** Videos only: chapters linked to questions, topics or note sections. */
  readonly chaptersMapped: boolean | null;
  readonly version: number;
}

export const SAMPLE_SUBJECTS = ["Physics 0625", "Biology 0610"] as const;

const TOPICS: readonly (readonly string[])[] = [
  ["Motion", "Forces", "Energy", "Waves", "Electricity"],
  ["Cells", "Enzymes", "Transport in plants", "Respiration", "Inheritance"],
];

const STEMS: readonly (readonly string[])[] = [
  ["Speed–time graph, part (b)", "Resultant force on a trolley", "Efficiency of a pulley", "Wave speed from a diagram", "Series circuit currents"],
  ["Cell structure comparison", "Enzyme activity and temperature", "Xylem and transpiration", "Aerobic and anaerobic respiration", "Monohybrid cross ratios"],
];

const KIND_CYCLE: readonly ContentKind[] = ["written", "mcq", "note", "deck", "video", "paper", "mock"];

const STATE_CYCLE: readonly ContentState[] = [
  "in-review",
  "in-review",
  "changes-requested",
  "in-review",
  "approved",
  "in-review",
  "draft",
  "published",
  "in-review",
  "changes-requested",
  "approved",
  "in-review",
];

const pad = (n: number) => String(n).padStart(2, "0");

function titleFor(kind: ContentKind, subject: number, topic: string, stem: string, i: number): string {
  const code = subject ? "0610" : "0625";
  switch (kind) {
    case "note":
      return `${topic} notes`;
    case "deck":
      return `${topic} key terms`;
    case "video":
      return `Solution: ${stem}`;
    case "paper":
      return `${code} sample paper ${1 + (i % 4)}, variant ${1 + (i % 3)}`;
    case "mock":
      return `${SAMPLE_SUBJECTS[subject]} sample mock ${1 + (i % 3)}`;
    default:
      return stem;
  }
}

function build(): AdminReviewItem[] {
  return Array.from({ length: 41 }, (_, i) => {
    const s = i % 2;
    const kind = KIND_CYCLE[(i * 3) % KIND_CYCLE.length]!;
    const j = (i * 7) % 5;
    const topic = TOPICS[s]![j]!;
    const stem = STEMS[s]![j]!;
    // Two items show the end states the queue can reach.
    const state: ContentState = i === 20 ? "archived" : i === 33 ? "superseded" : STATE_CYCLE[i % STATE_CYCLE.length]!;
    const day = 12 - (i % 9);
    const hour = 8 + ((i * 5) % 10);
    const minute = (i * 13) % 60;
    return {
      id: `${CONTENT_KINDS[kind].prefix}-${s ? "BIO" : "PHY"}-${1040 + i * 7}`,
      title: titleFor(kind, s, topic, stem, i),
      kind,
      subject: SAMPLE_SUBJECTS[s]!,
      topic,
      state,
      updated: `2026-12-${pad(day)}T${pad(hour)}:${pad(minute)}`,
      editor: `Sample editor ${"ABC"[i % 3]}`,
      keyVerified: isQuestion(kind) ? i % 4 !== 1 : null,
      rights: i % 11 === 3 ? "not-cleared" : "cleared",
      metadataComplete: kind === "paper" ? i % 3 !== 0 : null,
      chaptersMapped: kind === "video" ? i % 2 === 0 : null,
      version: 1 + (i % 4),
    };
  });
}

/** The sample review items. A fresh copy each call, so a prototype change never leaks between screens. */
export function sampleReviewItems(): AdminReviewItem[] {
  return build();
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "12 Dec, 09:30" from a sample time, with no clock or time zone involved (same on server and client). */
export function formatSampleTime(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return value;
  return `${Number(match[3])} ${MONTHS[Number(match[2]) - 1]}, ${match[4]}:${match[5]}`;
}
