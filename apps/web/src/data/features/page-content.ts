import type { ShowcaseId } from "@/components/home/showcase-data";
import type { FeatureIconId, FeatureId } from "./registry";
import { AD_FREE_PAGE } from "./ad-free-page";
import { ENHANCED_AI_USAGE_PAGE, HIGHER_AI_USAGE_PAGE, NEAR_UNLIMITED_AI_USAGE_PAGE } from "./ai-usage-pages";
import { MCQ_SOLVER_PAGE } from "./mcq-solver-page";
import { MARK_MY_ANSWERS_PAGE } from "./mark-my-answers-page";
import { WRITE_PAPERS_ONLINE_PAGE } from "./write-papers-online-page";
import { ULTRA_AI_REASONING_PAGE } from "./ultra-ai-reasoning-page";
import { AI_INSTRUCTOR_PAGE } from "./ai-instructor-page";
import { PARENT_GUARDIAN_DASHBOARD_PAGE } from "./parent-guardian-dashboard-page";
import { FULL_FEATURED_ANNOTATION_PAGE } from "./full-featured-annotation-page";
import { BASIC_ANNOTATION_PAGE } from "./basic-annotation-page";
import { STUDY_ASSISTANT_PAGE } from "./study-assistant-page";
import { FLASHCARDS_PAGE } from "./flashcards-page";
import { TRACK_YOUR_PROGRESS_PAGE } from "./track-your-progress-page";

/*
 * What one feature landing page says (owner brief, 19 Dec 2026, Phase 4: the ten sections). The
 * shared layout (`components/features/feature-landing.tsx`) draws every page from this shape, so each
 * feature writes only its own words and demonstration. Access, plans, related features and links
 * are not here: the page reads them from the registry (`registry.ts`), which reads the approved rules.
 *
 * Copy rules: describe what the feature does (owner, 19 Dec 2026: sample-data features are described as
 * the full features; the owner replaces the data); keep demonstrations' sample content labelled; a
 * feature with nothing built shows a labelled design preview, never a working claim; no prices,
 * coverage claims ("every paper"), grades, usage numbers or invented figures.
 */

export interface FeatureFaq {
  readonly id: string;
  readonly q: string;
  readonly a: string;
}

export interface FeaturePageContent {
  readonly id: FeatureId;
  /**
   * Not available yet (brief, Phase 4: "Do not claim that an unimplemented feature is currently
   * available"): the hero, the access facts and related rows say "Coming soon".
   */
  readonly soon?: true;
  /** The document title (the root layout adds " · PapaCambridge"). Unique per page. */
  readonly metaTitle: string;
  /** The meta description: 160 characters or fewer, unique per page. */
  readonly metaDescription: string;
  /** 1. Hero: the title's lines (one sentence or phrase each) and the lede. */
  readonly hero: { readonly title: readonly string[]; readonly lede: string };
  /**
   * 2. The demonstration's heading, lede and the note on its sample data. `preview`: a design preview of
   * a feature that is not built yet, labelled as one (brief, Phase 5). Left out: no demonstration section.
   */
  readonly demo?: { readonly title: string; readonly lede: string; readonly note: string; readonly preview?: true };
  /** 3. Key benefits: three, each a short title and one or two sentences. */
  readonly benefits: { readonly title: string; readonly items: readonly { readonly icon: FeatureIconId | BenefitIcon; readonly title: string; readonly text: string }[] };
  /** 4. How it works: numbered steps. */
  readonly steps: { readonly title: string; readonly items: readonly { readonly title: string; readonly text: string }[] };
  /** 5. Capabilities: what the built feature does, in groups. */
  readonly capabilities: { readonly title: string; readonly lede: string; readonly groups: readonly { readonly title: string; readonly items: readonly string[] }[] };
  /** 6. Recorded screens: the heading and lede; the screens and captions come from a homepage showcase recording. Optional. */
  readonly screens?: { readonly title: string; readonly lede: string; readonly showcase: ShowcaseId };
  /** 7. Access: the heading; the facts are read from the registry. */
  readonly access: { readonly title: string; readonly text: string };
  /** 9. Questions. */
  readonly faqs: readonly FeatureFaq[];
  /** 10. Closing call to action. */
  readonly closing: { readonly title: string; readonly text: string };
}

/** Icons the benefits may use besides the features' own (bare lucide icons, `feature-icon.tsx`). */
export type BenefitIcon =
  | "circle-check"
  | "timer"
  | "target"
  | "eye"
  | "repeat"
  | "save"
  | "zap"
  | "clock"
  | "smartphone"
  | "message-circle"
  | "book-open"
  | "lightbulb"
  | "file-text"
  | "pencil"
  | "list-todo"
  | "calendar"
  | "bell"
  | "lock"
  | "gauge";

/** The pages written so far, by feature. A page is live only when the registry says so too. */
const PAGES: Partial<Record<FeatureId, FeaturePageContent>> = {
  "mcq-solver": MCQ_SOLVER_PAGE,
  "mark-my-answers": MARK_MY_ANSWERS_PAGE,
  "write-papers-online": WRITE_PAPERS_ONLINE_PAGE,
  "ultra-ai-reasoning": ULTRA_AI_REASONING_PAGE,
  "ai-instructor": AI_INSTRUCTOR_PAGE,
  "parent-guardian-dashboard": PARENT_GUARDIAN_DASHBOARD_PAGE,
  "full-featured-annotation": FULL_FEATURED_ANNOTATION_PAGE,
  "basic-annotation": BASIC_ANNOTATION_PAGE,
  "study-assistant": STUDY_ASSISTANT_PAGE,
  flashcards: FLASHCARDS_PAGE,
  "track-your-progress": TRACK_YOUR_PROGRESS_PAGE,
  "ad-free": AD_FREE_PAGE,
  "enhanced-ai-usage": ENHANCED_AI_USAGE_PAGE,
  "higher-ai-usage": HIGHER_AI_USAGE_PAGE,
  "near-unlimited-ai-usage": NEAR_UNLIMITED_AI_USAGE_PAGE,
};

export function featurePageContent(id: FeatureId): FeaturePageContent | null {
  return PAGES[id] ?? null;
}
