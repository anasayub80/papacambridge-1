"use client";

import { useMaybeLearner } from "@/components/learner/learner-context";
import { contextLabel, resolveSubject, subjectLabel } from "@/data/learner";
import type { LibraryCatalog } from "@/data/library-catalog";
import { whenText, type LibraryEntry, type LibraryType } from "@/lib/library/model";
import { subtopicName, topicOf } from "@/lib/library/sources";
import { BookMarked, CirclePlay, Clapperboard, ClipboardList, FileText, Layers, ListChecks, NotebookText, Package, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { Meter } from "@/components/learner/parts";

export const TYPE_ICONS: Readonly<Record<LibraryType, LucideIcon>> = {
  product: Package,
  course: Clapperboard,
  note: NotebookText,
  mcq: ListChecks,
  topical: BookMarked,
  flashcards: Layers,
  lesson: CirclePlay,
  paper: FileText,
  video: CirclePlay,
  exam: ClipboardList,
};

/** "Yesterday" → "yesterday" inside a sentence; dates ("4 Dec") stay as they are. */
const inline = (text: string) => (/^[A-Z][a-z]/.test(text) ? text[0]!.toLowerCase() + text.slice(1) : text);

/**
 * "Physics 0625", or "Biology 4BI1 · Edexcel · International GCSE" for a subject from another board
 * than the student's (`home`): their own board shows once, in the sidebar (1B.11G).
 */
export function subjectLine(subjectKey: string | null, home?: { readonly board: string | null; readonly qualification: string | null } | null): string | null {
  const subject = subjectKey ? resolveSubject(subjectKey) : null;
  if (!subject) return null;
  const own = home?.board === subject.board && home.qualification === subject.qualification.slug;
  return own ? subjectLabel(subject.subject) : `${subjectLabel(subject.subject)} · ${contextLabel(subject.board, subject.qualification.slug)}`;
}

/**
 * The access tag: green for purchases, accent while Pro includes it, amber when Pro is needed, muted
 * when it can't open. Free and not-yet-decided items that open carry no tag (owner decision Q5).
 */
export function AccessTag({ entry }: { entry: LibraryEntry }) {
  const { status, source, label } = entry.access;
  if (status === "open" && (source === "free" || source === "undecided")) return null;
  const tone =
    status === "unavailable" || status === "expired"
      ? "mlib-tag--off"
      : status === "pro-locked"
        ? "mlib-tag--pro"
        : source === "pro"
          ? "tag--accent"
          : source === "purchase"
            ? "tag--green"
            : "";
  return <span className={`tag mlib-tag ${tone}`}>{label}</span>;
}

/**
 * One saved item or history entry: a row whose title opens the item (the whole row is the link, so
 * there is one Tab stop), with the action named for screen readers ("Resume", "Review results"),
 * the subject and topic it came from, its access, progress or result, and optional practice,
 * Explore Pro and Remove controls above the row link.
 */
export function EntryRow({
  entry,
  catalog,
  now,
  showWhen,
  onRemove,
}: {
  entry: LibraryEntry;
  catalog: LibraryCatalog;
  now: number;
  /** "saved" shows when it was saved, "activity" when it was last opened. */
  showWhen?: "saved" | "activity";
  onRemove?: (entry: LibraryEntry) => void;
}) {
  const Icon = TYPE_ICONS[entry.type];
  const topic = topicOf(catalog, entry.subjectKey, entry.topicId);
  const subtopic = subtopicName(catalog, entry.subjectKey, entry.topicId, entry.subtopicId);
  const home = useMaybeLearner()?.profile ?? null;
  const context = [subjectLine(entry.subjectKey, home), topic?.name, subtopic].filter(Boolean).join(" · ");
  const at = showWhen === "saved" ? entry.savedAt : showWhen === "activity" ? entry.activityAt : null;
  const off = entry.access.status === "unavailable";
  return (
    <li className="mlib-row" data-off={off || undefined} data-saved={onRemove ? (entry.savedId ?? undefined) : undefined}>
      <Icon className="mlib-row__icon" width={20} height={20} strokeWidth={1.8} aria-hidden="true" />
      <div className="mlib-row__body">
        <p className="mlib-row__kind">
          <span>{entry.kindLabel}</span>
          {context ? <span className="mlib-row__ctx"> · {context}</span> : null}
        </p>
        {entry.action ? (
          <Link className="mlib-row__title" href={entry.action.href}>
            {entry.title}
            <span className="sr-only">. {entry.action.label}</span>
          </Link>
        ) : (
          <p className="mlib-row__title mlib-row__title--static">{entry.title}</p>
        )}
        <p className="mlib-row__meta">
          <AccessTag entry={entry} />
          {entry.sample ? <span className="tag tag--amber">Sample</span> : null}
          {entry.progress ? <span>{entry.progress.text}</span> : null}
          {entry.progress?.value !== null && entry.progress?.value !== undefined && !entry.done ? (
            <Meter value={entry.progress.value} label={`${Math.round(entry.progress.value * 100)}%${entry.sample ? " (sample)" : ""}`} />
          ) : null}
          {off ? <span>Its content has been removed or replaced.</span> : null}
        </p>
        {entry.secondary ? (
          <p className="mlib-row__more">
            <Link className="mlib-row__alt" href={entry.secondary.href}>
              {entry.secondary.label}
              <span className="sr-only">: {entry.title}</span>
            </Link>
          </p>
        ) : null}
      </div>
      <div className="mlib-row__end">
        {at ? <span className="mlib-row__when">{showWhen === "saved" ? `Saved ${inline(whenText(at, now))}` : whenText(at, now)}</span> : null}
        {entry.action ? (
          <span className="mlib-row__go" aria-hidden="true">
            {entry.action.label}
          </span>
        ) : null}
      </div>
      {onRemove && entry.savedId ? (
        <button type="button" className="mlib-row__remove" aria-label={`Remove ${entry.title} from saved`} title="Remove from saved" onClick={() => onRemove(entry)}>
          <X width={18} height={18} strokeWidth={2} aria-hidden="true" />
        </button>
      ) : null}
    </li>
  );
}
