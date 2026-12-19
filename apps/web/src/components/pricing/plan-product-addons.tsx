"use client";

import { Configurator, focusOptions, listText } from "@/components/store/configurator";
import { MoneyText, PriceSummaryText } from "@/components/store/price";
import { formatMoney } from "@/data/commerce";
import { priceAmountLabel } from "@/data/pricing";
import {
  planCoverageRules,
  planCoverKind,
  addonsOpen,
  type PlanProductAddon,
  type PlanQuote,
  type PlanSetup,
  type QuoteLine,
  type StudentPlanTier,
} from "@/data/student-plans";
import { priceSummary, variationValues, type Money, type OptionGroup, type OptionValue, type ProductConfiguration, type Variation } from "@/lib/commerce/configuration";
import {
  applyChoice,
  choiceGroups,
  initialSelection,
  isSimpleConfiguration,
  missingGroups,
  resolveSelection,
  sameSelection,
  valuePrice,
  variationById,
  visibleGroups,
  type Selection,
} from "@/lib/commerce/selection";
import { lineIdFor } from "@/lib/commerce/store-product";
import { holdsVariation, variationFacts } from "@/lib/plan-addon-view";
import type { PlanAddonCategory, PlanAddonProduct, PlanSubject } from "@/lib/plan-addons";
import type { UnresolvedProduct } from "@/lib/plan-included";
import { ArrowRight, Check, ChevronDown, Lock, Plus, X, Zap } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

/*
 * The add-ons step of a Student Plan (owner brief "Simplify Student Plan Checkout — Automatic Included
 * Products and Zone-Based Configuration", 17 Dec 2026). For each subject (its own tab): first "Included in
 * your plan", a read-only card listing what the plan includes, set up from the subject, its zone and answers
 * (lib/plan-included.ts), never by the student: coverage, papers, variants and package, at no extra charge.
 * Then "Optional add-ons": a collapsible card per product (more Predicted Papers variants, then each shop
 * category), each with the shop's own options and an explicit "Add", in any order (owner, 17 Dec 2026).
 * Nothing the plan includes can be bought: coverage is read for the exact variation chosen (`planCoverKind`),
 * never for a whole category: "Included with {plan}", "Additional coverage" (5 or 10 years, other papers or
 * variants), "Upgrade" (both at full price: no upgrade price is set) or "Optional add-on". Topical and Yearly
 * Solved Past Papers are two products, each its own card. Only before the subject's details are given (a purchase for a
 * child, chosen beside the add-ons) are the add-ons locked; the lock says why and links there.
 */

/** A choice still open before paid add-ons can be added: the subject, or its zone and questions. */
type SetupTodo = { readonly id: string; readonly label: string };

/** What is still to choose before add-ons open: the subject, then its details. */
function setupTodos(quote: PlanQuote, subject: PlanSubject | null): SetupTodo[] {
  if (!subject && quote.problems.includes("subject-required")) return [{ id: "subject", label: "Choose your subject" }];
  if (subject && quote.problems.includes("details-required")) return [{ id: "details", label: `Answer the questions about ${subject.label}` }];
  return [];
}

/**
 * Why an optional section is locked, and a way straight to each choice still open (owner, 16 Dec 2026:
 * the lock stays, but it must say why). Paid add-ons wait so nothing the plan includes is ever charged.
 */
function SetupFirst({ title, text, todos, onReveal }: { title: string; text: string; todos: readonly SetupTodo[]; onReveal?: (target: string) => void }) {
  const listId = useId();
  return (
    <div className="spcw-lock">
      <p className="spcw-incl__state">
        <Lock width={15} height={15} strokeWidth={2.4} aria-hidden="true" />
        {title}
      </p>
      <p className="spcw-prod__note">{text}</p>
      {todos.length ? (
        <>
          <p className="spcw-lock__h" id={listId}>
            Still to do
          </p>
          <ul className="spcw-lock__todo" aria-labelledby={listId}>
            {todos.map((todo) => (
              <li key={todo.id}>
                {onReveal ? (
                  <button type="button" className="spcw-link spcw-lock__go" onClick={() => onReveal(todo.id)}>
                    {todo.label}
                    <ArrowRight width={15} height={15} strokeWidth={2.4} aria-hidden="true" />
                  </button>
                ) : (
                  <span className="spcw-lock__go">{todo.label}</span>
                )}
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}

/** What may be done with a resolved variation in a picker, and its label. */
type Verdict =
  | { readonly kind: "addable"; readonly tag?: string; readonly note?: string }
  | { readonly kind: "blocked"; readonly text: string };

/** Where the page moves focus to show a missing choice: the subject (a purchase for one subject chooses it here). */
export const SUBJECT_FIELD_ID = "plan-subject";

/* ---------- A card that folds away ---------- */

/** The button that folds a card (`AddonCard`'s `cardId`): where focus goes when the page folds it. */
export const cardToggleId = (cardId: string) => `plan-card-${cardId}`;

export function AddonCard({
  cardId,
  level = 3,
  title,
  price,
  summary,
  open,
  onToggle,
  on,
  children,
}: {
  /** Names the card (an add-ons category or Predicted Papers), for its fold button's id. */
  cardId?: string;
  /** Its heading level: 4 inside the add-ons step's "Optional add-ons". */
  level?: 3 | 4;
  title: string;
  price?: string;
  /** One line that says what is chosen, shown open or folded. */
  summary: ReactNode;
  open: boolean;
  onToggle: () => void;
  /** Something is chosen in it. */
  on: boolean;
  children: ReactNode;
}) {
  const ownId = useId();
  const toggleId = cardId ? cardToggleId(cardId) : ownId;
  const bodyId = useId();
  const Heading = level === 4 ? "h4" : "h3";
  return (
    <section className="spcw-addon" data-on={on ? "" : undefined} data-open={open ? "" : undefined} aria-labelledby={toggleId}>
      <div className="spcw-addon__head">
        <Heading className="spcw-addon__name">
          <button type="button" id={toggleId} className="spcw-addon__toggle" aria-expanded={open} aria-controls={bodyId} onClick={onToggle}>
            {title}
            <ChevronDown className="spcw-addon__chev" width={20} height={20} strokeWidth={2.4} aria-hidden="true" />
          </button>
        </Heading>
        {price ? <p className="spcw-addon__price">{price}</p> : null}
      </div>
      <p className="spcw-addon__sum">
        <span>{summary}</span>
      </p>
      {/* Folded, its contents stay mounted (and so keep every choice) but can't be reached. */}
      <div className="spcw-addon__body" id={bodyId} inert={!open}>
        <div className="spcw-addon__inner">{children}</div>
      </div>
    </section>
  );
}

/* ---------- The plan's subject ---------- */

/** One subject of a purchase for several subjects, as its tab shows it (owner brief "Multi-Subject Student Plans", 16 Dec 2026). */
export interface SubjectTab {
  readonly id: string;
  /** "Accounting 0452". */
  readonly label: string;
  /** "required": its variants are still to choose; "ready": nothing left to choose. */
  readonly status: "required" | "ready";
  /** Its paid add-ons (Predicted Papers), charged or waiting: what removing the subject would take with it. */
  readonly addons: number;
  /** Its Predicted Papers are in the purchase (`predictedInPurchase`): a green dot on its tab, counted in "N of M added". */
  readonly predicted: boolean;
}

/**
 * A quote line that is a subject's Predicted Papers in the purchase, charged: never a choice only part made (it has no
 * line) or one waiting uncharged (`PlanQuote.held`).
 */
export const isPredictedLine = (line: QuoteLine) => line.kind === "variant" && !line.included;

/**
 * Whether a subject's Predicted Papers are in the purchase, read from its quote: the selection `planQuote` prices, never
 * the options on screen. Its tab's dot, the "N of M added" counter and the summary's "Added" read it, so they always
 * agree with the totals (owner brief "Predicted Papers checkout: selected UI enhancements", 19 Dec 2026).
 */
export const predictedInPurchase = (quote: Pick<PlanQuote, "lines">) => quote.lines.some(isPredictedLine);

/**
 * Several subjects in one purchase: their tabs and which one is open. Subjects are chosen, added and removed
 * in the subjects step (owner brief "Separate Subject Selection", 17 Dec 2026); "Edit subjects" goes back there.
 */
export interface SubjectTabsControl {
  readonly tabs: readonly SubjectTab[];
  /** The open tab's subject id. */
  readonly active: string;
  /** The plan's price, once per subject ("$99"). */
  readonly price: string;
  readonly onSelect: (id: string) => void;
  /** Back to the subjects step. */
  readonly onEdit: () => void;
}

const SUBJECT_STATUS: Readonly<Record<SubjectTab["status"], string>> = {
  required: "Details needed",
  ready: "",
};

/** A subject tab's id; the panel below the tabs shows the open subject's products. */
export const subjectTabId = (id: string) => `plan-subject-tab-${id}`;
export const SUBJECT_PANEL_ID = "plan-subject-panel";

export function SubjectPicker({
  tier,
  levelName,
  subjects,
  subject,
  flag,
  onChange,
  tabs,
}: {
  tier: StudentPlanTier;
  levelName: string;
  /** Null while the products load. */
  subjects: readonly PlanSubject[] | null;
  subject: PlanSubject | null;
  /** Say it is missing (the student tried to continue). */
  flag: boolean;
  onChange: (subject: string | null) => void;
  /**
   * Several subjects in one purchase (owner briefs "Multi-Subject Student Plans", 16 Dec 2026, and "Separate
   * Subject Selection", 17 Dec 2026): a compact card with a tab for each subject chosen in the subjects step,
   * and "Edit subjects". Without it, one subject, chosen here (a Parent / Guardian purchase).
   */
  tabs?: SubjectTabsControl;
}) {
  const headingId = useId();
  const errorId = useId();
  const missing = flag && !subject;
  if (tabs) {
    // How many subjects have Predicted Papers in the purchase (owner brief, 19 Dec 2026: "1 of 2 added"), never one
    // only part chosen; none added shows no badge. A polite live region, so a change is announced in full words.
    const added = tabs.tabs.filter((tab) => tab.predicted).length;
    const total = tabs.tabs.length;
    return (
      <section className="spcw-addon spcw-subject spcw-subject--tabs" aria-labelledby={headingId}>
        <div className="spcw-addon__head">
          <h3 id={headingId} className="spcw-addon__name">
            Your subjects
          </h3>
          <div className="spcw-subject__tools">
            <p className="spcw-subject__count" role="status">
              {added ? (
                <span className="tag tag--green">
                  <span aria-hidden="true">{`${added} of ${total} added`}</span>
                  <span className="sr-only">{`Predicted Papers added for ${added} of ${total} subjects`}</span>
                </span>
              ) : (
                <span className="sr-only">No Predicted Papers added yet</span>
              )}
            </p>
            <button type="button" className="spcw-link" onClick={tabs.onEdit}>
              Edit subjects
            </button>
          </div>
        </div>
        <SubjectTabs control={tabs} />
      </section>
    );
  }
  return (
    <section className="spcw-addon spcw-subject" data-on={subject ? "" : undefined} aria-labelledby={headingId}>
      <div className="spcw-addon__head">
        <h3 id={headingId} className="spcw-addon__name">
          Your subject
        </h3>
      </div>
      <p className="spcw-addon__desc">{`${tier.name} covers one ${levelName} subject. Choose it and its paper variants here.`}</p>
      {!subjects ? (
        <p className="spcw-prod__wait">Loading subjects…</p>
      ) : (
        <>
          <label className="spcw-prod__field" htmlFor={SUBJECT_FIELD_ID}>
            Subject your plan covers
          </label>
          <select
            id={SUBJECT_FIELD_ID}
            className="spcw-prod__select"
            value={subject?.id ?? ""}
            aria-invalid={missing || undefined}
            aria-describedby={missing ? errorId : undefined}
            onChange={(event) => onChange(event.target.value || null)}
          >
            <option value="">Choose a subject</option>
            {subjects.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.label}
              </option>
            ))}
          </select>
          {missing ? (
            <p className="cfg__err" id={errorId}>
              Choose the subject your plan covers to see what {tier.name} includes.
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}

/**
 * The tabs of a purchase for several subjects (owner brief "Multi-Subject Student Plans", 16 Dec 2026):
 * one per subject, each saying how far it is set up; arrow keys, Home and End move between them.
 */
function SubjectTabs({ control }: { control: SubjectTabsControl }) {
  const { tabs, active } = control;
  const focusAfter = useRef<string | null>(null);
  useEffect(() => {
    const id = focusAfter.current;
    if (!id) return;
    focusAfter.current = null;
    document.getElementById(id)?.focus();
  });
  const current = tabs.find((tab) => tab.id === active) ?? tabs[0]!;
  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const at = tabs.findIndex((tab) => tab.id === current.id);
    const next =
      event.key === "ArrowRight" ? (at + 1) % tabs.length : event.key === "ArrowLeft" ? (at - 1 + tabs.length) % tabs.length : event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : -1;
    if (next < 0) return;
    event.preventDefault();
    const tab = tabs[next]!;
    control.onSelect(tab.id);
    focusAfter.current = subjectTabId(tab.id);
  };
  return (
    <div className="spcw-tabs">
      <div className="spcw-tabs__bar">
        <div className="spcw-tabs__list" role="tablist" aria-label="Your subjects" onKeyDown={onKeyDown}>
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={subjectTabId(tab.id)}
              className="spcw-tab"
              data-status={tab.status}
              data-added={tab.predicted ? "" : undefined}
              aria-selected={tab.id === current.id}
              aria-controls={SUBJECT_PANEL_ID}
              tabIndex={tab.id === current.id ? 0 : -1}
              onClick={() => control.onSelect(tab.id)}
            >
              {/* Bordered like step 2's subject list, no checkbox. Predicted Papers in the purchase: a green dot right after
                  the name and syllabus code (owner brief, 19 Dec 2026, in place of the 17 Dec tick), the open tab staying blue. */}
              <span className="spcw-tab__name">{tab.label}</span>
              {tab.predicted ? <span className="spcw-tab__dot" aria-hidden="true" /> : null}
              {tab.predicted ? <span className="sr-only">, Predicted Papers added</span> : null}
              {/* No "Ready for checkout" (owner, 17 Dec 2026): only a subject still to finish says so. */}
              {tab.status === "ready" ? null : (
                <span className="spcw-tab__status">
                  <span className="sr-only">, </span>
                  {SUBJECT_STATUS[tab.status]}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** One study product's card in the add-ons step, with its shop category; `inPlan` when the plan includes some of it. */
export interface ProductCardEntry {
  readonly id: string;
  readonly title: string;
  readonly inPlan: boolean;
  readonly category: PlanAddonCategory;
}

/**
 * The add-ons step's study product cards (owner brief "Individual Product Cards", 16 Dec 2026), in the shop's
 * order: every product the level sells, the plan's own among them for more years, papers or variants.
 */
export function productCards(tier: StudentPlanTier, catalogue: readonly PlanAddonCategory[] | null): ProductCardEntry[] {
  const own = new Set<string>(planCoverageRules(tier).map((rule) => rule.category));
  return (catalogue ?? []).map((category) => ({ id: category.id, title: category.title, inPlan: own.has(category.id), category }));
}

/**
 * One study product's card (owner brief "Individual Product Cards", 16 Dec 2026): optional, each option at
 * its own price, added at any time once the subject's details are known. One the plan includes for the
 * subject says so and can't be added; more of it (5 or 10 years, other papers or variants) can, at full price.
 */
export function ProductCard({
  tier,
  levelName,
  entry,
  subject,
  quote,
  setup,
  lines,
  open,
  onToggle,
  onAdd,
  onRemove,
  onReveal,
  scoped = false,
}: {
  tier: StudentPlanTier;
  /** "CAIE IGCSE". */
  levelName: string;
  entry: ProductCardEntry;
  subject: PlanSubject | null;
  quote: PlanQuote;
  setup: PlanSetup;
  /** Every resolved line the selection names. */
  lines: readonly PlanProductAddon[];
  open: boolean;
  onToggle: () => void;
  onAdd: (id: string) => void;
  onRemove: (id: string) => void;
  /** Opens and focuses a choice still open: "subject", or "details". */
  onReveal?: (target: string) => void;
  /** Only for the plan's own subject (a purchase for several subjects: each tab is one subject). */
  scoped?: boolean;
}) {
  const { category } = entry;
  const added = lines.filter((line) => quote.selection.products?.includes(line.id) && line.category === entry.id);
  // Paid add-ons in any order once the subject's details are known; any chosen before then wait, uncharged.
  const ready = addonsOpen(quote);
  const state = entry.inPlan ? `Part of ${tier.name} · add more` : "Optional add-on";
  const summary = [state, added.length ? `${added.length} added` : null].filter(Boolean).join(" · ");
  // What the included products of this category already hold, read from the shop's own options.
  const held: HeldVariation[] = (quote.selection.includes ?? []).flatMap((id) => {
    const [slug = "", variationId = ""] = id.split("~");
    const config = category.products.find((product) => product.slug === slug)?.config;
    const variation = config ? (variationById(config, variationId) ?? (isSimpleConfiguration(config) ? config.variations[0] : undefined)) : undefined;
    return variation ? [{ product: slug, variation }] : [];
  });
  return (
    <AddonCard cardId={entry.id} level={4} title={entry.title} price="Priced per product" summary={summary} open={open} onToggle={onToggle} on={added.length > 0}>
      <p className="spcw-addon__desc">{category.description}</p>
      {entry.inPlan ? (
        <p className="spcw-addon__rule">{`What ${tier.name} includes is listed under Included in your plan. Longer coverage, other papers or variants are charged at their full prices.`}</p>
      ) : null}
      <fieldset className="pcfg__set">
        <legend className="pcfg__legend">{`${entry.title} · optional`}</legend>
        {ready ? (
          <SubjectOptions
            purpose={entry.id}
            products={category.products}
            viewFor={(product) => product.view}
            verdict={(product, variation) => productVerdict(tier, setup, product, variation, held)}
            addedIds={added.map((line) => line.id)}
            action="Add to plan"
            onPick={onAdd}
            fixed={scoped ? subject : null}
          />
        ) : (
          <SetupFirst
            title="Opens once your subject's details are given"
            text={`${tier.name} includes products for your subject at no extra charge, set up from your subject and zone. Give those first, so you're never charged for something ${tier.name} already gives you. Then you can add ${levelName} products here, in any order, each at its own price.`}
            todos={setupTodos(quote, subject)}
            onReveal={onReveal}
          />
        )}
      </fieldset>
      <AddedList label={`${entry.title} added to your plan`} lines={added} waiting={quote.held.map((line) => line.id)} onRemove={onRemove} />
    </AddonCard>
  );
}

/** An included product's own shop variation, for what it already holds. */
interface HeldVariation {
  readonly product: string;
  readonly variation: Variation;
}

function productVerdict(tier: StudentPlanTier, setup: PlanSetup, product: PlanAddonProduct, variation: Variation, held: readonly HeldVariation[]): Verdict {
  if (!product.config) return { kind: "blocked", text: "Price not confirmed" };
  // An included bundle ("All papers") gives what it holds: never sold again.
  if (held.some((entry) => entry.product === product.slug && holdsVariation(product.config!, variation, entry.variation))) return { kind: "blocked", text: `Included with ${tier.name}` };
  const kind = planCoverKind(tier, { subjectId: product.subjectId, facts: variationFacts(product.slug, product.category, product.config, variation) }, setup);
  if (kind === "included") return { kind: "blocked", text: `Included with ${tier.name}` };
  if (kind === "pending") return { kind: "blocked", text: `Included with ${tier.name}: give your subject's details first` };
  if (kind === "coverage") {
    return { kind: "addable", tag: "Additional coverage", note: `More than ${tier.name} includes (longer coverage, or other papers or variants), charged at its full price: no upgrade price is set.` };
  }
  if (kind === "upgrade") {
    return { kind: "addable", tag: "Upgrade", note: `A fuller package than ${tier.name} includes, charged at its full price: no upgrade price is set.` };
  }
  return { kind: "addable", tag: "Optional add-on" };
}

/* ---------- Predicted Papers ---------- */

/**
 * A subject's Predicted Papers options as its tiles show them. No "Add to purchase" button (owner brief "Checkout
 * Flow & Predicted Papers", 18 Dec 2026), and nothing waits for the student to move on (owner brief "Fix Real-Time
 * Pricing Updates — Predicted Papers Checkout", 19 Dec 2026): a complete choice is the subject's one line in the
 * purchase at once, in place of the one before, and a choice not complete has none. The purchase itself (the URL's
 * selection, priced by `planQuote`) stays the one record of what is bought; this only keeps the options of a choice
 * not complete yet, and what was clicked while the purchase catches up.
 */
export interface PredictedDraft {
  /** The Predicted Papers product the options are for. */
  readonly slug: string;
  readonly selection: Selection;
  /** The line (cart id) this choice puts in the purchase: its own once complete, else none. */
  readonly line: string | null;
  /**
   * The product's line in the purchase when the choice was made, still shown for a moment while the URL written
   * for it is on its way (a server round trip): the tiles keep the student's choice meanwhile. Removing the line
   * some other way (the summary's ×) drops the draft, so the tiles then show the purchase again.
   */
  readonly was: readonly (string | null)[];
}

/** How far a Predicted Papers choice has got: nothing chosen, part chosen, a combination not sold, or one line ready to add. */
export type PredictedChoice =
  | { readonly kind: "none" }
  | { readonly kind: "partial"; readonly missing: readonly OptionGroup[] }
  | { readonly kind: "no-match" }
  | { readonly kind: "unavailable" }
  | { readonly kind: "ready"; readonly lineId: string };

/** Where a product's Predicted Papers options are (the configurator's id), for moving focus to what is missing. */
export const predictedOptionsId = (slug: string) => `plan-pred-more-${slug}`;

/** A product's line (cart id) among the ones added, or null. */
export function predictedLineOf(product: PlanAddonProduct, added: readonly string[]): string | null {
  const simple = product.config ? isSimpleConfiguration(product.config) : true;
  return added.find((id) => (simple ? id === product.slug : id.startsWith(`${product.slug}~`))) ?? null;
}

/** The options a line stands for (its variation's), else nothing chosen. */
export function predictedSelectionOf(product: PlanAddonProduct, lineId: string | null): Selection {
  const view = product.view;
  if (!view) return {};
  const simple = product.config ? isSimpleConfiguration(product.config) : true;
  const held = lineId ? view.variations.find((variation) => lineIdFor(product.slug, variation.id, simple) === lineId) : undefined;
  return held ? Object.fromEntries(Object.entries(held.options).map(([group, value]) => [group, typeof value === "string" ? [value] : value])) : initialSelection(view);
}

/** Whether a draft is what the purchase shows for its product: its own line (none for a choice not complete), or the one before while that write is on its way. */
export function predictedDraftApplies(product: PlanAddonProduct, draft: PredictedDraft | null | undefined, committed: string | null): draft is PredictedDraft {
  return Boolean(draft && draft.slug === product.slug && (draft.line === committed || draft.was.includes(committed)));
}

/** The options shown for a product: the draft while it applies, else what the purchase holds. */
export function predictedShown(product: PlanAddonProduct, draft: PredictedDraft | null | undefined, committed: string | null): Selection {
  return predictedDraftApplies(product, draft, committed) ? draft.selection : predictedSelectionOf(product, committed);
}

/** Whether a choice is complete and sold, part made, or nothing at all (`PredictedChoice`). */
export function predictedChoice(product: PlanAddonProduct, selection: Selection): PredictedChoice {
  const view = product.view;
  if (!view || !product.config) return { kind: "none" };
  const touched = visibleGroups(view, selection).some((group) => (selection[group.id]?.length ?? 0) > 0);
  if (!touched) return { kind: "none" };
  const resolution = resolveSelection(view, selection);
  if (resolution.status === "incomplete") return { kind: "partial", missing: resolution.missing };
  if (resolution.status === "no-match") return { kind: "no-match" };
  if (!resolution.purchasable) return { kind: "unavailable" };
  // The line id comes from the shop's product, never from this narrowed view of it.
  return { kind: "ready", lineId: lineIdFor(product.slug, resolution.variation.id, isSimpleConfiguration(product.config)) };
}

/**
 * Each package's price beside its name (owner brief, 19 Dec 2026: "packages basic pro … with there prices"), from
 * the product's own variations with the other choices as they stand (`valuePrice`): exact once the exam session
 * and variant (and any level or tier) pin one variation down, "From" the lowest while they don't (All variants
 * costs more than one), none for a package not offered with them. Other groups show no price.
 */
export function predictedPackagePrice(view: ProductConfiguration, selection: Selection) {
  return function packagePrice(group: OptionGroup, value: OptionValue): ReactNode {
    if (group.attribute !== "package") return null;
    const price = valuePrice(view, selection, group, value.id);
    return price.kind === "none" ? null : <PriceSummaryText price={price} />;
  };
}

/**
 * What "Apply to both subjects" came to for one other subject: applied, at that subject's own price, or left as it
 * was, because its product doesn't sell these options ("not-offered") or its details are still to give ("details").
 */
export type PredictedApplied =
  | { readonly subject: string; readonly kind: "applied"; readonly price: Money }
  | { readonly subject: string; readonly kind: "skipped"; readonly reason: "not-offered" | "details" };

/** Gives every other subject the open subject's complete choice (its product and options); says what each came to. */
export type PredictedApply = (slug: string, selection: Selection) => readonly PredictedApplied[];

/** The open subject's Predicted Papers options as now chosen for a product, or null when another product is picked instead. */
export type PredictedChoose = (slug: string, selection: Selection | null) => void;

/**
 * The open subject's complete Predicted Papers choice for another subject's product ("apply this on all/both", owner
 * brief of 19 Dec 2026): the same exam session, variant and package (and any other option both ask), resolved in that
 * product's own variations, at its own price. Null when it doesn't sell that combination (a session or variant it
 * doesn't run, a package it doesn't offer, an option it asks that this one doesn't): that subject keeps its own
 * choice, never a near match. Nothing is discounted for buying several (no rule for that; see docs/STATUS.md).
 */
export function predictedSelectionFor(source: PlanAddonProduct, selection: Selection, target: PlanAddonProduct): { readonly selection: Selection; readonly price: Money } | null {
  const from = source.view;
  const to = target.view;
  if (!from || !to || !target.config) return null;
  const resolved = resolveSelection(from, selection);
  if (resolved.status !== "resolved" || !resolved.purchasable) return null;
  const chosen = resolved.variation;
  const next: Record<string, readonly string[]> = {};
  for (const group of choiceGroups(to)) {
    const values = variationValues(chosen, group.id);
    if (values.some((id) => !group.values.some((value) => value.id === id))) return null;
    if (values.length) next[group.id] = values;
  }
  const result = resolveSelection(to, next);
  if (result.status !== "resolved" || !result.purchasable || !result.variation.price) return null;
  // An option either product holds fixed (a subject with one exam session) must agree as well.
  const agrees = to.groups.every((group) => {
    const theirs = variationValues(result.variation, group.id);
    const ours = variationValues(chosen, group.id);
    return !theirs.length || !ours.length || (theirs.length === ours.length && theirs.every((id) => ours.includes(id)));
  });
  return agrees ? { selection: next, price: result.variation.price } : null;
}

/** The line under "Apply to both subjects" once it is pressed: which subjects took the choice, at what price, and which didn't. */
export function predictedAppliedText(outcomes: readonly PredictedApplied[]): string {
  const applied = outcomes.flatMap((entry) => (entry.kind === "applied" ? [`${entry.subject} at ${formatMoney(entry.price)}`] : []));
  const skipped = (reason: "not-offered" | "details") => outcomes.flatMap((entry) => (entry.kind === "skipped" && entry.reason === reason ? [entry.subject] : []));
  const notOffered = skipped("not-offered");
  const waiting = skipped("details");
  const parts: string[] = [];
  if (applied.length) parts.push(`Applied to ${listText(applied)}. Added to your purchase.`);
  if (notOffered.length) {
    const one = notOffered.length === 1;
    parts.push(`Not applied to ${listText(notOffered)}: ${one ? "it isn't" : "they aren't"} sold with these options. Choose on ${one ? "its" : "their"} own tab.`);
  }
  if (waiting.length) parts.push(`Not applied to ${listText(waiting)} yet: give ${waiting.length === 1 ? "its" : "their"} details in the subjects step first.`);
  return parts.join(" ");
}

/**
 * Predicted Papers in the add-ons step (owner briefs, 16 and 17 Dec 2026), for the subject at their own shop
 * prices. They are add-ons only: no plan includes a variant (owner, 17 and 18 Dec 2026), so every variant is
 * offered and charged in full, and choosing none never stops checkout. No add-on discount reaches them
 * (`NO_DISCOUNT_CATEGORIES`). Exam session, variant and package, with no add button (owner brief, 18 Dec 2026): a
 * complete choice is in the purchase as soon as it is made, and its summary and totals follow at once (owner brief,
 * 19 Dec 2026).
 */
export function PredictedPicker({
  tier,
  products,
  subject,
  added,
  locked = false,
  waiting = [],
  quote,
  committed,
  draft,
  flagged = false,
  onChoose,
  onClear,
  onRemove,
  onReveal,
  scoped = false,
  applyAll,
}: {
  tier: StudentPlanTier;
  /** Null while they load. */
  products: readonly PlanAddonProduct[] | null;
  subject: PlanSubject | null;
  added: readonly PlanProductAddon[];
  /** True until the subject's details are given (`addonsOpen`): no more variants before then. */
  locked?: boolean;
  /** Quote line ids (`added-…`) of variants waiting, uncharged. */
  waiting?: readonly string[];
  /** The plan's quote, for what is still to choose while locked. */
  quote?: PlanQuote;
  /** The subject's Predicted Papers line in the purchase now, or null. */
  committed: string | null;
  /** The options as the student left them, if any (`PredictedDraft`). */
  draft: PredictedDraft | null;
  /** The student tried to move on with a choice only part made: say what is missing. */
  flagged?: boolean;
  /** A product's options chosen (its complete choice goes into the purchase at once), or null: another product picked. */
  onChoose: PredictedChoose;
  /** Clears the choice and takes the subject's Predicted Papers out of the purchase. */
  onClear: (slug: string) => void;
  onRemove: (id: string) => void;
  /** Opens and focuses a choice still open: "subject" or "details". */
  onReveal?: (target: string) => void;
  /** More variants only for the plan's own subject (a purchase for several subjects: each tab is one subject). */
  scoped?: boolean;
  /**
   * Several subjects in the purchase: "Apply these options to both subjects" ("to all subjects" with three or more)
   * gives each of the others the open subject's complete choice (owner briefs, 19 Dec 2026). `count` is every subject,
   * the open one included.
   */
  applyAll?: { readonly count: number; readonly onApply: PredictedApply };
}) {
  const headingId = useId();
  if (!products) return <p className="spcw-prod__wait">Loading variants…</p>;
  const priced = products.filter((product) => product.view);
  if (!priced.length) {
    return <p className="pcfg__note">The Predicted Papers variants and their prices are not confirmed yet, so none can be chosen here.</p>;
  }

  // In a card like "Your subjects" above it (owner brief, 19 Dec 2026: "place them inside the card"), its title in
  // the card's head with "Apply to both subjects" beside it, as "Edit subjects" sits beside "Your subjects".
  return (
    <div className="pcfg__addons spcw-pred">
      <div className="spcw-addon spcw-pred__card">
        {locked ? (
          <>
            <PredictedHead headingId={headingId} />
            <fieldset className="pcfg__set" aria-labelledby={headingId}>
              <SetupFirst
                title="Opens once your subject's details are given"
                text={`Choose your subject and the variants for its included study resources first. Predicted Papers aren't included in ${tier.name}: they are optional add-ons, charged separately.`}
                todos={quote ? setupTodos(quote, subject) : []}
                onReveal={onReveal}
              />
            </fieldset>
          </>
        ) : (
          <PredictedOptions
            headingId={headingId}
            products={priced}
            fixed={scoped ? subject : null}
            committed={committed}
            draft={draft}
            flagged={flagged}
            onChoose={onChoose}
            onClear={onClear}
            applyAll={applyAll}
          />
        )}
        <AddedList label="Predicted Papers added" lines={added} waiting={waiting} prefix="added-" onRemove={onRemove} />
      </div>
    </div>
  );
}

/** The Predicted Papers card's head: its title (the options' group name) and, with several subjects, "Apply to both subjects". */
function PredictedHead({ headingId, action }: { headingId: string; action?: ReactNode }) {
  return (
    <div className="spcw-addon__head spcw-pred__head">
      <h4 className="spcw-addon__name" id={headingId}>
        Choose your Predicted Papers
      </h4>
      {action}
    </div>
  );
}

/**
 * The subject's Predicted Papers options (a purchase for one subject first picks the subject's product here), its
 * price, and one line on where it stands: in the purchase, or what is still to choose. Each option chosen goes to the
 * page (`onChoose`), which puts a complete choice in the purchase at once; "Clear choices" takes it out again.
 */
function PredictedOptions({
  headingId,
  products,
  fixed,
  committed,
  draft,
  flagged,
  onChoose,
  onClear,
  applyAll,
}: {
  /** The card's title, which names the options' group. */
  headingId: string;
  products: readonly PlanAddonProduct[];
  fixed: PlanSubject | null;
  committed: string | null;
  draft: PredictedDraft | null;
  flagged: boolean;
  onChoose: PredictedChoose;
  onClear: (slug: string) => void;
  applyAll?: { readonly count: number; readonly onApply: PredictedApply };
}) {
  const selectId = useId();
  const applyHintId = useId();
  // Coming back to the step: the subject of the papers already in the purchase stays chosen.
  const [slug, setSlug] = useState(
    () => draft?.slug ?? (committed ? (products.find((entry) => predictedLineOf(entry, [committed]) !== null)?.slug ?? "") : ""),
  );
  // What "Apply to both subjects" last said, for the product and options it was pressed with: gone once either changes.
  const [applied, setApplied] = useState<{ readonly slug: string; readonly selection: Selection; readonly text: string } | null>(null);
  const product = fixed ? (products.find((entry) => entry.subjectId === fixed.id) ?? null) : (products.find((entry) => entry.slug === slug) ?? null);
  /** The card's head, then the options' group (named by the card's title) around whatever there is to show. */
  const frame = (body: ReactNode, action?: ReactNode, note?: ReactNode) => (
    <>
      <PredictedHead headingId={headingId} action={action} />
      {note}
      <fieldset className="pcfg__set" aria-labelledby={headingId}>
        {body}
      </fieldset>
    </>
  );
  if (fixed && !product) return frame(<p className="spcw-prod__note">Not sold for {fixed.label} yet.</p>);
  const picker = fixed ? null : (
    <>
      <label className="spcw-prod__field" htmlFor={selectId}>
        Subject
      </label>
      <select
        id={selectId}
        className="spcw-prod__select"
        value={slug}
        onChange={(event) => {
          setSlug(event.target.value);
          // Another subject's product: a choice made for the one before no longer applies.
          onChoose(event.target.value, null);
        }}
      >
        <option value="">Choose a subject</option>
        {products.map((entry) => (
          <option key={entry.slug} value={entry.slug}>
            {entry.subject}
          </option>
        ))}
      </select>
    </>
  );
  if (!product) return frame(picker);
  const view = product.view;
  if (!product.config || !view) {
    return frame(
      <>
        {picker}
        <p className="spcw-prod__note">This product&rsquo;s options and price aren&rsquo;t confirmed yet, so it can&rsquo;t be added.</p>
      </>,
    );
  }
  const own = product.slug === draft?.slug ? draft : null;
  // The line in the purchase for this product: another product's line (a purchase for one subject) shows nothing chosen.
  const mine = committed && predictedLineOf(product, [committed]) ? committed : null;
  const shown = predictedShown(product, own, mine);
  const choice = predictedChoice(product, shown);
  const resolution = resolveSelection(view, shown);
  const resolved = resolution.status === "resolved" ? resolution : null;
  let price: ReactNode;
  if (resolved && !resolved.purchasable) price = "Price not confirmed";
  else if (resolved?.variation.price) price = <MoneyText money={resolved.variation.price} />;
  else price = <PriceSummaryText price={priceSummary(view)} />;
  const missing = choice.kind === "partial" ? listText(choice.missing.map((group) => group.label.toLowerCase())) : "";
  // A complete choice is in the purchase from the moment it is made (owner brief, 19 Dec 2026: no "Added to your
  // purchase when you continue"), its price in the summary beside it; one not complete is never charged.
  const status =
    choice.kind === "ready" ? (
      <span className="spcw-state" data-state="done">
        <Check width={14} height={14} strokeWidth={2.8} aria-hidden="true" />
        In your purchase
      </span>
    ) : choice.kind === "partial" && !flagged ? (
      `Choose the ${missing} to add them`
    ) : null;
  // "Apply to both subjects" (owner brief, 19 Dec 2026): one press gives every other subject this complete choice,
  // each at its own price, in the purchase at once as their own choices would be. Before the choice is
  // complete it still answers (`aria-disabled`, never `disabled`): it says what is missing and moves there.
  const ready = choice.kind === "ready";
  const toChoose = ready ? [] : choice.kind === "partial" ? choice.missing : missingGroups(view, shown);
  const needs = toChoose.length ? `Choose the ${listText(toChoose.map((group) => group.label.toLowerCase()))} first` : "Choose options that are offered first";
  const everyone = applyAll ? (applyAll.count === 2 ? "both subjects" : `all ${applyAll.count} subjects`) : "";
  const apply = () => {
    if (!applyAll) return;
    if (!ready) {
      setApplied({ slug: product.slug, selection: shown, text: `${needs}, then apply them to ${everyone}.` });
      focusOptions(predictedOptionsId(product.slug), toChoose.map((group) => group.id));
      return;
    }
    setApplied({ slug: product.slug, selection: shown, text: predictedAppliedText(applyAll.onApply(product.slug, shown)) });
  };
  const said = applied && applied.slug === product.slug && sameSelection(applied.selection, shown) ? applied.text : "";
  // The owner's words (brief of 19 Dec 2026): "both" with two subjects, "all" with more, never a count.
  const applyLabel = applyAll && applyAll.count > 2 ? "Apply these options to all subjects" : "Apply these options to both subjects";
  const action = applyAll ? (
    <>
      <button type="button" className="btn btn--outline btn--sm spcw-pred__apply" aria-disabled={!ready || undefined} aria-describedby={ready ? undefined : applyHintId} onClick={apply}>
        <Zap width={16} height={16} strokeWidth={2} aria-hidden="true" />
        {applyLabel}
      </button>
      <span id={applyHintId} hidden>
        {`${needs}.`}
      </span>
    </>
  ) : null;
  // What it did, under the head where it was pressed; an empty line takes no room and stays a live region.
  const note = applyAll ? (
    <p className="spcw-pred__applied" role="status">
      {said}
    </p>
  ) : null;
  return frame(
    <>
      {picker}
      <div className="spcw-prod__opts">
        <Configurator
          compact
          id={predictedOptionsId(product.slug)}
          labelPrefix={product.label}
          config={view}
          selection={shown}
          onChoose={(group, values) => onChoose(product.slug, applyChoice(view, shown, group.id, values).selection)}
          missing={flagged && choice.kind === "partial" ? choice.missing.map((group) => group.id) : []}
          priceOf={predictedPackagePrice(view, shown)}
          // No choice repeated after each heading (owner, 19 Dec 2026): the chosen tile shows it.
          showChosen={false}
        />
        {choice.kind === "no-match" ? <p className="cfg__err">This combination isn&rsquo;t offered. Change one of the choices.</p> : null}
        <div className="spcw-prod__row">
          <span className="spcw-prod__price pc-tabular" aria-live="polite">
            {price}
          </span>
          {status ? (
            <span className="spcw-prod__status" aria-live="polite">
              {status}
            </span>
          ) : null}
        </div>
        {flagged && choice.kind === "partial" ? (
          <p className="cfg__err">{`Choose the ${missing} to add these Predicted Papers, or clear your choices to continue without them.`}</p>
        ) : null}
        {choice.kind !== "none" || mine ? (
          <button type="button" className="spcw-link spcw-prod__clear" onClick={() => onClear(product.slug)}>
            Clear choices
          </button>
        ) : null}
      </div>
    </>,
    action,
    note,
  );
}

/* ---------- Included in your plan (read-only) ---------- */

/** How a fact of an included product is named: the shop attribute's word, plural for several values. */
const FACT_NAMES: Readonly<Record<string, readonly [string, string]>> = {
  years: ["Coverage", "Coverage"],
  paper: ["Paper", "Papers"],
  component: ["Component", "Components"],
  unit: ["Unit", "Units"],
  variant: ["Variant", "Variants"],
  package: ["Package", "Package"],
  session: ["Exam Session", "Exam Session"],
  level: ["Level", "Levels"],
  tier: ["Tier", "Tier"],
  edition: ["Edition", "Edition"],
  type: ["Type", "Type"],
};

function factName(attribute: string, text: string): string {
  const [one, many] = FACT_NAMES[attribute] ?? [`${attribute[0]!.toUpperCase()}${attribute.slice(1)}`, `${attribute[0]!.toUpperCase()}${attribute.slice(1)}`];
  return text.includes(", ") ? many : one;
}

/** An included line's product name in a subject's own card: "Topical Past Papers", without the subject. */
function productName(line: QuoteLine, subject: string | null): string {
  return subject && line.label.startsWith(`${subject} `) ? line.label.slice(subject.length + 1) : line.label;
}

/**
 * What the plan includes for the subject, read-only (owner brief "Simplify Student Plan Checkout", 17 Dec
 * 2026): each included product, its coverage, papers, variants and package, marked as included at no extra
 * charge. No set-up button, selector or "needs options". A product the plan can't set up for the subject is
 * named with the reason, never swapped for another option or charged.
 */
export function IncludedCard({
  tier,
  subject,
  state,
  lines,
  unresolved,
  onReveal,
}: {
  tier: StudentPlanTier;
  subject: PlanSubject | null;
  /** "subject": none chosen yet; "details": its zone or an answer is still to give; "loading"; "ready". */
  state: "subject" | "details" | "loading" | "ready";
  /** The quote's included lines, one per product (`mergeIncludedLines`). */
  lines: readonly QuoteLine[];
  unresolved: readonly UnresolvedProduct[];
  onReveal?: (target: string) => void;
}) {
  const headingId = useId();
  return (
    <section className="spcw-addon spcw-included" data-on={lines.length ? "" : undefined} aria-labelledby={headingId}>
      <div className="spcw-addon__head">
        <h4 className="spcw-addon__name" id={headingId}>
          {`${tier.name} includes${subject ? ` for ${subject.label}` : ""}`}
        </h4>
        <p className="spcw-addon__price">No extra charge</p>
      </div>
      {state === "loading" ? (
        <p className="spcw-prod__wait">Loading what {tier.name} includes…</p>
      ) : state === "subject" ? (
        <p className="spcw-prod__note">Choose your subject to see what {tier.name} includes for it.</p>
      ) : state === "details" ? (
        <p className="spcw-prod__note">
          {`Choose the variants for ${subject?.label ?? "your subject"}: ${tier.name}'s included products are then set up for you.`}{" "}
          {onReveal ? (
            <button type="button" className="spcw-link" onClick={() => onReveal("details")}>
              Answer them
            </button>
          ) : null}
        </p>
      ) : (
        <>
          {lines.length ? (
            <ul className="spcw-incl-list" aria-label={`Included with ${tier.name}`}>
              {lines.map((line) => (
                <li key={line.id} className="spcw-incl-item">
                  <p className="spcw-incl-item__head">
                    <span className="spcw-incl-item__name">{productName(line, subject?.label ?? null)}</span>
                    {line.sample ? <span className="tag tag--amber">Sample</span> : null}
                    <span className="spcw-state" data-state="done">
                      <Check width={14} height={14} strokeWidth={2.8} aria-hidden="true" />
                      Included
                    </span>
                  </p>
                  {line.parts?.length ? (
                    <dl className="spcw-facts spcw-incl-item__facts">
                      {line.parts.map((part) => (
                        <div key={part.attribute}>
                          <dt>{factName(part.attribute, part.text)}</dt>
                          <dd>{part.text}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="spcw-prod__note">{`Nothing ${tier.name} includes is sold for ${subject?.label ?? "this subject"} yet.`}</p>
          )}
          {unresolved.length ? (
            <div className="spcw-incl-out">
              <p className="spcw-lock__h">{`Not set up for ${subject?.label ?? "this subject"}`}</p>
              <ul>
                {unresolved.map((entry) => (
                  <li key={entry.slot}>
                    <span className="spcw-incl-out__name">{entry.title}</span> · {entry.reason}
                  </li>
                ))}
              </ul>
              <p className="spcw-prod__note">These aren&rsquo;t charged, and nothing is chosen in their place.</p>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}

/* ---------- Shared parts ---------- */

/** A subject, then the shop's own options for it, its price and the one action. */
function SubjectOptions({
  purpose,
  products,
  viewFor,
  verdict,
  addedIds,
  action,
  onPick,
  fixed = null,
}: {
  purpose: string;
  products: readonly PlanAddonProduct[];
  viewFor: (product: PlanAddonProduct) => ProductConfiguration | null;
  verdict: (product: PlanAddonProduct, variation: Variation) => Verdict;
  addedIds: readonly string[];
  action: string;
  onPick: (id: string) => void;
  /**
   * The one subject these are for (a purchase for several subjects, where each tab adds to its own subject,
   * owner brief "Multi-Subject Student Plans", 16 Dec 2026): no subject list, its own product straight away.
   */
  fixed?: PlanSubject | null;
}) {
  const selectId = useId();
  const [slug, setSlug] = useState("");
  const product = fixed ? (products.find((entry) => entry.subjectId === fixed.id) ?? null) : (products.find((entry) => entry.slug === slug) ?? null);
  const view = product ? viewFor(product) : null;
  if (fixed && !product) return <p className="spcw-prod__note">Not sold for {fixed.label} yet.</p>;
  return (
    <>
      {fixed ? null : (
        <>
          <label className="spcw-prod__field" htmlFor={selectId}>
            Subject
          </label>
          <select id={selectId} className="spcw-prod__select" value={slug} onChange={(event) => setSlug(event.target.value)}>
            <option value="">Choose a subject</option>
            {products.map((entry) => (
              <option key={entry.slug} value={entry.slug}>
                {entry.subject}
              </option>
            ))}
          </select>
        </>
      )}
      {product ? (
        product.config && view ? (
          <ProductOptions
            key={`${purpose}-${product.slug}`}
            id={`plan-${purpose}-${product.slug}`}
            slug={product.slug}
            label={product.label}
            view={view}
            simple={isSimpleConfiguration(product.config)}
            verdict={(variation) => verdict(product, variation)}
            addedIds={addedIds}
            action={action}
            onPick={onPick}
          />
        ) : (
          <p className="spcw-prod__note">This product&rsquo;s options and price aren&rsquo;t confirmed yet, so it can&rsquo;t be added.</p>
        )
      ) : null}
    </>
  );
}

function ProductOptions({
  id,
  slug,
  label,
  view,
  simple,
  verdict,
  addedIds,
  action,
  onPick,
}: {
  id: string;
  slug: string;
  label: string;
  view: ProductConfiguration;
  /** Whether the shop's own product has no options: its line id is then the slug alone. */
  simple: boolean;
  verdict: (variation: Variation) => Verdict;
  addedIds: readonly string[];
  action: string;
  onPick: (id: string) => void;
}) {
  const [selection, setSelection] = useState<Selection>(() => initialSelection(view));
  // Choosing never adds: only the button does.
  const choose = (next: Selection) => setSelection(next);
  const [flag, setFlag] = useState(false);
  const resolution = resolveSelection(view, selection);
  const resolved = resolution.status === "resolved" ? resolution : null;
  // The line id comes from the shop's product, never from this narrowed view of it.
  const lineId = resolved ? lineIdFor(slug, resolved.variation.id, simple) : null;
  const judged = resolved ? verdict(resolved.variation) : null;
  const already = lineId !== null && addedIds.includes(lineId);
  const blocked = judged?.kind === "blocked" ? judged.text : null;
  const pick = () => {
    if (resolved?.purchasable && lineId && !blocked) onPick(lineId);
    else setFlag(true);
  };
  let price: ReactNode;
  if (blocked) price = blocked;
  else if (resolved?.variation.price) price = <MoneyText money={resolved.variation.price} />;
  else price = <PriceSummaryText price={priceSummary(view)} />;
  return (
    <div className="spcw-prod__opts">
      <Configurator
        compact
        id={id}
        labelPrefix={label}
        config={view}
        selection={selection}
        onChoose={(group, values) => choose(applyChoice(view, selection, group.id, values).selection)}
        missing={flag ? missingGroups(view, selection).map((group) => group.id) : []}
      />
      {resolution.status === "no-match" ? <p className="cfg__err">This combination isn&rsquo;t offered. Change one of the choices.</p> : null}
      <div className="spcw-prod__row">
        <span className="spcw-prod__price pc-tabular" aria-live="polite">
          {judged?.kind === "addable" && judged.tag ? <span className="tag spcw-prod__verdict">{judged.tag}</span> : null}
          {price}
        </span>
        <button type="button" className="spcw-prod__add" disabled={already || Boolean(blocked) || (resolved !== null && !resolved.purchasable)} onClick={pick}>
          {already ? (
            "Added"
          ) : blocked ? (
            "Included"
          ) : (
            <>
              <Plus width={16} height={16} strokeWidth={2.4} aria-hidden="true" />
              {action}
            </>
          )}
        </button>
      </div>
      {judged?.kind === "addable" && judged.note ? <p className="spcw-prod__note">{judged.note}</p> : null}
    </div>
  );
}

function AddedList({
  label,
  lines,
  waiting = [],
  prefix = "product-",
  onRemove,
}: {
  label: string;
  lines: readonly PlanProductAddon[];
  /** Quote line ids of add-ons waiting, uncharged, for the plan's set-up. */
  waiting?: readonly string[];
  /** How the quote names these lines ("product-…", "added-…"). */
  prefix?: string;
  onRemove: (id: string) => void;
}) {
  // After Remove, focus stays in place: the next line's Remove, else the one before, else the card's own toggle.
  const listRef = useRef<HTMLUListElement>(null);
  const pending = useRef<{ index: number; card: HTMLElement | null } | null>(null);
  useEffect(() => {
    const target = pending.current;
    if (!target) return;
    pending.current = null;
    const buttons = listRef.current?.querySelectorAll<HTMLButtonElement>(".spcw-prod__remove");
    const next = buttons?.[Math.min(target.index, buttons.length - 1)];
    (next ?? target.card?.querySelector<HTMLElement>(".spcw-addon__toggle"))?.focus();
  }, [lines]);
  if (!lines.length) return null;
  return (
    <ul className="spcw-prod__added" aria-label={label} ref={listRef}>
      {lines.map((line) => (
        <li key={line.id}>
          <span className="spcw-line">
            <span>
              {line.label}
              {line.sample ? <span className="tag tag--amber">Sample</span> : null}
            </span>
            {line.detail ? <span className="spcw-line__sub">{line.detail}</span> : null}
          </span>
          {waiting.includes(`${prefix}${line.id}`) ? (
            <span className="tag">Not charged yet</span>
          ) : (
            <span className="pc-tabular">{priceAmountLabel(line.price)}</span>
          )}
          <button
            type="button"
            className="spcw-prod__remove"
            aria-label={`Remove ${line.label}`}
            onClick={(event) => {
              pending.current = { index: lines.indexOf(line), card: event.currentTarget.closest("section") };
              onRemove(line.id);
            }}
          >
            <X width={16} height={16} strokeWidth={2.4} aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );
}
