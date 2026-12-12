import {
  accessLabel,
  featuresAddedBy,
  groupedFeatures,
  PRICING_COVERAGE,
  PRICING_PAYMENT,
  PRICING_TIERS,
  priceLabel,
  TIER_ORDER,
  tierById,
  tierRank,
  type PricingFeature,
  type PricingTier,
} from "@/data/pricing";
import { BookOpenCheck, CalendarCheck, Check, Sparkle } from "lucide-react";
import Link from "next/link";
import { Fragment, type CSSProperties } from "react";

/*
 * The plan cards (adapted from the reference pricing page's cards; PapaCambridge tokens only): eyebrow,
 * name, description, the price with the payment line under it, the access date and subjects, button, then
 * "Included in every plan" with the shared feature groups on every card, and what each higher plan
 * adds below them. Subjects and access sit by the price, so the feature list does not repeat them. Every card spans the same grid rows
 * (subgrid), so prices, buttons and feature groups line up across the cards. All text comes from
 * `data/pricing.ts`.
 */

/** The reference's dashed circle with a tick: marks a feature section's heading. */
function CircleCheck() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" className="prc-card__circle">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.6" strokeDasharray="3 2.2" />
      <path d="M8 12.3l2.7 2.7L16 9.6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function FeatureLine({ feature }: { feature: PricingFeature }) {
  return (
    <li>
      <Check width={18} height={18} strokeWidth={2.2} aria-hidden="true" />
      <span>
        <b>{feature.label}</b>
        {feature.qualifier ? `, ${feature.qualifier}` : null}
      </span>
    </li>
  );
}

const BASE_TIER = TIER_ORDER[0]!;
/** The groups every plan shares, after subjects and access: one grid row each on every card. */
const CORE_GROUPS = groupedFeatures((feature) => feature.from === BASE_TIER && feature.group !== "coverage");
/** Eyebrow, name, description, price box, facts, button, base heading, core groups, extras. */
const CARD_ROWS = 7 + CORE_GROUPS.length + 1;

function PlanCard({ tier }: { tier: PricingTier }) {
  const nameId = `prc-plan-${tier.id}`;
  // Higher plans list what each plan above Basic adds, up to their own.
  const extras = TIER_ORDER.filter((id) => id !== BASE_TIER && tierRank(id) <= tierRank(tier.id)).map((id) => ({
    tier: tierById(id),
    features: featuresAddedBy(id),
  }));
  const price = priceLabel(tier.price);
  return (
    <article
      id={`plan-${tier.id}`}
      className="prc-card"
      data-featured={tier.featured ? "" : undefined}
      aria-labelledby={nameId}
      style={{ "--prc-rows": CARD_ROWS } as CSSProperties}
    >
      <p className="prc-card__eyebrow">{tier.eyebrow}</p>
      <h3 id={nameId} className="prc-card__name">
        {tier.name}
        {tier.badge ? <span className="prc-card__badge">{tier.badge}</span> : null}
      </h3>
      <p className="prc-card__desc">{tier.description}</p>
      <div className="prc-card__pricebox">
        <p className="prc-card__price" data-unset={tier.price.amount === null ? "" : undefined}>
          {price}
        </p>
        {/* Each half stays whole, so a narrow card wraps at the dot. */}
        <p className="prc-card__billed">
          {PRICING_PAYMENT.split(" · ").map((part, index, parts) => (
            <Fragment key={part}>
              {index > 0 ? " " : null}
              <span className="prc-nowrap">
                {part}
                {index < parts.length - 1 ? " ·" : null}
              </span>
            </Fragment>
          ))}
        </p>
      </div>
      <ul className="prc-card__facts">
        <li className="prc-card__fact prc-card__period">
          <CalendarCheck width={16} height={16} strokeWidth={1.9} aria-hidden="true" />
          {accessLabel(tier)}
        </li>
        <li className="prc-card__fact prc-card__spec">
          <BookOpenCheck width={16} height={16} strokeWidth={1.9} aria-hidden="true" />
          {PRICING_COVERAGE}
        </li>
      </ul>
      {tier.ctaHref ? (
        <Link className={`btn ${tier.featured ? "btn--primary" : "btn--outline"} prc-card__cta`} href={tier.ctaHref}>
          Choose {tier.name}
        </Link>
      ) : (
        <button type="button" className="btn prc-card__cta" disabled>
          Not on sale yet
        </button>
      )}
      <p className="prc-card__base">
        <CircleCheck />
        Included in every plan
      </p>
      {CORE_GROUPS.map(({ group, features }) => (
        <div className="prc-card__group" key={group.id}>
          <p className="prc-card__gtitle">
            <Sparkle width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
            {group.title}
          </p>
          <ul>
            {features.map((feature) => (
              <FeatureLine key={feature.id} feature={feature} />
            ))}
          </ul>
        </div>
      ))}
      {extras.length ? (
        <div className="prc-card__extras">
          {extras.map(({ tier: from, features }) => (
            <div className="prc-card__extra" key={from.id}>
              <p className="prc-card__base">
                <CircleCheck />
                Added in {from.name}
              </p>
              <ul>
                {features.map((feature) => (
                  <FeatureLine key={feature.id} feature={feature} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : (
        <div aria-hidden="true" />
      )}
    </article>
  );
}

export function PlanCards({ tiers = PRICING_TIERS }: { tiers?: readonly PricingTier[] }) {
  return (
    <div className="prc-plans" data-count={tiers.length}>
      {tiers.map((tier) => (
        <PlanCard key={tier.id} tier={tier} />
      ))}
    </div>
  );
}
