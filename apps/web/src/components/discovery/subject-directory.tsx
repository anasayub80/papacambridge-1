"use client";

import type { BoardSlug } from "@/data/boards";
import { SUBJECT_GROUPS, searchExample, type Subject, type SubjectGroupId } from "@/data/curriculum";
import { SHOW_PROTOTYPE_QA_CONTROLS } from "@/lib/prototype-qa";
import { routes } from "@/lib/routes";
import { replaceSearchParams } from "@/lib/url-state";
import { EmptyState, ErrorState, Skeleton, buttonClasses, cn, useRadioGroup } from "@papacambridge/ui";
import { Search, X } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useId, useMemo, useRef, useState, type FormEvent } from "react";
import { ROW_ITEM, ROW_LINK, ROW_LIST, RowArrow } from "./rows";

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
  initialQuery = "",
  initialGroup,
}: SubjectDirectoryProps) {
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
      router.push(routes.subject(board, qualificationSlug, first.slug));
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
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <form role="search" onSubmit={handleSubmit} className="w-full sm:max-w-[440px]">
          <label htmlFor={inputId} className="mb-1.5 block text-[13px] font-medium text-text-secondary">
            Search {qualificationName} subjects
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted"
              strokeWidth={1.8}
              aria-hidden="true"
            />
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
              className="h-11 w-full rounded-[var(--radius-md)] border border-border bg-surface pl-10 pr-11 text-[15px] text-text placeholder:text-muted transition-colors duration-[var(--motion-fast)] hover:border-border-strong focus-visible:border-border-strong [&::-webkit-search-cancel-button]:hidden"
            />
            {query ? (
              <button
                type="button"
                onClick={() => {
                  updateQuery("");
                  inputRef.current?.focus();
                }}
                aria-label="Clear search"
                className="absolute right-1.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-[var(--radius-sm)] text-muted hover:bg-hover hover:text-text cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </form>
        <p aria-live="polite" className="pc-tabular text-[13px] text-muted lg:pb-3">
          {previewState === "ready" ? countLabel : ""}
        </p>
      </div>

      {groups.length > 0 ? (
        <div role="radiogroup" aria-label="Subject group" className="mt-4 flex flex-wrap gap-2">
          {groupIds.map((id) => {
            const selected = id === group;
            const label = id === "all" ? "All" : (groups.find((g) => g.id === id)?.label ?? id);
            return (
              <button
                key={id}
                type="button"
                {...groupRadioProps(id)}
                onClick={() => updateGroup(id)}
                className={cn(
                  "inline-flex h-9 items-center rounded-[var(--radius-pill)] border px-3.5 text-[13px] font-medium cursor-pointer",
                  "transition-[background-color,border-color,color] duration-[var(--motion-fast)] ease-[var(--ease)]",
                  selected
                    ? "border-accent bg-accent-soft text-accent-soft-ink shadow-[inset_0_0_0_1px_var(--accent)]"
                    : "border-border bg-surface text-text-secondary hover:border-border-strong hover:bg-hover hover:text-text",
                )}
              >
                {label}
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="mt-5">
        {previewState === "loading" ? (
          <div role="status" aria-label="Loading subjects">
            <ul className={cn(ROW_LIST, "sm:grid-cols-2 sm:gap-x-8 lg:grid-cols-3")}>
              {Array.from({ length: Math.min(subjects.length, 9) }, (_, index) => (
                <li key={index} className={cn(ROW_ITEM, "flex items-center gap-3 py-4")}>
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
            className="border-t border-border"
          />
        ) : results.length === 0 ? (
          <EmptyState
            className="border-t border-border"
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
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={clearAll}
                  className={buttonClasses({ variant: "outline", size: "sm" })}
                >
                  Show all subjects
                </button>
                {query.trim() ? (
                  <Link href={routes.search(query)} className={buttonClasses({ variant: "ghost", size: "sm" })}>
                    Search all boards
                  </Link>
                ) : null}
              </div>
            }
          />
        ) : (
          <ul className={cn(ROW_LIST, "sm:grid-cols-2 sm:gap-x-8 lg:grid-cols-3")}>
            {results.map((subject) => {
              const meta = subjectMeta(subject);
              return (
                <li key={subject.slug} className={ROW_ITEM}>
                  <Link
                    href={routes.subject(board, qualificationSlug, subject.slug)}
                    className={cn(ROW_LINK, "min-h-[64px] py-3")}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold leading-snug text-text">
                        {subject.name}
                      </span>
                      {meta ? (
                        <span className="pc-tabular mt-0.5 block text-[13px] text-muted">{meta}</span>
                      ) : null}
                    </span>
                    <RowArrow />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {SHOW_PROTOTYPE_QA_CONTROLS ? (
        <p className="mt-4 flex flex-wrap items-center gap-2 text-[12px] text-muted">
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
