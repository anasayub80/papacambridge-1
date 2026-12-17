"use client";

import { BoardPrompt } from "@/components/board/board-prompt";
import { useBoard, useBoardParam, useRecentQualification } from "@/context/board-provider";
import type { BoardSlug, ExamBoardCandidate } from "@/data/boards";
import { COMPARE_ID } from "@/data/plan-comparison";
import { PRICING_AVAILABILITY, PRICING_PAYMENT, priceAmountLabel, priceLabel } from "@/data/pricing";
import { planCheckoutHref } from "@/lib/plan-checkout";
import {
  addonsFor,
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
  PREDICTED_DEPTH,
  PREDICTED_SLOT,
  planLevel,
  planLevels,
  planOf,
  planQuote,
  planSetup,
  planSlots,
  productsFromParam,
  productsToParam,
  purchaseHasSamplePrices,
  purchaseQuote,
  purchaseReady,
  quoteHasSamplePrices,
  quoteProblemText,
  quoteReady,
  ruleAllows,
  selectionToParam,
  selectionWithout,
  setupComplete,
  STUDENT_PLAN_TIERS,
  studentPlan,
  subjectParamKey,
  subjectSelectionsFromParams,
  subjectSelectionsToParams,
  variantsOpen,
  type AddonSelection,
  type PlanLevel,
  type PlanAddonOffer,
  type PlanProductAddon,
  type PlanQuote,
  type PurchaseQuote,
  type StudentPlanId,
  type StudentPlanTier,
} from "@/data/student-plans";
import { routes } from "@/lib/routes";
import { ArrowDown, ArrowLeft, ArrowRight, Check, ChevronDown, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { jumpToComparison, PlanCard, PlanNotes } from "./plan-cards";
import {
  AddonCard,
  cardToggleId,
  PredictedPicker,
  ProductCard,
  productCards,
  slotAvailability,
  slotFieldId,
  SUBJECT_FIELD_ID,
  SUBJECT_PANEL_ID,
  SubjectPicker,
  subjectTabId,
  type SubjectTab,
} from "./plan-product-addons";
import { SUBJECT_SEARCH_ID, SubjectChooser, type ChosenSubject } from "./plan-subjects";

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
 * preview and the review. The choices live in the URL (`?level=&plan=&step=&subject=&variants=&includes=&products=`,
 * then `subject2=&variants2=…` for each further subject, owner brief "Multi-Subject Student Plans", 16 Dec 2026),
 * so Back, refresh and a shared link keep them; changing the board or level clears them.
 * UI only: nothing can be bought, and checkout is not connected.
 */

/** URL keys to set (a value) or clear (null): the level, plan and step, and each subject's own keys (`subjectParamKey`). */
type Update = Readonly<Record<string, string | null>>;

function useChoices() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const current = params.toString();
  // The last query written and not yet shown: two choices made in quick succession (an included variant,
  // then an included product) each build on the one before, never on a stale render, so none is lost.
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
    router.replace(`${pathname}${query ? `?${query}` : ""}`, { scroll: false });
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
const STEP_LABELS: Readonly<Record<StepId, string>> = { plan: "Student Plan", subjects: "Subjects", "add-ons": "Add-ons", review: "Review & checkout" };
/** The plans page's four steps; a purchase for someone else (one subject, chosen with the add-ons) has no subjects step. */
const stepsFor = (multi: boolean): readonly StepId[] => (multi ? ["plan", "subjects", "add-ons", "review"] : ["plan", "add-ons", "review"]);

function Stepper({ steps, current, canReach, onGo }: { steps: readonly StepId[]; current: StepId; canReach: (step: StepId) => boolean; onGo: (step: StepId) => void }) {
  const at = steps.indexOf(current);
  return (
    <nav className="spcw-steps" aria-label="Plan steps">
      <ol>
        {steps.map((id, index) => {
          const step = { id, label: STEP_LABELS[id] };
          const state = index < at ? "done" : index === at ? "current" : "todo";
          const reachable = index === 0 || canReach(step.id);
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
              {state === "current" || !reachable ? (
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
  const addonModule = useAddonModule(
    (tier !== null && stepParam !== null) || selections.some((entry) => (entry.products?.length ?? 0) > 0 || (entry.includes?.length ?? 0) > 0 || Boolean(entry.included) || entry.added.length > 0),
  );
  const catalogue = useMemo(() => (addonModule && level ? addonModule.planAddonCatalogue(board.slug, level) : null), [addonModule, board.slug, level]);
  const predicted = useMemo(() => (addonModule && level ? addonModule.planPredictedCatalogue(board.slug, level) : null), [addonModule, board.slug, level]);
  const subjects = useMemo(() => (addonModule && catalogue && predicted ? addonModule.planSubjects(catalogue, predicted) : null), [addonModule, catalogue, predicted]);
  /** A subject the level sells, or null (a subject outside them, or before they load). */
  const knownSubject = (id: string | null | undefined) => (id && subjects?.some((entry) => entry.id === id) ? id : null);
  const subjectLabel = (id: string | null | undefined) => subjects?.find((entry) => entry.id === id)?.label ?? null;
  const subject = subjects?.find((entry) => entry.id === subjectParam) ?? null;
  const subjectId = knownSubject(subjectParam);
  // The included products a plan has only one option of for a subject: set up, as nothing is left to choose.
  const implicitFor = (entry: StudentPlanTier, forSubject: string | null) =>
    addonModule && catalogue && predicted ? addonModule.planImplicitIncludes(entry, catalogue, predicted, forSubject) : [];
  // The level's own products and Predicted Papers only, each one exact priced variation (never another board's or level's), for every subject.
  const lines: readonly PlanProductAddon[] = (() => {
    if (!addonModule || !catalogue || !predicted || !level) return [];
    const all = [...catalogue.flatMap((category) => category.products), ...predicted];
    const ids = [
      ...new Set(
        selections.flatMap((entry) => [
          ...(entry.included ? [entry.included] : []),
          ...(entry.includes ?? []),
          ...(tier ? implicitFor(planOf(entry, tier), knownSubject(entry.subject)) : []),
          ...entry.added,
          ...(entry.products ?? []),
        ]),
      ),
    ];
    return ids.flatMap((id) => addonModule.planAddonLine(all, id, board.slug, level) ?? []);
  })();
  const offerFor = (entry: StudentPlanTier, forSubject: string | null): PlanAddonOffer =>
    addonModule && catalogue && predicted && subjects
      ? {
          lines,
          packs,
          subjects: subjects.map((entry) => entry.id),
          required: addonModule.planRequiredSlots(entry, catalogue, predicted, forSubject),
          implicit: implicitFor(entry, forSubject),
        }
      : { lines, packs };
  /** A subject's choice as its quote reads it (the retired AI Pro pass and credits ride on the first only, to be dropped). */
  const selectionAt = (index: number): AddonSelection => ({
    ...selections[index]!,
    ...(index === 0 ? { pass: params.get("pass") === "1", credits: params.get("credits") } : {}),
  });
  const selection = selectionAt(activeIndex);
  // One quote per subject, each priced on its own plan (owner brief "Simplify the Subject Selection Page", 17 Dec
  // 2026: each subject its own Go, Plus, Pro or Ultra; step 1's plan unless it has its own), then added up once.
  const quotes = tier
    ? selections.map((entry, index) => {
        const own = planOf(entry, tier);
        return planQuote(own, selectionAt(index), offerFor(own, knownSubject(entry.subject)));
      })
    : [];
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
  const steps = stepsFor(multi);
  const asked = steps.find((entry) => entry !== "plan" && entry === stepParam) ?? (stepParam === "subjects" ? "add-ons" : null);
  const wanted: StepId = tier && asked ? asked : "plan";
  const afterReview: StepId = wanted === "review" && addonModule && !ready ? "add-ons" : wanted;
  const step: StepId = needsSubject && (afterReview === "add-ons" || afterReview === "review") && !hasSubject ? "subjects" : afterReview;
  const setup = quote ? planSetup(quote.tier, quote.selection, lines) : null;
  // A subject's products whose options aren't confirmed yet: never "nothing to set up".
  const noSetupFor = (forSubject: string | null, forTier: StudentPlanTier | null = activeTier) => {
    if (!forTier) return "";
    const unconfirmed =
      forSubject && catalogue && predicted ? planSlots(forTier).filter((slot) => slotAvailability(forTier, slot, catalogue, predicted, forSubject) === "unconfirmed").length : 0;
    return noSetupText(forTier, subjectLabel(forSubject) ?? "your subject", unconfirmed);
  };
  const noSetup = noSetupFor(subjectId);

  // Step 2's cards, one per product (owner brief "Individual Product Cards", 16 Dec 2026), fold away without
  // losing anything. Folded unless opened: the first included product still to set up opens once the
  // subject is known, each one set up folds and opens the next, and a missing choice opens its card.
  // Each subject keeps its own open cards (its own tab).
  const [openCards, setOpenCards] = useState<Readonly<Record<string, boolean>>>({});
  const cardKey = (id: string, forSubject: string | null = subjectId) => `${forSubject ?? ""}|${id}`;
  const isOpen = (id: string) => openCards[cardKey(id)] ?? false;
  const toggleCard = (id: string) => setOpenCards((cards) => ({ ...cards, [cardKey(id)]: !(cards[cardKey(id)] ?? false) }));
  const firstTodo = subject && quote ? (quote.slots.find((slot) => !slot.lineId)?.id ?? null) : null;
  const autoKey = step === "add-ons" && subjects && activeTier ? `${activeTier.id}:${subjectId ?? ""}` : null;
  const [autoFor, setAutoFor] = useState<string | null>(null);
  if (autoKey !== null && autoKey !== autoFor) {
    setAutoFor(autoKey);
    if (firstTodo) setOpenCards((cards) => ({ ...cards, [cardKey(firstTodo)]: true }));
  }
  const [flag, setFlag] = useState(false);
  const focusNext = useRef<{ readonly id: string; readonly block: ScrollLogicalPosition } | null>(null);
  // Renders once more after a reveal that changes nothing else (the subject), so the focus below still moves.
  const [, setRevealed] = useState(0);
  useEffect(() => {
    const target = focusNext.current;
    if (!target) return;
    const element = document.getElementById(target.id);
    // Not there yet (a subject added or removed shows once its URL is written): kept for the next render.
    if (!element) return;
    focusNext.current = null;
    const reduce = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    element?.scrollIntoView?.({ block: target.block, behavior: reduce ? "auto" : "smooth" });
    element?.focus({ preventScroll: true });
  });
  /** Shows the subject or one included product's set-up (of the open subject, or another one's): opens its card and moves focus there. */
  const reveal = (target: string, forSubject: string | null = subjectId) => {
    if (target !== "subject") setOpenCards((cards) => ({ ...cards, [cardKey(target, forSubject)]: true }));
    focusNext.current = { id: target === "subject" ? SUBJECT_FIELD_ID : slotFieldId(target), block: "center" };
    setRevealed((count) => count + 1);
  };
  /** Opens a subject's tab (step 2), and with a target, that subject's set-up there. */
  const openSubject = (index: number, target?: string) => {
    const forSubject = selections[index]?.subject ?? null;
    setActiveId(forSubject);
    if (target) reveal(target, knownSubject(forSubject));
    else if (forSubject) {
      focusNext.current = { id: subjectTabId(forSubject), block: "center" };
      setRevealed((count) => count + 1);
    }
  };
  /**
   * Once an included product is set up, the next one still to set up opens. Its own card folds, with focus
   * on its fold button so none is lost; Predicted Papers stays open, as more variants can be added there now.
   */
  const advanceFrom = (slotId: string) => {
    if (!quote) return;
    const next = quote.slots.find((slot) => slot.id !== slotId && !slot.lineId)?.id ?? null;
    const fold = slotId !== PREDICTED_SLOT;
    setOpenCards((cards) => ({ ...cards, ...(fold ? { [cardKey(slotId)]: false } : {}), ...(next ? { [cardKey(next)]: true } : {}) }));
    if (fold) {
      focusNext.current = { id: cardToggleId(slotId), block: "nearest" };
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
      put(subjectParamKey("includes", index), productsToParam(next.includes), productsToParam(was.includes));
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
  /** Takes a subject out with its plan, set-ups and add-ons; every other subject stays as it is. */
  const removeSubject = (id: string) => {
    const left = latestSubjects().filter((entry) => entry.subject !== id);
    update({ ...subjectSelectionsToParams(left.length ? left : [NO_ADDONS]), step: "subjects" });
    if (activeId === id) setActiveId(null);
  };
  /**
   * Puts one subject on another plan; every other subject keeps its own. Step 1's plan is stored as no plan of
   * its own. What the new plan doesn't include for the subject is left out of its set-ups, and a paid product
   * it now includes becomes an included one, so nothing is charged twice.
   */
  const setSubjectPlan = (id: string, planId: StudentPlanId) => {
    if (!tier) return;
    const next = studentPlan(planId);
    const now = latestSubjects().map((entry) => {
      if (entry.subject !== id) return entry;
      const kept = addonModule && catalogue && predicted && subjects ? normalizeSelection(next, entry, offerFor(next, knownSubject(entry.subject))) : entry;
      return { ...kept, pass: undefined, credits: undefined, plan: planId === tier.id ? null : planId };
    });
    update({ ...subjectSelectionsToParams(now), step: "subjects" });
  };
  // The subjects step: a subject is needed before the add-ons.
  const [needSubject, setNeedSubject] = useState(false);
  const subjectsErrorId = useId();
  /**
   * On to the add-ons with the subjects chosen (a subject the level doesn't sell, from an edited link, is
   * dropped), the first one still to set up open; without a subject, says one is needed.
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
    const open = quotes.find((entry) => entry.selection.subject === activeId && knownSubject(activeId));
    if (!open || quoteReady(open)) {
      const todo = quotes.find((entry) => knownSubject(entry.selection.subject) && !quoteReady(entry));
      if (todo) setActiveId(todo.selection.subject ?? null);
    }
    go("add-ons", known.length === now.length ? {} : subjectSelectionsToParams(known));
  };
  /** Saves (or clears) one included product's set-up, keeping the others. */
  const writeInclude = (slotId: string, id: string | null) => {
    if (!quote) return;
    // From the newest URL, so a set-up saved a moment ago is kept; then this product's own set-up replaced.
    const rule = planSlots(quote.tier).find((slot) => slot.id === slotId)?.rule;
    const known = new Map(lines.map((line) => [line.id, line]));
    const key = subjectParamKey("includes", activeIndex);
    const others = [...new Set([...productsFromParam(latest().get(key)), ...(quote.selection.includes ?? [])])].filter((entry) => {
      const line = known.get(entry);
      return !(line && rule && ruleAllows(rule, line.facts));
    });
    update({ [key]: productsToParam(id ? [...others, id] : others) });
    if (id) advanceFrom(slotId);
  };
  /**
   * Continues to the review, or shows the first missing choice: the open subject's first, else the first
   * subject still to set up (its tab opened), its subject, then its included products in order.
   */
  const continueToReview = () => {
    if (!quote) return;
    if (ready) {
      go("review");
      return;
    }
    setFlag(true);
    const unready = (entry: PlanQuote) => !entry.selection.subject || entry.slots.some((slot) => !slot.lineId);
    const index = quote && unready(quote) ? activeIndex : quotes.findIndex(unready);
    const target = quotes[index];
    if (!target) return;
    if (index !== activeIndex) setActiveId(target.selection.subject ?? null);
    if (multi && !knownSubject(target.selection.subject)) go("subjects");
    else if (!target.selection.subject) reveal("subject", null);
    else {
      const missing = target.slots.find((slot) => !slot.lineId);
      if (missing) reveal(missing.id, knownSubject(target.selection.subject));
    }
  };
  // Each subject's tab: its name and how far it is set up; what removing it would take with it.
  const tabs: readonly SubjectTab[] = quotes.flatMap((entry) => {
    const id = entry.selection.subject;
    const label = subjectLabel(id);
    if (!id || !label) return [];
    // What the student set up themselves (a product with nothing to choose is set up on its own, and is no work to lose).
    const implicit = new Set(implicitFor(entry.tier, knownSubject(id)).flatMap((line) => [`includes-${line}`, `included-${line}`]));
    const configured = entry.slots.filter((slot) => slot.lineId && !implicit.has(slot.lineId)).length;
    return [
      {
        id,
        label,
        status: quoteReady(entry) ? "ready" : configured ? "progress" : "required",
        configured,
        addons: entry.lines.filter((line) => line.kind === "variant" || line.kind === "product").length + entry.held.length,
      } satisfies SubjectTab,
    ];
  });

  // The subjects chosen, each with its plan, for the subjects step and its bill.
  const chosenSubjects: readonly ChosenSubject[] = tabs.map((tab) => ({ ...tab, plan: quotes.find((entry) => entry.selection.subject === tab.id)?.tier ?? tier! }));
  const billQuotes = quotes.filter((entry) => tabs.some((tab) => tab.id === entry.selection.subject));
  const bill = tier ? purchaseQuote(tier, billQuotes, (id) => lineSubject.get(id) ?? null) : null;

  // The billing card beside the subjects (a plain bill: owner brief "Simplify the Subject Selection Page", 17 Dec
  // 2026) and the add-ons, and the phone's sticky total with Continue.
  const fromSubjects = step === "subjects";
  const side =
    tier && level && quote ? (
      <aside className="spcw-side" aria-label={fromSubjects || (order && order.subjects.length > 1) ? "Your purchase" : `Your ${quote.tier.name} plan`}>
        {fromSubjects ? (
          <SubjectsBill board={board} level={level} order={bill} labelOf={(entry) => subjectLabel(entry.selection.subject) ?? "Subject"} />
        ) : order && order.subjects.length > 1 ? (
          <PurchasePreview
            board={board}
            level={level}
            order={order}
            active={activeIndex}
            labelOf={(entry) => subjectLabel(entry.selection.subject) ?? "Subject not chosen yet"}
            statusOf={(entry) => tabs.find((tab) => tab.id === entry.selection.subject)?.status ?? "required"}
            onEdit={(index, target) => openSubject(index, target)}
            onRemove={(index, lineId) => writeSelectionAt(index, selectionWithout(order.subjects[index]!.selection, lineId))}
          />
        ) : (
          <PlanPreview
            board={board}
            level={level}
            quote={quote}
            subject={subject?.label ?? null}
            onReveal={(target) => reveal(target)}
            onRemove={(lineId) => writeSelection(selectionWithout(quote.selection, lineId))}
          />
        )}
      </aside>
    ) : null;
  const shown = fromSubjects ? bill : order;
  const noneChosen = fromSubjects && !billQuotes.length;
  const barLabel = !noneChosen && shown && purchaseHasSamplePrices(shown) ? "Demo total" : "Total";
  const barTotal = noneChosen ? "None yet" : shown?.total ? priceAmountLabel(shown.total) : "Not available";

  return (
    <div className="pcfg spcw" ref={top}>
      {purchase ? <div className="pcfg__for">{purchase.banner}</div> : null}
      <Stepper
        steps={steps}
        current={step}
        canReach={(next) => (next === "review" ? ready : next === "add-ons" ? Boolean(tier) && (!needsSubject || hasSubject) : Boolean(tier))}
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
                      quote={planQuote(entry, entry.id === tier?.id ? selection : { included: null, added: [] }, offerFor(entry, subjectId))}
                      purchaseText={entry.id === tier?.id && onePlan && order && order.subjects.length > 1 ? purchaseCardText(order) : undefined}
                      chosen={entry.id === tier?.id}
                      access={planAccessLine(board)}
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
                    : `Each Student Plan covers one subject at one exam board and level (${board.code} ${level.name} here): you choose the subject in step 2, and can add products for other subjects there.`} Each plan is a one-time payment and covers it until {PLAN_ACCESS_UNTIL}. Prices are in US dollars. Past papers and MCQ practice stay free, with or without a plan. Products such as solved and
                  predicted papers can also be <Link href={routes.products()}>bought one at a time</Link>.
                </p>
              </div>
            ) : (
              <p className="pcfg__wait">No Student Plans are listed for {board.code} yet.</p>
            )}
          </>
        ) : null}

        {step === "subjects" && tier && level && quote ? (
          <div className="spcw-cols">
            <section className="spcw-main" aria-labelledby={headingId}>
              <h2 id={headingId} tabIndex={-1} className="spcw-h">
                Choose your subjects
              </h2>
              <p className="spcw-lede">Select your subjects and choose a Student Plan for each one. You can configure each subject and personalize your purchase in the next step.</p>
              <SubjectChooser
                tier={tier}
                plans={STUDENT_PLAN_TIERS}
                boardCode={board.code}
                levelName={level.name}
                subjects={subjects}
                chosen={chosenSubjects}
                max={PLAN_MAX_SUBJECTS}
                missing={needSubject}
                errorId={subjectsErrorId}
                onAdd={addSubject}
                onRemove={removeSubject}
                onPlan={setSubjectPlan}
              />
              <div className="spcw-nav">
                <button type="button" className="spcw-back" onClick={() => go("plan")}>
                  <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
                  Change plan
                </button>
                <button type="button" className="spc-btn spcw-next" aria-disabled={(needsSubject && !tabs.length) || undefined} onClick={continueToAddons}>
                  Continue to add-ons
                  <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
                </button>
              </div>
            </section>
            {side}
            <ContinueBar label={barLabel} total={barTotal} onContinue={continueToAddons} />
          </div>
        ) : null}

        {step === "add-ons" && tier && level && quote ? (
          <div className="spcw-cols">
            <section className="spcw-main" aria-labelledby={headingId}>
              <h2 id={headingId} tabIndex={-1} className="spcw-h">
                {onePlan ? `Add-ons for ${subjectTier.name}` : "Add-ons"}
              </h2>
              <p className="spcw-lede">
                {multi
                  ? "Configure the products included in each subject's plan, then personalize your purchase with optional add-ons."
                  : "Configure the products included in your plan, then personalize your purchase with optional add-ons."}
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
                {/* The open subject's own plan (its tab's panel): its progress, then its products. */}
                <div
                  className="spcw-addons__panel"
                  {...(multi && subject ? { role: "tabpanel", id: SUBJECT_PANEL_ID, "aria-labelledby": subjectTabId(subject.id) } : {})}
                >
                <SetupProgress quote={quote} subjectChosen={Boolean(subject)} loaded={Boolean(subjects)} empty={noSetup} onReveal={reveal} />
                {purchase?.subjectNote?.(subjectId)}
                {(() => {
                  const levelName = `${board.code} ${level.name}`;
                  const cards = productCards(subjectTier, catalogue);
                  const predictedIncluded = subjectTier.predicted === "includes-one";
                  const predictedCards = addonsFor(subjectTier).map((addon) => {
                    const slot = quote.slots.find((entry) => entry.id === PREDICTED_SLOT);
                    const includedLine = lines.find((line) => line.id === quote.selection.included) ?? null;
                    const addedLines = lines.filter((line) => quote.selection.added.includes(line.id));
                    const more = addedLines.length ? `${addedLines.length} more ${addedLines.length === 1 ? "variant" : "variants"}` : "No more variants";
                    const summary =
                      subjectTier.predicted !== "includes-one"
                        ? more
                        : !subject
                          ? "Choose your subject first"
                          : slot?.lineId && includedLine
                            ? `Included: ${includedLine.detail} · ${more}`
                            : slot
                              ? `Your included variant needs its options · ${more}`
                              : `No included variant for ${subject.label} yet · ${more}`;
                    return (
                      <AddonCard
                        key={addon.id}
                        cardId={PREDICTED_SLOT}
                        level={4}
                        title={addon.title}
                        price={addon.price ? `${priceLabel(addon.price)} ${addon.priceUnit}` : (addon.priceText ?? undefined)}
                        status={subjectTier.predicted !== "includes-one" ? null : !subject ? "todo" : slot ? (slot.lineId ? "done" : "todo") : null}
                        summary={summary}
                        open={isOpen(PREDICTED_SLOT)}
                        onToggle={() => toggleCard(PREDICTED_SLOT)}
                        on={Boolean(quote.selection.included) || addedLines.length > 0}
                      >
                        <p className="spcw-addon__desc">{addon.summary}</p>
                        <p className="spcw-addon__rule">
                          {subjectTier.predicted === "includes-one"
                            ? `${subjectTier.name} includes 1 variant for your subject, at no extra charge${subjectTier.predictedDepth ? `: ${PREDICTED_DEPTH[subjectTier.predictedDepth].name}, ${PREDICTED_DEPTH[subjectTier.predictedDepth].content}` : ""}. More variants are charged at their full individual prices.`
                            : "Each variant is priced on its own."}
                        </p>
                        <PredictedPicker
                          tier={subjectTier}
                          levelName={levelName}
                          products={predicted}
                          subject={subject}
                          included={includedLine}
                          added={addedLines}
                          locked={!variantsOpen(quote)}
                          waiting={quote.held.map((line) => line.id)}
                          quote={quote}
                          onReveal={(target) => reveal(target)}
                          flag={flag}
                          scoped={multi}
                          onInclude={(id) => {
                            writeSelection({ ...quote.selection, included: id, added: quote.selection.added.filter((entry) => entry !== id) });
                            if (id) advanceFrom(PREDICTED_SLOT);
                          }}
                          onAdd={(id) => writeSelection({ ...quote.selection, added: [...quote.selection.added, id] })}
                          onRemove={(id) => writeSelection({ ...quote.selection, added: quote.selection.added.filter((entry) => entry !== id) })}
                        />
                      </AddonCard>
                    );
                  });
                  const productCard = (entry: (typeof cards.included)[number]) =>
                    setup ? (
                      <ProductCard
                        key={entry.id}
                        tier={subjectTier}
                        levelName={levelName}
                        entry={entry}
                        catalogue={catalogue ?? []}
                        subject={subject}
                        quote={quote}
                        setup={setup}
                        lines={lines}
                        open={isOpen(entry.id)}
                        onToggle={() => toggleCard(entry.id)}
                        flag={flag}
                        scoped={multi}
                        onInclude={writeInclude}
                        onAdd={(id) => writeSelection({ ...quote.selection, products: [...(quote.selection.products ?? []), id] })}
                        onRemove={(id) => writeSelection({ ...quote.selection, products: (quote.selection.products ?? []).filter((entry) => entry !== id) })}
                        onReveal={(target) => reveal(target)}
                      />
                    ) : null;
                  const optional = [...(predictedIncluded ? [] : predictedCards), ...cards.optional.map(productCard)];
                  return (
                    <>
                      {predictedIncluded || cards.included.length ? (
                        <section className="spcw-addons__group" aria-labelledby={`${headingId}-incl`}>
                          <div className="spcw-addons__head">
                            <h3 className="spcw-addons__h" id={`${headingId}-incl`}>
                              Included with your plan
                            </h3>
                            <p className="spcw-addons__lede">
                              {subject
                                ? onePlan
                                  ? `Set each one up for ${subject.label}, at no extra charge.`
                                  : `${subject.label} is on ${subjectTier.name}: set each one up, at no extra charge.`
                                : "Choose your subject above, then set each one up, at no extra charge."}
                            </p>
                          </div>
                          {predictedIncluded ? predictedCards : null}
                          {cards.included.map(productCard)}
                        </section>
                      ) : null}
                      <section className="spcw-addons__group" aria-labelledby={`${headingId}-opt`}>
                        <div className="spcw-addons__head">
                          <h3 className="spcw-addons__h" id={`${headingId}-opt`}>
                            Optional add-ons
                          </h3>
                          <p className="spcw-addons__lede">
                            {multi && subject
                              ? setupComplete(quote)
                                ? `More ${subject.label} products, each at its own price.`
                                : `More ${subject.label} products, each at its own price, once its ${subjectTier.name} plan is set up.`
                              : setupComplete(quote)
                                ? `More ${levelName} products for any subject, each at its own price.`
                                : `More ${levelName} products for any subject, each at its own price, once ${subjectTier.name} is set up.`}
                          </p>
                        </div>
                        {!catalogue ? (
                          <p className="spcw-prod__wait">Loading products…</p>
                        ) : optional.length ? (
                          optional
                        ) : (
                          <p className="spcw-addons__lede">{`${subjectTier.name} includes every product sold at ${levelName}. Add more of any of them in its card above.`}</p>
                        )}
                      </section>
                    </>
                  );
                })()}
                </div>
              </div>
              {subjectTier.predicted === "none" ? (
                <p className="spcw-aside-note">
                  Predicted Papers aren&rsquo;t part of {subjectTier.name}. They can still be <Link href={routes.products()}>bought one at a time</Link>.
                </p>
              ) : null}
              <div className="spcw-nav">
                <button type="button" className="spcw-back" onClick={() => go(multi ? "subjects" : "plan")}>
                  <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
                  {multi ? "Back to subjects" : "Change plan"}
                </button>
                <button type="button" className="spc-btn spcw-next" aria-disabled={!ready || undefined} onClick={continueToReview}>
                  Continue to review
                  <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
                </button>
              </div>
            </section>
            {side}
            <ContinueBar label={barLabel} total={barTotal} onContinue={continueToReview} />
          </div>
        ) : null}

        {step === "review" && tier && level && quote && order ? (
          order.subjects.length > 1 ? (
            <PurchaseReview
              board={board}
              level={level}
              order={order}
              labelOf={(entry) => subjectLabel(entry.selection.subject) ?? "Subject not chosen"}
              noSetupFor={(entry) => noSetupFor(knownSubject(entry.selection.subject), entry.tier)}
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
              noSetup={noSetup}
              onEdit={(next) => go(next)}
              onEditSubjects={multi ? () => go("subjects") : undefined}
            />
          )
        ) : null}
      </div>

      <PlanNotes />
    </div>
  );
}

/* ---------- Step 2: what is set up ---------- */

/**
 * What to say when a subject has no included product to set up (owner brief "Individual Product Cards",
 * 16 Dec 2026): "Nothing to set up" only when the plan includes no product sold for it, never when its
 * products are sold but their options and prices aren't confirmed yet.
 */
function noSetupText(tier: StudentPlanTier, subject: string, unconfirmed: number): string {
  if (!unconfirmed) return `Nothing to set up for this subject: ${tier.name} includes no product sold for it.`;
  const one = unconfirmed === 1;
  return `${tier.name} includes ${one ? "1 product" : `${unconfirmed} products`} for ${subject}, but ${one ? "its" : "their"} options and prices aren't confirmed yet, so ${one ? "it" : "they"} can't be set up here.`;
}

/**
 * How far the plan is set up (owner brief "Subject-Based Student Plans", 16 Dec 2026): the included
 * products configured out of those the subject has, counted from the quote, never a fixed number; each
 * one a button to its set-up.
 */
function SetupProgress({
  quote,
  subjectChosen,
  loaded,
  empty,
  onReveal,
}: {
  quote: PlanQuote;
  subjectChosen: boolean;
  loaded: boolean;
  /** What to say when the subject has nothing to set up (`noSetupText`). */
  empty: string;
  onReveal: (target: string) => void;
}) {
  if (!loaded) return null;
  const done = quote.slots.filter((slot) => slot.lineId).length;
  const total = quote.slots.length;
  const complete = subjectChosen && done === total;
  return (
    <div className="spcw-progress" data-done={complete ? "" : undefined}>
      <p role="status">
        {!subjectChosen ? (
          `Choose your subject, then set up what ${quote.tier.name} includes for it.`
        ) : total === 0 ? (
          empty
        ) : complete ? (
          <>
            <Check width={16} height={16} strokeWidth={2.6} aria-hidden="true" />
            All {total} included {total === 1 ? "product" : "products"} configured
          </>
        ) : (
          `${done} of ${total} included ${total === 1 ? "product" : "products"} configured`
        )}
      </p>
      {subjectChosen && total ? (
        <ul className="spcw-progress__list" aria-label="Included products">
          {quote.slots.map((slot) => (
            <li key={slot.id}>
              <button type="button" className="spcw-chip" data-done={slot.lineId ? "" : undefined} onClick={() => onReveal(slot.id)}>
                {slot.lineId ? <Check width={14} height={14} strokeWidth={2.8} aria-hidden="true" /> : null}
                {slot.title}
                <span className="sr-only">{slot.lineId ? ", set up" : ", needs options"}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/* ---------- The live preview and the order ---------- */

const PREVIEW_INCLUDED = 5;

/** What the plan includes, as its card lists it (`planBenefits`; its included Predicted Papers variant among them). */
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

function Totals({ quote }: { quote: PlanQuote }) {
  const sample = quoteHasSamplePrices(quote);
  // No charged add-on: "None", never "$0.00" (Batch 5).
  const addons = quote.lines.some((line) => line.kind !== "plan" && line.kind !== "discount" && !line.included);
  return (
    <div className="spcw-totals" aria-live="polite">
      <p>
        <span>{quote.tier.name} plan</span>
        <span className="pc-tabular">{priceAmountLabel(quote.tier.price)}</span>
      </p>
      <p>
        <span>Add-ons</span>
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
      {sample ? <p className="pcfg__note">Includes sample add-on prices for this demo. The plan price is the real price.</p> : null}
      {quote.total && quote.problems.length ? <p className="pcfg__note">The total so far. Checkout needs the remaining choices below.</p> : null}
      {quote.problems.length ? (
        <ul className="pcfg__why">
          {quote.problems.map((problem) => (
            <li key={problem}>{quoteProblemText(problem, quote.tier)}</li>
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
function LineText({ line, detail }: { line: PlanQuote["lines"][number]; detail: ReactNode }) {
  return (
    <span className="spcw-line">
      <span>{line.label}</span>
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
  if (!lines.length) return <p className="spcw-empty">No add-ons chosen.</p>;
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
        Your add-ons
      </p>
      {lines.length ? (
        <ul className="pcfg__lines spcw-cart" aria-labelledby={headingId} ref={listRef}>
          {lines.map((line, index) => (
            <li key={line.id}>
              <LineText line={line} detail={line.detail ?? null} />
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
        <p className="spcw-empty">No add-ons yet. Predicted Papers variants and study products you add show here, with their prices.</p>
      )}
      {held.size ? (
        <p className="spcw-cart__note">
          {`Add-ons marked “Not charged yet” wait until ${quote.tier.name} is set up: your subject, then each product it includes. Then each is priced, or moved to your plan if ${quote.tier.name} includes it.`}
        </p>
      ) : null}
      {quote.nowIncluded.length ? (
        // A paid add-on the plan now includes (its subject chosen after it): moved to the plan and no longer charged.
        <div className="spcw-cart__note" role="status">
          <p id={`${headingId}-now`}>Now included with {quote.tier.name}, so no longer charged:</p>
          <ul aria-labelledby={`${headingId}-now`}>
            {quote.nowIncluded.map((line) => (
              <li key={line.id}>
                {line.label}
                {line.detail ? <span> · {line.detail}</span> : null}
              </li>
            ))}
          </ul>
        </div>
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
      {quote.notIncluded.length ? (
        // A change of plan or subject: what the plan no longer includes is named, never swapped for something else.
        <div className="spcw-cart__note">
          <p id={`${headingId}-out`}>Not included in {quote.tier.name} for your subject, so left out:</p>
          <ul aria-labelledby={`${headingId}-out`}>
            {quote.notIncluded.map((line) => (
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

/**
 * What the plan includes for its subject, as set up so far (owner brief "Subject-Based Student Plans",
 * 16 Dec 2026): each included product with its options and "Included", or "Select options"; each with
 * a button to its set-up in step 2. Never charged, never removed here.
 */
function IncludedSetups({ quote, onReveal }: { quote: PlanQuote; onReveal: (target: string) => void }) {
  const headingId = useId();
  if (!quote.slots.length) return null;
  return (
    <div className="spcw-group">
      <p className="spcw-group__h" id={headingId}>
        Included with your plan
      </p>
      <ul className="pcfg__lines spcw-cart spcw-setups" aria-labelledby={headingId}>
        {quote.slots.map((slot) => {
          const line = quote.lines.find((entry) => entry.id === slot.lineId);
          return (
            <li key={slot.id} data-state={line ? "done" : "todo"}>
              {line ? <LineText line={line} detail={line.detail ?? null} /> : <LineText line={{ id: slot.id, kind: "included-product", label: slot.title, price: null }} detail="Select options" />}
              <span className="pc-tabular">{line ? "Included" : ""}</span>
              <button type="button" className="spcw-link spcw-setups__go" onClick={() => onReveal(slot.id)}>
                {line ? "Change" : "Set up"}
                <span className="sr-only"> {line ? line.label : slot.title}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function PlanPreview({
  board,
  level,
  quote,
  subject,
  onReveal,
  onRemove,
}: {
  board: ExamBoardCandidate;
  level: PlanLevel;
  quote: PlanQuote;
  /** The plan's subject ("Mathematics 4024"), or null before it is chosen. */
  subject: string | null;
  onReveal: (target: string) => void;
  onRemove: (lineId: string) => void;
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
        <p className="spcw-sum__base">
          <span className="spcw-sum__amount" data-neutral={tier.neutral ? "" : undefined}>
            {priceLabel(tier.price)}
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
      {/* The included variant and products apart from what is charged: they never add to the total. */}
      <IncludedSetups quote={quote} onReveal={onReveal} />
      <CartLines quote={quote} onRemove={onRemove} />
      <Totals quote={quote} />
    </div>
  );
}

/** The phone's sticky total and Continue (the page's own Continue button does the same; hidden from screen readers). */
function ContinueBar({ label, total, onContinue }: { label: string; total: string; onContinue: () => void }) {
  return (
    <div className="spcw-bar" aria-hidden="true">
      <span className="spcw-bar__total">
        <span>{label}</span>
        <b className="pc-tabular">{total}</b>
      </span>
      <button type="button" className="spc-btn" tabIndex={-1} onClick={onContinue}>
        Continue
      </button>
    </div>
  );
}

/**
 * The billing card in the subjects step (owner brief "Simplify the Subject Selection Page", 17 Dec 2026): a plain
 * bill, nothing to set up. The total at the top, then each subject with its plan and price, then the total again.
 * It changes as soon as a subject is selected or removed, or its plan changed. Add-ons chosen earlier, if any,
 * are one line, so the bill still adds up. Never "$0.00" (Batch 5): with no subject, "None yet".
 */
function SubjectsBill({ board, level, order, labelOf }: { board: ExamBoardCandidate; level: PlanLevel; order: PurchaseQuote | null; labelOf: (quote: PlanQuote) => string }) {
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
              {quote.tier.name} — <span className="pc-tabular">{priceAmountLabel(quote.tier.price)}</span>
            </span>
          </p>
        ))}
        {count && order?.hasAddons ? (
          <p>
            <span>Add-ons</span>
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
    </div>
  );
}

/* ---------- Several subjects in one purchase (owner brief "Multi-Subject Student Plans", 16 Dec 2026) ---------- */

const SUBJECT_STATUS_TEXT = {
  required: "Configuration required",
  progress: "Configuration in progress",
  ready: "Ready for checkout",
} as const;

type SubjectStatus = keyof typeof SUBJECT_STATUS_TEXT;

/** The chosen plan card's line for a purchase of several subjects: "3 subjects · $387 in all". */
function purchaseCardText(order: PurchaseQuote): string {
  const count = `${order.subjects.length} subjects`;
  if (!order.total) return `${count} · total at checkout`;
  return purchaseHasSamplePrices(order) ? `${count} · demo total ${priceAmountLabel(order.total)} with sample add-on prices` : `${count} · ${priceAmountLabel(order.total)} in all`;
}

/** The plans row: "Student Plans (3 × $129)", or with different plans, "Student Plans (3 subjects)". */
function planCountText(order: PurchaseQuote): string {
  const [first] = order.subjects;
  const same = first && order.subjects.every((quote) => quote.tier.id === first.tier.id);
  return same ? `Student Plans (${order.subjects.length} × ${priceLabel(first.tier.price)})` : `Student Plans (${order.subjects.length} subjects)`;
}

/** What still keeps a purchase from checkout, subject by subject, in words. */
function purchaseProblemRows(order: PurchaseQuote, labelOf: (quote: PlanQuote) => string): string[] {
  const { tier } = order;
  const rows: string[] = [];
  for (const entry of order.subjects) {
    if (!entry.selection.subject) rows.push(quoteProblemText("subject-required", entry.tier));
    else if (entry.problems.includes("configuration-required")) rows.push(`Set up what ${entry.tier.name} includes for ${labelOf(entry)} before checkout.`);
  }
  for (const problem of order.problems) if (problem !== "subject-required" && problem !== "configuration-required") rows.push(quoteProblemText(problem, tier));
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
        <span>Additional products</span>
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
      {sample ? <p className="pcfg__note">Includes sample add-on prices for this demo. The plan price is the real price.</p> : null}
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

/** One subject in the live summary: its plan, its set-ups, its add-ons and subtotal, folding away; Edit opens its tab. */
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
  /** Opens the subject's tab, and with a target, that set-up there. */
  onEdit: (target?: string) => void;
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
          {quote.tier.name} plan · {SUBJECT_STATUS_TEXT[status]}
        </span>
        <button type="button" className="spcw-link" onClick={() => onEdit()}>
          Edit{" "}<span className="sr-only">{label}</span>
        </button>
      </p>
      <div className="spcw-sgroup__body" id={bodyId} hidden={!open}>
        <ul className="pcfg__lines">
          <li>
            <span className="spcw-line">
              <span>{quote.tier.name} Student Plan</span>
            </span>
            <span className="pc-tabular">{priceAmountLabel(quote.tier.price)}</span>
          </li>
        </ul>
        <IncludedSetups quote={quote} onReveal={(target) => onEdit(target)} />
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
}: {
  board: ExamBoardCandidate;
  level: PlanLevel;
  order: PurchaseQuote;
  /** The open subject's index: its group is the open one until another is opened or it is closed by hand. */
  active: number;
  labelOf: (quote: PlanQuote) => string;
  statusOf: (quote: PlanQuote) => SubjectStatus;
  onEdit: (index: number, target?: string) => void;
  onRemove: (index: number, lineId: string) => void;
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
              onEdit={(target) => onEdit(index, target)}
              onRemove={(lineId) => onRemove(index, lineId)}
            />
          );
        })}
      </div>
      <PurchaseTotals order={order} labelOf={labelOf} />
    </div>
  );
}

/** Step 3 for several subjects: each subject's plan, set-ups and add-ons with its subtotal, one payment summary and one checkout. */
function PurchaseReview({
  board,
  level,
  order,
  labelOf,
  noSetupFor,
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
  noSetupFor: (quote: PlanQuote) => string;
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
                <dt>{only ? "Plan" : "Plans"}</dt>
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
          <section className="spcw-block" aria-label="Included benefits">
            {only ? <Included tier={only} /> : plans.map((plan) => <Included key={plan.id} tier={plan} collapsed />)}
          </section>
          {order.subjects.map((quote, index) => {
            const label = names[index]!;
            const includedLines = quote.lines.filter((line) => line.included);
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
                      <span>{quote.tier.name} Student Plan</span>
                    </span>
                    <span className="pc-tabular">{priceAmountLabel(quote.tier.price)}</span>
                  </li>
                </ul>
                <p className="spcw-review__sub">Set up for {label}</p>
                {includedLines.length ? <AddonLines quote={{ ...quote, lines: includedLines }} details /> : <p className="spcw-empty">{noSetupFor(quote)}</p>}
                <p className="spcw-review__sub">Add-ons</p>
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
            {process.env.PC_FIXTURES === "1" ? (
              // Fixture environment only: one demo checkout for every subject. Never a real payment or a plan.
              <>
                {ready && first && order.total ? (
                  <Link
                    className="spc-btn"
                    href={planCheckoutHref({ board: board.slug, level: level.id, plan: tier.id, selection: first.selection, more: more.map((quote) => quote.selection) })}
                  >
                    Continue to demo checkout
                  </Link>
                ) : (
                  <button type="button" className="spc-btn" disabled>
                    Continue to demo checkout
                  </button>
                )}
                <p className="pcfg__avail">
                  Demo only: nothing is charged and no plan is activated.
                  {purchaseHasSamplePrices(order) ? " Add-on prices are samples." : ""}
                </p>
              </>
            ) : (
              <>
                <button type="button" className="spc-btn" disabled>
                  Proceed to checkout
                </button>
                <p className="pcfg__avail">{PRICING_AVAILABILITY} Checkout isn&rsquo;t connected, so nothing is charged.</p>
              </>
            )}
            <p className="spc-terms">
              By buying a plan you agree to the <Link href={routes.legal("terms")}>Terms of use</Link>. See how PapaCambridge{" "}
              <Link href={routes.legal("privacy")}>handles your data</Link>.
            </p>
          </div>
        </aside>
      </div>
      <div className="spcw-nav">
        <button type="button" className="spcw-back" onClick={() => onEdit("add-ons")}>
          <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
          Back to add-ons
        </button>
      </div>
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
  noSetup,
  onEdit,
  onEditSubjects,
}: {
  board: ExamBoardCandidate;
  level: PlanLevel;
  quote: PlanQuote;
  subject: string | null;
  /** What to say when the subject has nothing to set up (`noSetupText`). */
  noSetup: string;
  /** The products have loaded and everything the plan includes is set up. */
  ready: boolean;
  headingId: string;
  /** The demo checkout for this choice: the student's own, or the purchaser's (`PlanPurchaseFor`). */
  checkoutHref: typeof planCheckoutHref;
  onEdit: (step: StepId) => void;
  /** The plans page: back to the subjects step (a purchase for someone else chooses its subject with the add-ons). */
  onEditSubjects?: () => void;
}) {
  const { tier } = quote;
  const paid = isPaidPlan(tier) || quote.lines.some((line) => line.kind !== "plan" && !line.included);
  const includedLines = quote.lines.filter((line) => line.included);
  const paidLines = quote.lines.filter((line) => line.kind !== "plan" && !line.included);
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
                <dt>Plan</dt>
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
              <div>
                <dt>Price</dt>
                <dd className="pc-tabular">
                  {priceLabel(tier.price)} {tier.priceUnit}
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
          <section className="spcw-block" aria-label="Included benefits">
            <Included tier={tier} />
          </section>
          <section className="spcw-block" aria-label="Included products">
            <div className="spcw-block__head">
              <p className="spcw-group__h">Set up for {subject ?? "your subject"}</p>
              <button type="button" className="spcw-link" onClick={() => onEdit("add-ons")}>
                Change
              </button>
            </div>
            {includedLines.length ? <AddonLines quote={{ ...quote, lines: includedLines }} details /> : <p className="spcw-empty">{noSetup}</p>}
          </section>
          <section className="spcw-block" aria-label="Add-ons">
            <div className="spcw-block__head">
              <p className="spcw-group__h">Add-ons</p>
              <button type="button" className="spcw-link" onClick={() => onEdit("add-ons")}>
                Change add-ons
              </button>
            </div>
            <AddonLines quote={{ ...quote, lines: paidLines }} details />
          </section>
        </div>
        <aside className="spcw-side" aria-label="Payment summary">
          <div className="spcw-sum">
            <p className="spcw-sum__eyebrow">Payment summary</p>
            <Totals quote={quote} />
            {/* Every plan is a one-time payment (owner, 16 Dec 2026). */}
            <p className="pcfg__pay">{PRICING_PAYMENT}.</p>
            {paid && process.env.PC_FIXTURES === "1" ? (
              // Fixture environment only (Batch 5): a demo checkout of this choice. Never a real
              // payment or a plan: an ordinary build keeps the disabled button below.
              <>
                {ready && quote.total && !quote.problems.length ? (
                  <Link
                    className="spc-btn"
                    href={checkoutHref({ board: board.slug, level: level.id, plan: tier.id, selection: quote.selection })}
                  >
                    Continue to demo checkout
                  </Link>
                ) : (
                  <button type="button" className="spc-btn" disabled>
                    Continue to demo checkout
                  </button>
                )}
                <p className="pcfg__avail">
                  Demo only: nothing is charged and no plan is activated.
                  {quoteHasSamplePrices(quote) ? " Add-on prices are samples." : ""}
                </p>
                <p className="spc-terms">
                  By buying a plan you agree to the <Link href={routes.legal("terms")}>Terms of use</Link>. See how PapaCambridge{" "}
                  <Link href={routes.legal("privacy")}>handles your data</Link>.
                </p>
              </>
            ) : paid ? (
              <>
                <button type="button" className="spc-btn" disabled>
                  Proceed to checkout
                </button>
                <p className="pcfg__avail">{PRICING_AVAILABILITY} Checkout isn&rsquo;t connected, so nothing is charged.</p>
                <p className="spc-terms">
                  By buying a plan you agree to the <Link href={routes.legal("terms")}>Terms of use</Link>. See how PapaCambridge{" "}
                  <Link href={routes.legal("privacy")}>handles your data</Link>.
                </p>
              </>
            ) : (
              <Link className="spc-btn" href={routes.signUp("/learn")}>
                Create your free account
              </Link>
            )}
          </div>
        </aside>
      </div>
      <div className="spcw-nav">
        <button type="button" className="spcw-back" onClick={() => onEdit("add-ons")}>
          <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
          Back to add-ons
        </button>
      </div>
    </div>
  );
}
