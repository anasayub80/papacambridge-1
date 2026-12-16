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
  PLAN_ACCESS_UNTIL,
  planBenefits,
  PREDICTED_DEPTH,
  PREDICTED_SLOT,
  planLevel,
  planLevels,
  planQuote,
  planSetup,
  planSlots,
  productsFromParam,
  productsToParam,
  quoteHasSamplePrices,
  quoteProblemText,
  quoteReady,
  ruleAllows,
  selectionFromParam,
  selectionToParam,
  selectionWithout,
  STUDENT_PLAN_TIERS,
  studentPlan,
  subjectFromParam,
  variantsOpen,
  type AddonSelection,
  type PlanLevel,
  type PlanAddonOffer,
  type PlanProductAddon,
  type PlanQuote,
  type StudentPlanTier,
} from "@/data/student-plans";
import { routes } from "@/lib/routes";
import { ArrowDown, ArrowLeft, ArrowRight, Check, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { jumpToComparison, PlanCard, PlanNotes } from "./plan-cards";
import { AddonCard, PlanProductAddons, PredictedPicker, slotFieldId, SUBJECT_FIELD_ID, SubjectPicker } from "./plan-product-addons";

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
 * last browsed or the board's first), then three steps, 1 Student Plan → 2 Add-ons → 3 Review &
 * checkout. The add-ons are Predicted Paper variants only (owner, 15 Dec 2026: no AI Pro pass or AI
 * credits here), offered inside the journey for the chosen plan, beside a live preview of the plan
 * and its price; there is no separate add-ons tab or page. Every figure
 * comes from `data/student-plans.ts` and its one calculation (`planQuote`), shared by the cards, the
 * preview and the review. The choices live in the URL (`?level=&plan=&step=&variants=&pass=&credits=`),
 * so Back, refresh and a shared link keep them; changing the board or level clears them.
 * UI only: nothing can be bought, and checkout is not connected.
 */

type Update = Partial<Record<"level" | "plan" | "step" | "subject" | "variants" | "includes" | "products" | "pass" | "credits", string | null>>;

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

type StepId = "plan" | "add-ons" | "review";
const STEPS: readonly { id: StepId; label: string }[] = [
  { id: "plan", label: "Student Plan" },
  { id: "add-ons", label: "Add-ons" },
  { id: "review", label: "Review & checkout" },
];

function Stepper({ current, canLeavePlan, canReview, onGo }: { current: StepId; canLeavePlan: boolean; canReview: boolean; onGo: (step: StepId) => void }) {
  const at = STEPS.findIndex((step) => step.id === current);
  return (
    <nav className="spcw-steps" aria-label="Plan steps">
      <ol>
        {STEPS.map((step, index) => {
          const state = index < at ? "done" : index === at ? "current" : "todo";
          const reachable = index === 0 || (step.id === "review" ? canReview : canLeavePlan);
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

function BoardPlans({ board, level, purchase }: { board: ExamBoardCandidate; level: PlanLevel | null; purchase?: PlanPurchaseFor }) {
  const { params, update, latest } = useChoices();
  const planParam = params.get("plan");
  const tier = level && isStudentPlanId(planParam) ? studentPlan(planParam) : null;
  const stepParam = params.get("step");
  const packs = creditPacks();
  const productParam = params.get("products");
  const includesParam = params.get("includes");
  const variantParam = params.get("variants");
  const subjectParam = subjectFromParam(params.get("subject"));
  const productIds = useMemo(() => productsFromParam(productParam), [productParam]);
  const includeIds = useMemo(() => productsFromParam(includesParam), [includesParam]);
  const picked = useMemo(() => selectionFromParam(variantParam), [variantParam]);
  const addonModule = useAddonModule((tier !== null && stepParam !== null) || productIds.length > 0 || includeIds.length > 0 || Boolean(variantParam));
  const catalogue = useMemo(() => (addonModule && level ? addonModule.planAddonCatalogue(board.slug, level) : null), [addonModule, board.slug, level]);
  const predicted = useMemo(() => (addonModule && level ? addonModule.planPredictedCatalogue(board.slug, level) : null), [addonModule, board.slug, level]);
  const subjects = useMemo(() => (addonModule && catalogue && predicted ? addonModule.planSubjects(catalogue, predicted) : null), [addonModule, catalogue, predicted]);
  const subject = subjects?.find((entry) => entry.id === subjectParam) ?? null;
  const subjectId = subjectParam && subjects?.some((entry) => entry.id === subjectParam) ? subjectParam : null;
  // The included products a plan has only one option of for the subject: set up, as nothing is left to choose.
  const implicitFor = (entry: StudentPlanTier) =>
    addonModule && catalogue && predicted ? addonModule.planImplicitIncludes(entry, catalogue, predicted, subjectId) : [];
  // The level's own products and Predicted Papers only, each one exact priced variation (never another board's or level's).
  const lines: readonly PlanProductAddon[] = (() => {
    if (!addonModule || !catalogue || !predicted || !level) return [];
    const all = [...catalogue.flatMap((category) => category.products), ...predicted];
    const implicit = tier ? implicitFor(tier) : [];
    const ids = [...new Set([...(picked.included ? [picked.included] : []), ...includeIds, ...implicit, ...picked.added, ...productIds])];
    return ids.flatMap((id) => addonModule.planAddonLine(all, id, board.slug, level) ?? []);
  })();
  const offerFor = (entry: StudentPlanTier): PlanAddonOffer =>
    addonModule && catalogue && predicted && subjects
      ? {
          lines,
          packs,
          subjects: subjects.map((entry) => entry.id),
          required: addonModule.planRequiredSlots(entry, catalogue, predicted, subjectId),
          implicit: implicitFor(entry),
        }
      : { lines, packs };
  const selection: AddonSelection = {
    ...picked,
    subject: subjectParam,
    includes: includeIds,
    products: productIds,
    pass: params.get("pass") === "1",
    credits: params.get("credits"),
  };
  const quote = tier ? planQuote(tier, selection, offerFor(tier)) : null;
  // Review only once the subject and every included product are set up; a link straight to it before then opens step 2.
  const ready = Boolean(addonModule && quote && quoteReady(quote));
  const wanted: StepId = tier && (stepParam === "add-ons" || stepParam === "review") ? stepParam : "plan";
  const step: StepId = wanted === "review" && addonModule && !ready ? "add-ons" : wanted;
  const setup = quote ? planSetup(quote.tier, quote.selection, lines) : null;

  // Step 2's cards fold away without losing anything; a missing choice opens its card and is shown.
  const [openCards, setOpenCards] = useState<Readonly<Record<"predicted" | "products", boolean>>>({ predicted: true, products: true });
  const [category, setCategory] = useState<string | null>(null);
  const [flag, setFlag] = useState(false);
  const focusNext = useRef<string | null>(null);
  // Renders once more after a reveal that changes nothing else (the subject), so the focus below still moves.
  const [, setRevealed] = useState(0);
  useEffect(() => {
    const target = focusNext.current;
    if (!target) return;
    focusNext.current = null;
    const element = document.getElementById(target);
    const reduce = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    element?.scrollIntoView?.({ block: "center", behavior: reduce ? "auto" : "smooth" });
    element?.focus({ preventScroll: true });
  });
  /** Shows the subject or one included product's set-up: opens its card (and category) and moves focus there. */
  const reveal = (target: string) => {
    if (target === PREDICTED_SLOT) setOpenCards((cards) => ({ ...cards, predicted: true }));
    else if (target !== "subject") {
      setOpenCards((cards) => ({ ...cards, products: true }));
      setCategory(target);
    }
    focusNext.current = target === "subject" ? SUBJECT_FIELD_ID : slotFieldId(target);
    setRevealed((count) => count + 1);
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
  // Only what changed is written, so a choice never undoes another made just before it.
  const writeSelection = (next: AddonSelection) => {
    const was = quote?.selection ?? selection;
    const change: Update = {};
    const put = (key: keyof Update, value: string | null, before: string | null) => {
      if (value !== before) change[key] = value;
    };
    put("subject", next.subject ?? null, was.subject ?? null);
    if (addonModule) {
      put("variants", selectionToParam(next), selectionToParam(was));
      put("includes", productsToParam(next.includes), productsToParam(was.includes));
      put("products", productsToParam(next.products), productsToParam(was.products));
    }
    // The AI Pro pass and credits aren't sold with a plan: a leftover in the URL is dropped with any change.
    put("pass", next.pass ? "1" : null, params.get("pass"));
    put("credits", next.credits ?? null, params.get("credits"));
    if (Object.keys(change).length) update(change);
  };
  /** Saves (or clears) one included product's set-up, keeping the others. */
  const writeInclude = (slotId: string, id: string | null) => {
    if (!quote) return;
    // From the newest URL, so a set-up saved a moment ago is kept; then this product's own set-up replaced.
    const rule = planSlots(quote.tier).find((slot) => slot.id === slotId)?.rule;
    const known = new Map(lines.map((line) => [line.id, line]));
    const others = [...new Set([...productsFromParam(latest().get("includes")), ...(quote.selection.includes ?? [])])].filter((entry) => {
      const line = known.get(entry);
      return !(line && rule && ruleAllows(rule, line.facts));
    });
    update({ includes: productsToParam(id ? [...others, id] : others) });
  };
  /** Continues to the review, or shows the first missing choice (the subject, then the included products in order). */
  const continueToReview = () => {
    if (!quote) return;
    if (ready) {
      go("review");
      return;
    }
    setFlag(true);
    if (!quote.selection.subject) reveal("subject");
    else {
      const missing = quote.slots.find((slot) => !slot.lineId);
      if (missing) reveal(missing.id);
    }
  };

  return (
    <div className="pcfg spcw" ref={top}>
      {purchase ? <div className="pcfg__for">{purchase.banner}</div> : null}
      <Stepper current={step} canLeavePlan={Boolean(tier)} canReview={ready} onGo={(next) => go(next)} />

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
                      quote={planQuote(entry, entry.id === tier?.id ? selection : { included: null, added: [] }, offerFor(entry))}
                      chosen={entry.id === tier?.id}
                      onChoose={() => go("add-ons", { plan: entry.id })}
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
                  Each Student Plan covers one subject at one exam board and level ({board.code} {level.name} here): you choose the subject in step 2,
                  and can add products for other subjects there. Each plan is paid per session and covers it until {PLAN_ACCESS_UNTIL}. Prices are in US dollars. Past papers and MCQ practice stay free, with or without a plan. Products such as solved and
                  predicted papers can also be <Link href={routes.products()}>bought one at a time</Link>.
                </p>
              </div>
            ) : (
              <p className="pcfg__wait">No Student Plans are listed for {board.code} yet.</p>
            )}
          </>
        ) : null}

        {step === "add-ons" && tier && level && quote ? (
          <div className="spcw-cols">
            <section className="spcw-main" aria-labelledby={headingId}>
              <h2 id={headingId} tabIndex={-1} className="spcw-h">
                Add-ons for {tier.name}
              </h2>
              <p className="spcw-lede">Configure the products included in your plan, then personalize your purchase with optional add-ons.</p>
              <SetupProgress quote={quote} subjectChosen={Boolean(subject)} loaded={Boolean(subjects)} onReveal={reveal} />
              <div className="spcw-addons">
                <SubjectPicker
                  tier={tier}
                  levelName={`${board.code} ${level.name}`}
                  subjects={subjects}
                  subject={subject}
                  flag={flag}
                  onChange={(id) => writeSelection({ ...quote.selection, subject: id })}
                />
                {purchase?.subjectNote?.(subjectId)}
                {addonsFor(tier).map((addon) => {
                  const slot = quote.slots.find((entry) => entry.id === PREDICTED_SLOT);
                  const includedLine = lines.find((line) => line.id === quote.selection.included) ?? null;
                  const addedLines = lines.filter((line) => quote.selection.added.includes(line.id));
                  const more = addedLines.length ? `${addedLines.length} more ${addedLines.length === 1 ? "variant" : "variants"}` : "No more variants";
                  const summary =
                    tier.predicted !== "includes-one"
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
                      title={addon.title}
                      price={addon.price ? `${priceLabel(addon.price)} ${addon.priceUnit}` : (addon.priceText ?? undefined)}
                      status={tier.predicted !== "includes-one" ? null : !subject ? "todo" : slot ? (slot.lineId ? "done" : "todo") : null}
                      summary={summary}
                      open={openCards.predicted}
                      onToggle={() => setOpenCards((cards) => ({ ...cards, predicted: !cards.predicted }))}
                      on={Boolean(quote.selection.included) || addedLines.length > 0}
                    >
                      <p className="spcw-addon__desc">{addon.summary}</p>
                      <p className="spcw-addon__rule">
                        {tier.predicted === "includes-one"
                          ? `${tier.name} includes 1 variant for your subject, at no extra charge${tier.predictedDepth ? `: ${PREDICTED_DEPTH[tier.predictedDepth].name}, ${PREDICTED_DEPTH[tier.predictedDepth].content}` : ""}. More variants are charged at their full individual prices.`
                          : "Each variant is priced on its own."}
                      </p>
                      <PredictedPicker
                        tier={tier}
                        levelName={`${board.code} ${level.name}`}
                        products={predicted}
                        subject={subject}
                        included={includedLine}
                        added={addedLines}
                        locked={!variantsOpen(quote)}
                        waiting={quote.held.map((line) => line.id)}
                        quote={quote}
                        onReveal={reveal}
                        flag={flag}
                        onInclude={(id) => writeSelection({ ...quote.selection, included: id, added: quote.selection.added.filter((entry) => entry !== id) })}
                        onAdd={(id) => writeSelection({ ...quote.selection, added: [...quote.selection.added, id] })}
                        onRemove={(id) => writeSelection({ ...quote.selection, added: quote.selection.added.filter((entry) => entry !== id) })}
                      />
                    </AddonCard>
                  );
                })}
                {setup ? (
                  <PlanProductAddons
                    tier={tier}
                    levelName={`${board.code} ${level.name}`}
                    catalogue={catalogue}
                    subject={subject}
                    quote={quote}
                    setup={setup}
                    lines={lines}
                    open={openCards.products}
                    onToggle={() => setOpenCards((cards) => ({ ...cards, products: !cards.products }))}
                    category={category}
                    onCategory={setCategory}
                    flag={flag}
                    onInclude={writeInclude}
                    onAdd={(id) => writeSelection({ ...quote.selection, products: [...(quote.selection.products ?? []), id] })}
                    onRemove={(id) => writeSelection({ ...quote.selection, products: (quote.selection.products ?? []).filter((entry) => entry !== id) })}
                    onReveal={reveal}
                  />
                ) : null}
              </div>
              {tier.predicted === "none" ? (
                <p className="spcw-aside-note">
                  Predicted Papers aren&rsquo;t part of {tier.name}. They can still be <Link href={routes.products()}>bought one at a time</Link>.
                </p>
              ) : null}
              <div className="spcw-nav">
                <button type="button" className="spcw-back" onClick={() => go("plan")}>
                  <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
                  Change plan
                </button>
                <button type="button" className="spc-btn spcw-next" aria-disabled={!ready || undefined} onClick={continueToReview}>
                  Continue to review
                  <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
                </button>
              </div>
            </section>
            <aside className="spcw-side" aria-label={`Your ${tier.name} plan`}>
              <PlanPreview
                board={board}
                level={level}
                quote={quote}
                subject={subject?.label ?? null}
                onReveal={reveal}
                onRemove={(lineId) => writeSelection(selectionWithout(quote.selection, lineId))}
              />
            </aside>
            <div className="spcw-bar" aria-hidden="true">
              <span className="spcw-bar__total">
                <span>{quoteHasSamplePrices(quote) ? "Demo total" : "Total"}</span>
                <b className="pc-tabular">{quote.total ? priceAmountLabel(quote.total) : "Not available"}</b>
              </span>
              <button type="button" className="spc-btn" tabIndex={-1} onClick={continueToReview}>
                Continue
              </button>
            </div>
          </div>
        ) : null}

        {step === "review" && tier && level && quote ? (
          <Review
            board={board}
            level={level}
            quote={quote}
            subject={subject?.label ?? null}
            ready={ready}
            headingId={headingId}
            checkoutHref={purchase?.checkoutHref ?? planCheckoutHref}
            onEdit={(next) => go(next)}
          />
        ) : null}
      </div>

      <PlanNotes />
    </div>
  );
}

/* ---------- Step 2: what is set up ---------- */

/**
 * How far the plan is set up (owner brief "Subject-Based Student Plans", 16 Dec 2026): the included
 * products configured out of those the subject has, counted from the quote, never a fixed number; each
 * one a button to its set-up.
 */
function SetupProgress({
  quote,
  subjectChosen,
  loaded,
  onReveal,
}: {
  quote: PlanQuote;
  subjectChosen: boolean;
  loaded: boolean;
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
          `Nothing to set up for this subject: ${quote.tier.name} includes no product sold for it.`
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
}: {
  board: ExamBoardCandidate;
  level: PlanLevel;
  quote: PlanQuote;
  subject: string | null;
  /** The products have loaded and everything the plan includes is set up. */
  ready: boolean;
  headingId: string;
  /** The demo checkout for this choice: the student's own, or the purchaser's (`PlanPurchaseFor`). */
  checkoutHref: typeof planCheckoutHref;
  onEdit: (step: StepId) => void;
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
                <dd>{subject ?? "Not chosen"}</dd>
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
            {includedLines.length ? <AddonLines quote={{ ...quote, lines: includedLines }} details /> : <p className="spcw-empty">Nothing to set up.</p>}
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
            {/* Every plan is paid per session (owner, 16 Dec 2026). */}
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
