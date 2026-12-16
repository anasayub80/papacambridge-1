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
  ONE_TIME_PLAN_NAMES,
  PLAN_ACCESS_UNTIL,
  planBenefits,
  PREDICTED_DEPTH,
  planLevel,
  planLevels,
  planQuote,
  productsFromParam,
  productsToParam,
  quoteHasSamplePrices,
  quoteProblemText,
  selectionFromParam,
  selectionToParam,
  selectionWithout,
  STUDENT_PLAN_TIERS,
  studentPlan,
  type AddonSelection,
  type AiAddon,
  type CreditPack,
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
import { BenefitIcon, jumpToComparison, PlanCard, PlanNotes } from "./plan-cards";
import { PlanProductAddons, PredictedPicker } from "./plan-product-addons";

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

type Update = Partial<Record<"level" | "plan" | "step" | "variants" | "products" | "pass" | "credits", string | null>>;

function useChoices() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const update = (change: Update) => {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(change)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const query = next.toString();
    router.replace(`${pathname}${query ? `?${query}` : ""}`, { scroll: false });
  };
  return { params, update };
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
        lede="Student Plans are sold for one exam board and level at a time. Start with your board."
      />
    );
  }
  return <BoardPlans key={selectedBoard.slug} board={selectedBoard} />;
}

/* ---------- Steps ---------- */

type StepId = "plan" | "add-ons" | "review";
const STEPS: readonly { id: StepId; label: string }[] = [
  { id: "plan", label: "Student Plan" },
  { id: "add-ons", label: "Add-ons" },
  { id: "review", label: "Review & checkout" },
];

function Stepper({ current, canLeavePlan, onGo }: { current: StepId; canLeavePlan: boolean; onGo: (step: StepId) => void }) {
  const at = STEPS.findIndex((step) => step.id === current);
  return (
    <nav className="spcw-steps" aria-label="Plan steps">
      <ol>
        {STEPS.map((step, index) => {
          const state = index < at ? "done" : index === at ? "current" : "todo";
          const reachable = index === 0 || canLeavePlan;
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

function BoardPlans({ board }: { board: ExamBoardCandidate }) {
  const { params, update } = useChoices();
  const level = usePlanLevel(board.slug);
  const planParam = params.get("plan");
  const tier = level && isStudentPlanId(planParam) ? studentPlan(planParam) : null;
  const stepParam = params.get("step");
  const step: StepId = tier && (stepParam === "add-ons" || stepParam === "review") ? stepParam : "plan";
  const packs = creditPacks();
  const productParam = params.get("products");
  const variantParam = params.get("variants");
  const productIds = useMemo(() => productsFromParam(productParam), [productParam]);
  const picked = useMemo(() => selectionFromParam(variantParam), [variantParam]);
  const addonModule = useAddonModule(step !== "plan" || productIds.length > 0 || Boolean(variantParam));
  const catalogue = useMemo(() => (addonModule && level ? addonModule.planAddonCatalogue(board.slug, level) : null), [addonModule, board.slug, level]);
  const predicted = useMemo(() => (addonModule && level ? addonModule.planPredictedCatalogue(board.slug, level) : null), [addonModule, board.slug, level]);
  // The level's own products and Predicted Papers only, each one exact priced variation (never another board's or level's).
  const lines: readonly PlanProductAddon[] = useMemo(() => {
    if (!addonModule || !catalogue || !predicted || !level) return [];
    const all = [...catalogue.flatMap((category) => category.products), ...predicted];
    const ids = [...new Set([...(picked.included ? [picked.included] : []), ...picked.added, ...productIds])];
    return ids.flatMap((id) => addonModule.planAddonLine(all, id, board.slug, level) ?? []);
  }, [addonModule, catalogue, predicted, picked, productIds, board.slug, level]);
  const offerFor = (entry: StudentPlanTier): PlanAddonOffer => ({
    lines,
    packs,
    includable: Boolean(addonModule && predicted && addonModule.predictedIncludable(predicted, entry)),
  });
  const selection: AddonSelection = {
    ...picked,
    products: productIds,
    pass: params.get("pass") === "1",
    credits: params.get("credits"),
  };
  const quote = tier ? planQuote(tier, selection, offerFor(tier)) : null;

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
  const writeSelection = (next: AddonSelection) =>
    update({
      variants: addonModule ? selectionToParam(next) : variantParam,
      products: addonModule ? productsToParam(next.products) : productParam,
      pass: next.pass ? "1" : null,
      credits: next.credits ?? null,
    });

  return (
    <div className="pcfg spcw" ref={top}>
      <Stepper current={step} canLeavePlan={Boolean(tier)} onGo={(next) => go(next)} />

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
                <p className="spc-compare">
                  <a href={`#${COMPARE_ID}`} onClick={jumpToComparison}>
                    Compare all features
                    <ArrowDown width={16} height={16} strokeWidth={2} aria-hidden="true" />
                  </a>
                </p>
                <p className="spc-foot">
                  Student Plans are sold for one exam board and one level at a time ({board.code} {level.name} here), and {ONE_TIME_PLAN_NAMES} cover
                  that level until {PLAN_ACCESS_UNTIL}. Prices are in US dollars. Past papers and MCQ practice stay free, with or without a plan. Products such as solved and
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
              <p className="spcw-lede">All optional. Choose any you want, or skip them and continue.</p>
              <div className="spcw-addons">
                {addonsFor(tier).map((addon) => (
                  <AddonOption key={addon.id} addon={addon} tier={tier} quote={quote} packs={packs} onChange={writeSelection}>
                    {addon.id === "predicted-variants" ? (
                      <PredictedPicker
                        tier={tier}
                        levelName={`${board.code} ${level.name}`}
                        products={predicted}
                        included={lines.find((line) => line.id === quote.selection.included) ?? null}
                        added={lines.filter((line) => quote.selection.added.includes(line.id))}
                        onInclude={(id) => writeSelection({ ...quote.selection, included: id, added: quote.selection.added.filter((entry) => entry !== id) })}
                        onAdd={(id) => writeSelection({ ...quote.selection, added: [...quote.selection.added, id] })}
                        onRemove={(id) => writeSelection({ ...quote.selection, added: quote.selection.added.filter((entry) => entry !== id) })}
                      />
                    ) : null}
                  </AddonOption>
                ))}
                <PlanProductAddons
                  tier={tier}
                  levelName={`${board.code} ${level.name}`}
                  catalogue={catalogue}
                  added={lines.filter((line) => quote.selection.products?.includes(line.id))}
                  onAdd={(id) => writeSelection({ ...quote.selection, products: [...(quote.selection.products ?? []), id] })}
                  onRemove={(id) => writeSelection({ ...quote.selection, products: (quote.selection.products ?? []).filter((entry) => entry !== id) })}
                />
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
                <button type="button" className="spc-btn spcw-next" onClick={() => go("review")}>
                  Continue to review
                  <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
                </button>
              </div>
            </section>
            <aside className="spcw-side" aria-label={`Your ${tier.name} plan`}>
              <PlanPreview board={board} level={level} quote={quote} onRemove={(lineId) => writeSelection(selectionWithout(quote.selection, lineId))} />
            </aside>
            <div className="spcw-bar" aria-hidden="true">
              <span className="spcw-bar__total">
                <span>{quoteHasSamplePrices(quote) ? "Demo total" : "Total"}</span>
                <b className="pc-tabular">{quote.total ? priceAmountLabel(quote.total) : "Not available"}</b>
              </span>
              <button type="button" className="spc-btn" tabIndex={-1} onClick={() => go("review")}>
                Continue
              </button>
            </div>
          </div>
        ) : null}

        {step === "review" && tier && level && quote ? (
          <Review board={board} level={level} quote={quote} headingId={headingId} onEdit={(next) => go(next)} />
        ) : null}
      </div>

      <PlanNotes />
    </div>
  );
}

/* ---------- Step 2: one add-on ---------- */

function AddonOption({
  addon,
  tier,
  quote,
  packs,
  onChange,
  children,
}: {
  addon: AiAddon;
  tier: StudentPlanTier;
  quote: PlanQuote;
  packs: readonly CreditPack[];
  onChange: (next: AddonSelection) => void;
  /** Predicted Papers' own picker. */
  children?: ReactNode;
}) {
  const headingId = useId();
  const selection = quote.selection;
  const on =
    addon.id === "ai-pro-pass" ? Boolean(selection.pass) : addon.id === "ai-credits" ? Boolean(selection.credits) : selection.added.length > 0 || Boolean(selection.included);
  const unlocks = addonUnlocks(tier, addon);
  const priceText = addon.price ? `${priceLabel(addon.price)} ${addon.priceUnit}` : addon.priceText;
  return (
    <section className="spcw-addon" data-on={on ? "" : undefined} aria-labelledby={headingId}>
      <div className="spcw-addon__head">
        <h3 id={headingId} className="spcw-addon__name" tabIndex={-1}>
          {addon.title}
        </h3>
        <p className="spcw-addon__price">{priceText}</p>
      </div>
      <p className="spcw-addon__desc">{addon.summary}</p>
      {addon.id !== "predicted-variants" && unlocks.length ? (
        <ul className="spcw-addon__feats" aria-label={`${addon.title} includes`}>
          {unlocks.map((feature) => (
            <li key={feature.name}>
              <BenefitIcon icon={feature.icon} />
              {feature.name}
            </li>
          ))}
        </ul>
      ) : null}

      {addon.id === "ai-pro-pass" ? (
        <label className="spcw-check">
          <input type="checkbox" checked={Boolean(selection.pass)} onChange={(event) => onChange({ ...selection, pass: event.target.checked })} />
          <span>
            Add the {addon.title} to {tier.name}
          </span>
        </label>
      ) : null}

      {addon.id === "ai-credits" ? <CreditPicker packs={packs} selection={selection} onChange={onChange} /> : null}

      {addon.id === "predicted-variants" ? (
        <>
          <p className="spcw-addon__rule">
            {tier.predicted === "includes-one"
              ? `${tier.name} includes 1 variant you choose, at no extra charge${tier.predictedDepth ? `: ${PREDICTED_DEPTH[tier.predictedDepth].name}, ${PREDICTED_DEPTH[tier.predictedDepth].content}` : ""}. More variants are charged at their full individual prices.`
              : "Each variant is priced on its own."}
          </p>
          {children}
        </>
      ) : null}
    </section>
  );
}

function CreditPicker({ packs, selection, onChange }: { packs: readonly CreditPack[]; selection: AddonSelection; onChange: (next: AddonSelection) => void }) {
  const name = useId();
  if (!packs.length) {
    return <p className="pcfg__note">Credit amounts and their prices aren&rsquo;t set yet, so none can be chosen here. Prices are shown at checkout.</p>;
  }
  const sampleNote = packs.find((pack) => pack.sample)?.sample;
  return (
    <fieldset className="pcfg__set">
      <legend className="pcfg__legend">AI credits · optional</legend>
      {sampleNote ? (
        <p className="pcfg__sample">
          <span className="tag tag--amber">Sample</span> {sampleNote}
        </p>
      ) : null}
      <div className="pcfg__opts">
        <label className="pcfg__opt">
          <input type="radio" name={name} checked={!selection.credits} onChange={() => onChange({ ...selection, credits: null })} />
          <span className="pcfg__opt-name">No credits</span>
        </label>
        {packs.map((pack) => (
          <label key={pack.id} className="pcfg__opt">
            <input type="radio" name={name} checked={selection.credits === pack.id} onChange={() => onChange({ ...selection, credits: pack.id })} />
            <span className="pcfg__opt-name">{pack.label}</span>
            <span className="pcfg__opt-price">{pack.price.amount === null ? "Price at checkout" : `+ ${priceAmountLabel(pack.price)}`}</span>
          </label>
        ))}
      </div>
    </fieldset>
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
  const lines = quote.lines.filter((line) => line.kind !== "plan" && line.kind !== "included-variant" && line.kind !== "discount");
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
              <span className="pc-tabular">{lineAmount(line)}</span>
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
  onRemove,
}: {
  board: ExamBoardCandidate;
  level: PlanLevel;
  quote: PlanQuote;
  onRemove: (lineId: string) => void;
}) {
  const { tier } = quote;
  const unlocked = unlockedRows(quote);
  const included = quote.lines.filter((line) => line.kind === "included-variant");
  return (
    <div className="spcw-sum">
      <div className="spcw-sum__head">
        <p className="spcw-sum__eyebrow">Your plan</p>
        <p className="spcw-sum__name">{tier.name}</p>
        <p className="spcw-sum__for">
          {board.code} · {level.name}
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
      {included.length ? (
        // The included variant apart from what is charged: it never adds to the total.
        <div className="spcw-group">
          <p className="spcw-group__h">Included with your plan</p>
          <AddonLines quote={{ ...quote, lines: included }} details />
        </div>
      ) : null}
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
  headingId,
  onEdit,
}: {
  board: ExamBoardCandidate;
  level: PlanLevel;
  quote: PlanQuote;
  headingId: string;
  onEdit: (step: StepId) => void;
}) {
  const { tier } = quote;
  const paid = isPaidPlan(tier) || quote.lines.some((line) => line.kind !== "plan" && !line.included);
  const includedVariant = quote.lines.find((line) => line.kind === "included-variant");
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
                <dt>Price</dt>
                <dd className="pc-tabular">
                  {priceLabel(tier.price)} {tier.priceUnit}
                </dd>
              </div>
              <div>
                <dt>Access</dt>
                <dd>
                  {tier.billing === "one-time"
                    ? `Until ${PLAN_ACCESS_UNTIL}, no automatic renewal`
                    : isPaidPlan(tier)
                      ? "Not set yet"
                      : "Free with a PapaCambridge account"}
                </dd>
              </div>
            </dl>
          </section>
          <section className="spcw-block" aria-label="Included benefits">
            <Included tier={tier} />
            {includedVariant ? <p className="spcw-note">Your included variant: {includedVariant.label}</p> : null}
          </section>
          <section className="spcw-block" aria-label="Add-ons">
            <div className="spcw-block__head">
              <p className="spcw-group__h">Add-ons</p>
              <button type="button" className="spcw-link" onClick={() => onEdit("add-ons")}>
                Change add-ons
              </button>
            </div>
            <AddonLines quote={quote} details />
          </section>
        </div>
        <aside className="spcw-side" aria-label="Payment summary">
          <div className="spcw-sum">
            <p className="spcw-sum__eyebrow">Payment summary</p>
            <Totals quote={quote} />
            {/* Go's payment terms aren't in the owner's matrix (15 Dec 2026): no one-time or recurring word for it. */}
            <p className="pcfg__pay">{tier.billing === "one-time" ? `${PRICING_PAYMENT}.` : `${tier.name}’s payment terms are not set yet.`}</p>
            {paid && process.env.PC_FIXTURES === "1" ? (
              // Fixture environment only (Batch 5): a demo checkout of this choice. Never a real
              // payment or a plan: an ordinary build keeps the disabled button below.
              <>
                {quote.total && !quote.problems.length ? (
                  <Link
                    className="spc-btn"
                    href={planCheckoutHref({ board: board.slug, level: level.id, plan: tier.id, selection: quote.selection })}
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
