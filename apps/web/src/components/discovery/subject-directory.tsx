"use client";

import type { BoardSlug } from "@/data/boards";
import { SUBJECT_GROUPS, searchExample, type Subject, type SubjectGroupId } from "@/data/curriculum";
import { routes } from "@/lib/routes";
import { replaceSearchParams } from "@/lib/url-state";
import { EmptyState, ErrorState, Skeleton, useRadioGroup } from "@papacambridge/ui";
import { ChevronRight, Search, X } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useId, useMemo, useRef, useState, type FormEvent } from "react";

/** Group chips only help once a list is longer than a phone screen. */
const MIN_SUBJECTS_FOR_GROUPS = 9;
type GroupFilter = SubjectGroupId | "all";

export interface SubjectDirectoryProps {
  board: BoardSlug;
  qualificationSlug: string;
  qualificationName: string;
  /** Board term for subject codes; absent when the board shows none. */
  codeTerm?: string;
  subjects: readonly Subject[];
  /**
   * Where each subject opens, by subject slug, when the student already chose what to study
   * (past papers from the header): the subject's page otherwise.
   */
  subjectHrefs?: Readonly<Record<string, string>>;
  initialQuery?: string;
  initialGroup?: string;
}

function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// Common short forms students type.
const TOKEN_ALIASES: Record<string, string> = { maths: "math", ict: "information" };

/** 0 = no match; higher ranks first. Codes match by prefix, names by every word. */
export function scoreSubject(subject: Subject, query: string): number {
  const normQuery = normalize(query);
  if (!normQuery) return 1;
  const compact = normQuery.replace(/ /g, "");
  const codes = [subject.code, ...(subject.aliasCodes ?? [])]
    .filter((code): code is string => Boolean(code))
    .map((code) => code.toLowerCase());
  if (codes.includes(compact)) return 100;
  if (compact.length >= 2 && codes.some((code) => code.startsWith(compact))) return 80;

  const name = normalize(subject.name);
  const haystack = `${name} ${normalize(subject.tiers ?? "")}`;
  const tokens = normQuery.split(" ").map((token) => TOKEN_ALIASES[token] ?? token);
  if (!tokens.every((token) => haystack.includes(token))) return 0;
  if (name === normQuery) return 60;
  if (name.startsWith(normQuery)) return 50;
  return 40;
}

function subjectMeta(subject: Subject): string {
  const codes = [subject.code, ...(subject.aliasCodes ?? [])].filter(Boolean).join(" / ");
  return [codes, subject.tiers].filter(Boolean).join(" · ");
}

function isGroupFilter(value: string | undefined | null, groups: readonly GroupFilter[]): value is GroupFilter {
  return typeof value === "string" && (groups as readonly string[]).includes(value);
}

export function SubjectDirectory({
  board,
  qualificationSlug,
  qualificationName,
  codeTerm,
  subjects,
  subjectHrefs,
  initialQuery = "",
  initialGroup,
}: SubjectDirectoryProps) {
  const subjectHref = (subject: Subject) =>
    subjectHrefs?.[subject.slug] ?? routes.subject(board, qualificationSlug, subject.slug);
  const router = useRouter();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const groups = useMemo(() => {
    const present = SUBJECT_GROUPS.filter((group) => subjects.some((s) => s.group === group.id));
    return subjects.length >= MIN_SUBJECTS_FOR_GROUPS && present.length > 1 ? present : [];
  }, [subjects]);
  const groupIds = useMemo<GroupFilter[]>(() => ["all", ...groups.map((g) => g.id)], [groups]);

  const [query, setQuery] = useState(initialQuery);
  const [group, setGroup] = useState<GroupFilter>(
    isGroupFilter(initialGroup, groupIds) ? initialGroup : "all",
  );
  const [previewState, setPreviewState] = useState<"ready" | "loading" | "error">("ready");

  const results = useMemo(() => {
    return subjects
      .map((subject, index) => ({ subject, index, score: scoreSubject(subject, query) }))
      .filter(({ subject, score }) => score > 0 && (group === "all" || subject.group === group))
      .sort((a, b) => b.score - a.score || a.index - b.index)
      .map(({ subject }) => subject);
  }, [subjects, query, group]);

  const updateQuery = (next: string) => {
    setQuery(next);
    replaceSearchParams({ q: next.trim() || null });
  };
  const updateGroup = (next: GroupFilter) => {
    setGroup(next);
    replaceSearchParams({ group: next === "all" ? null : next }, 0);
  };
  const groupRadioProps = useRadioGroup({ values: groupIds, value: group, onChange: updateGroup });

  const clearAll = () => {
    updateQuery("");
    updateGroup("all");
    inputRef.current?.focus();
  };

  // Enter opens the best match: typing a code and pressing Enter goes straight to the subject.
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const first = results[0];
    if (query.trim() && first) {
      router.push(subjectHref(first));
    }
  };

  const filtered = results.length !== subjects.length;
  const countLabel = filtered
    ? `${results.length} of ${subjects.length} subjects`
    : `${subjects.length} subjects`;
  // Short enough to fit a 320px phone; the visible label and intro say what the field does.
  const example = searchExample(subjects);
  const placeholder = codeTerm ? `Name or code, e.g. ${example}` : `e.g. ${example}`;

  return (
    <section aria-label={`${qualificationName} subjects`}>
      <div className="dir__bar">
        <form role="search" onSubmit={handleSubmit} className="pg__search-form">
          <label htmlFor={inputId} className="pg__label">
            Search {qualificationName} subjects
          </label>
          <div className="field">
            <Search width={20} height={20} strokeWidth={2} aria-hidden="true" />
            <input
              ref={inputRef}
              id={inputId}
              type="search"
              value={query}
              onChange={(event) => updateQuery(event.target.value)}
              placeholder={placeholder}
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="search"
            />
            {query ? (
              <button
                type="button"
                className="gx__clear"
                onClick={() => {
                  updateQuery("");
                  inputRef.current?.focus();
                }}
                aria-label="Clear search"
              >
                <X width={18} height={18} strokeWidth={2} aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </form>
        <p aria-live="polite" className="dir__count pc-tabular">
          {previewState === "ready" ? countLabel : ""}
        </p>
      </div>

      {groups.length > 0 ? (
        <div role="radiogroup" aria-label="Subject group" className="dir__groups">
          {groupIds.map((id) => {
            const label = id === "all" ? "All" : (groups.find((g) => g.id === id)?.label ?? id);
            return (
              <button
                key={id}
                type="button"
                {...groupRadioProps(id)}
                onClick={() => updateGroup(id)}
                className="pill-link"
              >
                {label}
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="dir__results">
        {previewState === "loading" ? (
          <div role="status" aria-label="Loading subjects">
            <ul className="cards cards--3">
              {Array.from({ length: Math.min(subjects.length, 9) }, (_, index) => (
                <li key={index} className="card-link card-link--compact card-link--ghost">
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="h-3 w-1/3" />
                  </div>
                  <Skeleton className="h-4 w-4" />
                </li>
              ))}
            </ul>
          </div>
        ) : previewState === "error" ? (
          <ErrorState
            title="Subjects couldn't load"
            description="Check your connection and try again. Your search is kept."
            onRetry={() => setPreviewState("ready")}
          />
        ) : results.length === 0 ? (
          <EmptyState
            title={
              query.trim()
                ? `No ${qualificationName} subjects match “${query.trim()}”`
                : "No subjects in this group"
            }
            description={
              codeTerm
                ? `Check the spelling or the ${codeTerm.toLowerCase()}, or search every board.`
                : "Check the spelling, or search every board."
            }
            action={
              <>
                <button type="button" onClick={clearAll} className="btn btn--outline btn--sm">
                  Show all subjects
                </button>
                {query.trim() ? (
                  <Link href={routes.search(query)} className="btn btn--neutral btn--sm">
                    Search all boards
                  </Link>
                ) : null}
              </>
            }
          />
        ) : (
          <ul className="cards cards--3">
            {results.map((subject) => {
              const meta = subjectMeta(subject);
              return (
                <li key={subject.slug}>
                  <Link
                    href={subjectHref(subject)}
                    className="card-link card-link--compact"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="card-link__title block">{subject.name}</span>
                      {meta ? <span className="card-link__sub pc-tabular">{meta}</span> : null}
                    </span>
                    <ChevronRight className="card-link__go shrink-0" width={20} height={20} strokeWidth={2} aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {process.env.PC_FIXTURES === "1" ? (
        <p className="dir__qa">
          <span>Preview states:</span>
          <button
            type="button"
            onClick={() => {
              setPreviewState("loading");
              window.setTimeout(() => setPreviewState("ready"), 900);
            }}
            className="underline underline-offset-2 hover:text-text cursor-pointer"
          >
            Loading
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => setPreviewState((s) => (s === "error" ? "ready" : "error"))}
            className="underline underline-offset-2 hover:text-text cursor-pointer"
          >
            {previewState === "error" ? "Restore" : "Error"}
          </button>
        </p>
      ) : null}
    </section>
  );
}

/** Reads the search and group from the URL once, so refresh and back keep them. */
export function SubjectDirectoryFromUrl(props: Omit<SubjectDirectoryProps, "initialQuery" | "initialGroup">) {
  const params = useSearchParams();
  return (
    <SubjectDirectory
      {...props}
      initialQuery={params.get("q") ?? ""}
      initialGroup={params.get("group") ?? undefined}
    />
  );
}
