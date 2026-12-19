"use client";

import { BoardPrompt } from "@/components/board/board-prompt";
import { useBoard, useBoardParam, useRecentQualification } from "@/context/board-provider";
import type { BoardSlug, ExamBoardCandidate } from "@/data/boards";
import { COMPARE_ID } from "@/data/plan-comparison";
import { PRICING_AVAILABILITY, PRICING_PAYMENT, priceAmountLabel, priceLabel } from "@/data/pricing";
import { listText } from "@/components/store/configurator";
import { planCheckoutHref } from "@/lib/plan-checkout";
import { includedLineIds, subjectPlanDetails, variantCount, type SubjectPlanDetails } from "@/lib/plan-included";
import {
  addonsFor,
  answersToParam,
  addonUnlocks,
  aiAddon,
  creditPacks,
  isPaidPlan,
  isStudentPlanId,
  NO_ADDONS,
  normalizeSelection,
  PLAN_ACCESS_UNTIL,
  PLAN_MAX_SUBJECTS,
  planAccessLine,
  planBenefits,
  planLevel,
  planLevels,
  planOf,
  planQuote,
  PREDICTED_LINE_PREFIX,
  productsToParam,
  purchaseHasSamplePrices,
  purchaseQuote,
  purchaseReady,
  quoteHasSamplePrices,
  quoteProblemText,
  quoteReady,
  selectionToParam,
  selectionWithout,
  STUDENT_PLAN_TIERS,
  studentPlan,
  subjectParamKey,
  subjectSelectionsFromParams,
  subjectSelectionsToParams,
  addonsOpen,
  type AddonSelection,
  type PlanLevel,
  type PlanAddonOffer,
  type PlanProductAddon,
  type PlanQuote,
  type PurchaseQuote,
  type QuoteProblem,
  type StudentPlanId,
  type StudentPlanTier,
} from "@/data/student-plans";
import type { PlanAddonProduct } from "@/lib/plan-addons";
import { routes } from "@/lib/routes";
import { ArrowDown, ArrowLeft, ArrowRight, Check, ChevronDown, Lock, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { startTransition, useEffect, useId, useMemo, useOptimistic, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { jumpToComparison, PlanCard, PlanNotes } from "./plan-cards";
import {
  isPredictedLine,
  PredictedPicker,
  predictedChoice,
  predictedDraftApplies,
  predictedInPurchase,
  predictedLineOf,
  predictedOptionsId,
  predictedSelectionFor,
  predictedSelectionOf,
  SUBJECT_FIELD_ID,
  SUBJECT_PANEL_ID,
  SubjectPicker,
  subjectTabId,
  type PredictedApplied,
  type PredictedApply,
  type PredictedChoose,
  type PredictedDraft,
  type SubjectTab,
} from "./plan-product-addons";
import { focusOptions } from "@/components/store/configurator";
import { questionId, SUBJECT_SEARCH_ID, SubjectChooser, SubjectDetails, type ChosenSubject } from "./plan-subjects";

type AddonModule = typeof import("@/lib/plan-addons");

/**
 * The shop's products for step 2, loaded only once they are needed (step 2, step 3, or a link that
 * already names products) by a dynamic import, so the shop's catalogue never weighs on the plan cards.
 * Null until it has loaded; once loaded it stays.
 */
function useAddonModule(needed: boolean): AddonModule | null {
  const [loaded, setLoaded] = useState<AddonModule | null>(null);
  useEffect(() => {
    if (!needed || loaded) return;
    let live = true;
    void import("@/lib/plan-addons").then((module) => {
      if (live) setLoaded(module);
    });
    return () => {
      live = false;
    };
  }, [needed, loaded]);
  return loaded;
}

/*
 * The plans page's purchase journey (owner briefs, 14 Dec 2026): the board (the header's board
 * button) and level (the header's Plans menu since 15 Dec 2026; always one chosen, by default the
 * last browsed or the board's first), then four steps, 1 Student Plan → 2 Subjects → 3 Add-ons → 4
 * Review & checkout (owner brief "Separate Subject Selection", 17 Dec 2026; a Parent / Guardian purchase,
 * one subject, keeps three: its subject is chosen with the add-ons). The add-ons (no AI Pro pass or AI
 * credits, owner 15 Dec 2026) are offered inside the journey for the chosen plan, beside a live preview of
 * the purchase and its price; there is no separate add-ons tab or page. Every figure
 * comes from `data/student-plans.ts` and its one calculation (`planQuote`), shared by the cards, the
 * preview and the review. The choices live in the URL (`?level=&plan=&step=&subject=&answers=&variants=&products=`,
 * then `subject2=&answers2=…` for each further subject, owner brief "Multi-Subject Student Plans", 16 Dec 2026),
 * so Back, refresh and a shared link keep them; changing the board or level clears them. What each plan
 * includes is never in the URL: it is set up from the subject and its answers, its variants among them (owner
 * brief "Simplify Student Plan Checkout", 17 Dec 2026; no zone since the owner's "rather have only Variants option"
 * the same day; lib/plan-included.ts).
 * UI only: nothing can be bought, and checkout is not connected.
 */

/** URL keys to set (a value) or clear (null): the level, plan and step, and each subject's own keys (`subjectParamKey`). */
type Update = Readonly<Record<string, string | null>>;

function useChoices() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const current = searchParams.toString();
  // The query just written, shown at once while the URL catches up: Next.js fetches the page again for a new query
  // (about half a second on the test site, 19 Dec 2026), and a choice, its price and the totals must show the moment
  // it is made (owner brief "Fix Real-Time Pricing Updates — Predicted Papers Checkout", 19 Dec 2026). The URL stays
  // the one record of the choices; this is only what the page shows of it until it arrives (React's `useOptimistic`,
  // held until the router's navigation is done).
  const [shown, show] = useOptimistic(current);
  const params = useMemo(() => new URLSearchParams(shown), [shown]);
  // The last query written and not yet shown: two choices made in quick succession (two variants, or a
  // variant then a Predicted Papers add-on) each build on the one before, never on a stale render, so none is lost.
  const pending = useRef<string | null>(null);
  useEffect(() => {
    if (pending.current === current) pending.current = null;
  }, [current]);
  const update = (change: Update) => {
    const next = new URLSearchParams(pending.current ?? current);
    for (const [key, value] of Object.entries(change)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const query = next.toString();
    pending.current = query;
    startTransition(() => {
      show(query);
      router.replace(`${pathname}${query ? `?${query}` : ""}`, { scroll: false });
    });
  };
  /** The newest query: the one just written, while it isn't shown yet. */
  const latest = () => new URLSearchParams(pending.current ?? current);
  return { params, update, latest };
}

export function PlanConfigurator() {
  const { params } = useChoices();
  useBoardParam(params.get("board"));
  const { selectedBoard, boardKnown } = useBoard();
  if (!boardKnown) return <div className="pcfg pcfg--pending" aria-hidden="true" />;
  if (!selectedBoard) {
    return (
      <BoardPrompt
        className="pcfg__prompt"
        title="Choose your exam board"
        lede="Each Student Plan covers one subject at one exam board and level. Start with your board."
      />
    );
  }
  return <PublicBoardPlans key={selectedBoard.slug} board={selectedBoard} />;
}

/** The plans page's own journey: the level from the URL, the last browsed or the board's first. */
function PublicBoardPlans({ board }: { board: ExamBoardCandidate }) {
  const level = usePlanLevel(board.slug);
  return <BoardPlans board={board} level={level} />;
}

/**
 * A plan bought for someone else (Phase 1D.3C: a parent or guardian buying for a linked child). The
 * board and level are the student's and cannot be changed here; the review continues to the
 * purchaser's own checkout. Everything else, every price included, is the same journey and the same
 * `planQuote`.
 */
export interface PlanPurchaseFor {
  /** One line above the steps naming who the plan is for. */
  banner: ReactNode;
  /** The demo checkout for this choice (the plans page's is `planCheckoutHref`). */
  checkoutHref: (choice: Parameters<typeof planCheckoutHref>[0]) => string;
  /** Shown under the subject choice for the chosen subject (or none), e.g. a plan the student already holds for it. */
  subjectNote?: (subjectId: string | null) => ReactNode;
}

/** The plans journey at a fixed board and level, for a purchase made for someone else. */
export function FixedPlanConfigurator({ board, level, purchase }: { board: ExamBoardCandidate; level: PlanLevel; purchase: PlanPurchaseFor }) {
  return <BoardPlans board={board} level={level} purchase={purchase} />;
}

/* ---------- Steps ---------- */

type StepId = "plan" | "subjects" | "add-ons" | "review";
const STEP_LABELS: Readonly<Record<StepId, string>> = { plan: "Student Plan", subjects: "Subjects", "add-ons": "Predicted Papers", review: "Review & checkout" };
/**
 * A step's name. On the plans page step 3 is "Predicted Papers", the only add-on (owner brief "Checkout Flow &
 * Predicted Papers", 18 Dec 2026; its URL stays `step=add-ons`). A purchase for someone else chooses its subject in
 * that step too, so it keeps "Add-ons" there.
 */
const stepLabel = (step: StepId, multi: boolean) => (step === "add-ons" && !multi ? "Add-ons" : STEP_LABELS[step]);
/**
 * What keeps a quote from checkout, in this flow's own step names (1D.7 PQA-016): a purchase for someone else chooses
 * its subject's variants and answers on its Add-ons step, as it has no Subjects step.
 */
function problemText(problem: QuoteProblem, tier: StudentPlanTier, multi: boolean): string {
  if (!multi && problem === "details-required") return `Choose the variants and answer the questions for this subject on the ${stepLabel("add-ons", multi)} step.`;
  return quoteProblemText(problem, tier);
}
/** The plans page's four steps; a purchase for someone else (one subject, chosen with the add-ons) has no subjects step. */
const stepsFor = (multi: boolean): readonly StepId[] => (multi ? ["plan", "subjects", "add-ons", "review"] : ["plan", "add-ons", "review"]);

/**
 * Every step can be opened at any time, just to see it (owner, 18 Dec 2026: "user should click or any time just to
 * see the steps"): each one but the current is a button. A step before the current one shows a check only once its
 * choice is made (`isDone`), so opening a later step early never marks the earlier ones done.
 */
function Stepper({
  steps,
  current,
  multi,
  isDone,
  onGo,
}: {
  steps: readonly StepId[];
  current: StepId;
  multi: boolean;
  isDone: (step: StepId) => boolean;
  onGo: (step: StepId) => void;
}) {
  const at = steps.indexOf(current);
  return (
    <nav className="spcw-steps" aria-label="Plan steps">
      <ol>
        {steps.map((id, index) => {
          const step = { id, label: stepLabel(id, multi) };
          const state = index === at ? "current" : index < at && isDone(step.id) ? "done" : "todo";
          const body = (
            <>
              <span className="spcw-steps__n" aria-hidden="true">
                {state === "done" ? <Check width={14} height={14} strokeWidth={2.6} /> : index + 1}
              </span>
              <span className="spcw-steps__label">{step.label}</span>
              {state === "done" ? <span className="sr-only"> (done)</span> : null}
            </>
          );
          return (
            <li key={step.id} data-state={state}>
              {state === "current" ? (
                <span className="spcw-steps__item" aria-current={state === "current" ? "step" : undefined}>
                  {body}
                </span>
              ) : (
                <button type="button" className="spcw-steps__item" onClick={() => onGo(step.id)}>
                  {body}
                </button>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** Each step's heading, the same whether it is open for choosing or only to see it (`StepAhead`). */
const STEP_HEADINGS: Readonly<Record<Exclude<StepId, "plan">, string>> = {
  subjects: "Choose your subjects",
  "add-ons": "Add Predicted Papers for your subjects and aim for an A*",
  review: "Review your order",
};

/**
 * A step opened before an earlier choice it needs (owner, 18 Dec 2026: any step can be opened at any time, just to
 * see it): its heading, what it is for, what to choose first and a button there. None of its choices show, so
 * nothing can be chosen or charged without what comes before it.
 */
function StepAhead({
  step,
  needs,
  multi,
  headingId,
  unfinished,
  why,
  onGo,
}: {
  step: StepId;
  needs: StepId;
  multi: boolean;
  headingId: string;
  /** The subjects are chosen, but one still needs its variants or an answer. */
  unfinished: boolean;
  /** Why the order isn't ready, when the review needs the add-ons step. */
  why: string | null;
  onGo: (step: StepId) => void;
}) {
  if (step === "plan") return null;
  const purpose = {
    subjects: "Here you choose your subjects, then a Student Plan and your paper variants for each one. Each subject is its own plan, and you pay for them together.",
    "add-ons": multi
      ? "Here you can add Predicted Papers for any of your subjects, at their shop prices. What each plan includes is set up for you."
      : "Here you choose the subject your plan covers, and can add Predicted Papers for it at their shop prices.",
    review: "Here you check your plans, subjects, Predicted Papers and total, then continue to checkout.",
  }[step];
  const first =
    needs === "plan"
      ? { state: "Choose a Student Plan first", why: "Pick Go, Plus, Pro or Ultra on the Student Plan step.", action: "Choose a Student Plan" }
      : needs === "subjects"
        ? unfinished
          ? { state: "Finish your subjects first", why: "A subject still needs its paper variants or an answer: choose them on the Subjects step.", action: "Go to Subjects" }
          : { state: "Choose your subjects first", why: "Select at least one subject on the Subjects step.", action: "Choose your subjects" }
        : { state: "Your order isn’t ready yet", why: why ?? `Finish the ${stepLabel("add-ons", multi)} step first.`, action: `Go to ${stepLabel("add-ons", multi)}` };
  return (
    <section className="spcw-ahead" aria-labelledby={headingId}>
      <h2 id={headingId} tabIndex={-1} className="spcw-h">
        {STEP_HEADINGS[step]}
      </h2>
      <p className="spcw-lede">{purpose}</p>
      <div className="spcw-lock spcw-ahead__box">
        <p className="spcw-incl__state">
          <Lock width={15} height={15} strokeWidth={2.4} aria-hidden="true" />
          {first.state}
        </p>
        <p className="spcw-prod__note">{first.why}</p>
        <button type="button" className="spc-btn spcw-next spcw-ahead__go" onClick={() => onGo(needs)}>
          <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
          {first.action}
        </button>
      </div>
    </section>
  );
}

/** A record without one key. */
function withoutKey<T>(record: Readonly<Record<string, T>>, key: string): Readonly<Record<string, T>> {
  if (!(key in record)) return record;
  const next = { ...record };
  delete next[key];
  return next;
}

/** A step's primary action: its words (`short` where the phone bar has no room) and whether it is ready. */
interface StepActionDef {
  readonly label: string;
  readonly short?: string;
  /** Not ready yet: it still answers, saying what is missing (`aria-disabled`, never `disabled`). */
  readonly waiting: boolean;
}

/**
 * One step's primary button, wherever it shows (owner brief "Checkout Flow & Predicted Papers", 18 Dec 2026): in the
 * purchase summary ("side"; since the owner's briefs of 19 Dec 2026 the only one, none under the step) and in the
 * phone and tablet bar ("bar", which screen readers skip: the summary's button does the same). One definition, so the
 * two never differ.
 */
function StepAction({ action, place, onRun }: { action: StepActionDef; place: "side" | "bar"; onRun: () => void }) {
  return (
    <button
      type="button"
      className={`spc-btn spcw-next spcw-next--${place}`}
      aria-disabled={action.waiting || undefined}
      tabIndex={place === "bar" ? -1 : undefined}
      onClick={onRun}
    >
      {action.short && place === "bar" ? (
        <>
          <span className="spcw-next__full">{action.label}</span>
          <span className="spcw-next__short">{action.short}</span>
        </>
      ) : (
        action.label
      )}
      <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
    </button>
  );
}

const subscribeNever = () => () => {};
/** False while the server renders and the page hydrates, true after: what uses it never takes part in hydration. */
export function useHydrated() {
  return useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );
}

/** The plans page's `h1`, in the hero; step 1's focus target, since it names the plans below. */
export const PLAN_HERO_ID = "prc-heading";

/**
 * The plans' AI disclosure in one line, beside the terms before payment: the numbered notes it comes from are
 * only on step 1 (owner, 17 Dec 2026: "nothing below the main cards" on steps 2 to 4).
 */
const AI_DISCLOSURE = "PapaCambridge AI gives AI-generated help and estimated marks: check answers against your syllabus and mark schemes.";

/**
 * The hero title's words: "{level} plans", the level in the accent colour; "Student plans" before a level
 * is known. "Level" keeps the word before it on its line, so a phone reads "Both AS & / A Level plans".
 */
export function PlanTitleWords({ level }: { level?: string }) {
  const name = level ?? "Student";
  const split = /^(.*?)(\S+ Level)(.*)$/.exec(name);
  return (
    <>
      <span className="prc-accent">
        {split ? (
          <>
            {split[1]}
            <span className="prc-nowrap">{split[2]}</span>
            {split[3]}
          </>
        ) : (
          name
        )}
      </span>{" "}
      plans
    </>
  );
}

/**
 * The hero title names the level the cards are for ("Both AS & A Level plans"; owner, 15 Dec 2026), in
 * place of a heading above the cards, so the level is named once. The board is only known in the
 * browser, so the server's HTML reads "Student plans" and the level follows once the page has hydrated.
 */
export function PlanHeroTitle() {
  const hydrated = useHydrated();
  const { selectedBoard, boardKnown } = useBoard();
  if (!hydrated || !boardKnown || !selectedBoard) return <PlanTitleWords />;
  return <HeroLevel board={selectedBoard.slug} />;
}

function HeroLevel({ board }: { board: BoardSlug }) {
  const level = usePlanLevel(board);
  return <PlanTitleWords level={level?.name} />;
}

/**
 * The level the plans are shown for. One is always chosen, so the plans always show (owner, 14 Dec
 * 2026): the URL's, else the level the student last browsed on this board, else the board's first.
 * Only a change is written to the URL. The comparison table names the same level.
 */
export function usePlanLevel(board: BoardSlug): PlanLevel | null {
  const params = useSearchParams();
  const levels = planLevels(board);
  const recent = useRecentQualification(board);
  return (
    planLevel(board, params.get("level")) ??
    levels.find((entry) => entry.id === recent) ??
    levels.find((entry) => entry.qualification === recent) ??
    levels[0] ??
    null
  );
}

/** Clears every subject's own plan, so each is on the plan in `plan`. */
const everySubjectOnStepOnePlan: Readonly<Record<string, null>> = Object.fromEntries(Array.from({ length: PLAN_MAX_SUBJECTS }, (_, index) => [subjectParamKey("tier", index), null]));

function BoardPlans({ board, level, purchase }: { board: ExamBoardCandidate; level: PlanLevel | null; purchase?: PlanPurchaseFor }) {
  const { params, update, latest } = useChoices();
  const planParam = params.get("plan");
  const tier = level && isStudentPlanId(planParam) ? studentPlan(planParam) : null;
  const stepParam = params.get("step");
  const packs = creditPacks();
  // Several subjects in one purchase on the plans page (owner brief "Multi-Subject Student Plans", 16 Dec 2026):
  // each its own plan, set-up and add-ons. A purchase for someone else (Parent / Guardian) stays one subject.
  const multi = !purchase;
  const query = params.toString();
  const selections = useMemo((): readonly AddonSelection[] => {
    const found = subjectSelectionsFromParams(new URLSearchParams(query)).selections;
    // A purchase for someone else is one subject on the plan in `plan`: a subject's own plan isn't read there.
    return multi ? found : found.slice(0, 1).map((entry) => ({ ...entry, plan: null }));
  }, [query, multi]);
  // The open subject's tab: local, so switching never reloads anything or loses a choice; the first by default.
  const [activeId, setActiveId] = useState<string | null>(null);
  const activeIndex = Math.max(0, selections.findIndex((entry) => entry.subject && entry.subject === activeId));
  const chosenHere = selections[activeIndex]!;
  const subjectParam = chosenHere.subject ?? null;
  const addonModule = useAddonModule((tier !== null && stepParam !== null) || selections.some((entry) => (entry.products?.length ?? 0) > 0 || entry.added.length > 0));
  const catalogue = useMemo(() => (addonModule && level ? addonModule.planAddonCatalogue(board.slug, level) : null), [addonModule, board.slug, level]);
  const predicted = useMemo(() => (addonModule && level ? addonModule.planPredictedCatalogue(board.slug, level) : null), [addonModule, board.slug, level]);
  // Every subject of the level from the curriculum catalogue, not only those with a shop product (owner brief, 18 Dec 2026).
  const subjects = useMemo(() => (addonModule && level ? addonModule.planSubjects(board.slug, level) : null), [addonModule, board.slug, level]);
  // The level's popular subjects, listed first in the subjects step (provisional data, `data/popular-subjects.ts`).
  const popular = useMemo(() => (addonModule && level ? addonModule.planPopularSubjects(board.slug, level) : []), [addonModule, board.slug, level]);
  /** A subject the level sells, or null (a subject outside them, or before they load). */
  const knownSubject = (id: string | null | undefined) => (id && subjects?.some((entry) => entry.id === id) ? id : null);
  const subjectLabel = (id: string | null | undefined) => subjects?.find((entry) => entry.id === id)?.label ?? null;
  const subject = subjects?.find((entry) => entry.id === subjectParam) ?? null;
  const subjectId = knownSubject(subjectParam);
  /**
   * What a subject's plan includes, set up from its subject and its answers (lib/plan-included.ts):
   * its essential questions, then its included products (never Predicted Papers). Null until the products load.
   */
  const detailsFor = (entry: AddonSelection, own: StudentPlanTier | null): SubjectPlanDetails | null =>
    addonModule && catalogue && predicted && level && own
      ? subjectPlanDetails({
          board: board.slug,
          level,
          tier: own,
          subject: knownSubject(entry.subject),
          subjectName: subjectLabel(entry.subject) ?? undefined,
          answers: entry.answers,
          catalogue,
        })
      : null;
  const subjectDetails = selections.map((entry) => detailsFor(entry, tier ? planOf(entry, tier) : null));
  // The level's own products and Predicted Papers only, each one exact priced variation (never another board's or level's), for every subject.
  const lines: readonly PlanProductAddon[] = (() => {
    if (!addonModule || !catalogue || !predicted || !level) return [];
    const all = [...catalogue.flatMap((category) => category.products), ...predicted];
    const ids = [
      ...new Set(
        selections.flatMap((entry, index) => [...(subjectDetails[index] ? includedLineIds(subjectDetails[index]) : []), ...entry.added, ...(entry.products ?? [])]),
      ),
    ];
    return ids.flatMap((id) => addonModule.planAddonLine(all, id, board.slug, level) ?? []);
  })();
  const offerFor = (details: SubjectPlanDetails | null, withLines: readonly PlanProductAddon[] = lines): PlanAddonOffer =>
    addonModule && catalogue && predicted && subjects
      ? {
          lines: withLines,
          packs,
          subjects: subjects.map((entry) => entry.id),
          included: details ? includedLineIds(details) : [],
          detailsMissing: Boolean(details && details.missing.length),
          variants: details ? variantCount(details) : 1,
        }
      : { lines: withLines, packs };
  /** A subject's choice as its quote reads it (the retired AI Pro pass and credits ride on the first only, to be dropped). */
  const selectionAt = (index: number): AddonSelection => ({
    ...selections[index]!,
    ...(index === 0 ? { pass: params.get("pass") === "1", credits: params.get("credits") } : {}),
  });
  const selection = selectionAt(activeIndex);
  // One quote per subject, each priced on its own plan (owner brief "Simplify the Subject Selection Page", 17 Dec
  // 2026: each subject its own Go, Plus, Pro or Ultra; step 1's plan unless it has its own), then added up once.
  const quotes = tier ? selections.map((entry, index) => planQuote(planOf(entry, tier), selectionAt(index), offerFor(subjectDetails[index] ?? null))) : [];
  const quote = quotes[activeIndex] ?? null;
  /** The open subject's plan (step 1's until a subject is chosen). */
  const activeTier = quote?.tier ?? tier;
  /** The same, for the add-ons step, which shows only with a plan. */
  const subjectTier = activeTier!;
  /** Whether every subject is on step 1's plan (as before subjects could have their own). */
  const onePlan = quotes.every((entry) => entry.tier.id === tier?.id);
  const lineSubject = new Map(lines.map((line) => [line.id, line.subjectId]));
  const order = tier ? purchaseQuote(tier, quotes, (id) => lineSubject.get(id) ?? null) : null;
  // Review only once every subject is chosen and set up; a link straight to it before then opens the add-ons.
  const ready = Boolean(addonModule && order && purchaseReady(order));
  // On the plans page the add-ons and review need a subject first, once the level's subjects are known and it
  // sells some (with none on sale, as without the sample products, there is none to choose and none is asked
  // for): a link to them without one opens the subjects step.
  const hasSubject = selections.some((entry) => Boolean(entry.subject) && (!subjects || knownSubject(entry.subject)));
  const needsSubject = multi && Boolean(subjects?.length);
  // A subject whose variants or essential answer are still to give: the add-ons wait for it (its products aren't known yet).
  const detailsNeeded = quotes.some((entry) => entry.problems.includes("details-required"));
  const steps = stepsFor(multi);
  const asked = steps.find((entry) => entry !== "plan" && entry === stepParam) ?? (stepParam === "subjects" ? "add-ons" : null);
  // The step the URL names, opened whatever is chosen so far (owner, 18 Dec 2026: any step, any time, just to see it).
  const step: StepId = asked ?? "plan";
  /**
   * The earlier step a step still needs, or null: a plan for every later step, then (on the plans page, once the
   * level's subjects are known and it sells some) a subject with its details for the add-ons and the review, and a
   * ready order for the review. A step that needs one shows what it is for and a way back there (`StepAhead`), never
   * its choices, so nothing is chosen, charged or sent to checkout without what comes before it.
   */
  const needsFor = (at: StepId): StepId | null => {
    if (at === "plan") return null;
    if (!tier || !level) return "plan";
    if (at === "subjects") return null;
    if (needsSubject && (!hasSubject || detailsNeeded)) return "subjects";
    if (at === "review" && addonModule && !ready) return "add-ons";
    return null;
  };
  const needs = needsFor(step);
  /** A step's choice is made: what the step after it needs is there. */
  const isDone = (at: StepId) => {
    const after = steps[steps.indexOf(at) + 1];
    return after !== undefined && needsFor(after) === null;
  };

  const [flag, setFlag] = useState(false);
  // The subjects step: say which answer is missing once the student tried to continue without it.
  const [flagDetails, setFlagDetails] = useState(false);
  /** Where focus goes next; with `groups`, the first of those option groups (or the first choice) in the options `id` names. */
  const focusNext = useRef<{ readonly id: string; readonly block: ScrollLogicalPosition; readonly groups?: readonly string[] } | null>(null);
  // Renders once more after a reveal that changes nothing else (the subject), so the focus below still moves.
  const [, setRevealed] = useState(0);
  useEffect(() => {
    const target = focusNext.current;
    if (!target) return;
    const element = document.getElementById(target.id);
    // Not there yet (a subject added or removed shows once its URL is written): kept for the next render.
    if (!element) return;
    focusNext.current = null;
    if (target.groups) {
      focusOptions(target.id, target.groups);
      return;
    }
    const reduce = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    element?.scrollIntoView?.({ block: target.block, behavior: reduce ? "auto" : "smooth" });
    element?.focus({ preventScroll: true });
  });
  /** Where a subject's first missing detail is: its first unanswered question, else the subject search. */
  const detailsTarget = (index: number) => {
    const first = subjectDetails[index]?.missing[0];
    const id = selections[index]?.subject;
    return !first || !id ? SUBJECT_SEARCH_ID : questionId(id, first);
  };
  /**
   * Shows a missing choice and moves focus there: the subject (a purchase for one subject chooses it in the
   * add-ons step), or a subject's details (on the subjects step, or beside the one subject's choice).
   */
  const reveal = (target: string, index: number = activeIndex) => {
    setFlagDetails(true);
    if (target !== "subject" && multi && step !== "subjects") go("subjects");
    focusNext.current = { id: target === "subject" ? SUBJECT_FIELD_ID : detailsTarget(index), block: "center" };
    setRevealed((count) => count + 1);
  };
  /** Opens a subject's tab in the add-ons step and moves focus to it. */
  const openSubject = (index: number) => {
    const forSubject = selections[index]?.subject ?? null;
    setActiveId(forSubject);
    if (forSubject) {
      focusNext.current = { id: subjectTabId(forSubject), block: "center" };
      setRevealed((count) => count + 1);
    }
  };

  const top = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  const headingId = useId();
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    const box = top.current;
    const reduce = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (box && box.getBoundingClientRect().top < 0) box.scrollIntoView?.({ block: "start", behavior: reduce ? "auto" : "smooth" });
    document.getElementById(step === "plan" ? PLAN_HERO_ID : headingId)?.focus({ preventScroll: true });
  }, [step, headingId]);

  const go = (next: StepId, change: Update = {}) => {
    moved.current = true;
    update({ ...change, step: next === "plan" ? null : next });
  };
  // Until the products have loaded, the URL's products and variants are kept as they are, never dropped unread.
  // Only what changed is written, so a choice never undoes another made just before it. Each subject has its own keys.
  const writeSelectionAt = (index: number, next: AddonSelection) => {
    const was = quotes[index]?.selection ?? selectionAt(index);
    const change: Record<string, string | null> = {};
    const put = (key: string, value: string | null, before: string | null) => {
      if (value !== before) change[key] = value;
    };
    put(subjectParamKey("subject", index), next.subject ?? null, was.subject ?? null);
    if (addonModule) {
      put(subjectParamKey("variants", index), selectionToParam(next), selectionToParam(was));
      put(subjectParamKey("products", index), productsToParam(next.products), productsToParam(was.products));
    }
    // The AI Pro pass and credits aren't sold with a plan: a leftover in the URL is dropped with any change.
    put("pass", next.pass ? "1" : null, params.get("pass"));
    put("credits", next.credits ?? null, params.get("credits"));
    if (Object.keys(change).length) update(change);
  };
  const writeSelection = (next: AddonSelection) => writeSelectionAt(activeIndex, next);
  /** Every subject from the newest URL, so a choice made a moment ago is kept. */
  const latestSubjects = () => subjectSelectionsFromParams(latest()).selections.filter((entry) => entry.subject);
  /** Adds a subject the student chose in the subjects step (never assumed), as its own plan with nothing copied. */
  const addSubject = (id: string) => {
    // A subject the level doesn't sell (from an edited link) goes as soon as the student picks a real one.
    const now = latestSubjects().filter((entry) => !subjects || knownSubject(entry.subject));
    if (now.some((entry) => entry.subject === id) || now.length >= PLAN_MAX_SUBJECTS) return;
    // The URL names the subjects step too: a link to the add-ons without a subject opens here, and must stay here.
    update({ ...subjectSelectionsToParams([...now, { ...NO_ADDONS, subject: id }]), step: "subjects" });
    setNeedSubject(false);
  };
  /** Takes a subject out with its plan, answers and add-ons; every other subject stays as it is. */
  const removeSubject = (id: string) => {
    const left = latestSubjects().filter((entry) => entry.subject !== id);
    update({ ...subjectSelectionsToParams(left.length ? left : [NO_ADDONS]), step: "subjects" });
    if (activeId === id) setActiveId(null);
    // Its Predicted Papers choice in progress goes with it.
    setDrafts((all) => withoutKey(all, id));
  };
  /**
   * Puts one subject on another plan; every other subject keeps its own. Step 1's plan is stored as no plan of
   * its own. What the new plan includes is set up for the subject again, and a paid product it now includes is
   * left out, so nothing is charged twice.
   */
  const setSubjectPlan = (id: string, planId: StudentPlanId) => {
    if (!tier) return;
    const next = studentPlan(planId);
    const now = latestSubjects().map((entry) => {
      if (entry.subject !== id) return entry;
      const own = detailsFor(entry, next);
      const withLines = addonModule && level && own ? addonModule.resolvePlanProducts(board.slug, level, [...includedLineIds(own), ...entry.added, ...(entry.products ?? [])]) : lines;
      const kept = addonModule && catalogue && predicted && subjects ? normalizeSelection(next, entry, offerFor(own, withLines)) : entry;
      return { ...kept, pass: undefined, credits: undefined, plan: planId === tier.id ? null : planId };
    });
    update({ ...subjectSelectionsToParams(now), step: "subjects" });
  };
  /** Answers one of a subject's questions; answers to questions it no longer asks are dropped. */
  const setAnswer = (id: string, question: string, values: readonly string[]) => {
    const now = latestSubjects();
    const index = now.findIndex((entry) => entry.subject === id);
    if (index < 0) return;
    const asked = subjectDetails[selections.findIndex((entry) => entry.subject === id)]?.questions.map((entry) => entry.id) ?? [];
    const kept = Object.entries(now[index]!.answers ?? {}).filter(([key]) => asked.includes(key) && key !== question);
    update({ [subjectParamKey("answers", index)]: answersToParam({ ...Object.fromEntries(kept), [question]: values }) });
  };
  // Each subject's Predicted Papers options as the student left them (a purchase for one subject: one), kept while
  // they move between subjects and steps. What is bought is the purchase itself (the URL's selection, priced by
  // `planQuote`): a complete choice is put there the moment it is made, so its line, the subject's subtotal and the
  // total follow at once (owner brief "Fix Real-Time Pricing Updates — Predicted Papers Checkout", 19 Dec 2026), with
  // no "Add to purchase" button (owner brief "Checkout Flow & Predicted Papers", 18 Dec 2026).
  const [drafts, setDrafts] = useState<Readonly<Record<string, PredictedDraft>>>({});
  /** The draft key of the subject whose Predicted Papers choice is only part made, once the student tried to move on. */
  const [predictedFlag, setPredictedFlag] = useState<string | null>(null);
  /** A subject's draft key: its id, or "one" for a purchase for one subject. */
  const draftKey = (index: number) => (multi ? (selections[index]?.subject ?? `#${index}`) : "one");
  /** A subject's Predicted Papers line in the purchase now (one per subject), or null. */
  const predictedCommitted = (index: number): string | null => {
    const entry = quotes[index]?.selection ?? selections[index];
    if (!entry) return null;
    return lines.find((line) => entry.added.includes(line.id) && (!entry.subject || line.subjectId === entry.subject))?.id ?? null;
  };
  /**
   * The URL change that makes a subject's Predicted Papers in the purchase `line` (or none), in place of its line
   * before: one per subject, so moving on, going back or coming back from the review never adds a second. Built on
   * the URL just written, so choices made in quick succession (Arrow keys) each build on the one before. `was`: the
   * product's lines the purchase may still show until the change arrives (`PredictedDraft.was`).
   */
  const predictedChange = (index: number, product: PlanAddonProduct, line: string | null): { readonly change: Update; readonly was: readonly (string | null)[] } => {
    const shown = quotes[index]?.selection ?? selections[index];
    if (!shown) return { change: {}, was: [] };
    const newest = subjectSelectionsFromParams(latest()).selections[index];
    const committed = predictedCommitted(index);
    const kept = shown.added.filter((id) => id !== committed && predictedLineOf(product, [id]) === null);
    const key = subjectParamKey("variants", index);
    const value = selectionToParam({ ...shown, added: line ? [...kept, line] : kept });
    const was = [...new Set([predictedLineOf(product, shown.added), newest ? predictedLineOf(product, newest.added) : null])].filter((id) => id !== line);
    return { change: value === latest().get(key) ? {} : { [key]: value }, was };
  };
  /**
   * A Predicted Papers option chosen for the open subject. A complete choice is its line in the purchase at once (a
   * changed one replaces it); one not complete takes it out, as an incomplete choice is never charged. Null: another
   * product picked (a purchase for one subject), so the options chosen for the one before no longer apply.
   */
  const choosePredicted: PredictedChoose = (slug, selection) => {
    const key = draftKey(activeIndex);
    const product = predicted?.find((entry) => entry.slug === slug);
    if (!selection || !product) {
      setDrafts((all) => withoutKey(all, key));
      return;
    }
    const choice = predictedChoice(product, selection);
    const line = choice.kind === "ready" ? choice.lineId : null;
    const { change, was } = predictedChange(activeIndex, product, line);
    setDrafts((all) => ({ ...all, [key]: { slug, selection, line, was } }));
    if (Object.keys(change).length) update(change);
  };
  /**
   * Before the student moves on ("Next subject", or "Continue to review" from the last subject): a choice only part
   * made stops the move, saying what is missing, with "Clear choices" to go on without it. Nothing is added here: a
   * complete choice is already in the purchase, once. Nothing chosen stops nothing: Predicted Papers stay optional.
   * False when the move should stop.
   */
  const checkPredicted = (indices: readonly number[]): boolean => {
    const blocked = indices.flatMap((index) => {
      const draft = drafts[draftKey(index)];
      const product = draft ? predicted?.find((entry) => entry.slug === draft.slug) : undefined;
      if (!draft || !product) return [];
      const committed = predictedCommitted(index);
      const mine = committed && predictedLineOf(product, [committed]) ? committed : null;
      if (!predictedDraftApplies(product, draft, mine)) return [];
      const choice = predictedChoice(product, draft.selection);
      if (choice.kind === "none" || choice.kind === "ready") return [];
      return [{ index, slug: product.slug, groups: choice.kind === "partial" ? choice.missing.map((group) => group.id) : [] }];
    })[0];
    if (!blocked) {
      setPredictedFlag(null);
      return true;
    }
    setPredictedFlag(draftKey(blocked.index));
    if (blocked.index !== activeIndex) setActiveId(selections[blocked.index]?.subject ?? null);
    focusNext.current = { id: predictedOptionsId(blocked.slug), block: "center", groups: blocked.groups };
    setRevealed((count) => count + 1);
    return false;
  };
  /** Every subject, in order: what "Continue to review" checks. */
  const allIndices = selections.map((_, index) => index);
  /** "Clear choices": nothing chosen for the open subject, and its Predicted Papers out of the purchase at once. */
  const clearPredicted = (slug: string) => {
    const key = draftKey(activeIndex);
    const product = predicted?.find((entry) => entry.slug === slug);
    if (product) {
      const { change, was } = predictedChange(activeIndex, product, null);
      setDrafts((all) => ({ ...all, [key]: { slug, selection: predictedSelectionOf(product, null), line: null, was } }));
      if (Object.keys(change).length) update(change);
    } else {
      setDrafts((all) => withoutKey(all, key));
    }
    setPredictedFlag(null);
    // The button goes with the choice: focus moves to the first option.
    focusNext.current = { id: predictedOptionsId(slug), block: "nearest", groups: [] };
    setRevealed((count) => count + 1);
  };
  /**
   * A paid line out of the purchase (the summary's ×, or Remove under the options), by its quote line id. A subject's
   * Predicted Papers options go with their line, so the tiles show what is bought.
   */
  const removeLine = (index: number, lineId: string) => {
    const now = quotes[index]?.selection ?? selections[index];
    if (!now) return;
    writeSelectionAt(index, selectionWithout(now, lineId));
    const id = lineId.startsWith("added-") ? lineId.slice("added-".length) : null;
    const key = draftKey(index);
    const draft = drafts[key];
    if (id && draft && (draft.line === id || draft.was.includes(id))) setDrafts((all) => withoutKey(all, key));
  };
  /**
   * "Apply to both subjects" (owner brief, 19 Dec 2026): the open subject's complete Predicted Papers choice becomes
   * every other subject's choice, in that subject's own product at its own price, where it sells the same options
   * (`predictedSelectionFor`); the others keep theirs. Like a choice made on each tab, each is in the purchase at once,
   * in place of that subject's line before. Nothing else changes: no discount, no second exam session.
   */
  const applyPredicted: PredictedApply = (slug, choice) => {
    const source = predicted?.find((entry) => entry.slug === slug);
    if (!source) return [];
    const next: Record<string, PredictedDraft> = {};
    let change: Update = {};
    const outcomes = selections.flatMap((entry, index): PredictedApplied[] => {
      const label = subjectLabel(entry.subject);
      if (index === activeIndex || !label || !knownSubject(entry.subject)) return [];
      const own = quotes[index];
      if (!own || !addonsOpen(own) || !addonsFor(own.tier).length) return [{ subject: label, kind: "skipped", reason: "details" }];
      const target = predicted?.find((product) => product.subjectId === entry.subject);
      const mapped = target ? predictedSelectionFor(source, choice, target) : null;
      const picked = target && mapped ? predictedChoice(target, mapped.selection) : null;
      if (!target || !mapped || picked?.kind !== "ready") return [{ subject: label, kind: "skipped", reason: "not-offered" }];
      const written = predictedChange(index, target, picked.lineId);
      change = { ...change, ...written.change };
      next[draftKey(index)] = { slug: target.slug, selection: mapped.selection, line: picked.lineId, was: written.was };
      return [{ subject: label, kind: "applied", price: mapped.price }];
    });
    setDrafts((all) => ({ ...all, ...next }));
    if (Object.keys(change).length) update(change);
    return outcomes;
  };

  // The subjects step: a subject is needed before the add-ons.
  const [needSubject, setNeedSubject] = useState(false);
  const subjectsErrorId = useId();
  /**
   * On to the add-ons with the subjects chosen (a subject the level doesn't sell, from an edited link, is
   * dropped); without a subject, or with its variants or an essential answer missing, says which and moves there.
   */
  const continueToAddons = () => {
    if (!subjects) return;
    // None on sale at this level: nothing to choose, on to the add-ons.
    if (!subjects.length) return go("add-ons");
    const now = latestSubjects();
    const known = now.filter((entry) => knownSubject(entry.subject));
    if (!known.length) {
      setNeedSubject(true);
      focusNext.current = { id: SUBJECT_SEARCH_ID, block: "center" };
      setRevealed((count) => count + 1);
      return;
    }
    const lacking = quotes.findIndex((entry) => knownSubject(entry.selection.subject) && entry.problems.includes("details-required"));
    if (lacking >= 0) {
      setFlagDetails(true);
      focusNext.current = { id: detailsTarget(lacking), block: "center" };
      setRevealed((count) => count + 1);
      return;
    }
    go("add-ons", known.length === now.length ? {} : subjectSelectionsToParams(known));
  };
  /**
   * Continues to the review, or shows the first missing choice: the open subject's first, else the first
   * subject with one, its subject, then its questions.
   */
  const continueToReview = () => {
    if (!quote) return;
    if (ready) {
      go("review");
      return;
    }
    setFlag(true);
    const unready = (entry: PlanQuote) => !entry.selection.subject || entry.problems.includes("details-required");
    const index = quote && unready(quote) ? activeIndex : quotes.findIndex(unready);
    const target = quotes[index];
    if (!target) return;
    if (index !== activeIndex) setActiveId(target.selection.subject ?? null);
    if (multi && !knownSubject(target.selection.subject)) go("subjects");
    else if (!target.selection.subject) reveal("subject");
    else reveal("details", index);
  };
  // Step 3 walks the subjects one by one (owner, 17 Dec 2026: "Next subject … When no new subjects are there then
  // Continue to review"): the next subject's tab, else the review. Predicted Papers stay optional, so it never waits.
  const nextIndex = step === "add-ons" && multi && activeIndex + 1 < selections.length && selections[activeIndex + 1]?.subject ? activeIndex + 1 : null;
  const onward = () => {
    // The open subject's Predicted Papers first ("Next subject"), or every subject's before the review.
    if (!checkPredicted(nextIndex === null ? allIndices : [activeIndex])) return;
    if (nextIndex === null) {
      continueToReview();
      return;
    }
    const forSubject = selections[nextIndex]!.subject!;
    setActiveId(forSubject);
    focusNext.current = { id: subjectTabId(forSubject), block: "start" };
    setRevealed((count) => count + 1);
  };
  // Each subject's tab: its name and whether it is ready; its add-ons, for what removing it would take with it.
  const tabs: readonly SubjectTab[] = quotes.flatMap((entry) => {
    const id = entry.selection.subject;
    const label = subjectLabel(id);
    if (!id || !label) return [];
    return [
      {
        id,
        label,
        status: quoteReady(entry) ? "ready" : "required",
        addons: entry.lines.filter((line) => line.kind === "variant" || line.kind === "product").length + entry.held.length,
        // From the same quote the totals come from, so its dot and the "N of M added" count never disagree with them.
        predicted: predictedInPurchase(entry),
      } satisfies SubjectTab,
    ];
  });

  // The subjects chosen, each with its plan and its essential questions, for the subjects step and its bill.
  const chosenSubjects: readonly ChosenSubject[] = tabs.map((tab) => {
    const index = quotes.findIndex((entry) => entry.selection.subject === tab.id);
    const own = subjectDetails[index] ?? null;
    const answers = selections[index]?.answers ?? {};
    return {
      ...tab,
      plan: quotes[index]?.tier ?? tier!,
      answered: Object.keys(answers).filter((key) => own?.questions.some((question) => question.id === key)).length,
      questions: own?.questions ?? [],
      answers,
      missing: own?.missing ?? [],
      notes: own?.notes ?? [],
      decided: own ? decidedText(own) : null,
    };
  });
  const billQuotes = quotes.filter((entry) => tabs.some((tab) => tab.id === entry.selection.subject));
  const bill = tier ? purchaseQuote(tier, billQuotes, (id) => lineSubject.get(id) ?? null) : null;

  /**
   * The step's one primary action (owner brief "Checkout Flow & Predicted Papers", 18 Dec 2026): under the step, in
   * the purchase summary beside it and in the phone and tablet bar, each the same button with the same handler and
   * state, so none can differ. The Subjects and Predicted Papers steps have none under them (owner briefs, 19 Dec
   * 2026): the summary's button is the one, shown at every width (pricing.css). On Predicted Papers it reads "Next
   * subject" until the last subject, then "Continue to review", and stops on a half-made choice as before. `waiting`:
   * not ready yet; pressing it says what is missing and where.
   */
  const action: StepActionDef | null =
    step === "subjects"
      ? { label: "Continue to Predicted Papers", short: "Continue", waiting: needsSubject && (!tabs.length || detailsNeeded) }
      : step === "add-ons"
        ? { label: nextIndex === null ? "Continue to review" : "Next subject", waiting: nextIndex === null && !ready }
        : null;
  /** What the step's action does: the same handler wherever the button shows. */
  const runAction = () => (step === "subjects" ? continueToAddons() : onward());
  const sideAction = action ? <StepAction action={action} place="side" onRun={runAction} /> : null;

  // The billing card beside the subjects (a plain bill: owner brief "Simplify the Subject Selection Page", 17 Dec
  // 2026) and the add-ons, and the phone's sticky total with Continue.
  const fromSubjects = step === "subjects";
  const side =
    tier && level && quote ? (
      <aside className="spcw-side" aria-label={fromSubjects || (order && order.subjects.length > 1) ? "Your purchase" : `Your ${quote.tier.name} plan`}>
        {fromSubjects ? (
          <SubjectsBill board={board} level={level} order={bill} labelOf={(entry) => subjectLabel(entry.selection.subject) ?? "Subject"} action={sideAction} />
        ) : order && order.subjects.length > 1 ? (
          <PurchasePreview
            board={board}
            level={level}
            order={order}
            active={activeIndex}
            labelOf={(entry) => subjectLabel(entry.selection.subject) ?? "Subject not chosen yet"}
            statusOf={(entry) => tabs.find((tab) => tab.id === entry.selection.subject)?.status ?? "required"}
            onEdit={(index) => openSubject(index)}
            onRemove={removeLine}
            action={sideAction}
          />
        ) : (
          <PlanPreview
            board={board}
            level={level}
            quote={quote}
            subject={subject?.label ?? null}
            onRemove={(lineId) => removeLine(activeIndex, lineId)}
            action={sideAction}
            multi={multi}
          />
        )}
      </aside>
    ) : null;
  const shown = fromSubjects ? bill : order;
  const noneChosen = fromSubjects && !billQuotes.length;
  const barLabel = !noneChosen && shown && purchaseHasSamplePrices(shown) ? "Demo total" : "Total";
  const barTotal = noneChosen ? "None yet" : shown?.total ? priceAmountLabel(shown.total) : "Not available";

  return (
    // `data-step` lets the page hide its hero, comparison and questions after step 1 (pricing.css, owner 17 Dec 2026).
    <div className="pcfg spcw" ref={top} data-step={step}>
      {purchase ? <div className="pcfg__for">{purchase.banner}</div> : null}
      <Stepper
        steps={steps}
        current={step}
        multi={multi}
        isDone={isDone}
        // Every complete Predicted Papers choice is in the purchase already; a step opened only to see it never stops for one part made.
        onGo={(next) => go(next)}
      />

      <div className="spcw-panel" key={step}>
        {step === "plan" ? (
          <>
            {/* No "Choose your Student Plan" block and no level heading here (owner, 15 Dec 2026): the hero's title names
                the level, the board and level come from the header, and the terms sit with the payment summary in step 3. */}
            {level ? (
              <div className="spcw-plans">
                <div className="spc-grid" data-count={STUDENT_PLAN_TIERS.length}>
                  {STUDENT_PLAN_TIERS.map((entry) => (
                    <PlanCard
                      key={entry.id}
                      tier={entry}
                      quote={planQuote(entry, entry.id === tier?.id ? selection : { included: null, added: [] }, offerFor(entry.id === tier?.id ? detailsFor(selection, entry) : null))}
                      purchaseText={entry.id === tier?.id && onePlan && order && order.subjects.length > 1 ? purchaseCardText(order) : undefined}
                      chosen={entry.id === tier?.id}
                      access={planAccessLine(board)}
                      board={board.slug}
                      // Another plan here puts every subject on it (each can then be changed in step 2); the same plan keeps each subject's own.
                      onChoose={() => go(multi ? "subjects" : "add-ons", { plan: entry.id, ...(entry.id === tier?.id ? {} : everySubjectOnStepOnePlan) })}
                    />
                  ))}
                </div>
                {/* The comparison table is only on the plans page. */}
                {purchase ? null : (
                  <p className="spc-compare">
                    <a href={`#${COMPARE_ID}`} onClick={jumpToComparison}>
                      Compare all features
                      <ArrowDown width={16} height={16} strokeWidth={2} aria-hidden="true" />
                    </a>
                  </p>
                )}
                <p className="spc-foot">
                  {multi
                    ? `Each Student Plan covers one subject at one exam board and level (${board.code} ${level.name} here): you choose your subjects in step 2, each its own plan, and pay for them together.`
                    : `Each Student Plan covers one subject at one exam board and level (${board.code} ${level.name} here): you choose the subject in step 2, and can add products for other subjects there.`} Each plan is a one-time payment and covers it until {PLAN_ACCESS_UNTIL}. Prices are in US dollars. Past papers and MCQ practice stay free, with or without a plan. Predicted Papers aren&rsquo;t part of any plan: add them for your subjects in step 3, at their <Link href={routes.products()}>shop prices</Link>.
                </p>
              </div>
            ) : (
              <p className="pcfg__wait">No Student Plans are listed for {board.code} yet.</p>
            )}
          </>
        ) : null}

        {needs ? (
          <StepAhead
            step={step}
            needs={needs}
            multi={multi}
            headingId={headingId}
            unfinished={needs === "subjects" && hasSubject}
            why={needs === "add-ons" && tier && order?.problems[0] ? problemText(order.problems[0], tier, multi) : null}
            onGo={(next) => go(next)}
          />
        ) : null}

        {step === "subjects" && !needs && tier && level && quote ? (
          <div className="spcw-cols">
            <section className="spcw-main" aria-labelledby={headingId}>
              <h2 id={headingId} tabIndex={-1} className="spcw-h">
                {STEP_HEADINGS.subjects}
              </h2>
              <p className="spcw-lede">
                Select your subjects, then choose a Student Plan and your paper variants for each one. What each plan includes is set up for you; you can add Predicted Papers in the next step.
              </p>
              <SubjectChooser
                tier={tier}
                plans={STUDENT_PLAN_TIERS}
                boardCode={board.code}
                levelName={level.name}
                subjects={subjects}
                popular={popular}
                chosen={chosenSubjects}
                max={PLAN_MAX_SUBJECTS}
                missing={needSubject}
                errorId={subjectsErrorId}
                onAdd={addSubject}
                onRemove={removeSubject}
                onPlan={setSubjectPlan}
                flagDetails={flagDetails}
                onAnswer={setAnswer}
                back={
                  <button type="button" className="spcw-back" onClick={() => go("plan")}>
                    <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
                    Change plan
                  </button>
                }
              />
              {/* No action under the list (owner brief, 19 Dec 2026): the summary's is the step's one, at every width. */}
            </section>
            {side}
            <ActionBar label={barLabel} total={barTotal}>
              {action ? <StepAction action={action} place="bar" onRun={runAction} /> : null}
            </ActionBar>
          </div>
        ) : null}

        {step === "add-ons" && !needs && tier && level && quote ? (
          <div className="spcw-cols">
            <section className="spcw-main" aria-labelledby={headingId}>
              <h2 id={headingId} tabIndex={-1} className="spcw-h">
                {STEP_HEADINGS["add-ons"]}
              </h2>
              <p className="spcw-lede">
                {multi
                  ? "Each subject's plan is set up for you. Add Predicted Papers for any of your subjects if you'd like."
                  : "Your plan is set up for you. Add Predicted Papers for your subject if you'd like."}
              </p>
              <div className="spcw-addons">
                <SubjectPicker
                  tier={subjectTier}
                  levelName={`${board.code} ${level.name}`}
                  subjects={subjects}
                  subject={subject}
                  flag={flag}
                  onChange={(id) => writeSelection({ ...quote.selection, subject: id })}
                  tabs={
                    multi && subject
                      ? {
                          tabs,
                          active: subject.id,
                          price: priceLabel(subjectTier.price),
                          onSelect: (id) => setActiveId(id),
                          onEdit: () => go("subjects"),
                        }
                      : undefined
                  }
                />
                {/* The open subject's own plan (its tab's panel): its Predicted Papers. */}
                <div
                  className="spcw-addons__panel"
                  {...(multi && subject ? { role: "tabpanel", id: SUBJECT_PANEL_ID, "aria-labelledby": subjectTabId(subject.id) } : {})}
                >
                {purchase?.subjectNote?.(subjectId)}
                {/* A purchase for one subject (no subjects step) chooses its variants and answers here, beside the subject. */}
                {!multi && subject && chosenSubjects[0] ? (
                  <SubjectDetails
                    subject={{ ...chosenSubjects[0], decided: null }}
                    plan={subjectTier}
                    flag={flagDetails}
                    onAnswer={(question, values) => setAnswer(subject.id, question, values)}
                  />
                ) : null}
                {(() => {
                  // Open, with no fold and no fine print (owner, 17 Dec 2026: "no bullshit details there"): one selling line,
                  // then the subject's variants and their shop prices.
                  const addedLines = lines.filter((line) => quote.selection.added.includes(line.id));
                  const predictedCards = addonsFor(subjectTier).length ? (
                    <PredictedPicker
                      tier={subjectTier}
                      products={predicted}
                      subject={subject}
                      added={addedLines}
                      locked={!addonsOpen(quote)}
                      waiting={quote.held.map((line) => line.id)}
                      quote={quote}
                      onReveal={(target) => reveal(target)}
                      scoped={multi}
                      committed={predictedCommitted(activeIndex)}
                      draft={drafts[draftKey(activeIndex)] ?? null}
                      flagged={predictedFlag === draftKey(activeIndex)}
                      onChoose={choosePredicted}
                      onClear={clearPredicted}
                      onRemove={(id) => removeLine(activeIndex, `added-${id}`)}
                      applyAll={multi && tabs.length > 1 ? { count: tabs.length, onApply: applyPredicted } : undefined}
                    />
                  ) : null;
                  // Step 3 offers Predicted Papers only, for the open subject, at the shop's own prices (owner, 17 Dec
                  // 2026: "remove everything and just have the predicted papers of selected subjects"). What the plan
                  // includes is listed in the summary beside it and in the review.
                  return (
                    <section className="spcw-addons__group" aria-labelledby={`${headingId}-opt`}>
                      <div className="spcw-addons__head">
                        <h3 className="spcw-addons__h" id={`${headingId}-opt`}>
                          Predicted Papers
                        </h3>
                        {/* Owner's words, 18 Dec 2026. */}
                        <p className="spcw-addons__lede">Predicted Papers are optional add-ons and are charged separately from your Student Plan.</p>
                        {/* Owner-supplied claim (17 Dec 2026), not yet evidenced: see docs/STATUS.md. */}
                        <p className="spcw-addons__lede">Up to 99% accurate predictions{subject ? ` for ${subject.label}` : ""}.</p>
                      </div>
                      {!predicted ? <p className="spcw-prod__wait">Loading Predicted Papers…</p> : predictedCards}
                    </section>
                  );
                })()}
                </div>
              </div>
              <div className="spcw-nav">
                <button type="button" className="spcw-back" onClick={() => go(multi ? "subjects" : "plan")}>
                  <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
                  {multi ? "Back to subjects" : "Change plan"}
                </button>
                {/* No action under the card (owner, 19 Dec 2026): the summary's is the step's one, at every width. */}
              </div>
            </section>
            {side}
            <ActionBar label={barLabel} total={barTotal}>
              {action ? <StepAction action={action} place="bar" onRun={runAction} /> : null}
            </ActionBar>
          </div>
        ) : null}

        {step === "review" && !needs && tier && level && quote && order ? (
          order.subjects.length > 1 ? (
            <PurchaseReview
              board={board}
              level={level}
              order={order}
              labelOf={(entry) => subjectLabel(entry.selection.subject) ?? "Subject not chosen"}
              ready={ready}
              headingId={headingId}
              onEdit={(next) => go(next)}
              onEditSubjects={() => go("subjects")}
              onEditSubject={(index) => {
                setActiveId(order.subjects[index]?.selection.subject ?? null);
                go("add-ons");
              }}
            />
          ) : (
            <Review
              board={board}
              level={level}
              quote={quote}
              subject={subject?.label ?? null}
              ready={ready}
              headingId={headingId}
              checkoutHref={purchase?.checkoutHref ?? planCheckoutHref}
              onEdit={(next) => go(next)}
              onEditSubjects={multi ? () => go("subjects") : undefined}
              multi={multi}
            />
          )
        ) : null}
      </div>

      {step === "plan" ? <PlanNotes /> : null}
    </div>
  );
}

/* ---------- The subjects step: what each subject's plan is set up for ---------- */

/**
 * What a subject's included products are set up for, once nothing is left to answer (owner brief "Simplify
 * Student Plan Checkout", 17 Dec 2026): "Paper 2 and Paper 4, Variant 1 and Variant 2", the papers in every
 * variant chosen. Null while something is missing or the subject's papers aren't known.
 */
function decidedText(details: SubjectPlanDetails): string | null {
  if (details.missing.length || !details.papers?.length) return null;
  const papers = details.papers.map((paper) => paper.label);
  const variants = details.variants.flatMap((variant) => (variant ? [`Variant ${variant.replace(/^v/, "")}`] : []));
  return [listText(papers), variants.length ? listText(variants) : null].filter(Boolean).join(", ");
}

/* ---------- The live preview and the order ---------- */

const PREVIEW_INCLUDED = 5;

/** What the plan includes, as its card lists it (`planBenefits`; never Predicted Papers). */
function includedRows(tier: StudentPlanTier): readonly string[] {
  const { own, also } = planBenefits(tier);
  return [...own, ...also].map((feature) => feature.name);
}

/** What the chosen add-ons unlock beyond the plan (never a benefit the plan already has). */
function unlockedRows(quote: PlanQuote): readonly string[] {
  const rows: string[] = [];
  if (quote.selection.pass) rows.push(...addonUnlocks(quote.tier, aiAddon("ai-pro-pass")).map((feature) => feature.name));
  if (quote.selection.credits) rows.push("More AI after your plan’s usage limit");
  return rows;
}

function lineAmount(line: PlanQuote["lines"][number]): string {
  if (line.included) return "Included";
  if (line.kind === "discount" && line.price?.amount) return `−${priceAmountLabel({ ...line.price, amount: -line.price.amount })}`;
  return line.price ? priceAmountLabel(line.price) : "Price at checkout";
}

function Included({ tier, collapsed = false }: { tier: StudentPlanTier; collapsed?: boolean }) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const rows = includedRows(tier);
  if (collapsed) {
    // The summary beside step 2: one line until asked (owner, 15 Dec 2026: add-ons and price first;
    // 16 Dec 2026: the complete included benefits, compact and expandable).
    return (
      <div className="spcw-group">
        <button type="button" className="spcw-link" aria-expanded={open} aria-controls={listId} onClick={() => setOpen((value) => !value)}>
          {open ? `Hide what ${tier.name} includes` : `What ${tier.name} includes · ${rows.length} features`}
        </button>
        <ul className="spcw-ticks" id={listId} hidden={!open}>
          {rows.map((row) => (
            <li key={row}>
              <Check width={16} height={16} strokeWidth={2.4} aria-hidden="true" />
              {row}
            </li>
          ))}
        </ul>
      </div>
    );
  }
  return (
    <div className="spcw-group">
      <p className="spcw-group__h">Included with your plan</p>
      <ul className="spcw-ticks" id={listId}>
        {rows.map((row, index) => (
          <li key={row} hidden={!open && index >= PREVIEW_INCLUDED}>
            <Check width={16} height={16} strokeWidth={2.4} aria-hidden="true" />
            {row}
          </li>
        ))}
      </ul>
      {rows.length > PREVIEW_INCLUDED ? (
        <button type="button" className="spcw-link" aria-expanded={open} aria-controls={listId} onClick={() => setOpen((value) => !value)}>
          {open ? "Show fewer" : `View all ${rows.length} included features`}
        </button>
      ) : null}
    </div>
  );
}

function Totals({ quote, multi = true }: { quote: PlanQuote; /** False for a purchase for someone else: its step names differ. */ multi?: boolean }) {
  const sample = quoteHasSamplePrices(quote);
  // No charged add-on: "None", never "$0.00" (Batch 5).
  const addons = quote.lines.some((line) => line.kind !== "plan" && line.kind !== "discount" && !line.included);
  return (
    <div className="spcw-totals" aria-live="polite">
      <p>
        <span>
          {quote.tier.name} Student Plan{variantsText(quote)}
        </span>
        <span className="pc-tabular">{priceAmountLabel(quote.planPrice)}</span>
      </p>
      <p>
        <span>Predicted Papers</span>
        <span className="pc-tabular">{!addons ? "None" : quote.addonTotal ? priceAmountLabel(quote.addonTotal) : "Price at checkout"}</span>
      </p>
      {/* Always shown, so the order says plainly that nothing is taken off (none is approved yet). */}
      <p>
        <span>Discounts</span>
        <span className="pc-tabular">{quote.savings ? `−${priceAmountLabel(quote.savings)}` : "None"}</span>
      </p>
      <p className="spcw-totals__total">
        {/* A total with a sample add-on price is a demo total (fixture environment only, Batch 5). */}
        <span>
          {sample ? "Demo total" : "Total"}
          {sample ? <span className="tag tag--amber">Sample</span> : null}
        </span>
        <span className="pc-tabular">{quote.total ? priceAmountLabel(quote.total) : "Not available"}</span>
      </p>
      {sample ? <p className="pcfg__note">Includes sample Predicted Papers prices for this demo. The Student Plan price is the real price.</p> : null}
      {quote.total && quote.problems.length ? <p className="pcfg__note">The total so far. Checkout needs the remaining choices below.</p> : null}
      {quote.problems.length ? (
        <ul className="pcfg__why">
          {quote.problems.map((problem) => (
            <li key={problem}>{problemText(problem, quote.tier, multi)}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/**
 * One summary line's words: its name, then one muted line with the "Sample" tag and its options, so a
 * long list stays compact (owner brief "Live Add-ons Summary & Dynamic Pricing", 16 Dec 2026).
 */
function LineText({
  line,
  detail,
  status,
  name = line.label,
}: {
  line: PlanQuote["lines"][number];
  detail: ReactNode;
  /** A tag after the name, such as "Added". */
  status?: ReactNode;
  /** The name shown, when not the line's own label. */
  name?: string;
}) {
  return (
    <span className="spcw-line">
      <span>
        {/* The tag runs on after the name's last word, never alone on a line of its own. */}
        {status ? (
          <span>
            {name} {status}
          </span>
        ) : (
          name
        )}
      </span>
      {line.sample || detail ? (
        <span className="spcw-line__sub">
          {line.sample ? <span className="tag tag--amber">Sample</span> : null}
          {line.sample && detail ? " " : null}
          {detail}
        </span>
      ) : null}
    </span>
  );
}

function AddonLines({ quote, details = false }: { quote: PlanQuote; details?: boolean }) {
  const lines = quote.lines.filter((line) => line.kind !== "plan");
  if (!lines.length) return <p className="spcw-empty">No Predicted Papers added.</p>;
  const detail = (line: PlanQuote["lines"][number]) =>
    !details
      ? null
      : line.kind === "pass"
        ? addonUnlocks(quote.tier, aiAddon("ai-pro-pass")).map((feature) => feature.name).join(", ")
        : line.kind === "credits"
          ? "Used only after your plan’s AI usage limit"
          : (line.detail ?? null);
  return (
    <ul className="pcfg__lines">
      {lines.map((line) => (
        <li key={line.id}>
          <LineText line={line} detail={detail(line)} />
          <span className="pc-tabular">{lineAmount(line)}</span>
        </li>
      ))}
    </ul>
  );
}

/** The lines of the live summary a student can take out again: paid variants and products. */
const REMOVABLE: ReadonlySet<PlanQuote["lines"][number]["kind"]> = new Set(["variant", "product"]);

/**
 * A line's name under the summary's "Your Predicted Papers": a subject's Predicted Papers by the subject alone (owner,
 * 19 Dec 2026: "Predicted Papers:" before it repeated the heading). Its Remove button keeps the whole label.
 */
const cartName = (line: PlanQuote["lines"][number]) =>
  line.category === "predicted-papers" && line.label.startsWith(PREDICTED_LINE_PREFIX) ? line.label.slice(PREDICTED_LINE_PREFIX.length) : line.label;

/**
 * Step 2's paid add-ons as a live cart (owner brief "Live Add-ons Summary & Dynamic Pricing", 16 Dec
 * 2026): each with its options, price and a Remove that changes the same selection as step 2's own.
 * After Remove, focus moves to the next line's Remove, else the one before, else the list's heading.
 */
function CartLines({ quote, onRemove }: { quote: PlanQuote; onRemove: (lineId: string) => void }) {
  // Charged add-ons, then any waiting, uncharged, for the plan's set-up (owner, 16 Dec 2026): kept and removable.
  const lines = [...quote.lines.filter((line) => line.kind !== "plan" && !line.included && line.kind !== "discount"), ...quote.held];
  const held = new Set(quote.held.map((line) => line.id));
  const headingId = useId();
  const listRef = useRef<HTMLUListElement>(null);
  const pending = useRef<number | null>(null);
  useEffect(() => {
    const index = pending.current;
    if (index === null) return;
    pending.current = null;
    const buttons = listRef.current?.querySelectorAll<HTMLButtonElement>(".spcw-cart__remove");
    const next = buttons?.[Math.min(index, buttons.length - 1)];
    (next ?? document.getElementById(headingId))?.focus();
  }, [lines.length, headingId]);
  return (
    <div className="spcw-group">
      <p className="spcw-group__h" id={headingId} tabIndex={-1}>
        Your Predicted Papers
      </p>
      {lines.length ? (
        <ul className="pcfg__lines spcw-cart" aria-labelledby={headingId} ref={listRef}>
          {lines.map((line, index) => (
            <li key={line.id}>
              <LineText
                line={line}
                name={cartName(line)}
                detail={line.detail ?? null}
                // A subject's Predicted Papers in the purchase (owner brief, 19 Dec 2026): "Added" beside the line, going
                // with it; never on one waiting uncharged.
                status={
                  !held.has(line.id) && isPredictedLine(line) ? (
                    <span className="tag tag--green spcw-line__added">
                      <span className="sr-only">, </span>
                      Added
                    </span>
                  ) : null
                }
              />
              {held.has(line.id) ? <span className="tag">Not charged yet</span> : <span className="pc-tabular">{lineAmount(line)}</span>}
              {REMOVABLE.has(line.kind) ? (
                <button
                  type="button"
                  className="spcw-prod__remove spcw-cart__remove"
                  aria-label={`Remove ${line.label}${line.detail ? `, ${line.detail}` : ""}`}
                  onClick={() => {
                    pending.current = index;
                    onRemove(line.id);
                  }}
                >
                  <X width={16} height={16} strokeWidth={2.4} aria-hidden="true" />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="spcw-empty">No Predicted Papers added yet.</p>
      )}
      {held.size ? (
        <p className="spcw-cart__note">
          {"Predicted Papers marked “Not charged yet” wait until your subject and its details are chosen. Then each is charged at its own price."}
        </p>
      ) : null}
      {quote.alreadyIncluded.length ? (
        <div className="spcw-cart__note">
          <p id={`${headingId}-in`}>Already in {quote.tier.name}, so not charged:</p>
          <ul aria-labelledby={`${headingId}-in`}>
            {quote.alreadyIncluded.map((line) => (
              <li key={line.id}>
                {line.label}
                {line.detail ? <span> · {line.detail}</span> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function PlanPreview({
  board,
  level,
  quote,
  subject,
  onRemove,
  action,
  multi = true,
}: {
  board: ExamBoardCandidate;
  level: PlanLevel;
  quote: PlanQuote;
  /** The plan's subject ("Mathematics 4024"), or null before it is chosen. */
  subject: string | null;
  onRemove: (lineId: string) => void;
  /** The step's own action (`StepAction`), at the card's foot. */
  action?: ReactNode;
  /** False for a purchase for someone else, whose steps have no Subjects step. */
  multi?: boolean;
}) {
  const { tier } = quote;
  const unlocked = unlockedRows(quote);
  return (
    <div className="spcw-sum">
      <div className="spcw-sum__head">
        <p className="spcw-sum__eyebrow">Your plan</p>
        <p className="spcw-sum__name">{tier.name}</p>
        <p className="spcw-sum__for">
          {board.code} · {level.name}
        </p>
        <p className="spcw-sum__subject" data-missing={subject ? undefined : ""}>
          {subject ?? "Subject not chosen yet"}
        </p>
        {/* The subject's chosen variants under it (owner, 17 Dec 2026: "no need to show whats included"; brief 18 Dec 2026). */}
        {chosenVariantsText(quote) ? <p className="spcw-sum__variants">{chosenVariantsText(quote)}</p> : null}
        {/* The subject's Student Plan charge, every variant counted, apart from any Predicted Papers (owner, 18 Dec 2026). */}
        <p className="spcw-sum__base">
          <span className="spcw-sum__amount" data-neutral={tier.neutral ? "" : undefined}>
            {priceLabel(quote.planPrice)}
          </span>{" "}
          {tier.priceUnit}
        </p>
      </div>
      {/* The add-ons and the price first (owner, 15 Dec 2026); the plan's benefits one click away (16 Dec 2026). */}
      <Included tier={tier} collapsed />
      {unlocked.length ? (
        <div className="spcw-group">
          <p className="spcw-group__h">Unlocked through your add-ons</p>
          <ul className="spcw-ticks" data-added="">
            {unlocked.map((row) => (
              <li key={row}>
                <Check width={16} height={16} strokeWidth={2.4} aria-hidden="true" />
                {row}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {/* No list of what the plan includes here (owner, 17 Dec 2026: "no need to show whats included"): what is charged. */}
      <CartLines quote={quote} onRemove={onRemove} />
      <SummaryFoot action={action}>
        <Totals quote={quote} multi={multi} />
      </SummaryFoot>
    </div>
  );
}

/**
 * The phone and tablet bar, kept in view at the foot of the screen: the total and the step's own action (the page's
 * own button does the same, so screen readers skip the bar).
 */
function ActionBar({ label, total, children }: { label: string; total: string; children: ReactNode }) {
  return (
    <div className="spcw-bar" aria-hidden="true">
      <span className="spcw-bar__total">
        <span>{label}</span>
        <b className="pc-tabular">{total}</b>
      </span>
      {children}
    </div>
  );
}

/** The step's action at the foot of the purchase summary, pinned there while a long summary scrolls (desktop). */
function SummaryFoot({ children, action }: { children?: ReactNode; action?: ReactNode }) {
  if (!action) return <>{children}</>;
  return (
    <div className="spcw-sum__foot">
      {children}
      <div className="spcw-sum__act">{action}</div>
    </div>
  );
}

/**
 * The billing card in the subjects step (owner brief "Simplify the Subject Selection Page", 17 Dec 2026): a plain
 * bill, nothing to set up. The total at the top, then each subject with its plan and price, then the total again.
 * It changes as soon as a subject is selected or removed, or its plan changed. Add-ons chosen earlier, if any,
 * are one line, so the bill still adds up. Never "$0.00" (Batch 5): with no subject, "None yet".
 */
function SubjectsBill({
  board,
  level,
  order,
  labelOf,
  action,
}: {
  board: ExamBoardCandidate;
  level: PlanLevel;
  order: PurchaseQuote | null;
  labelOf: (quote: PlanQuote) => string;
  /** The step's own action (`StepAction`), at the card's foot. */
  action?: ReactNode;
}) {
  const count = order?.subjects.length ?? 0;
  const total = count && order?.total ? priceAmountLabel(order.total) : null;
  const sample = Boolean(order && count && purchaseHasSamplePrices(order));
  return (
    <div className="spcw-sum">
      <div className="spcw-sum__head">
        <p className="spcw-sum__eyebrow">Your purchase</p>
        <p className="spcw-sum__for">
          {board.code} · {level.name}
        </p>
        <p className="spcw-sum__subject" data-missing={count ? undefined : ""}>
          {count ? `${count} ${count === 1 ? "subject" : "subjects"}` : "No subjects selected yet"}
        </p>
        <p className="spcw-sum__base">
          {total ? (
            <>
              <span className="spcw-sum__amount">{total}</span> USD · one-time
            </>
          ) : (
            <span className="spcw-sum__amount" data-neutral="">
              {count ? "Not available" : "None yet"}
            </span>
          )}
        </p>
      </div>
      <div className="spcw-totals" aria-live="polite">
        {order?.subjects.map((quote) => (
          <p key={quote.selection.subject ?? labelOf(quote)} className="spcw-bill">
            <span className="spcw-bill__name">{labelOf(quote)}</span>
            <span className="spcw-bill__plan">
              {quote.tier.name}
              {variantsText(quote)} — <span className="pc-tabular">{priceAmountLabel(quote.planPrice)}</span>
            </span>
          </p>
        ))}
        {count && order?.hasAddons ? (
          <p>
            <span>Predicted Papers</span>
            <span className="pc-tabular">{order.addonTotal ? priceAmountLabel(order.addonTotal) : "Price at checkout"}</span>
          </p>
        ) : null}
        {count && order?.savings ? (
          <p>
            <span>Discounts</span>
            <span className="pc-tabular">−{priceAmountLabel(order.savings)}</span>
          </p>
        ) : null}
        <p className="spcw-totals__total">
          <span>
            {sample ? "Demo total" : "Total"}
            {sample ? <span className="tag tag--amber">Sample</span> : null}
          </span>
          <span className="pc-tabular">{total ?? (count ? "Not available" : "None yet")}</span>
        </p>
      </div>
      <SummaryFoot action={action} />
    </div>
  );
}

/* ---------- Several subjects in one purchase (owner brief "Multi-Subject Student Plans", 16 Dec 2026) ---------- */

const SUBJECT_STATUS_TEXT = {
  required: "Details needed",
  ready: "",
} as const;

type SubjectStatus = keyof typeof SUBJECT_STATUS_TEXT;

/** The chosen plan card's line for a purchase of several subjects: "3 subjects · $387 in all". */
function purchaseCardText(order: PurchaseQuote): string {
  const count = `${order.subjects.length} subjects`;
  if (!order.total) return `${count} · total at checkout`;
  return purchaseHasSamplePrices(order) ? `${count} · demo total ${priceAmountLabel(order.total)} with sample Predicted Papers prices` : `${count} · ${priceAmountLabel(order.total)} in all`;
}

/** The plans row: "Student Plans (3 × $99)", or with different plans, "Student Plans (3 subjects)". */
function planCountText(order: PurchaseQuote): string {
  const [first] = order.subjects;
  const same = first && order.subjects.every((quote) => quote.tier.id === first.tier.id && quote.planVariants === first.planVariants);
  return same ? `Student Plans (${order.subjects.length} × ${priceLabel(first.planPrice)})` : `Student Plans (${order.subjects.length} subjects)`;
}

/** The paper variants chosen for a plan's subject, "Variant 1, Variant 2"; null before any is chosen. */
function chosenVariantsList(quote: Pick<PlanQuote, "selection">): string | null {
  const ids = quote.selection.answers?.variants ?? [];
  return ids.length ? ids.map((id) => (/^v\d+$/.test(id) ? `Variant ${id.slice(1)}` : id)).join(", ") : null;
}

/**
 * What a plan's variants are for, "Study resources for Variant 1, Variant 2": the plan's own included resources,
 * never Predicted Papers, which are charged apart (owner, 18 Dec 2026). Null before any is chosen.
 */
function chosenVariantsText(quote: Pick<PlanQuote, "selection">): string | null {
  const list = chosenVariantsList(quote);
  return list ? `Study resources for ${list}` : null;
}

/** " · 2 variants" after a plan's name where it covers more than one paper variant, each at the plan's price. */
function variantsText(quote: Pick<PlanQuote, "planVariants" | "tier">): string {
  return quote.planVariants > 1 ? ` · ${quote.planVariants} variants × ${priceLabel(quote.tier.price)}` : "";
}

/** What still keeps a purchase from checkout, subject by subject, in words. */
function purchaseProblemRows(order: PurchaseQuote, labelOf: (quote: PlanQuote) => string): string[] {
  const { tier } = order;
  const rows: string[] = [];
  for (const entry of order.subjects) {
    if (!entry.selection.subject) rows.push(quoteProblemText("subject-required", entry.tier));
    else if (entry.problems.includes("details-required")) rows.push(`Choose the variants and answer the questions about ${labelOf(entry)} on the Subjects step before checkout.`);
  }
  for (const problem of order.problems) if (problem !== "subject-required" && problem !== "details-required") rows.push(quoteProblemText(problem, tier));
  return rows;
}

/**
 * The payment summary of a purchase of several subjects: the plans (the plan's price once per subject), the
 * additional products of every subject, discounts (none is approved) and the one total.
 */
function PurchaseTotals({ order, labelOf }: { order: PurchaseQuote; labelOf: (quote: PlanQuote) => string }) {
  const sample = purchaseHasSamplePrices(order);
  const rows = purchaseProblemRows(order, labelOf);
  return (
    <div className="spcw-totals" aria-live="polite">
      <p>
        <span>{planCountText(order)}</span>
        <span className="pc-tabular">{order.planTotal ? priceAmountLabel(order.planTotal) : "Not set"}</span>
      </p>
      <p>
        <span>Predicted Papers</span>
        <span className="pc-tabular">{!order.hasAddons ? "None" : order.addonTotal ? priceAmountLabel(order.addonTotal) : "Price at checkout"}</span>
      </p>
      <p>
        <span>Discounts</span>
        <span className="pc-tabular">{order.savings ? `−${priceAmountLabel(order.savings)}` : "None"}</span>
      </p>
      <p className="spcw-totals__total">
        <span>
          {sample ? "Demo total" : "Total"}
          {sample ? <span className="tag tag--amber">Sample</span> : null}
        </span>
        <span className="pc-tabular">{order.total ? priceAmountLabel(order.total) : "Not available"}</span>
      </p>
      {sample ? <p className="pcfg__note">Includes sample Predicted Papers prices for this demo. The Student Plan price is the real price.</p> : null}
      {order.total && rows.length ? <p className="pcfg__note">The total so far. Checkout needs the remaining choices below.</p> : null}
      {rows.length ? (
        <ul className="pcfg__why">
          {rows.map((row) => (
            <li key={row}>{row}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** One subject in the live summary: its plan, what it includes, its add-ons and subtotal, folding away; Edit opens its tab. */
function SubjectGroup({
  quote,
  label,
  status,
  open,
  onToggle,
  onEdit,
  onRemove,
}: {
  quote: PlanQuote;
  label: string;
  /** As its tab says (`SubjectTab.status`). */
  status: SubjectStatus;
  open: boolean;
  onToggle: () => void;
  /** Opens the subject's tab. */
  onEdit: () => void;
  onRemove: (lineId: string) => void;
}) {
  const bodyId = useId();
  const nameId = useId();
  return (
    <section className="spcw-sgroup" data-open={open ? "" : undefined} aria-labelledby={nameId}>
      <div className="spcw-sgroup__head">
        <button type="button" id={nameId} className="spcw-sgroup__toggle" aria-expanded={open} aria-controls={bodyId} onClick={onToggle}>
          <span className="spcw-sgroup__name">{label}</span>
          <ChevronDown className="spcw-sgroup__chev" width={18} height={18} strokeWidth={2.4} aria-hidden="true" />
        </button>
        <span className="spcw-sgroup__amount pc-tabular">{quote.total ? priceAmountLabel(quote.total) : "Not available"}</span>
      </div>
      <p className="spcw-sgroup__meta">
        <span data-status={status}>
          {/* No "Ready for checkout" (owner, 17 Dec 2026): only a subject still to finish says so. */}
          {quote.tier.name} plan{status === "ready" ? "" : ` · ${SUBJECT_STATUS_TEXT[status]}`}
        </span>
        <button type="button" className="spcw-link" onClick={() => onEdit()}>
          Edit{" "}<span className="sr-only">{label}</span>
        </button>
      </p>
      <div className="spcw-sgroup__body" id={bodyId} hidden={!open}>
        <ul className="pcfg__lines">
          <li>
            <span className="spcw-line">
              <span>
                {quote.tier.name} Student Plan{variantsText(quote)}
              </span>
              {chosenVariantsText(quote) ? <span className="spcw-line__sub">{chosenVariantsText(quote)}</span> : null}
            </span>
            <span className="pc-tabular">{priceAmountLabel(quote.planPrice)}</span>
          </li>
        </ul>
        <CartLines quote={quote} onRemove={onRemove} />
        <p className="spcw-sgroup__sub">
          <span>Subject subtotal</span>
          <span className="pc-tabular">{quote.total ? priceAmountLabel(quote.total) : "Not available"}</span>
        </p>
      </div>
    </section>
  );
}

/**
 * The live summary for several subjects (owner brief "Multi-Subject Student Plans", 16 Dec 2026): one card,
 * not one per subject. Each subject is a group, one open at a time (owner, 17 Dec 2026: "when i open one subject
 * it should close the other ones"): the subject being set up, until another is opened; closing the open one
 * leaves all closed. Then one payment summary and one total, for one checkout.
 */
function PurchasePreview({
  board,
  level,
  order,
  active,
  labelOf,
  statusOf,
  onEdit,
  onRemove,
  action,
}: {
  board: ExamBoardCandidate;
  level: PlanLevel;
  order: PurchaseQuote;
  /** The open subject's index: its group is the open one until another is opened or it is closed by hand. */
  active: number;
  labelOf: (quote: PlanQuote) => string;
  statusOf: (quote: PlanQuote) => SubjectStatus;
  onEdit: (index: number) => void;
  onRemove: (index: number, lineId: string) => void;
  /** The step's own action (`StepAction`), at the card's foot. */
  action?: ReactNode;
}) {
  const keyOf = (quote: PlanQuote, index: number) => quote.selection.subject ?? `#${index}`;
  // The group opened or closed by hand, while that subject's tab was the open one; a new tab opens its own group.
  const [picked, setPicked] = useState<{ readonly key: string | null; readonly active: number } | null>(null);
  const activeQuote = order.subjects[active];
  const openKey = picked && picked.active === active ? picked.key : activeQuote ? keyOf(activeQuote, active) : null;
  return (
    <div className="spcw-sum">
      {/* The total at the top, not one plan's price (owner brief "Simplify the Subject Selection Page", 17 Dec 2026):
          each subject may be on its own plan, shown in its group. */}
      <div className="spcw-sum__head">
        <p className="spcw-sum__eyebrow">Your purchase</p>
        <p className="spcw-sum__for">
          {board.code} · {level.name}
        </p>
        <p className="spcw-sum__subject">{order.subjects.length} subjects</p>
        <p className="spcw-sum__base">
          {order.total ? (
            <>
              <span className="spcw-sum__amount">{priceAmountLabel(order.total)}</span> USD · one-time
            </>
          ) : (
            <span className="spcw-sum__amount" data-neutral="">
              Not available
            </span>
          )}
        </p>
      </div>
      <div className="spcw-sgroups">
        {order.subjects.map((quote, index) => {
          const key = keyOf(quote, index);
          const open = key === openKey;
          return (
            <SubjectGroup
              key={key}
              quote={quote}
              label={labelOf(quote)}
              status={statusOf(quote)}
              open={open}
              onToggle={() => setPicked({ key: open ? null : key, active })}
              onEdit={() => onEdit(index)}
              onRemove={(lineId) => onRemove(index, lineId)}
            />
          );
        })}
      </div>
      <SummaryFoot action={action}>
        <PurchaseTotals order={order} labelOf={labelOf} />
      </SummaryFoot>
    </div>
  );
}

/** Step 3 for several subjects: each subject's plan, what it includes and its add-ons with its subtotal, one payment summary and one checkout. */
function PurchaseReview({
  board,
  level,
  order,
  labelOf,
  ready,
  headingId,
  onEdit,
  onEditSubjects,
  onEditSubject,
}: {
  board: ExamBoardCandidate;
  level: PlanLevel;
  order: PurchaseQuote;
  labelOf: (quote: PlanQuote) => string;
  ready: boolean;
  headingId: string;
  onEdit: (step: StepId) => void;
  /** Back to the subjects step, to add or remove a subject. */
  onEditSubjects: () => void;
  /** Opens that subject's tab in the add-ons. */
  onEditSubject: (index: number) => void;
}) {
  const { tier } = order;
  const [first, ...more] = order.subjects;
  const names = order.subjects.map(labelOf);
  // Each distinct plan in the order, in plan order: one when every subject is on the same plan.
  const plans = STUDENT_PLAN_TIERS.filter((plan) => order.subjects.some((quote) => quote.tier.id === plan.id));
  const [only] = plans.length === 1 ? plans : [];
  // One demo checkout for every subject, in the fixture environment only; never a real payment or a plan.
  const checkout: CheckoutDef =
    process.env.PC_FIXTURES === "1"
      ? {
          label: "Continue to demo checkout",
          href:
            ready && first && order.total
              ? planCheckoutHref({ board: board.slug, level: level.id, plan: tier.id, selection: first.selection, more: more.map((quote) => quote.selection) })
              : null,
        }
      : { label: "Proceed to checkout", href: null };
  return (
    <div className="spcw-review">
      <h2 id={headingId} tabIndex={-1} className="spcw-h">
        Review your order
      </h2>
      <div className="spcw-cols">
        <div className="spcw-main spcw-blocks">
          <section className="spcw-block" aria-label="Student Plan">
            <div className="spcw-block__head">
              <p className="spcw-group__h">Student Plan</p>
              <button type="button" className="spcw-link" onClick={() => onEdit("plan")}>
                Change plan
              </button>
            </div>
            <dl className="spcw-dl">
              <div>
                {/* "Student Plan", never a bare "Plan", which Predicted Papers now use (owner, 19 Dec 2026). */}
                <dt>{only ? "Student Plan" : "Student Plans"}</dt>
                <dd>{only ? only.name : "Each subject's own, below"}</dd>
              </div>
              <div>
                <dt>Exam board</dt>
                <dd>{board.code}</dd>
              </div>
              <div>
                <dt>Level</dt>
                <dd>{level.name}</dd>
              </div>
              <div>
                <dt>Subjects</dt>
                <dd>
                  {names.length}: {only ? names.join(", ") : names.map((name, index) => `${name} (${order.subjects[index]!.tier.name})`).join(", ")}
                  <br />
                  <button type="button" className="spcw-link" onClick={onEditSubjects}>
                    Edit subjects
                  </button>
                </dd>
              </div>
              <div>
                <dt>Price</dt>
                <dd className="pc-tabular">
                  {only ? `${priceLabel(only.price)} ${only.priceUnit} per subject` : `${plans.map((plan) => `${plan.name} ${priceLabel(plan.price)}`).join(", ")} · USD · one-time`}
                </dd>
              </div>
              <div>
                <dt>Access</dt>
                <dd>Until {PLAN_ACCESS_UNTIL}, no automatic renewal</dd>
              </div>
            </dl>
          </section>
          {/* No benefits or included products in the review (owner, 17 Dec 2026): the plan, its variants and add-ons. */}
          {order.subjects.map((quote, index) => {
            const label = names[index]!;
            const paidLines = quote.lines.filter((line) => line.kind !== "plan" && !line.included);
            return (
              <section key={quote.selection.subject ?? index} className="spcw-block" aria-label={label}>
                <div className="spcw-block__head">
                  <p className="spcw-group__h">
                    {label} · {quote.tier.name}
                  </p>
                  <button type="button" className="spcw-link" onClick={() => onEditSubject(index)}>
                    Edit{" "}<span className="sr-only">{label}</span>
                  </button>
                </div>
                <ul className="pcfg__lines">
                  <li>
                    <span className="spcw-line">
                      <span>
                        {quote.tier.name} Student Plan{variantsText(quote)}
                      </span>
                      {chosenVariantsText(quote) ? <span className="spcw-line__sub">{chosenVariantsText(quote)}</span> : null}
                    </span>
                    <span className="pc-tabular">{priceAmountLabel(quote.planPrice)}</span>
                  </li>
                </ul>
                <p className="spcw-review__sub">Predicted Papers</p>
                <AddonLines quote={{ ...quote, lines: paidLines }} details />
                <p className="spcw-sgroup__sub">
                  <span>Subject subtotal</span>
                  <span className="pc-tabular">{quote.total ? priceAmountLabel(quote.total) : "Not available"}</span>
                </p>
              </section>
            );
          })}
        </div>
        <aside className="spcw-side" aria-label="Payment summary">
          <div className="spcw-sum">
            <p className="spcw-sum__eyebrow">Payment summary</p>
            <PurchaseTotals order={order} labelOf={labelOf} />
            <p className="pcfg__pay">{PRICING_PAYMENT}.</p>
            <CheckoutAction checkout={checkout} />
            {process.env.PC_FIXTURES === "1" ? (
              <>
                <p className="pcfg__avail">
                  Demo only: nothing is charged and no plan is activated.
                  {purchaseHasSamplePrices(order) ? " Predicted Papers prices are samples." : ""}
                </p>
              </>
            ) : (
              <p className="pcfg__avail">{PRICING_AVAILABILITY} Checkout isn&rsquo;t connected, so nothing is charged.</p>
            )}
            <p className="spc-terms">
              By buying a plan you agree to the <Link href={routes.legal("terms")}>Terms of use</Link>. See how PapaCambridge{" "}
              <Link href={routes.legal("privacy")}>handles your data</Link>. {AI_DISCLOSURE}
            </p>
          </div>
        </aside>
      </div>
      <div className="spcw-nav">
        <button type="button" className="spcw-back" onClick={() => onEdit("add-ons")}>
          <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
          Back to {stepLabel("add-ons", true)}
        </button>
      </div>
      <ActionBar label={purchaseHasSamplePrices(order) ? "Demo total" : "Total"} total={order.total ? priceAmountLabel(order.total) : "Not available"}>
        <CheckoutAction checkout={checkout} inBar />
      </ActionBar>
    </div>
  );
}

/* ---------- Step 3: review & checkout ---------- */

function Review({
  board,
  level,
  quote,
  subject,
  ready,
  headingId,
  checkoutHref,
  onEdit,
  onEditSubjects,
  multi,
}: {
  board: ExamBoardCandidate;
  level: PlanLevel;
  quote: PlanQuote;
  subject: string | null;
  /** The products have loaded and every subject's details are given. */
  ready: boolean;
  headingId: string;
  /** The demo checkout for this choice: the student's own, or the purchaser's (`PlanPurchaseFor`). */
  checkoutHref: typeof planCheckoutHref;
  onEdit: (step: StepId) => void;
  /** The plans page: back to the subjects step (a purchase for someone else chooses its subject with the add-ons). */
  onEditSubjects?: () => void;
  /** The plans page (step 3 is "Predicted Papers"), not a purchase for someone else. */
  multi: boolean;
}) {
  const { tier } = quote;
  const paid = isPaidPlan(tier) || quote.lines.some((line) => line.kind !== "plan" && !line.included);
  const paidLines = quote.lines.filter((line) => line.kind !== "plan" && !line.included);
  // Fixture environment only (Batch 5): a demo checkout of this choice. Never a real payment or a plan: an ordinary
  // build keeps the disabled button. A free choice creates an account instead.
  const checkout: CheckoutDef = !paid
    ? { label: "Create your free account", href: routes.signUp("/learn") }
    : process.env.PC_FIXTURES === "1"
      ? {
          label: "Continue to demo checkout",
          href: ready && quote.total && !quote.problems.length ? checkoutHref({ board: board.slug, level: level.id, plan: tier.id, selection: quote.selection }) : null,
        }
      : { label: "Proceed to checkout", href: null };
  return (
    <div className="spcw-review">
      <h2 id={headingId} tabIndex={-1} className="spcw-h">
        Review your order
      </h2>
      <div className="spcw-cols">
        <div className="spcw-main spcw-blocks">
          <section className="spcw-block" aria-label="Student Plan">
            <div className="spcw-block__head">
              <p className="spcw-group__h">Student Plan</p>
              <button type="button" className="spcw-link" onClick={() => onEdit("plan")}>
                Change plan
              </button>
            </div>
            <dl className="spcw-dl">
              <div>
                <dt>Student Plan</dt>
                <dd>{tier.name}</dd>
              </div>
              <div>
                <dt>Exam board</dt>
                <dd>{board.code}</dd>
              </div>
              <div>
                <dt>Level</dt>
                <dd>{level.name}</dd>
              </div>
              <div>
                <dt>Subject</dt>
                <dd>
                  {subject ?? "Not chosen"}
                  {onEditSubjects ? (
                    <>
                      <br />
                      <button type="button" className="spcw-link" onClick={onEditSubjects}>
                        Edit subjects
                      </button>
                    </>
                  ) : null}
                </dd>
              </div>
              {chosenVariantsList(quote) ? (
                <div>
                  <dt>Included study resources</dt>
                  <dd>{chosenVariantsList(quote)}</dd>
                </div>
              ) : null}
              <div>
                <dt>Price</dt>
                <dd className="pc-tabular">
                  {/* Each variant at the plan's price (owner, 17 Dec 2026), so the price reads per variant when there are several. */}
                  {priceLabel(tier.price)} {tier.priceUnit}
                  {quote.planVariants > 1 ? `, for each of ${quote.planVariants} variants` : null}
                </dd>
              </div>
              <div>
                <dt>Access</dt>
                <dd>
                  Until {PLAN_ACCESS_UNTIL}, no automatic renewal
                </dd>
              </div>
            </dl>
          </section>
          {/* No benefits or included products in the review (owner, 17 Dec 2026): the plan, its variants and add-ons. */}
          <section className="spcw-block" aria-label="Predicted Papers">
            <div className="spcw-block__head">
              <p className="spcw-group__h">Predicted Papers</p>
              <button type="button" className="spcw-link" onClick={() => onEdit("add-ons")}>
                Change Predicted Papers
              </button>
            </div>
            <AddonLines quote={{ ...quote, lines: paidLines }} details />
          </section>
        </div>
        <aside className="spcw-side" aria-label="Payment summary">
          <div className="spcw-sum">
            <p className="spcw-sum__eyebrow">Payment summary</p>
            <Totals quote={quote} multi={multi} />
            {/* Every plan is a one-time payment (owner, 16 Dec 2026). */}
            <p className="pcfg__pay">{PRICING_PAYMENT}.</p>
            <CheckoutAction checkout={checkout} />
            {paid && process.env.PC_FIXTURES === "1" ? (
              <>
                <p className="pcfg__avail">
                  Demo only: nothing is charged and no plan is activated.
                  {quoteHasSamplePrices(quote) ? " Predicted Papers prices are samples." : ""}
                </p>
                <p className="spc-terms">
                  By buying a plan you agree to the <Link href={routes.legal("terms")}>Terms of use</Link>. See how PapaCambridge{" "}
                  <Link href={routes.legal("privacy")}>handles your data</Link>. {AI_DISCLOSURE}
                </p>
              </>
            ) : paid ? (
              <>
                <p className="pcfg__avail">{PRICING_AVAILABILITY} Checkout isn&rsquo;t connected, so nothing is charged.</p>
                <p className="spc-terms">
                  By buying a plan you agree to the <Link href={routes.legal("terms")}>Terms of use</Link>. See how PapaCambridge{" "}
                  <Link href={routes.legal("privacy")}>handles your data</Link>. {AI_DISCLOSURE}
                </p>
              </>
            ) : null}
          </div>
        </aside>
      </div>
      <div className="spcw-nav">
        <button type="button" className="spcw-back" onClick={() => onEdit("add-ons")}>
          <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
          Back to {multi ? stepLabel("add-ons", multi) : "add-ons"}
        </button>
      </div>
      <ActionBar label={quoteHasSamplePrices(quote) ? "Demo total" : "Total"} total={quote.total ? priceAmountLabel(quote.total) : "Not available"}>
        <CheckoutAction checkout={checkout} inBar />
      </ActionBar>
    </div>
  );
}

/** The review's final action: a link once checkout can open, else the same words on a disabled button. */
interface CheckoutDef {
  readonly label: string;
  readonly href: string | null;
}

/** The review's final action, in the payment summary and in the phone and tablet bar (which screen readers skip). */
function CheckoutAction({ checkout, inBar = false }: { checkout: CheckoutDef; inBar?: boolean }) {
  return checkout.href ? (
    <Link className="spc-btn" href={checkout.href} tabIndex={inBar ? -1 : undefined}>
      {checkout.label}
    </Link>
  ) : (
    <button type="button" className="spc-btn" disabled tabIndex={inBar ? -1 : undefined}>
      {checkout.label}
    </button>
  );
}
