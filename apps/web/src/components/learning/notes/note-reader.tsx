"use client";

import { Meter } from "@/components/learner/parts";
import type { NoteSection, RevisionNote } from "@/data/learning/model";
import type { SyllabusSubtopic } from "@/data/syllabus";
import { markSection, readSections, setLastSection, setNoteComplete, type NoteIdentity } from "@/lib/learning/notes";
import { setStudyPrefs, useStudyPrefs } from "@/lib/learning/prefs";
import { noteRecords, useOwnedRecords } from "@/lib/learning/records";
import { toggleSavedLearning, useSavedIds } from "@/lib/learning/saved";
import { useMcqOwner } from "@/lib/mcq/attempt-store";
import { useHydrated } from "@/lib/tab-store";
import { Menu, MenuCheckboxItem } from "@papacambridge/ui/menu";
import { Check, CircleCheck, CirclePlay, CornerDownRight, Ellipsis, Layers, ListChecks, MessagesSquare, Search, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { blocksText } from "../content/blocks";
import { NoteArticle, noteMinutes, sectionAnchor, SUMMARY_ID } from "./note-article";

/*
 * The learner's revision note reader (Phase 1B.4), inside the topic workspace's Notes view.
 * Adds what a student needs while reading: an "On this page" list with read marks, search within the
 * note, a per-section "Read" checkbox and links onward to practice and flashcards for each subtopic.
 * Reading progress, "Resume at …" (offered, never an automatic jump), save, note complete and the
 * auto-read preference sit in `NoteToolbar`, which the topic workspace shows in its one toolbar (1B.11F).
 *
 * Reading records stay in this tab (`pc_note_progress_v1`). With "Mark sections as read as I
 * scroll past them" on (the default, `pc_study_prefs`), a section counts as read once its heading
 * was on screen and the student scrolls past its end; unticking a section is never undone by
 * scrolling. The last section reached is offered as "Resume at …" on the next visit.
 */

const PREFIX = "n-";

export interface NoteReaderLinks {
  /** The topic workspace's Notes view (the record's "continue" link). */
  readonly here: string;
  /** Notes view of the whole topic (when a subtopic is selected). */
  readonly whole: string;
  /** Questions view, optionally for one subtopic slug. */
  readonly questions: (subSlug: string | null) => string;
  /** Flashcards for the topic or one subtopic id; null when the topic has no deck. */
  readonly flashcards: ((subtopicId: string | null) => string) | null;
  /** The topic video at the chapter for a section (Phase 1B.6); null where no chapter covers it. */
  readonly watch?: (sectionId: string) => string | null;
}

export interface NoteReaderProps {
  readonly note: RevisionNote;
  readonly topicNumber: number;
  readonly topicName: string;
  readonly subtopics: readonly SyllabusSubtopic[];
  readonly sub: SyllabusSubtopic | null;
  readonly links: NoteReaderLinks;
  /** Cards per subtopic id, for "n flashcards" links. */
  readonly cardsBySubtopic: Readonly<Record<string, number>>;
  /** The study assistant (1B.7): opens it about one section. Absent where the page has no assistant. */
  readonly onAsk?: (sectionId: string) => void;
}

interface SearchHit {
  readonly id: string;
  readonly title: string;
  readonly count: number;
  readonly before: string;
  readonly match: string;
  readonly after: string;
}

function searchNote(index: readonly { id: string; title: string; text: string }[], query: string): SearchHit[] {
  const needle = query.trim().toLowerCase();
  if (needle.length < 2) return [];
  return index.flatMap((entry) => {
    const haystack = `${entry.title}. ${entry.text}`;
    const lower = haystack.toLowerCase();
    let count = 0;
    for (let at = lower.indexOf(needle); at !== -1; at = lower.indexOf(needle, at + needle.length)) count++;
    if (!count) return [];
    const first = lower.indexOf(needle);
    const start = Math.max(0, first - 48);
    const end = Math.min(haystack.length, first + needle.length + 64);
    return [
      {
        id: entry.id,
        title: entry.title,
        count,
        before: `${start > 0 ? "…" : ""}${haystack.slice(start, first)}`,
        match: haystack.slice(first, first + needle.length),
        after: `${haystack.slice(first + needle.length, end)}${end < haystack.length ? "…" : ""}`,
      },
    ];
  });
}

function reducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
}

/** Scrolls to a section and moves focus to its heading, so keyboard and screen-reader users land there too. */
function jumpTo(id: string) {
  const anchor = sectionAnchor(PREFIX, id);
  const section = document.getElementById(anchor);
  if (!section) return;
  section.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
  document.getElementById(`${anchor}-h`)?.focus({ preventScroll: true });
}

/** The student's reading record for a note, shared by the reader and its toolbar. */
function useNoteState(note: RevisionNote, here: string) {
  const { owner } = useMcqOwner();
  const hydrated = useHydrated();
  const prefs = useStudyPrefs();
  const record = useOwnedRecords(noteRecords, owner).find((item) => item.id === note.id) ?? null;
  const identity: NoteIdentity = useMemo(
    () => ({
      id: note.id,
      version: note.version,
      subjectKey: note.subjectKey,
      topicId: note.topicId,
      title: note.title,
      href: here,
      sectionIds: note.sections.map((section) => section.id),
    }),
    [note, here],
  );
  const read = useMemo(() => new Set(readSections(record, identity)), [record, identity]);
  return { owner, hydrated, prefs, record, identity, read, complete: record?.complete ?? false };
}

export interface NoteToolbarProps {
  readonly note: RevisionNote;
  /** The Notes view (the record's "continue" link). */
  readonly here: string;
  readonly sub: SyllabusSubtopic | null;
  /** For saving the note to My Library. */
  readonly saveContext: { readonly boardCode: string; readonly context: string };
  /** Resume and the note's menu, only where the note itself is on the page (the Notes view). */
  readonly actions: boolean;
  /** More controls for the end of the toolbar, before the note's menu (the study assistant). */
  readonly children?: ReactNode;
}

/**
 * The note's part of the topic toolbar (1B.11F): reading progress, "Resume at …" and a "…" menu with
 * save to My Library, note complete and the auto-read preference. Nothing here is new: these were
 * the reader's own header, which pushed the note below the fold.
 */
export function NoteToolbar({ note, here, sub, saveContext, actions, children }: NoteToolbarProps) {
  const { owner, hydrated, prefs, record, identity, read, complete } = useNoteState(note, here);
  const saved = useSavedIds(owner, "note").has(note.id);
  const readCount = hydrated ? read.size : 0;
  const total = note.sections.length;
  const lastSection = record?.last ? note.sections.find((section) => section.id === record.last) ?? null : null;
  const showResume = actions && hydrated && !sub && !complete && lastSection !== null && lastSection.id !== note.sections[0]?.id;
  const toggleSave = () =>
    toggleSavedLearning({
      owner,
      kind: "note",
      itemId: note.id,
      subjectKey: note.subjectKey,
      topicId: note.topicId,
      title: `${note.title} · Revision note`,
      boardCode: saveContext.boardCode,
      context: saveContext.context,
      category: "Revision note",
      href: here,
    });
  return (
    <>
      <span className="lnr__progress">
        <Meter value={total ? readCount / total : 0} label={`${readCount} of ${total} sections read`} />
        <span>
          {readCount} of {total} sections read<span className="lnr__minutes"> · about {noteMinutes(note.sections)} min</span>
        </span>
        {hydrated && complete ? (
          <span className="tag tag--green">
            <CircleCheck width={14} height={14} strokeWidth={2.2} aria-hidden="true" />
            Complete
          </span>
        ) : null}
      </span>
      {showResume ? (
        <button type="button" className="btn btn--primary btn--sm" onClick={() => jumpTo(lastSection!.id)}>
          <CornerDownRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
          Resume at {lastSection!.title}
        </button>
      ) : null}
      <span className="ltw__bar-end">
        {children}
        {actions ? (
          <Menu
            trigger={
              <button type="button" className="btn btn--neutral btn--sm lnr__more" aria-label="Note options">
                <Ellipsis width={18} height={18} strokeWidth={2} aria-hidden="true" />
              </button>
            }
          >
            <MenuCheckboxItem checked={hydrated && saved} onCheckedChange={toggleSave}>
              Saved in My Library
            </MenuCheckboxItem>
            <MenuCheckboxItem checked={hydrated && complete} onCheckedChange={(next) => setNoteComplete(owner, identity, next)}>
              Note complete
            </MenuCheckboxItem>
            <MenuCheckboxItem checked={prefs.autoRead} onCheckedChange={(next) => setStudyPrefs({ autoRead: next })}>
              Mark sections as read as I scroll past them
            </MenuCheckboxItem>
          </Menu>
        ) : null}
      </span>
    </>
  );
}

export function NoteReader({ note, topicNumber, topicName, subtopics, sub, links, cardsBySubtopic, onAsk }: NoteReaderProps) {
  const { owner, hydrated, prefs, identity, read } = useNoteState(note, links.here);
  const watchHref = (sectionId: string) => links.watch?.(sectionId) ?? null;
  const [query, setQuery] = useState("");
  const articleRef = useRef<HTMLDivElement>(null);
  const sections: readonly NoteSection[] = sub ? note.sections.filter((section) => section.subtopicId === sub.id) : note.sections;
  const subById = useMemo(() => new Map(subtopics.map((entry) => [entry.id, entry] as const)), [subtopics]);
  const index = useMemo(() => note.sections.map((section) => ({ id: section.id, title: section.title, text: blocksText(section.blocks) })), [note]);
  const hits = useMemo(() => searchNote(index, query), [index, query]);
  const router = useRouter();

  // Reading position and "read when scrolled past" (see the module comment).
  const latest = useRef({ owner, identity, autoRead: prefs.autoRead, read });
  useLayoutEffect(() => {
    latest.current = { owner, identity, autoRead: prefs.autoRead, read };
  });
  const manualUnread = useRef(new Set<string>());
  useEffect(() => {
    const root = articleRef.current;
    if (!root) return;
    const seen = new Set<string>();
    let frame = 0;
    const check = () => {
      frame = 0;
      const now = latest.current;
      const height = window.innerHeight;
      // The top bar covers the first ~64px; a section's end counts as passed above it.
      const top = parseFloat(getComputedStyle(root).getPropertyValue("--ls-bar")) || 64;
      let current: string | null = null;
      root.querySelectorAll<HTMLElement>("[data-note-edge]").forEach((el) => {
        const id = el.dataset.noteEdge ?? "";
        const rect = el.getBoundingClientRect();
        if (el.dataset.edge === "start") {
          if (rect.top >= 0 && rect.top <= height) seen.add(id);
          if (rect.top < height * 0.4) current = id;
        } else if (rect.bottom < top && seen.has(id) && now.autoRead && !now.read.has(id) && !manualUnread.current.has(id)) {
          markSection(now.owner, now.identity, id, true);
        }
      });
      if (current) setLastSection(now.owner, now.identity, current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    check();
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    return () => {
      window.removeEventListener("scroll", onScroll, { capture: true });
      if (frame) cancelAnimationFrame(frame);
    };
  }, [sub?.id]);

  const toggleRead = (id: string, next: boolean) => {
    if (next) manualUnread.current.delete(id);
    else manualUnread.current.add(id);
    markSection(owner, identity, id, next);
  };

  const toc = (
    <nav className="lnr__toc" aria-label={`${note.title}: sections`}>
      <ol>
        {note.sections.map((section, i) => {
          const isRead = hydrated && read.has(section.id);
          const shown = !sub || section.subtopicId === sub.id;
          return (
            <li key={section.id} data-read={isRead ? "" : undefined}>
              {shown ? (
                <a href={`#${sectionAnchor(PREFIX, section.id)}`} onClick={(event) => (event.preventDefault(), jumpTo(section.id))}>
                  <span className="lnr__toc-n pc-tabular" aria-hidden="true">
                    {topicNumber}.{i + 1}
                  </span>
                  <span className="lnr__toc-t">{section.title}</span>
                  {isRead ? (
                    <>
                      <Check className="lnr__toc-ok" width={14} height={14} strokeWidth={2.4} aria-hidden="true" />
                      <span className="sr-only"> (read)</span>
                    </>
                  ) : null}
                </a>
              ) : (
                <Link href={`${links.whole}#${sectionAnchor(PREFIX, section.id)}`}>
                  <span className="lnr__toc-n pc-tabular" aria-hidden="true">
                    {topicNumber}.{i + 1}
                  </span>
                  <span className="lnr__toc-t">{section.title}</span>
                  {isRead ? (
                    <>
                      <Check className="lnr__toc-ok" width={14} height={14} strokeWidth={2.4} aria-hidden="true" />
                      <span className="sr-only"> (read)</span>
                    </>
                  ) : null}
                </Link>
              )}
            </li>
          );
        })}
        {!sub ? (
          <li>
            <a href={`#${sectionAnchor(PREFIX, SUMMARY_ID)}`} onClick={(event) => (event.preventDefault(), jumpTo(SUMMARY_ID))}>
              <span className="lnr__toc-n" aria-hidden="true" />
              <span className="lnr__toc-t">Key points</span>
            </a>
          </li>
        ) : null}
      </ol>
    </nav>
  );

  const search = (
    <div className="lnr__search" role="search" aria-label="Search this note">
      <label className="lnr__search-box">
        <Search width={16} height={16} strokeWidth={2} aria-hidden="true" />
        <span className="sr-only">Search this note</span>
        <input
          type="search"
          value={query}
          placeholder="Search this note"
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") setQuery("");
          }}
        />
        {query ? (
          <button type="button" className="lnr__search-clear" aria-label="Clear search" onClick={() => setQuery("")}>
            <X width={14} height={14} strokeWidth={2.2} aria-hidden="true" />
          </button>
        ) : null}
      </label>
      <p className="sr-only" aria-live="polite">
        {query.trim().length >= 2 ? `${hits.length} ${hits.length === 1 ? "section matches" : "sections match"}` : ""}
      </p>
      {query.trim().length >= 2 ? (
        hits.length ? (
          <ul className="lnr__hits">
            {hits.map((hit) => (
              <li key={hit.id}>
                <button
                  type="button"
                  className="lnr__hit"
                  onClick={() => {
                    if (sub && note.sections.find((s) => s.id === hit.id)?.subtopicId !== sub.id) {
                      router.push(`${links.whole}#${sectionAnchor(PREFIX, hit.id)}`);
                    } else jumpTo(hit.id);
                  }}
                >
                  <span className="lnr__hit-t">
                    {hit.title} <span className="lnr__hit-n">· {hit.count} {hit.count === 1 ? "match" : "matches"}</span>
                  </span>
                  <span className="lnr__hit-s">
                    {hit.before}
                    <mark>{hit.match}</mark>
                    {hit.after}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="lnr__nohit">No matches in this note.</p>
        )
      ) : null}
    </div>
  );

  return (
    <div className="lnr" data-sub={sub ? "" : undefined}>
      {sub ? (
        <p className="lnr__scope" role="status">
          Showing the {sub.name} section{sections.length === 1 ? "" : "s"} of this note.{" "}
          <Link href={links.whole}>Read the whole note</Link>
        </p>
      ) : null}

      <div className="lnr__grid">
        <aside className="lnr__aside" aria-label="Note tools">
          {/* Collapsed above the note on narrow layouts; a sticky list beside it on wide ones. */}
          {/* Narrow layouts: one collapsed row holding the list and search (1B.11F). */}
          <details className="lnr__toc-box">
            <summary>On this page</summary>
            {toc}
            <div className="lnr__toc-search">{search}</div>
          </details>
          <div className="lnr__toc-wide">
            <p className="lnr__toc-wide-h">On this page</p>
            {toc}
          </div>
          <div className="lnr__search-wide">{search}</div>
        </aside>

        <div className="lnr__article" ref={articleRef}>
          {sections.length ? (
            <NoteArticle
              note={note}
              number={topicNumber}
              sections={sections}
              prefix={PREFIX}
              whole={!sub}
              sectionMarker={(section, edge) => <span className="lnr__edge" data-note-edge={section.id} data-edge={edge} aria-hidden="true" />}
              sectionEnd={(section) => {
                const subtopic = subById.get(section.subtopicId) ?? null;
                const cards = cardsBySubtopic[section.subtopicId] ?? 0;
                const isRead = hydrated && read.has(section.id);
                return (
                  <div className="lnr__end">
                    <label className="lnr__read" data-read={isRead ? "" : undefined}>
                      <input type="checkbox" checked={isRead} onChange={(event) => toggleRead(section.id, event.target.checked)} />
                      <span>
                        Read<span className="sr-only">: {section.title}</span>
                      </span>
                    </label>
                    {subtopic ? (
                      <Link className="lnr__go" href={links.questions(subtopic.slug)}>
                        <ListChecks width={16} height={16} strokeWidth={2} aria-hidden="true" />
                        Practise {subtopic.name.toLowerCase()}
                      </Link>
                    ) : null}
                    {cards && links.flashcards ? (
                      <Link className="lnr__go" href={links.flashcards(section.subtopicId)}>
                        <Layers width={16} height={16} strokeWidth={2} aria-hidden="true" />
                        {cards} flashcard{cards === 1 ? "" : "s"}
                      </Link>
                    ) : null}
                    {watchHref(section.id) ? (
                      <Link className="lnr__go" href={watchHref(section.id)!}>
                        <CirclePlay width={16} height={16} strokeWidth={2} aria-hidden="true" />
                        Watch this part<span className="sr-only">: {section.title}</span>
                      </Link>
                    ) : null}
                    {onAsk ? (
                      <button type="button" className="lnr__go" onClick={() => onAsk(section.id)}>
                        <MessagesSquare width={16} height={16} strokeWidth={2} aria-hidden="true" />
                        Ask about this section<span className="sr-only">: {section.title}</span>
                      </button>
                    ) : null}
                  </div>
                );
              }}
            />
          ) : (
            <p className="lnr__scope">
              This note has no section on {sub?.name ?? topicName} yet. <Link href={links.whole}>Read the whole note</Link>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
