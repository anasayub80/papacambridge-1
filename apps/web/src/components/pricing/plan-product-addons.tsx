"use client";

import { Configurator } from "@/components/store/configurator";
import { MoneyText, PriceSummaryText } from "@/components/store/price";
import { priceAmountLabel } from "@/data/pricing";
import { categoryCover, type PlanProductAddon, type StudentPlanTier } from "@/data/student-plans";
import { priceSummary } from "@/lib/commerce/configuration";
import { applyChoice, initialSelection, missingGroups, resolveSelection, isSimpleConfiguration, type Selection } from "@/lib/commerce/selection";
import { lineIdFor } from "@/lib/commerce/store-product";
import type { PlanAddonCategory } from "@/lib/plan-addons";
import { Plus, X } from "lucide-react";
import { useId, useState } from "react";

/*
 * Step 2's shop products (owner brief, 16 Dec 2026): the level's own products by category, each with
 * the shop's own options control and price. A category the plan already includes is named, never sold
 * again; one it partly includes says what it has. Added products list below with Remove. Predicted
 * Papers keep their own picker above (one variant included, more at full price).
 */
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
  const offered = (catalogue ?? []).filter((category) => categoryCover(tier, category.id).status !== "included");
  const included = (catalogue ?? []).filter((category) => categoryCover(tier, category.id).status === "included");
  const [open, setOpen] = useState<string | null>(null);
  const current = offered.find((category) => category.id === open) ?? offered[0] ?? null;

  return (
    <section className="spcw-addon spcw-prod" data-on={added.length ? "" : undefined} aria-labelledby={headingId}>
      <div className="spcw-addon__head">
        <h3 id={headingId} className="spcw-addon__name">
          Study products
        </h3>
        <p className="spcw-addon__price">Priced per product</p>
      </div>
      <p className="spcw-addon__desc">Add {levelName} products to your plan, each at its own price.</p>

      {!catalogue ? (
        <p className="spcw-prod__wait">Loading products…</p>
      ) : (
        <>
          {included.length ? (
            <p className="spcw-addon__rule">
              Already in {tier.name}: {included.map((category) => category.title).join(", ")}.
            </p>
          ) : null}
          {offered.length === 0 ? (
            <p className="spcw-prod__none">{tier.name} already includes every product sold here.</p>
          ) : (
            <>
              <div className="spcw-prod__cats" role="group" aria-label="Product category">
                {offered.map((category) => (
                  <button
                    key={category.id}
                    type="button"
                    className="spcw-prod__cat"
                    aria-pressed={category.id === current?.id}
                    onClick={() => setOpen(category.id)}
                  >
                    {category.title}
                  </button>
                ))}
              </div>
              {current ? <CategoryPicker key={current.id} tier={tier} category={current} added={added} onAdd={onAdd} /> : null}
            </>
          )}
        </>
      )}

      {added.length ? (
        <ul className="spcw-prod__added" aria-label="Products added to your plan">
          {added.map((line) => (
            <li key={line.id}>
              <span className="spcw-line">
                <span>
                  {line.label}
                  {line.sample ? <span className="tag tag--amber">Sample</span> : null}
                </span>
                {line.detail ? <span className="spcw-line__sub">{line.detail}</span> : null}
              </span>
              <span className="pc-tabular">{priceAmountLabel(line.price)}</span>
              <button type="button" className="spcw-prod__remove" aria-label={`Remove ${line.label}`} onClick={() => onRemove(line.id)}>
                <X width={16} height={16} strokeWidth={2.4} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function CategoryPicker({
  tier,
  category,
  added,
  onAdd,
}: {
  tier: StudentPlanTier;
  category: PlanAddonCategory;
  added: readonly PlanProductAddon[];
  onAdd: (id: string) => void;
}) {
  const selectId = useId();
  const cover = categoryCover(tier, category.id);
  const [slug, setSlug] = useState("");
  const product = category.products.find((entry) => entry.slug === slug) ?? null;
  return (
    <div className="spcw-prod__pick">
      {cover.status === "partly" ? (
        <p className="spcw-prod__note">
          {tier.name} includes {cover.benefits.join(" and ")}. Other {category.title} can be added here.
        </p>
      ) : null}
      <label className="spcw-prod__field" htmlFor={selectId}>
        Subject
      </label>
      <select id={selectId} className="spcw-prod__select" value={slug} onChange={(event) => setSlug(event.target.value)}>
        <option value="">Choose a subject</option>
        {category.products.map((entry) => (
          <option key={entry.slug} value={entry.slug}>
            {entry.subject}
          </option>
        ))}
      </select>
      {product ? (
        product.config ? (
          <ProductOptions key={product.slug} slug={product.slug} label={product.label} config={product.config} added={added} onAdd={onAdd} />
        ) : (
          <p className="spcw-prod__note">This product&rsquo;s options and price aren&rsquo;t confirmed yet, so it can&rsquo;t be added.</p>
        )
      ) : null}
    </div>
  );
}

function ProductOptions({
  slug,
  label,
  config,
  added,
  onAdd,
}: {
  slug: string;
  label: string;
  config: NonNullable<PlanAddonCategory["products"][number]["config"]>;
  added: readonly PlanProductAddon[];
  onAdd: (id: string) => void;
}) {
  const [selection, setSelection] = useState<Selection>(() => initialSelection(config));
  const [flag, setFlag] = useState(false);
  const resolution = resolveSelection(config, selection);
  const resolved = resolution.status === "resolved" ? resolution : null;
  const id = resolved ? lineIdFor(slug, resolved.variation.id, isSimpleConfiguration(config)) : null;
  const already = id !== null && added.some((line) => line.id === id);
  const add = () => {
    if (resolved?.purchasable && id) onAdd(id);
    else setFlag(true);
  };
  return (
    <div className="spcw-prod__opts">
      <Configurator
        compact
        id={`plan-${slug}`}
        labelPrefix={label}
        config={config}
        selection={selection}
        onChoose={(group, values) => setSelection(applyChoice(config, selection, group.id, values).selection)}
        missing={flag ? missingGroups(config, selection).map((group) => group.id) : []}
      />
      {resolution.status === "no-match" ? <p className="cfg__err">This combination isn&rsquo;t offered. Change one of the choices.</p> : null}
      <div className="spcw-prod__row">
        <span className="spcw-prod__price pc-tabular" aria-live="polite">
          {resolved?.variation.price ? <MoneyText money={resolved.variation.price} /> : <PriceSummaryText price={priceSummary(config)} />}
        </span>
        <button type="button" className="spcw-prod__add" disabled={already || (resolved !== null && !resolved.purchasable)} onClick={add}>
          {already ? (
            "Added"
          ) : (
            <>
              <Plus width={16} height={16} strokeWidth={2.4} aria-hidden="true" />
              Add to plan
            </>
          )}
        </button>
      </div>
    </div>
  );
}
