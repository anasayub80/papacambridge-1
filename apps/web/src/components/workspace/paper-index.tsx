"use client";

import { getBoardBySlug, type BoardSlug } from "@/data/boards";
import {
  DOC_KINDS,
  findPastPaperItem,
  paperHeading,
  pluralDocLabel,
  seriesDocWiderScope,
  seriesLabel,
  type BoardPaperRules,
  type DocKind,
  type PastPaper,
  type PastPaperCollection,
  type PastPaperItem,
  type SeriesGroup,
} from "@/data/past-papers";
import { routes } from "@/lib/routes";
import { Select } from "@papacambridge/ui/select";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, type MouseEvent } from "react";

export interface IndexEntry {
  readonly itemSlug: string;
  readonly kind: DocKind;
  readonly label: string;
  readonly detail: string | null;
}

export interface IndexSection {
  readonly kind: DocKind;
  readonly title: string;
  readonly badge: string;
  readonly entries: readonly IndexEntry[];
}

/** Two-letter type marker: the board's short label when it is one ("QP", "MS", "MI"), else initials. */
export function docBadge(rules: BoardPaperRules, kind: DocKind): string {
  const { label, short } = rules.docs[kind];
  if (short.length <= 3) return short.toUpperCase();
  const words = label.split(/\s+/);
  return (words.length > 1 ? words.map((word) => word[0]).join("") : label.slice(0, 2)).slice(0, 2).toUpperCase();
}

/**
 * Every available document of one series, grouped by type in reading order. A type with nothing
 * available is left out entirely, so the index only ever offers what this board, subject and
 * series actually have (no inserts for most papers, reports per paper or per series, and so on).
 */
export function seriesIndex(collection: PastPaperCollection, group: SeriesGroup, qualificationName: string): IndexSection[] {
  // Tiered boards reuse paper numbers ("Paper 1" Foundation and Higher): add the tier only then.
  const headings = new Map<string, number>();
  for (const paper of group.papers) {
    const heading = paperHeading(collection, paper);
    headings.set(heading, (headings.get(heading) ?? 0) + 1);
  }
  const describe = (paper: PastPaper) => {
    const heading = paperHeading(collection, paper);
    const withTier = (headings.get(heading) ?? 0) > 1 && Boolean(paper.tier);
    return {
      label: withTier ? `${heading} · ${paper.tier}` : heading,
      detail: [withTier ? null : paper.tier, paper.title].filter(Boolean).join(" · ") || null,
    };
  };

  return DOC_KINDS.map((kind) => {
    const entries: IndexEntry[] = [];
    for (const paper of group.papers) {
      if (paper.docs.some((doc) => doc.kind === kind && doc.available)) {
        entries.push({ itemSlug: paper.slug, kind, ...describe(paper) });
      }
    }
    for (const doc of group.docs) {
      if (doc.kind === kind && doc.available) {
        entries.push({
          itemSlug: doc.slug,
          kind,
          label: collection.rules.docs[kind].label,
          // Under its series heading, a subject's own report needs no second line; a qualification-wide one says so.
          detail: seriesDocWiderScope(doc, qualificationName),
        });
      }
    }
    return {
      kind,
      title: pluralDocLabel(collection.rules.docs[kind].label),
      badge: docBadge(collection.rules, kind),
      entries,
    };
  }).filter((section) => section.entries.length > 0);
}

/**
 * The item to open when the reader switches series: the same paper (variant and tier) when that
 * series has it, else the same paper number, else the same series document, else the first paper.
 */
export function seriesSwitchTarget(collection: PastPaperCollection, item: PastPaperItem, groupKey: string): string | null {
  const target = collection.groups.find((group) => group.key === groupKey);
  if (!target) return null;
  if (item.type === "paper") {
    const { paper, variant, tier } = item.paper;
    const match =
      target.papers.find((p) => p.paper === paper && p.variant === variant && p.tier === tier) ??
      target.papers.find((p) => p.paper === paper && p.tier === tier) ??
      target.papers.find((p) => p.paper === paper);
    if (match) return match.slug;
  } else {
    const same = target.docs.find((doc) => doc.kind === item.doc.kind && doc.available);
    if (same) return same.slug;
  }
  return target.papers[0]?.slug ?? target.docs.find((doc) => doc.available)?.slug ?? null;
}

/** What the reader shows now: the document in each pane and which pane is active. */
export interface PaneState {
  readonly primary: DocKind;
  /** Null in single view. */
  readonly secondary: DocKind | null;
  readonly active: 0 | 1;
}

/**
 * URL parameters that open `kind` of another item. Single view opens that document. Split view
 * stays split where the item has two documents and keeps each pane's type (question paper left,
 * mark scheme right while moving between papers); the chosen document replaces the active
 * pane's only when it is not already on screen.
 */
export function itemParams(collection: PastPaperCollection, slug: string, kind: DocKind | null, panes: PaneState) {
  const target = findPastPaperItem(collection, slug);
  if (!target) return {};
  const docs = target.type === "paper" ? target.paper.docs : [target.doc];
  const ready = docs.filter((doc) => doc.available).map((doc) => doc.kind);
  const first = docs[0]?.kind;
  const asDoc = (value: DocKind | null) => (value && value !== first ? value : undefined);
  if (panes.secondary === null || ready.length < 2) {
    return { doc: asDoc(kind && ready.includes(kind) ? kind : null) };
  }
  let left = ready.includes(panes.primary) ? panes.primary : (kind && ready.includes(kind) ? kind : ready[0]!);
  const pairFor = (value: DocKind) => (value !== "ms" && ready.includes("ms") ? "ms" : ready.find((k) => k !== value)!);
  let right = ready.includes(panes.secondary) && panes.secondary !== left ? panes.secondary : pairFor(left);
  if (kind && ready.includes(kind) && kind !== left && kind !== right) {
    if (panes.active === 1) right = kind;
    else left = kind;
  }
  if (left === right) right = pairFor(left);
  return { doc: asDoc(left), view: "split" as const, side: right !== pairFor(left) ? right : undefined };
}

export interface PaperIndexProps {
  id: string;
  board: BoardSlug;
  qualificationSlug: string;
  qualificationName: string;
  subjectSlug: string;
  collection: PastPaperCollection;
  item: PastPaperItem;
  itemSlug: string;
  panes: PaneState;
  /** True while the index floats over the document (narrow screens). */
  overlay: boolean;
  /** Entries of the open item switch the active pane in place instead of reloading the reader. */
  onShowDoc: (kind: DocKind) => void;
}

export function PaperIndex({
  id,
  board,
  qualificationSlug,
  qualificationName,
  subjectSlug,
  collection,
  item,
  itemSlug,
  panes,
  overlay,
  onShowDoc,
}: PaperIndexProps) {
  const router = useRouter();
  const navRef = useRef<HTMLElement>(null);
  const group = item.group;
  const sections = seriesIndex(collection, group, qualificationName);
  const subject = collection.subject;
  const series = seriesLabel(group);
  const activeKind = panes.active === 1 && panes.secondary ? panes.secondary : panes.primary;
  const shown = [activeKind, ...(panes.secondary ? [panes.active === 1 ? panes.primary : panes.secondary] : [])];

  // Bring the open document into view in a long index (never scrolls the page itself).
  useEffect(() => {
    const nav = navRef.current;
    const current = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !current) return;
    if (current.offsetTop + current.offsetHeight > nav.scrollTop + nav.clientHeight) {
      nav.scrollTop = current.offsetTop - nav.clientHeight / 3;
    }
    if (overlay) current.focus({ preventScroll: true });
  }, [overlay]);

  const href = (slug: string, kind: DocKind | null) =>
    routes.paper(board, qualificationSlug, subjectSlug, slug, itemParams(collection, slug, kind, panes));

  const onEntry = (event: MouseEvent<HTMLAnchorElement>, entry: IndexEntry) => {
    if (entry.itemSlug !== itemSlug || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    onShowDoc(entry.kind);
  };

  const onSeries = (key: string) => {
    const slug = seriesSwitchTarget(collection, item, key);
    if (!slug) return;
    router.replace(href(slug, activeKind), { scroll: false });
  };

  return (
    <nav id={id} ref={navRef} className="ws-index" aria-label={`Documents in ${series}`}>
      <div className="ws-ix__head">
        <p className="ws-ix__eyebrow">
          {getBoardBySlug(board).code} · {qualificationName}
        </p>
        <p className="ws-ix__subject">
          {subject.name}
          {subject.code ? <span className="ws-ix__code">{subject.code}</span> : null}
        </p>
        <Select
          className="ws-picker ws-ix__series"
          aria-label={collection.rules.sessionTerm}
          value={group.key}
          options={collection.groups.map((option) => ({ value: option.key, label: seriesLabel(option) }))}
          onValueChange={onSeries}
        >
          <span className="ws-ix__series-v">{series}</span>
        </Select>
        <Link
          className="ws-ix__all"
          href={routes.pastPapers(board, qualificationSlug, subjectSlug, {
            year: String(group.year),
            session: group.session.id,
          })}
        >
          <ArrowLeft width={16} height={16} strokeWidth={2} aria-hidden="true" />
          All papers in {series}
        </Link>
      </div>

      {sections.map((section) => (
        <section key={section.kind} className="ws-ix__section" aria-labelledby={`${id}-${section.kind}`}>
          <h2 id={`${id}-${section.kind}`} className="ws-ix__title">
            {section.title}
          </h2>
          <ul className="ws-ix__list">
            {section.entries.map((entry) => {
              const open = entry.itemSlug === itemSlug && shown.includes(entry.kind);
              return (
                <li key={`${entry.itemSlug}/${entry.kind}`}>
                  <Link
                    className="ws-ix__link"
                    href={href(entry.itemSlug, entry.kind)}
                    replace
                    scroll={false}
                    prefetch={false}
                    aria-current={open ? (shown[0] === entry.kind ? "page" : "true") : undefined}
                    onClick={(event) => onEntry(event, entry)}
                  >
                    <span className="ws-ix__badge" data-kind={entry.kind} aria-hidden="true">
                      {section.badge}
                    </span>
                    <span className="ws-ix__text">
                      <span className="ws-ix__label">{entry.label}</span>
                      {entry.detail ? <span className="ws-ix__detail">{entry.detail}</span> : null}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </nav>
  );
}
