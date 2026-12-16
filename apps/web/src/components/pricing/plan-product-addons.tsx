"use client";

import { Configurator } from "@/components/store/configurator";
import { MoneyText, PriceSummaryText } from "@/components/store/price";
import { priceAmountLabel } from "@/data/pricing";
import {
  coveredByIncluded,
  includedPackage,
  includedVariantDetail,
  PREDICTED_DEPTH,
  planCover,
  planCoverageRules,
  planCoverKind,
  planIncludesCategory,
  type PlanProductAddon,
  type StudentPlanTier,
} from "@/data/student-plans";
import { priceSummary, type ProductConfiguration, type Variation } from "@/lib/commerce/configuration";
import { applyChoice, initialSelection, isSimpleConfiguration, missingGroups, resolveSelection, variationById, type Selection } from "@/lib/commerce/selection";
import { lineIdFor } from "@/lib/commerce/store-product";
import { holdsVariation, isBundleVariation, variationFacts, viewConfig } from "@/lib/plan-addon-view";
import type { PlanAddonCategory, PlanAddonProduct } from "@/lib/plan-addons";
import { Plus, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

/*
 * Step 2's shop add-ons (owner briefs, 16 Dec 2026). Every choice goes through the shop's own options
 * control on the plan's level only: category, subject, then the product's own options, its price and
 * "Add to plan". Plan coverage is read for the exact variation chosen (`planCoverKind`), never for a
 * whole category, and labelled (owner brief "Complete End-to-End Purchase Experience", 16 Dec 2026):
 * "Included with {plan}" (can't be added), "Additional coverage" (more years or the other solved type),
 * "Upgrade" (a fuller package), "Not included in {plan}". Coverage and upgrades are sold at full price
 * and say so. Every category is listed, those the plan gives in full tagged "Included". Solved Past
 * Papers are offered as Topical, Yearly, and Topical & Yearly solved. Predicted Papers have their own
 * picker: the one variant the plan includes, at its level, then more at their full prices.
 */

/** What may be done with a resolved variation in a picker, and its label. */
type Verdict =
  | { readonly kind: "addable"; readonly tag?: string; readonly note?: string }
  | { readonly kind: "blocked"; readonly text: string };

/* ---------- Study products ---------- */

export function PlanProductAddons({
  tier,
  levelName,
  catalogue,
  added,
  onAdd,
  onRemove,
}: {
  tier: StudentPlanTier;
  /** "CAIE IGCSE". */
  levelName: string;
  /** Null while the products load. */
  catalogue: readonly PlanAddonCategory[] | null;
  added: readonly PlanProductAddon[];
  onAdd: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  const headingId = useId();
  const categories = catalogue ?? [];
  const whole = new Set(categories.filter((category) => categoryWhollyIncluded(tier, category)).map((category) => category.id));
  const [open, setOpen] = useState<string | null>(null);
  const current = categories.find((category) => category.id === open) ?? categories.find((category) => !whole.has(category.id)) ?? categories[0] ?? null;

  return (
    <section className="spcw-addon spcw-prod" data-on={added.length ? "" : undefined} aria-labelledby={headingId}>
      <div className="spcw-addon__head">
        <h3 id={headingId} className="spcw-addon__name" tabIndex={-1}>
          Study products
        </h3>
        <p className="spcw-addon__price">Priced per product</p>
      </div>
      <p className="spcw-addon__desc">Add {levelName} products to your plan, each at its own price.</p>

      {!catalogue ? (
        <p className="spcw-prod__wait">Loading products…</p>
      ) : (
        <>
          <div className="spcw-prod__cats" role="group" aria-label="Product category">
            {categories.map((category) => (
              <button
                key={category.id}
                type="button"
                className="spcw-prod__cat"
                aria-pressed={category.id === current?.id}
                onClick={() => setOpen(category.id)}
              >
                {category.title}
                {whole.has(category.id) ? (
                  <span className="spcw-prod__cat-tag">
                    <span className="sr-only">,</span>
                    {" "}Included with {tier.name}
                  </span>
                ) : null}
              </button>
            ))}
          </div>
          {current ? (
            <CategoryPicker key={current.id} tier={tier} levelName={levelName} category={current} whole={whole.has(current.id)} added={added} onAdd={onAdd} />
          ) : null}
        </>
      )}

      <AddedList label="Products added to your plan" lines={added} onRemove={onRemove} />
    </section>
  );
}

/**
 * A category the plan gives in full: a benefit that covers its whole shop category, or, product by
 * product, every option it sells on this level is one the plan already includes.
 */
function categoryWhollyIncluded(tier: StudentPlanTier, category: PlanAddonCategory): boolean {
  if (category.type !== "solved-papers" && planIncludesCategory(tier, category.type)) return true;
  return (
    category.products.length > 0 &&
    category.products.every(
      (product) =>
        product.view !== null &&
        product.view.variations.every((variation) => planCover(tier, variationFacts(product.slug, product.category, product.view!, variation)) === "included"),
    )
  );
}

/** What the plan includes of a category, in words, for its note ("Pro includes the latest 3 years …"). */
function coverageNote(tier: StudentPlanTier, category: PlanAddonCategory): string | null {
  const summaries = planCoverageRules(tier)
    .filter((rule) => rule.category === category.type && rule.summary)
    .filter((rule) => {
      const types = rule.where?.type ?? [];
      return !category.solvedType || types.includes(category.solvedType) || (category.solvedType === "both" && types.some((type) => type === "topical" || type === "yearly"));
    })
    .map((rule) => rule.summary!);
  if (!summaries.length) return null;
  return `${tier.name} includes ${summaries.join(" and ")}. Longer coverage and fuller packages can be added at their full prices; no upgrade price is set.`;
}

function productVerdict(tier: StudentPlanTier, product: PlanAddonProduct, variation: Variation): Verdict {
  if (!product.config) return { kind: "blocked", text: "Price not confirmed" };
  const kind = planCoverKind(tier, variationFacts(product.slug, product.category, product.config, variation));
  if (kind === "included") return { kind: "blocked", text: `Included with ${tier.name}` };
  if (kind === "coverage") {
    return { kind: "addable", tag: "Additional coverage", note: `More than ${tier.name} includes, charged at its full price: no upgrade price is set.` };
  }
  if (kind === "upgrade") {
    return { kind: "addable", tag: "Upgrade", note: `A fuller package than ${tier.name} includes, charged at its full price: no upgrade price is set.` };
  }
  return { kind: "addable", tag: `Not included in ${tier.name}` };
}

function CategoryPicker({
  tier,
  levelName,
  category,
  whole,
  added,
  onAdd,
}: {
  tier: StudentPlanTier;
  levelName: string;
  category: PlanAddonCategory;
  /** The plan gives every option of it: each one says so and none can be added. */
  whole: boolean;
  added: readonly PlanProductAddon[];
  onAdd: (id: string) => void;
}) {
  const note = whole
    ? `${tier.name} includes every ${category.title} option for ${levelName}, so none is charged again.`
    : coverageNote(tier, category);
  return (
    <div className="spcw-prod__pick">
      {note ? <p className="spcw-prod__note">{note}</p> : null}
      <SubjectOptions
        purpose={category.id}
        products={category.products}
        viewFor={(product) => product.view}
        verdict={(product, variation) => productVerdict(tier, product, variation)}
        addedIds={added.map((line) => line.id)}
        action="Add to plan"
        onPick={onAdd}
      />
    </div>
  );
}

/* ---------- Predicted Papers ---------- */

/**
 * Predicted Papers in step 2 (owner brief, 16 Dec 2026): the shop's own Predicted Papers by subject.
 * First the one variant the plan includes, chosen at the plan's level (its package is fixed, one
 * variant only, no bundle), at no extra charge; then any more, at their full prices, never the included
 * one again. No add-on discount reaches them (`NO_DISCOUNT_CATEGORIES`).
 */
export function PredictedPicker({
  tier,
  levelName,
  products,
  included,
  added,
  onInclude,
  onAdd,
  onRemove,
}: {
  tier: StudentPlanTier;
  levelName: string;
  /** Null while they load. */
  products: readonly PlanAddonProduct[] | null;
  included: PlanProductAddon | null;
  added: readonly PlanProductAddon[];
  onInclude: (id: string | null) => void;
  onAdd: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  if (!products) return <p className="spcw-prod__wait">Loading variants…</p>;
  const priced = products.filter((product) => product.view);
  if (!priced.length) {
    return <p className="pcfg__note">The Predicted Papers variants and their add-on prices are not confirmed yet, so none can be chosen here.</p>;
  }
  const pkg = includedPackage(tier);
  const depth = tier.predictedDepth ? PREDICTED_DEPTH[tier.predictedDepth] : null;
  const includeView = (product: PlanAddonProduct) =>
    product.view && pkg
      ? viewConfig(product.view, (variation) => !isBundleVariation(product.view!, variation) && variationFacts(product.slug, product.category, product.view!, variation).values.package?.join() === pkg)
      : null;
  const includable = priced.filter((product) => includeView(product));
  const includedVariation = (product: PlanAddonProduct) =>
    included && product.slug === included.product && product.config ? (variationById(product.config, included.id.split("~")[1] ?? "") ?? null) : null;

  const moreVerdict = (product: PlanAddonProduct, variation: Variation): Verdict => {
    if (!product.config) return { kind: "blocked", text: "Price not confirmed" };
    const facts = variationFacts(product.slug, product.category, product.config, variation);
    if (included && included.product === product.slug && included.id.endsWith(`~${variation.id}`)) return { kind: "blocked", text: "Your included variant" };
    if (included && coveredByIncluded(included.facts, facts)) return { kind: "blocked", text: `Included with ${tier.name}` };
    const held = includedVariation(product);
    if (held && holdsVariation(product.config, held, variation)) {
      return { kind: "addable", tag: "Upgrade", note: "This holds your included variant too. It is charged at its full price, as no upgrade price is set." };
    }
    return { kind: "addable", tag: "Additional variant" };
  };
  const count = (included ? 1 : 0) + added.length;

  return (
    <div className="pcfg__addons spcw-pred">
      {pkg && depth ? (
        <fieldset className="pcfg__set">
          <legend className="pcfg__legend">Your included variant · choose one</legend>
          {included ? (
            <div className="spcw-pred__chosen">
              <span className="spcw-line">
                <span>
                  {included.subject}
                  {included.sample ? <span className="tag tag--amber">Sample</span> : null}
                </span>
                <span className="spcw-line__sub">{includedVariantDetail(tier, included)}</span>
              </span>
              <span className="pc-tabular">Included</span>
              <button type="button" className="spcw-link" onClick={() => onInclude(null)}>
                Change
              </button>
            </div>
          ) : includable.length ? (
            <SubjectOptions
              purpose="pred-included"
              products={includable}
              viewFor={includeView}
              verdict={() => ({ kind: "addable" })}
              addedIds={[]}
              action="Choose as included"
              priceText={`Included with ${tier.name}`}
              onPick={(id) => onInclude(id)}
            />
          ) : (
            <p className="pcfg__note">
              No {depth.name} variant is on sale for {levelName} yet, so none can be chosen here.
            </p>
          )}
        </fieldset>
      ) : null}
      <fieldset className="pcfg__set">
        <legend className="pcfg__legend">{pkg ? "More variants · optional" : "Add Predicted Papers · optional"}</legend>
        <p className="spcw-prod__note">Each is charged at its full individual price. No add-on discount applies to Predicted Papers.</p>
        <SubjectOptions
          purpose="pred-more"
          products={priced}
          viewFor={(product) => product.view}
          verdict={moreVerdict}
          addedIds={added.map((line) => line.id)}
          action="Add variant"
          onPick={onAdd}
        />
      </fieldset>
      <AddedList label="Predicted Papers variants added" lines={added} onRemove={onRemove} />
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
  priceText,
  onPick,
}: {
  purpose: string;
  products: readonly PlanAddonProduct[];
  viewFor: (product: PlanAddonProduct) => ProductConfiguration | null;
  verdict: (product: PlanAddonProduct, variation: Variation) => Verdict;
  addedIds: readonly string[];
  action: string;
  /** In place of the price ("Included with Pro"). */
  priceText?: string;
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
            priceText={priceText}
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
  priceText,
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
  priceText?: string;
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
  else if (resolved?.variation.price) price = priceText ?? <MoneyText money={resolved.variation.price} />;
  else price = priceText ?? <PriceSummaryText price={priceSummary(view)} />;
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

function AddedList({ label, lines, onRemove }: { label: string; lines: readonly PlanProductAddon[]; onRemove: (id: string) => void }) {
  // After Remove, focus stays in place: the next line's Remove, else the one before, else the card's heading.
  const listRef = useRef<HTMLUListElement>(null);
  const pending = useRef<{ index: number; card: HTMLElement | null } | null>(null);
  useEffect(() => {
    const target = pending.current;
    if (!target) return;
    pending.current = null;
    const buttons = listRef.current?.querySelectorAll<HTMLButtonElement>(".spcw-prod__remove");
    const next = buttons?.[Math.min(target.index, buttons.length - 1)];
    (next ?? target.card?.querySelector<HTMLElement>(".spcw-addon__name"))?.focus();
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
          <span className="pc-tabular">{priceAmountLabel(line.price)}</span>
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
