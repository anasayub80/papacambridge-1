"use client";

import { planIncludedTag } from "@/data/learner-access";
import { resolveSubject, subjectLabel } from "@/data/learner";
import { CATEGORY_LABELS, MIN_QUESTIONS, percent, type Category, type Marks, type Snapshot } from "@/lib/progress/aggregate";
import type { MarkingSource } from "@/lib/progress/evidence";
import type { SampleScenario } from "@/lib/progress/sample-scenarios";
import type { TopicResourceLink } from "@/lib/progress/resources";
import { AlertCircle, ChevronDown, CircleCheck, CircleDashed, CircleHelp, FlaskConical, TrendingUp, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { lazy, Suspense, type ReactNode } from "react";

/*
 * Small shared pieces of the progress views (Phase 1B.9). Categories and sources are always words
 * (with an icon), never colour alone.
 */

/* ---------- Select (themed, loaded when first shown) ---------- */

const ThemedSelect = lazy(() => import("@/components/papers/filter-select").then((module) => ({ default: module.FilterSelect<string> })));

export interface SelectOption {
  readonly value: string;
  readonly label: string;
}

export function ProgressSelect(props: { label: string; allLabel: string; value: string | undefined; options: readonly SelectOption[]; onChange: (value: string | undefined) => void }) {
  const current = props.options.find((option) => option.value === props.value);
  return (
    <Suspense
      fallback={
        <span className="fsel" data-set={current ? "" : undefined} aria-hidden="true">
          <span className="fsel__k">{props.label}</span>
          <span className="fsel__v">{current?.label ?? props.allLabel}</span>
          <ChevronDown className="fsel__chev" width={16} height={16} strokeWidth={2} />
        </span>
      }
    >
      <ThemedSelect {...props} />
    </Suspense>
  );
}

/* ---------- Labels ---------- */

const CATEGORY_ICONS = {
  "needs-practice": TriangleAlert,
  developing: CircleDashed,
  stronger: CircleCheck,
  insufficient: CircleHelp,
} as const;

export function CategoryTag({ category }: { category: Category }) {
  const Icon = CATEGORY_ICONS[category];
  return (
    <span className="prg-cat" data-category={category}>
      <Icon width={14} height={14} strokeWidth={2} aria-hidden="true" />
      {CATEGORY_LABELS[category]}
    </span>
  );
}

export function ImprovingTag() {
  return (
    <span className="prg-cat" data-category="improving">
      <TrendingUp width={14} height={14} strokeWidth={2} aria-hidden="true" />
      Improving
    </span>
  );
}

export const SOURCE_SHORT: Readonly<Record<MarkingSource, string>> = { "mcq-key": "answer key", self: "your own marking" };

/** "7 of 10 marks (70%)". */
export function marksText(marks: Marks): string {
  const value = percent(marks);
  return `${marks.earned} of ${marks.available} mark${marks.available === 1 ? "" : "s"}${value === null ? "" : ` (${value}%)`}`;
}

/** Where a snapshot's marks come from, in words: "Answer key" / "Your own marking" / both. */
export function sourcesText(snapshot: Pick<Snapshot, "bySource">): string | null {
  const parts: string[] = [];
  if (snapshot.bySource["mcq-key"].count) parts.push("answer key");
  if (snapshot.bySource.self.count) parts.push("your own marking");
  if (!parts.length) return null;
  const text = parts.join(" and ");
  return `Marked by ${text}`;
}

export function subjectName(subjectKey: string): string {
  const subject = resolveSubject(subjectKey);
  return subject ? subjectLabel(subject.subject) : subjectKey;
}

const DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
export function dateText(ms: number | null): string {
  return ms ? DATE.format(ms) : "Never";
}

export const NOT_ENOUGH = "Not enough practice yet.";
export const NOT_ENOUGH_DETAIL = `A topic gets a category once you have marked answers to at least ${MIN_QUESTIONS} different questions in it.`;

/* ---------- Banners and states ---------- */

// Kept here, not imported from the sample module, so production bundles never include that module.
const SCENARIO_LABELS: Readonly<Record<SampleScenario, string>> = { sample: "Sample progress", early: "Sample progress: little practice" };

/** Shown on every progress screen while generated sample progress replaces the records (dev builds). */
export function SampleBanner({ scenario }: { scenario: SampleScenario | null }) {
  // The literal check lets production builds drop this text; sample progress never exists there.
  if (process.env.NODE_ENV === "production" || !scenario) return null;
  return (
    <p className="prg-sample" role="note">
      <FlaskConical width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
      <span>
        <b>{SCENARIO_LABELS[scenario]} (development only).</b> Generated for reviewing, not your records, and never saved.
        Switch back under Prototype states → Progress.
      </span>
    </p>
  );
}

export function LoadError({ what, retry }: { what: string; retry: () => void }) {
  return (
    <div className="lsec__error" role="alert">
      <AlertCircle width={20} height={20} strokeWidth={1.9} aria-hidden="true" />
      <p>
        <b>{what} couldn&rsquo;t load.</b> Your records are safe in this tab; the topic list didn&rsquo;t arrive.
      </p>
      <button type="button" className="btn btn--neutral btn--sm" onClick={retry}>
        Try again
      </button>
    </div>
  );
}

/** Resource links for a topic, as compact text links (never more than `max`). */
export function ResourceLinks({ links, max = 3, label }: { links: readonly TopicResourceLink[]; max?: number; label: string }) {
  if (!links.length) return null;
  return (
    <ul className="prg-links" aria-label={label}>
      {links.slice(0, max).map((link) => (
        <li key={link.kind}>
          <Link href={link.href}>{link.label}</Link>
          {link.tier === "pro" ? (
            <span className="prg-links__tag">{planIncludedTag(link.kind === "questions" ? "topic-questions" : "revision-videos")}</span>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export function Fact({ k, v, sub }: { k: ReactNode; v: ReactNode; sub?: ReactNode }) {
  return (
    <div className="prg-fact">
      <dt>{k}</dt>
      <dd>
        <span className="prg-fact__v">{v}</span>
        {sub ? <span className="prg-fact__sub">{sub}</span> : null}
      </dd>
    </div>
  );
}
