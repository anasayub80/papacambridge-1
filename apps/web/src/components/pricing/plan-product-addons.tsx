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
 * Both cards fold away without losing anything chosen in them.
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

export function AddonCard({
  title,
  price,
  status,
  summary,
  open,
  onToggle,
  on,
  children,
}: {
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
  const toggleId = useId();
  const bodyId = useId();
  return (
    <section className="spcw-addon" data-on={on ? "" : undefined} data-open={open ? "" : undefined} aria-labelledby={toggleId}>
      <div className="spcw-addon__head">
        <h3 className="spcw-addon__name">
          <button type="button" id={toggleId} className="spcw-addon__toggle" aria-expanded={open} aria-controls={bodyId} onClick={onToggle}>
            {title}
            <ChevronDown className="spcw-addon__chev" width={20} height={20} strokeWidth={2.4} aria-hidden="true" />
          </button>
        </h3>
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

export function SubjectPicker({
  tier,
  levelName,
  subjects,
  subject,
  flag,
  onChange,
}: {
  tier: StudentPlanTier;
  levelName: string;
  /** Null while the products load. */
  subjects: readonly PlanSubject[] | null;
  subject: PlanSubject | null;
  /** Say it is missing (the student tried to continue). */
  flag: boolean;
  onChange: (subject: string | null) => void;
}) {
  const headingId = useId();
  const errorId = useId();
  const missing = flag && !subject;
  return (
    <section className="spcw-addon spcw-subject" data-on={subject ? "" : undefined} aria-labelledby={headingId}>
      <h3 id={headingId} className="spcw-addon__name">
        Your subject
      </h3>
      <p className="spcw-addon__desc">
        {tier.name} covers one {levelName} subject. Products for other subjects can be added below, each at its own price.
      </p>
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
              Choose the subject your plan covers to set up what {tier.name} includes.
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}

/* ---------- Study products ---------- */

export function PlanProductAddons({
  tier,
  levelName,
  catalogue,
  subject,
  quote,
  setup,
  lines,
  open,
  onToggle,
  category,
  onCategory,
  flag,
  onInclude,
  onAdd,
  onRemove,
  onReveal,
}: {
  tier: StudentPlanTier;
  /** "CAIE IGCSE". */
  levelName: string;
  /** Null while the products load. */
  catalogue: readonly PlanAddonCategory[] | null;
  subject: PlanSubject | null;
  quote: PlanQuote;
  setup: PlanSetup;
  /** Every resolved line the selection names. */
  lines: readonly PlanProductAddon[];
  open: boolean;
  onToggle: () => void;
  /** The category shown (its step 2 id), or null for the page's choice. */
  category: string | null;
  onCategory: (id: string) => void;
  flag: boolean;
  /** Saves an included product's set-up (a line id), or clears it (null). */
  onInclude: (slotId: string, id: string | null) => void;
  onAdd: (id: string) => void;
  onRemove: (id: string) => void;
  /** Opens and focuses a choice still open: "subject", or a set-up's slot id. */
  onReveal?: (target: string) => void;
}) {
  const categories = catalogue ?? [];
  const slots = planSlots(tier).filter((slot) => slot.rule);
  const quoteSlots = quote.slots.filter((slot) => slot.id !== PREDICTED_SLOT);
  // A category the plan includes for the subject is tagged: "Included · Select options", then "Included ✓".
  const tagFor = (id: string): "todo" | "done" | null => {
    const known = quoteSlots.find((slot) => slot.id === id);
    if (known) return known.lineId ? "done" : "todo";
    return !subject && slots.some((slot) => slot.id === id) ? "todo" : null;
  };
  const firstTodo = categories.find((entry) => tagFor(entry.id) === "todo");
  const current = categories.find((entry) => entry.id === category) ?? firstTodo ?? categories[0] ?? null;
  const added = lines.filter((line) => quote.selection.products?.includes(line.id));
  // Paid add-ons only once the plan is set up; any chosen before then wait, uncharged.
  const ready = setupComplete(quote);
  const waiting = quote.held.map((line) => line.id);
  const done = quoteSlots.filter((slot) => slot.lineId).length;
  const status = !subject && slots.length ? "todo" : quoteSlots.length ? (done === quoteSlots.length ? "done" : "todo") : null;
  const summary = [
    !subject && slots.length
      ? "Choose your subject first"
      : quoteSlots.length
        ? `${done} of ${quoteSlots.length} included ${quoteSlots.length === 1 ? "product" : "products"} configured`
        : null,
    added.length ? `${added.length} ${added.length === 1 ? "add-on" : "add-ons"}` : "No add-ons",
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <AddonCard title="Study products" price="Priced per product" status={status} summary={summary} open={open} onToggle={onToggle} on={added.length > 0 || done > 0}>
      <p className="spcw-addon__desc">
        {slots.length
          ? `Set up the products ${tier.name} includes for your subject, then add any other ${levelName} products, each at its own price.`
          : `Add ${levelName} products to your plan, each at its own price.`}
      </p>
      {!catalogue ? (
        <p className="spcw-prod__wait">Loading products…</p>
      ) : (
        <>
          <div className="spcw-prod__cats" role="group" aria-label="Product category">
            {categories.map((entry) => {
              const tag = tagFor(entry.id);
              return (
                <button key={entry.id} type="button" className="spcw-prod__cat" data-tag={tag ?? undefined} aria-pressed={entry.id === current?.id} onClick={() => onCategory(entry.id)}>
                  {entry.title}
                  {tag ? (
                    <span className="spcw-prod__cat-tag">
                      <span className="sr-only">,</span>{" "}
                      {tag === "done" ? (
                        <>
                          Included
                          <Check width={14} height={14} strokeWidth={2.8} aria-hidden="true" />
                          <span className="sr-only"> and set up</span>
                        </>
                      ) : (
                        "Included · Select options"
                      )}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
          {current ? (
            <CategoryPicker
              key={current.id}
              tier={tier}
              levelName={levelName}
              category={current}
              slot={slots.find((slot) => slot.id === current.id) ?? null}
              catalogue={categories}
              subject={subject}
              quote={quote}
              setup={setup}
              added={added}
              ready={ready}
              flag={flag}
              onInclude={onInclude}
              onAdd={onAdd}
              onReveal={onReveal}
            />
          ) : null}
        </>
      )}

      <AddedList label="Products added to your plan" lines={added} waiting={waiting} onRemove={onRemove} />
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

function CategoryPicker({
  tier,
  levelName,
  category,
  slot,
  catalogue,
  subject,
  quote,
  setup,
  added,
  ready,
  flag,
  onInclude,
  onAdd,
  onReveal,
}: {
  tier: StudentPlanTier;
  levelName: string;
  category: PlanAddonCategory;
  /** The included product this category is for the plan, or null. */
  slot: PlanSlot | null;
  catalogue: readonly PlanAddonCategory[];
  subject: PlanSubject | null;
  quote: PlanQuote;
  setup: PlanSetup;
  added: readonly PlanProductAddon[];
  /** Whether the plan is set up, so paid products may be added. */
  ready: boolean;
  flag: boolean;
  onInclude: (slotId: string, id: string | null) => void;
  onAdd: (id: string) => void;
  onReveal?: (target: string) => void;
}) {
  // What the included products of this category already hold, read from the shop's own options.
  const held: HeldVariation[] = (quote.selection.includes ?? []).flatMap((id) => {
    const [slug = "", variationId = ""] = id.split("~");
    const config = category.products.find((entry) => entry.slug === slug)?.config;
    const variation = config ? (variationById(config, variationId) ?? (isSimpleConfiguration(config) ? config.variations[0] : undefined)) : undefined;
    return variation ? [{ product: slug, variation }] : [];
  });
  return (
    <div className="spcw-prod__pick">
      {slot ? (
        <IncludedProduct tier={tier} levelName={levelName} slot={slot} catalogue={catalogue} subject={subject} quote={quote} flag={flag} onInclude={onInclude} />
      ) : null}
      <fieldset className="pcfg__set">
        <legend className="pcfg__legend">{slot ? "Add more · optional" : `${category.title} · optional`}</legend>
        {ready ? (
          <SubjectOptions
            purpose={category.id}
            products={category.products}
            viewFor={(product) => product.view}
            verdict={(product, variation) => productVerdict(tier, setup, product, variation, held)}
            addedIds={added.map((line) => line.id)}
            action="Add to plan"
            onPick={onAdd}
          />
        ) : (
          <SetupFirst
            title={`Opens once ${tier.name} is set up`}
            text={`${tier.name} includes products for ${subject ? subject.label : "your subject"} at no extra charge. Set those up first, so you're never charged for something ${tier.name} already gives you. Then you can add ${levelName} products for any subject here, each at its own price.`}
            todos={setupTodos(quote, subject)}
            onReveal={onReveal}
          />
        )}
      </fieldset>
    </div>
  );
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
                ? `${tier.name} includes 1 variant for ${subject ? subject.label : "your subject"} at no extra charge. Choose it first, so you're never charged for it. Then you can add more variants for any subject here.`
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
}: {
  purpose: string;
  products: readonly PlanAddonProduct[];
  viewFor: (product: PlanAddonProduct) => ProductConfiguration | null;
  verdict: (product: PlanAddonProduct, variation: Variation) => Verdict;
  addedIds: readonly string[];
  action: string;
  onPick: (id: string) => void;
}) {
  const selectId = useId();
  const [slug, setSlug] = useState("");
  const product = products.find((entry) => entry.slug === slug) ?? null;
  const view = product ? viewFor(product) : null;
  return (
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
