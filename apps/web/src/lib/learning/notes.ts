import { noteRecords, type NoteRecord } from "./records";

/*
 * Revision-note reading records (Phase 1B.4): pure changes plus the writes the reader makes.
 * A note is complete when every section is read, or when the student marks it complete; marking a
 * section unread, or the note not complete, is always possible.
 */

export interface NoteIdentity {
  readonly id: string;
  readonly version: string;
  readonly subjectKey: string;
  readonly topicId: string;
  readonly title: string;
  readonly href: string;
  readonly sectionIds: readonly string[];
}

function base(note: NoteIdentity, owner: string, now: number): NoteRecord {
  return {
    owner,
    id: note.id,
    version: note.version,
    subjectKey: note.subjectKey,
    topicId: note.topicId,
    title: note.title,
    href: note.href,
    sections: note.sectionIds.length,
    read: [],
    complete: false,
    last: null,
    updatedAt: now,
  };
}

/** Sections read that still exist in this version of the note. */
export function readSections(record: NoteRecord | null, note: Pick<NoteIdentity, "sectionIds">): readonly string[] {
  if (!record) return [];
  const ids = new Set(note.sectionIds);
  return record.read.filter((id) => ids.has(id));
}

export function withSectionRead(record: NoteRecord | null, note: NoteIdentity, owner: string, sectionId: string, read: boolean, now: number): NoteRecord {
  const current = record ?? base(note, owner, now);
  if (!note.sectionIds.includes(sectionId)) return current;
  const set = new Set(readSections(current, note));
  if (read) set.add(sectionId);
  else set.delete(sectionId);
  const list = note.sectionIds.filter((id) => set.has(id));
  const all = list.length === note.sectionIds.length;
  return {
    ...current,
    version: note.version,
    href: note.href,
    sections: note.sectionIds.length,
    read: list,
    // Reading the last section completes the note; unreading any section reopens it.
    complete: read ? current.complete || all : false,
    updatedAt: now,
  };
}

export function withComplete(record: NoteRecord | null, note: NoteIdentity, owner: string, complete: boolean, now: number): NoteRecord {
  const current = record ?? base(note, owner, now);
  return { ...current, version: note.version, href: note.href, sections: note.sectionIds.length, complete, updatedAt: now };
}

export function withLast(record: NoteRecord | null, note: NoteIdentity, owner: string, sectionId: string, now: number): NoteRecord {
  const current = record ?? base(note, owner, now);
  if (current.last === sectionId || !note.sectionIds.includes(sectionId)) return current;
  return { ...current, last: sectionId, href: note.href, updatedAt: now };
}

export const markSection = (owner: string, note: NoteIdentity, sectionId: string, read: boolean) =>
  noteRecords.update(owner, note.id, (current) => withSectionRead(current, note, owner, sectionId, read, Date.now()));

export const setNoteComplete = (owner: string, note: NoteIdentity, complete: boolean) =>
  noteRecords.update(owner, note.id, (current) => withComplete(current, note, owner, complete, Date.now()));

export function setLastSection(owner: string, note: NoteIdentity, sectionId: string) {
  const current = noteRecords.get(owner, note.id);
  if (current?.last === sectionId) return; // nothing to write
  noteRecords.update(owner, note.id, (record) => withLast(record, note, owner, sectionId, Date.now()));
}
