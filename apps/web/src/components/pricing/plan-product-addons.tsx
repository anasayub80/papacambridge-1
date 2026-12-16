"use client";

import { Configurator } from "@/components/store/configurator";
import { MoneyText, PriceSummaryText } from "@/components/store/price";
import { priceAmountLabel } from "@/data/pricing";
import {
  coveredByIncluded,
  includedVariantDetail,
  PREDICTED_DEPTH,
  PREDICTED_SLOT,
  planCoverKind,
  planSlots,
  setupComplete,
  type PlanCoverageRule,
  type PlanProductAddon,
  type PlanQuote,
  type PlanSetup,
  type PlanSlot,
  type StudentPlanTier,
} from "@/data/student-plans";
import { priceSummary, type ProductConfiguration, type Variation } from "@/lib/commerce/configuration";
import {
  applyChoice,
  EMPTY_SELECTION,
  initialSelection,
  isSimpleConfiguration,
  missingGroups,
  resolveSelection,
  selectionOf,
  variationById,
  type Selection,
} from "@/lib/commerce/selection";
import { lineIdFor } from "@/lib/commerce/store-product";
import { holdsVariation, includedPredictedView, includedView, slotProduct, variationFacts } from "@/lib/plan-addon-view";
import type { PlanAddonCategory, PlanAddonProduct, PlanSubject } from "@/lib/plan-addons";
import { ArrowRight, Check, ChevronDown, Lock, Plus, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

/*
 * Step 2 of a Student Plan (owner briefs, 16 Dec 2026). A plan covers one subject ("Subject-Based
 * Student Plans"): the student chooses it, then sets up each product the plan includes for it, through
 * the shop's own options control narrowed to what the plan allows (an option the plan decides shows as
 * a fact). Nothing is chosen for them: an included product is saved the moment every option is chosen,
 * and needs setting up again if a change leaves an option open. Then, optional and each at its own
 * price, more Predicted Papers variants and products for any subject, with an explicit "Add". Products
 * stay locked until the plan is set up, and more variants until the subject and the included variant are
 * chosen (owner brief "Fix Incorrect Charges for Included Student Plan Products", 16 Dec 2026), so nothing
 * the plan includes can be bought; a locked panel says why and links to each choice still open.
 * Coverage is read for the exact variation chosen (`planCoverKind`), never for a whole category:
 * "Included with {plan}", "Additional coverage", "Upgrade" (both at full price: no upgrade price is set)
 * or "Optional add-on". Solved Past Papers are offered as Topical, Yearly, and Topical & Yearly solved.
 * Each product has a card of its own (owner brief "Individual Product Cards", 16 Dec 2026): the plan's
 * own products first, then every other product as an optional add-on. Every card folds away without
 * losing anything chosen in it.
 */

/** A choice still open before paid add-ons can be added: the subject, or one of the plan's own products. */
type SetupTodo = { readonly id: string; readonly label: string };

/** What is still to choose: the subject, then each of the plan's own products not yet set up. */
function setupTodos(quote: PlanQuote, subject: PlanSubject | null, only?: (slotId: string) => boolean): SetupTodo[] {
  if (!subject && quote.problems.includes("subject-required")) return [{ id: "subject", label: "Choose your subject" }];
  return quote.slots
    .filter((slot) => !slot.lineId && (!only || only(slot.id)))
    .map((slot) => ({ id: slot.id, label: slot.id === PREDICTED_SLOT ? `Choose your ${slot.title} variant` : `Set up ${slot.title}` }));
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

/** Where the page moves focus to show a missing choice: the subject, or one included product's set-up. */
export const SUBJECT_FIELD_ID = "plan-subject";
export const slotFieldId = (slotId: string) => `plan-slot-${slotId}`;

/* ---------- A card that folds away ---------- */

/** The button that folds a card (`AddonCard`'s `cardId`): where focus goes when the page folds it. */
export const cardToggleId = (cardId: string) => `plan-card-${cardId}`;

export function AddonCard({
  cardId,
  level = 3,
  title,
  price,
  status,
  summary,
  open,
  onToggle,
  on,
  children,
}: {
  /** Names the card (a step 2 product or `PREDICTED_SLOT`), for its fold button's id. */
  cardId?: string;
  /** Its heading level: 4 inside step 2's "Included with your plan" and "Optional add-ons". */
  level?: 3 | 4;
  title: string;
  price?: string;
  /** "done": everything it includes is set up; "todo": something still needs options; null: nothing required. */
  status: "done" | "todo" | null;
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
        {status ? (
          <span className="spcw-state" data-state={status}>
            {status === "done" ? <Check width={14} height={14} strokeWidth={2.8} aria-hidden="true" /> : null}
            {status === "done" ? "Set up" : "Needs options"}
          </span>
        ) : null}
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
  /** "required": nothing set up yet; "progress": some of it; "ready": nothing left to choose. */
  readonly status: "required" | "progress" | "ready";
  /** What removing it takes out with it: its set-up products and its paid add-ons. Asked first when any. */
  readonly configured: number;
  readonly addons: number;
}

/** Several subjects in one purchase: their tabs, which one is open, and how to add or remove one. */
export interface SubjectTabsControl {
  readonly tabs: readonly SubjectTab[];
  /** The open tab's subject id. */
  readonly active: string;
  /** The plan's price, once per subject ("$129"). */
  readonly price: string;
  /** At most this many subjects in one purchase (`PLAN_MAX_SUBJECTS`). */
  readonly max: number;
  readonly onSelect: (id: string) => void;
  readonly onAdd: (id: string) => void;
  readonly onRemove: (id: string) => void;
}

const SUBJECT_STATUS: Readonly<Record<SubjectTab["status"], string>> = {
  required: "Configuration required",
  progress: "Configuration in progress",
  ready: "Ready for checkout",
};

/** A subject tab's id; the panel below the tabs shows the open subject's products. */
export const subjectTabId = (id: string) => `plan-subject-tab-${id}`;
export const SUBJECT_PANEL_ID = "plan-subject-panel";
/** "+ Add subject", where focus returns when adding is cancelled. */
export const ADD_SUBJECT_ID = "plan-subject-add";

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
   * Several subjects in one purchase (owner brief "Multi-Subject Student Plans", 16 Dec 2026): once the first
   * subject is chosen, a tab for each, "+ Add subject" and "Remove subject". Without it, one subject only.
   */
  tabs?: SubjectTabsControl;
}) {
  const headingId = useId();
  const errorId = useId();
  const missing = flag && !subject;
  return (
    <section className="spcw-addon spcw-subject" data-on={subject ? "" : undefined} aria-labelledby={headingId}>
      <div className="spcw-addon__head">
        <h3 id={headingId} className="spcw-addon__name">
          {tabs ? "Your subjects" : "Your subject"}
        </h3>
        {tabs ? <p className="spcw-addon__price">{`${tabs.price} per subject`}</p> : null}
      </div>
      <p className="spcw-addon__desc">
        {tabs
          ? `Each subject is its own ${tier.name} plan, set up on its own. Add every ${levelName} subject you need: they are paid together, in one checkout.`
          : `${tier.name} covers one ${levelName} subject. Products for other subjects can be added below, each at its own price.`}
      </p>
      {!subjects ? (
        <p className="spcw-prod__wait">Loading subjects…</p>
      ) : tabs && subject ? (
        <SubjectTabs tier={tier} levelName={levelName} subjects={subjects} control={tabs} />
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
              Choose the subject your plan covers to set up what {tier.name} includes.
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}

/**
 * The tabs of a purchase for several subjects (owner brief "Multi-Subject Student Plans", 16 Dec 2026):
 * one per subject, each saying how far it is set up; arrow keys move between them. "+ Add subject" asks
 * for one more subject, never assumed; "Remove subject" asks first when it would take set-ups or add-ons.
 */
function SubjectTabs({ tier, levelName, subjects, control }: { tier: StudentPlanTier; levelName: string; subjects: readonly PlanSubject[]; control: SubjectTabsControl }) {
  const { tabs, active } = control;
  const [adding, setAdding] = useState(false);
  const [choice, setChoice] = useState("");
  const [confirming, setConfirming] = useState<string | null>(null);
  const addPanelId = useId();
  const addSelectId = useId();
  const confirmId = useId();
  const focusAfter = useRef<string | null>(null);
  useEffect(() => {
    const id = focusAfter.current;
    if (!id) return;
    focusAfter.current = null;
    document.getElementById(id)?.focus();
  });
  // Adding or removing a subject moves focus from the plans page (its tab shows once the URL is written).
  const chosen = new Set(tabs.map((tab) => tab.id));
  const available = subjects.filter((entry) => !chosen.has(entry.id));
  const full = tabs.length >= control.max;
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
  const add = () => {
    if (!choice) return;
    control.onAdd(choice);
    setAdding(false);
    setChoice("");
  };
  const remove = (id: string) => {
    setConfirming(null);
    control.onRemove(id);
  };
  const asking = confirming ? tabs.find((tab) => tab.id === confirming) : undefined;
  const takes = (tab: SubjectTab) =>
    [
      `its ${tier.name} plan (${control.price})`,
      tab.configured ? `${tab.configured} set-up ${tab.configured === 1 ? "product" : "products"}` : null,
      tab.addons ? `${tab.addons} ${tab.addons === 1 ? "add-on" : "add-ons"}` : null,
    ].filter(Boolean) as string[];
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
              aria-selected={tab.id === current.id}
              aria-controls={SUBJECT_PANEL_ID}
              tabIndex={tab.id === current.id ? 0 : -1}
              onClick={() => control.onSelect(tab.id)}
            >
              <span className="spcw-tab__name">{tab.label}</span>
              <span className="spcw-tab__status">
                {tab.status === "ready" ? <Check width={13} height={13} strokeWidth={2.8} aria-hidden="true" /> : null}
                <span className="sr-only">, </span>
                {SUBJECT_STATUS[tab.status]}
              </span>
            </button>
          ))}
        </div>
        {!full && available.length ? (
          <button
            type="button"
            id={ADD_SUBJECT_ID}
            className="spcw-tabs__add"
            aria-expanded={adding}
            aria-controls={addPanelId}
            onClick={() => {
              setAdding((value) => !value);
              setConfirming(null);
              if (!adding) focusAfter.current = addSelectId;
            }}
          >
            <Plus width={16} height={16} strokeWidth={2.4} aria-hidden="true" />
            Add subject
          </button>
        ) : null}
      </div>
      {full ? (
        <p className="spcw-prod__note">Up to {control.max} subjects in one purchase. Check these out first to add more.</p>
      ) : !available.length ? (
        <p className="spcw-prod__note">Every {levelName} subject is in this purchase.</p>
      ) : null}
      <div className="spcw-tabs__add-panel" id={addPanelId} hidden={!adding}>
        <label className="spcw-prod__field" htmlFor={addSelectId}>
          Add a subject
        </label>
        <select id={addSelectId} className="spcw-prod__select" value={choice} onChange={(event) => setChoice(event.target.value)}>
          <option value="">Choose a subject</option>
          {available.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {entry.label}
            </option>
          ))}
        </select>
        <p className="spcw-prod__note">
          {`It is its own ${tier.name} plan, ${control.price}, set up on its own: nothing is copied from your other subjects.`}
        </p>
        <div className="spcw-tabs__actions">
          <button type="button" className="spcw-prod__add" disabled={!choice} onClick={add}>
            Add subject
          </button>
          <button
            type="button"
            className="spcw-link"
            onClick={() => {
              setAdding(false);
              setChoice("");
              focusAfter.current = ADD_SUBJECT_ID;
            }}
          >
            Cancel
          </button>
        </div>
      </div>
      {asking ? (
        <div className="spcw-lock spcw-tabs__confirm" role="group" aria-labelledby={confirmId}>
          <p className="spcw-lock__h" id={confirmId} tabIndex={-1}>
            Remove {asking.label}?
          </p>
          <p className="spcw-prod__note">
            {`This takes ${listText(takes(asking))} out of this purchase. ${tabs.length > 1 ? "Your other subjects stay as they are." : "You can then choose another subject."}`}
          </p>
          <div className="spcw-tabs__actions">
            <button type="button" className="spcw-prod__add" onClick={() => remove(asking.id)}>
              Remove {asking.label}
            </button>
            <button
              type="button"
              className="spcw-link"
              onClick={() => {
                setConfirming(null);
                focusAfter.current = `${confirmId}-remove`;
              }}
            >
              Keep it
            </button>
          </div>
        </div>
      ) : (
        <p className="spcw-tabs__current">
          <span>
            {current.label} · {tier.name} plan · <span className="pc-tabular">{control.price}</span>
          </span>
          <button
            type="button"
            id={`${confirmId}-remove`}
            className="spcw-link"
            onClick={() => {
              setAdding(false);
              if (current.configured || current.addons) {
                setConfirming(current.id);
                focusAfter.current = confirmId;
              } else remove(current.id);
            }}
          >
            Remove subject{" "}<span className="sr-only">{current.label}</span>
          </button>
        </p>
      )}
    </div>
  );
}

/** "a, b and c". */
function listText(parts: readonly string[]): string {
  return parts.length < 2 ? (parts[0] ?? "") : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

/* ---------- Study products, one card each ---------- */

/** One study product's card in step 2: a product the plan includes (`slot`) or an optional one, with its shop category (null when none is sold at the level). */
export interface ProductCardEntry {
  readonly id: string;
  readonly title: string;
  readonly slot: PlanSlot | null;
  readonly category: PlanAddonCategory | null;
}

/**
 * Step 2's study product cards (owner brief "Individual Product Cards", 16 Dec 2026): each product the
 * plan includes, in the plan's order, then every other product the level sells, as an optional add-on.
 */
export function productCards(tier: StudentPlanTier, catalogue: readonly PlanAddonCategory[] | null): { included: ProductCardEntry[]; optional: ProductCardEntry[] } {
  const categories = catalogue ?? [];
  const included = planSlots(tier)
    .filter((slot) => slot.rule)
    .map((slot) => ({ id: slot.id, title: slot.title, slot, category: categories.find((entry) => entry.id === slot.id) ?? null }));
  const own = new Set(included.map((entry) => entry.id));
  const optional = categories.filter((entry) => !own.has(entry.id)).map((category) => ({ id: category.id, title: category.title, slot: null, category }));
  return { included, optional };
}

/** The card a paid product line belongs to: its category, a solved one by its type. */
export function cardOf(line: Pick<PlanProductAddon, "category" | "facts">): string {
  return line.category === "solved-papers" ? `solved-${line.facts.values.type?.[0] ?? "both"}` : line.category;
}

/**
 * Whether a product the plan includes can be set up for the subject: "ready" (sold, with the options the
 * plan allows and a price), "unsold" (not sold for the subject), "unconfirmed" (sold, its options and
 * prices not confirmed: ordinary builds today) or "unavailable" (sold, but not with the options the plan includes).
 */
export type SlotAvailability = "ready" | "unsold" | "unconfirmed" | "unavailable";

export function slotAvailability(
  tier: StudentPlanTier,
  slot: Pick<PlanSlot, "id" | "rule">,
  catalogue: readonly PlanAddonCategory[],
  predicted: readonly PlanAddonProduct[],
  subject: string,
): SlotAvailability {
  const product = slot.id === PREDICTED_SLOT ? (predicted.find((entry) => entry.subjectId === subject) ?? null) : slotProduct(catalogue, slot.id, subject);
  if (!product) return "unsold";
  if (!product.config) return "unconfirmed";
  const view = slot.id === PREDICTED_SLOT ? includedPredictedView(product, tier) : slot.rule ? includedView(product, slot.rule) : null;
  return view ? "ready" : "unavailable";
}

/** What an included product's card says of it, folded or open, beside its "Set up" or "Needs options". */
function includedState(tier: StudentPlanTier, rule: PlanCoverageRule, slotId: string, catalogue: readonly PlanAddonCategory[], subject: PlanSubject | null, quote: PlanQuote): string {
  if (!subject) return "Choose your subject first";
  const slot = quote.slots.find((entry) => entry.id === slotId);
  if (slot) {
    const line = slot.lineId ? quote.lines.find((entry) => entry.id === slot.lineId) : undefined;
    return line ? line.detail || "Nothing to choose" : "Select options";
  }
  const availability = slotAvailability(tier, { id: slotId, rule }, catalogue, [], subject.id);
  if (availability === "unconfirmed") return "Options not confirmed yet";
  if (availability === "unavailable") return `Not sold with the options ${tier.name} includes yet`;
  return `Not sold for ${subject.label} yet`;
}

/**
 * One study product's card (owner brief "Individual Product Cards", 16 Dec 2026). A product the plan
 * includes is set up first, for the plan's subject, at no charge; more of it ("Add more · optional") and
 * every optional product are added at their own prices once the plan is set up.
 */
export function ProductCard({
  tier,
  levelName,
  entry,
  catalogue,
  subject,
  quote,
  setup,
  lines,
  open,
  onToggle,
  flag,
  onInclude,
  onAdd,
  onRemove,
  onReveal,
  scoped = false,
}: {
  tier: StudentPlanTier;
  /** "CAIE IGCSE". */
  levelName: string;
  entry: ProductCardEntry;
  /** Every step 2 category, for an included product's own product. */
  catalogue: readonly PlanAddonCategory[];
  subject: PlanSubject | null;
  quote: PlanQuote;
  setup: PlanSetup;
  /** Every resolved line the selection names. */
  lines: readonly PlanProductAddon[];
  open: boolean;
  onToggle: () => void;
  flag: boolean;
  /** Saves an included product's set-up (a line id), or clears it (null). */
  onInclude: (slotId: string, id: string | null) => void;
  onAdd: (id: string) => void;
  onRemove: (id: string) => void;
  /** Opens and focuses a choice still open: "subject", or a set-up's slot id. */
  onReveal?: (target: string) => void;
  /** More of it only for the plan's own subject (a purchase for several subjects: each tab is one subject). */
  scoped?: boolean;
}) {
  const { slot, category } = entry;
  const added = lines.filter((line) => quote.selection.products?.includes(line.id) && cardOf(line) === entry.id);
  // Paid add-ons only once the plan is set up; any chosen before then wait, uncharged.
  const ready = setupComplete(quote);
  const quoteSlot = slot ? quote.slots.find((item) => item.id === slot.id) : undefined;
  const status = !slot ? null : !subject ? "todo" : quoteSlot ? (quoteSlot.lineId ? "done" : "todo") : null;
  const state = slot?.rule ? includedState(tier, slot.rule, slot.id, catalogue, subject, quote) : "Optional add-on";
  const summary = [state, added.length ? `${added.length} added` : null].filter(Boolean).join(" · ");
  // What the included products of this category already hold, read from the shop's own options.
  const held: HeldVariation[] = (quote.selection.includes ?? []).flatMap((id) => {
    const [slug = "", variationId = ""] = id.split("~");
    const config = category?.products.find((product) => product.slug === slug)?.config;
    const variation = config ? (variationById(config, variationId) ?? (isSimpleConfiguration(config) ? config.variations[0] : undefined)) : undefined;
    return variation ? [{ product: slug, variation }] : [];
  });
  return (
    <AddonCard
      cardId={entry.id}
      level={4}
      title={entry.title}
      price={slot ? `Included with ${tier.name}` : "Priced per product"}
      status={status}
      summary={summary}
      open={open}
      onToggle={onToggle}
      on={added.length > 0 || status === "done"}
    >
      {category ? <p className="spcw-addon__desc">{category.description}</p> : null}
      {slot ? <IncludedProduct tier={tier} levelName={levelName} slot={slot} catalogue={catalogue} subject={subject} quote={quote} flag={flag} onInclude={onInclude} /> : null}
      {category ? (
        <fieldset className="pcfg__set">
          <legend className="pcfg__legend">{slot ? "Add more · optional" : `${entry.title} · optional`}</legend>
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
              title={`Opens once ${tier.name} is set up`}
              text={`${tier.name} includes products for ${subject ? subject.label : "your subject"} at no extra charge. Set those up first, so you're never charged for something ${tier.name} already gives you. Then you can add ${scoped && subject ? `more ${subject.label} products` : `${levelName} products for any subject`} here, each at its own price.`}
              todos={setupTodos(quote, subject)}
              onReveal={onReveal}
            />
          )}
        </fieldset>
      ) : null}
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
  if (kind === "open") return { kind: "blocked", text: `Included with ${tier.name}: choose it under Included` };
  if (kind === "pending") return { kind: "blocked", text: `Included with ${tier.name}: choose your subject first` };
  if (kind === "coverage") {
    return { kind: "addable", tag: "Additional coverage", note: `More than ${tier.name} includes, charged at its full price: no upgrade price is set.` };
  }
  if (kind === "upgrade") {
    return { kind: "addable", tag: "Upgrade", note: `A fuller package than ${tier.name} includes, charged at its full price: no upgrade price is set.` };
  }
  return { kind: "addable", tag: "Optional add-on" };
}

/** One product the plan includes for its subject: its options, saved as soon as every one is chosen. */
function IncludedProduct({
  tier,
  levelName,
  slot,
  catalogue,
  subject,
  quote,
  flag,
  onInclude,
}: {
  tier: StudentPlanTier;
  levelName: string;
  slot: PlanSlot;
  catalogue: readonly PlanAddonCategory[];
  subject: PlanSubject | null;
  quote: PlanQuote;
  flag: boolean;
  onInclude: (slotId: string, id: string | null) => void;
}) {
  const product = slotProduct(catalogue, slot.id, subject?.id ?? null);
  const view = product && slot.rule ? includedView(product, slot.rule) : null;
  const saved = quote.slots.find((entry) => entry.id === slot.id)?.lineId?.replace(/^includes-/, "") ?? null;
  const note = slot.rule?.summary
    ? `${tier.name} includes ${slot.rule.summary}, at no extra charge.`
    : `${tier.name} includes one ${slot.title} set-up for your subject, at no extra charge.`;
  return (
    <fieldset className="pcfg__set spcw-incl" id={slotFieldId(slot.id)} tabIndex={-1}>
      <legend className="pcfg__legend">
        Included with {tier.name}
        {subject ? ` · ${subject.label}` : ""}
      </legend>
      <p className="spcw-prod__note">{note}</p>
      {!subject ? (
        <p className="spcw-prod__note">Choose your subject above to set this up.</p>
      ) : !product ? (
        <p className="spcw-prod__note">
          No {slot.title} is sold for {subject.label} at {levelName} yet, so there is nothing to set up.
        </p>
      ) : !view || !product.config ? (
        <p className="spcw-prod__note">This product&rsquo;s options and price aren&rsquo;t confirmed yet, so it can&rsquo;t be set up.</p>
      ) : (
        <IncludedOptions
          key={product.slug}
          id={`plan-incl-${slot.id}`}
          product={product}
          config={product.config}
          view={view}
          saved={saved}
          flag={flag}
          planName={tier.name}
          onSave={(id) => onInclude(slot.id, id)}
        />
      )}
    </fieldset>
  );
}

/**
 * The shop's options control for an included product or variant, with no option pre-chosen. Once every
 * option is chosen it is saved (`onSave` with its line id); a change that leaves one open clears it.
 */
function IncludedOptions({
  id,
  product,
  config,
  view,
  saved,
  flag,
  planName,
  onSave,
}: {
  id: string;
  product: PlanAddonProduct;
  /** The shop's own product: its line ids come from it. */
  config: ProductConfiguration;
  /** Its options as the plan allows them. */
  view: ProductConfiguration;
  /** The saved line id, or null. */
  saved: string | null;
  flag: boolean;
  planName: string;
  onSave: (id: string | null) => void;
}) {
  const simple = isSimpleConfiguration(config);
  const savedVariation = saved ? (variationById(view, saved.split("~")[1] ?? "") ?? (simple ? view.variations[0] : undefined)) : undefined;
  const [selection, setSelection] = useState<Selection>(() => (savedVariation ? selectionOf(view, savedVariation) : EMPTY_SELECTION));
  const resolution = resolveSelection(view, selection);
  const lineFor = (next: Selection) => {
    const result = resolveSelection(view, next);
    return result.status === "resolved" && result.purchasable ? lineIdFor(product.slug, result.variation.id, simple) : null;
  };
  const choose = (groupId: string, values: readonly string[]) => {
    const next = applyChoice(view, selection, groupId, values).selection;
    setSelection(next);
    const line = lineFor(next);
    if (line !== saved) onSave(line);
  };
  const missing = missingGroups(view, selection);
  const done = saved !== null && lineFor(selection) === saved;
  const nothingToChoose = isSimpleConfiguration(view);
  return (
    <div className="spcw-prod__opts">
      <Configurator
        compact
        id={id}
        labelPrefix={product.label}
        config={view}
        selection={selection}
        onChoose={(group, values) => choose(group.id, values)}
        missing={flag ? missing.map((group) => group.id) : []}
      />
      {resolution.status === "no-match" ? <p className="cfg__err">This combination isn&rsquo;t offered. Change one of the choices.</p> : null}
      <p className="spcw-incl__state" data-state={done ? "done" : "todo"} aria-live="polite">
        {done ? (
          <>
            <Check width={16} height={16} strokeWidth={2.6} aria-hidden="true" />
            {nothingToChoose ? `Included with ${planName}: nothing to choose` : `Included with ${planName}`}
          </>
        ) : missing.length ? (
          `Choose ${missing.map((group) => group.label.toLowerCase()).join(", ")} to include it.`
        ) : (
          "Choose every option to include it."
        )}
      </p>
    </div>
  );
}

/* ---------- Predicted Papers ---------- */

/**
 * Predicted Papers in step 2 (owner briefs, 16 Dec 2026): the one variant the plan includes, for the
 * plan's subject and at the plan's level (its package is fixed, one variant only, no bundle), saved as
 * soon as its options are chosen, at no extra charge; then any more, for any subject, at their full
 * prices, never the included one again. No add-on discount reaches them (`NO_DISCOUNT_CATEGORIES`).
 */
export function PredictedPicker({
  tier,
  levelName,
  products,
  subject,
  included,
  added,
  locked = false,
  waiting = [],
  quote,
  flag,
  onInclude,
  onAdd,
  onRemove,
  onReveal,
  scoped = false,
}: {
  tier: StudentPlanTier;
  levelName: string;
  /** Null while they load. */
  products: readonly PlanAddonProduct[] | null;
  subject: PlanSubject | null;
  included: PlanProductAddon | null;
  added: readonly PlanProductAddon[];
  /** True until the subject and the included variant are chosen (`variantsOpen`): no more variants before then. */
  locked?: boolean;
  /** Quote line ids (`added-…`) of variants waiting, uncharged, for the subject and the included variant. */
  waiting?: readonly string[];
  /** The plan's quote, for what is still to choose while locked. */
  quote?: PlanQuote;
  flag: boolean;
  onInclude: (id: string | null) => void;
  onAdd: (id: string) => void;
  onRemove: (id: string) => void;
  /** Opens and focuses a choice still open: "subject", or the included variant's slot id. */
  onReveal?: (target: string) => void;
  /** More variants only for the plan's own subject (a purchase for several subjects: each tab is one subject). */
  scoped?: boolean;
}) {
  if (!products) return <p className="spcw-prod__wait">Loading variants…</p>;
  const priced = products.filter((product) => product.view);
  if (!priced.length) {
    return <p className="pcfg__note">The Predicted Papers variants and their add-on prices are not confirmed yet, so none can be chosen here.</p>;
  }
  const depth = tier.predictedDepth ? PREDICTED_DEPTH[tier.predictedDepth] : null;
  const own = subject ? (priced.find((product) => product.subjectId === subject.id) ?? null) : null;
  const ownView = own ? includedPredictedView(own, tier) : null;
  const includedVariation = (product: PlanAddonProduct) =>
    included && product.slug === included.product && product.config ? (variationById(product.config, included.id.split("~")[1] ?? "") ?? null) : null;

  const moreVerdict = (product: PlanAddonProduct, variation: Variation): Verdict => {
    if (!product.config) return { kind: "blocked", text: "Price not confirmed" };
    const facts = variationFacts(product.slug, product.category, product.config, variation);
    if (included && included.product === product.slug && included.id.endsWith(`~${variation.id}`)) return { kind: "blocked", text: "Your included variant" };
    if (included && coveredByIncluded(included.facts, facts)) return { kind: "blocked", text: `Included with ${tier.name}` };
    if (!included && own?.slug === product.slug && ownView?.variations.some((entry) => entry.id === variation.id)) {
      return { kind: "blocked", text: `Included with ${tier.name}: choose it under Your included variant` };
    }
    const held = includedVariation(product);
    if (held && holdsVariation(product.config, held, variation)) {
      return { kind: "addable", tag: "Upgrade", note: "This holds your included variant too. It is charged at its full price, as no upgrade price is set." };
    }
    return { kind: "addable", tag: "Additional variant" };
  };
  const count = (included ? 1 : 0) + added.length;

  return (
    <div className="pcfg__addons spcw-pred">
      {tier.predicted === "includes-one" && depth ? (
        <fieldset className="pcfg__set spcw-incl" id={slotFieldId(PREDICTED_SLOT)} tabIndex={-1}>
          <legend className="pcfg__legend">
            Your included variant{subject ? ` · ${subject.label}` : ""}
          </legend>
          {!subject ? (
            <p className="spcw-prod__note">Choose your subject above to choose the variant {tier.name} includes.</p>
          ) : !own || !ownView || !own.config ? (
            <p className="pcfg__note">
              No {depth.name} variant is on sale for {subject.label} at {levelName} yet, so none can be chosen here.
            </p>
          ) : (
            <>
              {included ? <p className="spcw-prod__note">{includedVariantDetail(tier, included)}</p> : null}
              <IncludedOptions
                key={own.slug}
                id={`plan-incl-${PREDICTED_SLOT}`}
                product={own}
                config={own.config}
                view={ownView}
                saved={included?.id ?? null}
                flag={flag}
                planName={tier.name}
                onSave={onInclude}
              />
            </>
          )}
        </fieldset>
      ) : null}
      <fieldset className="pcfg__set">
        <legend className="pcfg__legend">{tier.predicted === "includes-one" ? "More variants · optional" : "Add Predicted Papers · optional"}</legend>
        <p className="spcw-prod__note">Each is charged at its full individual price. No add-on discount applies to Predicted Papers.</p>
        {locked ? (
          <SetupFirst
            title={tier.predicted === "includes-one" ? "Opens once your included variant is chosen" : "Opens once your subject is chosen"}
            text={
              tier.predicted === "includes-one"
                ? `${tier.name} includes 1 variant for ${subject ? subject.label : "your subject"} at no extra charge. Choose it first, so you're never charged for it. Then you can add more variants ${scoped && subject ? `for ${subject.label}` : "for any subject"} here.`
                : `Choose your subject first. Then you can add Predicted Papers variants for any subject here.`
            }
            todos={quote ? setupTodos(quote, subject, (slotId) => slotId === PREDICTED_SLOT) : []}
            onReveal={onReveal}
          />
        ) : (
          <SubjectOptions
            purpose="pred-more"
            products={priced}
            viewFor={(product) => product.view}
            verdict={moreVerdict}
            addedIds={added.map((line) => line.id)}
            action="Add variant"
            onPick={onAdd}
            fixed={scoped ? subject : null}
          />
        )}
      </fieldset>
      <AddedList label="Predicted Papers variants added" lines={added} waiting={waiting} prefix="added-" onRemove={onRemove} />
      <p className="pcfg__count" role="status">
        {count === 0 ? "No variants chosen" : `${count} ${count === 1 ? "variant" : "variants"} chosen`}
        {included ? " · 1 included" : null}
      </p>
    </div>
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
        onChoose={(group, values) => setSelection(applyChoice(view, selection, group.id, values).selection)}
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
