"use client";

import type { BoardSlug } from "@/data/boards";
import { getSubjects, SUBJECT_GROUPS } from "@/data/curriculum";
import { subjectKey, type SubjectKey } from "@/data/learner";
import { Check, Search } from "lucide-react";
import { useId, useMemo, useState } from "react";

/**
 * Searchable checklist of a qualification's subjects (from the existing curriculum fixtures; no
 * second taxonomy). Native checkboxes, grouped like the public subject directory.
 */
export function SubjectPicker({
  board,
  qualification,
  selected,
  onToggle,
  label,
}: {
  board: BoardSlug;
  qualification: string;
  selected: ReadonlySet<SubjectKey>;
  onToggle: (key: SubjectKey, checked: boolean) => void;
  label: string;
}) {
  const id = useId();
  const [query, setQuery] = useState("");
  const subjects = getSubjects(board, qualification);
  const q = query.trim().toLowerCase();
  const groups = useMemo(() => {
    const match = subjects.filter(
      (s) =>
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.code?.toLowerCase().includes(q) ||
        s.aliasCodes?.some((alias) => alias.toLowerCase().includes(q)),
    );
    return SUBJECT_GROUPS.map((group) => ({ ...group, items: match.filter((s) => s.group === group.id) })).filter((g) => g.items.length);
  }, [subjects, q]);
  const shown = groups.reduce((n, g) => n + g.items.length, 0);

  return (
    <div className="lpick">
      <label className="lpick__search field" htmlFor={`${id}-q`}>
        <Search width={18} height={18} strokeWidth={2} aria-hidden="true" />
        <span className="sr-only">Search subjects</span>
        <input
          id={`${id}-q`}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by name or code"
          autoComplete="off"
          spellCheck={false}
        />
      </label>
      <p className="sr-only" role="status" aria-live="polite">
        {q ? `${shown} subjects match` : ""}
      </p>
      <fieldset className="lpick__set">
        <legend className="sr-only">{label}</legend>
        {groups.length ? (
          groups.map((group) => (
            <div className="lpick__group" key={group.id}>
              <p className="lpick__glabel" aria-hidden="true">
                {group.label}
              </p>
              <ul className="lpick__list">
                {group.items.map((subject) => {
                  const key = subjectKey(board, qualification, subject.slug);
                  const checked = selected.has(key);
                  return (
                    <li key={key}>
                      <label className="lpick__item" data-checked={checked ? "" : undefined}>
                        <input type="checkbox" className="lpick__box" checked={checked} onChange={(event) => onToggle(key, event.target.checked)} />
                        <span className="lpick__check" aria-hidden="true">
                          <Check width={14} height={14} strokeWidth={3} />
                        </span>
                        <span className="lpick__name">{subject.name}</span>
                        {subject.code ? <span className="lpick__code">{subject.code}</span> : null}
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))
        ) : (
          <p className="lpick__none">No subject matches &ldquo;{query.trim()}&rdquo;. Try a code such as 0580.</p>
        )}
      </fieldset>
    </div>
  );
}
