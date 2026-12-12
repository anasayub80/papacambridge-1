import {
  accessDay,
  accessLabel,
  groupedFeatures,
  includes,
  PRICING_PAYMENT_NOTE,
  PRICING_TIERS,
  priceLabel,
  type PricingTier,
} from "@/data/pricing";
import { Check } from "lucide-react";

/*
 * "Compare every plan" (adapted from the reference's comparison table: rounded frame, upper-case group
 * rows, the featured plan's column tinted, ticks and dashes): one row per feature, a column per plan,
 * the owner's groups. A real table on wide screens; on phones each row becomes a card with the plans
 * side by side, so nothing scrolls sideways or is clipped. Explicit roles keep the table semantics
 * when CSS changes the display. Notes under it say once how every plan is paid.
 */

function Mark({ on, plan }: { on: boolean; plan: string }) {
  return (
    <>
      <span className="prc-cmp__plan" aria-hidden="true">
        {plan}
      </span>
      {on ? (
        <span className="prc-cmp__yes">
          <Check width={18} height={18} strokeWidth={2.4} aria-hidden="true" />
          <span className="sr-only">Included</span>
        </span>
      ) : (
        <span className="prc-cmp__no">
          <span aria-hidden="true">&mdash;</span>
          <span className="sr-only">Not included</span>
        </span>
      )}
    </>
  );
}

export function PlanCompare({ tiers = PRICING_TIERS }: { tiers?: readonly PricingTier[] }) {
  const groups = groupedFeatures(() => true);
  return (
    <>
      <div className="prc-cmp reveal" data-count={tiers.length}>
        <table className="prc-cmp__table" role="table">
          <caption className="sr-only">
            {tiers.map((tier) => tier.name).join(", ")} compared, feature by feature, with each plan&rsquo;s price.
          </caption>
          <thead role="rowgroup">
            <tr role="row">
              <th role="columnheader" scope="col">
                <span className="sr-only">Feature</span>
              </th>
              {tiers.map((tier) => (
                <th role="columnheader" scope="col" key={tier.id} data-featured={tier.featured ? "" : undefined}>
                  {tier.name}
                  <small className="prc-cmp__price">
                    {priceLabel(tier.price)}
                    {tier.price.amount !== null ? " one-time" : null}
                  </small>
                  <small className="prc-cmp__period">
                    {accessDay(tier) ? (
                      <>
                        until <span className="prc-nowrap">{accessDay(tier)}</span>
                      </>
                    ) : (
                      accessLabel(tier)
                    )}
                  </small>
                </th>
              ))}
            </tr>
          </thead>
          {groups.map(({ group, features }) => (
            <tbody key={group.id} role="rowgroup">
              <tr role="row" className="prc-cmp__group">
                <th role="rowheader" scope="rowgroup" colSpan={tiers.length + 1}>
                  {group.title}
                </th>
              </tr>
              {features.map((feature) => (
                <tr role="row" className="prc-cmp__row" key={feature.id}>
                  <th role="rowheader" scope="row">
                    {feature.label}
                    {feature.qualifier ? <small>{feature.qualifier}</small> : null}
                  </th>
                  {tiers.map((tier) => (
                    <td role="cell" key={tier.id} data-featured={tier.featured ? "" : undefined}>
                      <Mark on={includes(tier.id, feature)} plan={tier.name} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
      <div className="prc-cmp__notes">
        <p className="prc-cmp__note">{PRICING_PAYMENT_NOTE}</p>
        <p>Each plan includes everything in the plan before it, and every plan covers the same 7 subjects.</p>
      </div>
    </>
  );
}
