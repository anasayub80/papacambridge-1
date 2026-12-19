import { featurePageContent } from "@/data/features/page-content";
import {
  FEATURE_CATEGORIES,
  FEATURES,
  featureAccess,
  featurePagePath,
  FEATURES_FREE_PATH,
  FEATURES_PATH,
  FEATURES_PREMIUM_PATH,
  type FeatureEntry,
  type FeatureId,
} from "@/data/features/registry";
import { STUDENT_PLANS } from "@/data/pricing";
import { BRAND_MANIFEST } from "@papacambridge/theme";
import { ArrowRight, Crown } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Fragment, Suspense } from "react";
import { BoardLink, FeatureBoardParam } from "./feature-board-links";
import { FeatureIcon } from "./feature-icon";

/*
 * The feature discovery pages (owner brief, 19 Dec 2026, Phase 3): /features (every feature), and
 * /features/free and /features/premium (each tier's). Features grouped by the registry's categories,
 * each opening its landing page; the AI usage levels as one compact row under AI learning (the brief:
 * discoverable here, not listed like tools). Open layout on the page background, as the landing
 * pages: a bare icon, the name, its access and its line, under a hairline. Server-rendered.
 */

export type OverviewScope = "all" | "free" | "premium";

/** The AI usage levels, lowest first: one row of their own, not entries like the tools. */
const USAGE_LEVELS: readonly FeatureId[] = ["enhanced-ai-usage", "higher-ai-usage", "near-unlimited-ai-usage"];

export const OVERVIEW_PATHS: Readonly<Record<OverviewScope, string>> = {
  all: FEATURES_PATH,
  free: FEATURES_FREE_PATH,
  premium: FEATURES_PREMIUM_PATH,
};

interface OverviewCopy {
  readonly eyebrow: string;
  readonly title: readonly string[];
  readonly lede: string;
}

const COPY: Readonly<Record<OverviewScope, OverviewCopy>> = {
  all: {
    eyebrow: "Features",
    title: ["Every feature,", "in one place."],
    lede: "The tools PapaCambridge gives you for exam practice, revision, AI help and tracking progress. Some are free for everyone; the rest come with a Student Plan.",
  },
  free: {
    eyebrow: "Free features",
    title: ["Free to use,", "no plan needed."],
    lede: "Practise multiple-choice papers, revise with flashcards and annotate past papers, without a Student Plan.",
  },
  premium: {
    eyebrow: "Premium features",
    title: ["More with a", "Student Plan."],
    lede: "Write and mark your answers online, track your progress and get AI help with a Student Plan. Higher plans include more.",
  },
};

/** Which features a page lists: every feature, or one tier's (from the access rules and the plans). */
export function overviewFeatures(scope: OverviewScope): readonly FeatureEntry[] {
  if (scope === "all") return FEATURES;
  return FEATURES.filter((entry) => featureAccess(entry).tier === scope);
}

export function overviewCopy(scope: OverviewScope): OverviewCopy {
  return COPY[scope];
}

export function FeatureOverview({ scope }: { scope: OverviewScope }) {
  const copy = COPY[scope];
  const entries = overviewFeatures(scope);
  const groups = FEATURE_CATEGORIES.map((category) => ({
    ...category,
    tools: entries.filter((entry) => entry.category === category.id && !USAGE_LEVELS.includes(entry.id)),
    levels: entries.filter((entry) => entry.category === category.id && USAGE_LEVELS.includes(entry.id)),
  })).filter((group) => group.tools.length + group.levels.length > 0);

  return (
    <article className="fl fo" aria-labelledby="fo-title">
      <Suspense fallback={null}>
        <FeatureBoardParam />
      </Suspense>

      <header className="fl-hero fo-hero">
        <div className="wrap">
          <p className="fl-hero__eyebrow">
            <span>{copy.eyebrow}</span>
            {scope === "premium" ? <Crown className="premium-mark" width={14} height={14} strokeWidth={2} aria-hidden="true" /> : null}
          </p>
          <h1 id="fo-title" className="fl-hero__title">
            {copy.title.map((line, index) => (
              <Fragment key={line}>
                {index ? " " : null}
                <span>{line}</span>
              </Fragment>
            ))}
          </h1>
          <p className="fl-hero__lede">{copy.lede}</p>
          <nav className="fo-scope" aria-label="Features by access">
            {(["all", "free", "premium"] as const).map((item) => (
              <Link key={item} href={OVERVIEW_PATHS[item]} className="fo-scope__link" aria-current={item === scope ? "page" : undefined}>
                {item === "all" ? "All features" : item === "free" ? "Free" : "Premium"}
                {item === "premium" ? <Crown width={14} height={14} strokeWidth={2} aria-hidden="true" /> : null}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      {groups.map((group, index) => (
        <section key={group.id} className={`fl-band fo-group${index % 2 ? " fl-band--soft" : ""}`} aria-labelledby={`fo-${group.id}`}>
          <div className="wrap">
            <h2 id={`fo-${group.id}`} className="fl-h2 fl-h2--left reveal">
              {group.title}
            </h2>
            {group.tools.length ? (
              <ul className="fo-list">
                {group.tools.map((entry) => (
                  <li key={entry.id} className="reveal">
                    <OverviewItem entry={entry} />
                  </li>
                ))}
              </ul>
            ) : null}
            {group.levels.length ? <UsageLevels levels={group.levels} /> : null}
          </div>
        </section>
      ))}

      <section className="fl-band fl-close" aria-labelledby="fo-close-title">
        <div className="wrap reveal">
          <h2 id="fo-close-title" className="fl-close__title">
            {scope === "free" ? "Start for free." : "Compare the Student Plans."}
          </h2>
          <p className="fl-lede">
            {scope === "free"
              ? "Open a free feature now, or see what a Student Plan adds."
              : "See what each plan includes, from Go to Ultra, on your exam board."}
          </p>
          <div className="fl-hero__ctas">
            <BoardLink to={{ kind: "plans" }} className="btn btn--primary">
              Explore {STUDENT_PLANS}
              <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
            </BoardLink>
            {scope === "free" ? (
              <Link href={OVERVIEW_PATHS.premium} className="btn btn--outline">
                Premium features
              </Link>
            ) : scope === "premium" ? (
              <Link href={OVERVIEW_PATHS.free} className="btn btn--outline">
                Free features
              </Link>
            ) : null}
          </div>
        </div>
      </section>
    </article>
  );
}

/** "Free" or "Premium", and "Coming soon" for a feature not available yet. */
function AccessLabel({ entry }: { entry: FeatureEntry }) {
  const premium = featureAccess(entry).tier === "premium";
  const soon = featurePageContent(entry.id)?.soon === true;
  return (
    <span className="fo-item__tier">
      {premium ? (
        <>
          <Crown width={14} height={14} strokeWidth={2} aria-hidden="true" />
          Premium
        </>
      ) : (
        "Free"
      )}
      {soon ? <span> · Coming soon</span> : null}
    </span>
  );
}

/** One feature: its icon, name (the link to its landing page), access and line. */
function OverviewItem({ entry }: { entry: FeatureEntry }) {
  const page = featurePagePath(entry.id);
  const name = page ? (
    <Link href={page} className="fo-item__link">
      {entry.name}
      <ArrowRight className="fo-item__go" width={18} height={18} strokeWidth={2} aria-hidden="true" />
    </Link>
  ) : (
    entry.name
  );
  return (
    <div className="fo-item">
      <FeatureIcon icon={entry.icon} size={28} className="fo-item__ic" />
      <h3 className="fo-item__name">{name}</h3>
      <AccessLabel entry={entry} />
      <p className="fo-item__sub">{entry.summary}</p>
    </div>
  );
}

/** The AI usage levels in one row: each level, the plans that have it, and its page. */
function UsageLevels({ levels }: { levels: readonly FeatureEntry[] }) {
  return (
    <div className="fo-levels reveal">
      <h3 className="fo-levels__title">AI usage across the plans</h3>
      <p className="fo-levels__lede">Every plan has a limit on how much you can use PapaCambridge AI; higher plans have higher limits.</p>
      <ul className="fo-levels__list">
        {levels.map((entry) => {
          const page = featurePagePath(entry.id);
          const { plans } = featureAccess(entry);
          const plan = plans[0] ? `${plans.length === 1 ? "In" : "From"} ${plans[0].name}` : null;
          const body = (
            <>
              <span className="fo-levels__name">{entry.name}</span>
              {plan ? <span className="fo-levels__plan">{plan}</span> : null}
            </>
          );
          return (
            <li key={entry.id}>
              {page ? (
                <Link href={page} className="fo-levels__link">
                  {body}
                </Link>
              ) : (
                <span className="fo-levels__link">{body}</span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Every feature a page lists, for its structured data: name and landing page, in the page's order. */
export function overviewItemList(scope: OverviewScope): readonly { readonly name: string; readonly path: string }[] {
  const entries = overviewFeatures(scope);
  return FEATURE_CATEGORIES.flatMap((category) => entries.filter((entry) => entry.category === category.id))
    .map((entry) => ({ name: entry.name, path: featurePagePath(entry.id) }))
    .filter((item): item is { name: string; path: string } => item.path !== null);
}

const META: Readonly<Record<OverviewScope, { readonly title: string; readonly description: string }>> = {
  all: {
    title: "Features: every PapaCambridge tool",
    description: "Every PapaCambridge feature in one place: exam practice, revision tools, AI learning and progress tracking, free and with a Student Plan.",
  },
  free: {
    title: "Free features: MCQ Solver, flashcards and more",
    description: "The PapaCambridge features you can use for free, without a Student Plan: the MCQ Solver, flashcards and annotating past papers.",
  },
  premium: {
    title: "Premium features with a Student Plan",
    description: "What a Student Plan adds on PapaCambridge: writing and marking answers online, progress tracking, the Study Assistant and more AI help.",
  },
};

/** A discovery page's title, description, canonical address and Open Graph (the root layout makes them absolute). */
export function overviewMetadata(scope: OverviewScope): Metadata {
  const { title, description } = META[scope];
  const url = OVERVIEW_PATHS[scope];
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: "website", siteName: BRAND_MANIFEST.name, title, description, url },
  };
}
