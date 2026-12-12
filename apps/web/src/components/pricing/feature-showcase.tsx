"use client";

import {
  featureById,
  includedInText,
  includes,
  PRICING_SHOWCASE,
  PRICING_TIERS,
  priceLabel,
  sharedAccessDay,
  type PricingFeatureId,
} from "@/data/pricing";
import {
  BookOpenText,
  Check,
  ChevronLeft,
  ChevronRight,
  CirclePlay,
  ClipboardCheck,
  ClipboardList,
  FileStack,
  Gauge,
  MessageSquareText,
  NotebookText,
  Rocket,
  Zap,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { SegTabs } from "./seg-tabs";

/*
 * The feature showcase, adapted from the reference pricing page's use-case carousel: segmented tabs,
 * a large headline with its first word accented and one action, then slides with arrows and dots.
 * Each slide describes one of the owner's plan features, says which plans include it (from the same
 * plans as the cards and the table) and, where the reference shows a product screenshot, shows that
 * plan line-up in a window frame. No product screens or sample study content are drawn.
 */

const ICONS: Readonly<Record<PricingFeatureId, LucideIcon>> = {
  subjects: BookOpenText,
  access: BookOpenText,
  notes: NotebookText,
  "flash-reveal": Zap,
  "crash-course": Rocket,
  "mark-my-answer": ClipboardCheck,
  evaluate: Gauge,
  "assistant-more": MessageSquareText,
  "topical-papers": FileStack,
  "topical-videos": CirclePlay,
  "yearly-papers": BookOpenText,
  "mock-papers": ClipboardList,
};

/** The window-framed media: the feature, then each plan with its price and whether it is included. */
function PlanLineup({ feature, title }: { feature: PricingFeatureId; title: string }) {
  const entry = featureById(feature);
  const Icon = ICONS[feature];
  const day = sharedAccessDay();
  return (
    <div className="prc-window">
      <div className="prc-window__head">
        <Icon width={22} height={22} strokeWidth={1.8} />
        <b>{title}</b>
      </div>
      <ul className="prc-window__rows">
        {PRICING_TIERS.map((tier) => {
          const on = includes(tier.id, entry);
          return (
            <li key={tier.id} data-on={on ? "" : undefined}>
              <span className="prc-window__plan">{tier.name}</span>
              <span className="prc-window__price">{priceLabel(tier.price)}</span>
              {on ? (
                <span className="prc-window__yes">
                  <Check width={18} height={18} strokeWidth={2.4} />
                  Included
                </span>
              ) : (
                <span className="prc-window__no">Not included</span>
              )}
            </li>
          );
        })}
      </ul>
      {day ? <p className="prc-window__foot">All 7 subjects · access until {day}</p> : null}
    </div>
  );
}

export function FeatureShowcase() {
  const [tab, setTab] = useState(0);
  const [slide, setSlide] = useState(0);
  const uid = useId();
  const current = PRICING_SHOWCASE[tab]!;
  const item = current.items[slide] ?? current.items[0]!;
  const count = current.items.length;
  const go = (step: number) => setSlide((at) => (at + step + count) % count);
  const Icon = ICONS[item.feature];

  return (
    <section className="prc-uses reveal" aria-labelledby={`${uid}-h`}>
      <h2 id={`${uid}-h`} className="sr-only">
        What each plan helps you do
      </h2>
      <SegTabs
        tabs={PRICING_SHOWCASE}
        index={tab}
        onChange={(next) => {
          setTab(next);
          setSlide(0);
        }}
        label="Plan features"
        idBase={uid}
        small
      />

      <div id={`${uid}-panel`} role="tabpanel" aria-labelledby={`${uid}-tab-${current.id}`}>
        <p className="prc-uses__title">
          <span className="prc-accent">{current.lead}</span> {current.rest}
        </p>
        <p className="prc-uses__cta">
          <Link className="prc-btn prc-btn--auto" href={current.cta.href}>
            {current.cta.label}
          </Link>
        </p>

        <div className="prc-car" aria-roledescription="carousel" aria-label={`${current.label} features`}>
          {count > 1 ? (
            <button type="button" className="prc-car__arrow prc-car__arrow--prev" onClick={() => go(-1)} aria-label="Previous feature">
              <ChevronLeft width={20} height={20} strokeWidth={2} aria-hidden="true" />
            </button>
          ) : null}
          <div
            className="prc-car__slide"
            aria-roledescription="slide"
            aria-label={`${slide + 1} of ${count}`}
            aria-live="polite"
            key={`${current.id}-${item.id}`}
          >
            <div className="prc-car__copy">
              <span className="prc-car__icon">
                <Icon width={32} height={32} strokeWidth={1.7} aria-hidden="true" />
              </span>
              <h3>{item.title}</h3>
              <p>{item.body}</p>
              <p className="prc-car__plans">{includedInText(item.feature)}</p>
            </div>
            <div className="prc-car__media" aria-hidden="true">
              <PlanLineup feature={item.feature} title={item.title} />
            </div>
          </div>
          {count > 1 ? (
            <button type="button" className="prc-car__arrow prc-car__arrow--next" onClick={() => go(1)} aria-label="Next feature">
              <ChevronRight width={20} height={20} strokeWidth={2} aria-hidden="true" />
            </button>
          ) : null}
        </div>
        {count > 1 ? (
          <div className="prc-car__dots">
            {current.items.map((entry, at) => (
              <button
                key={entry.id}
                type="button"
                aria-label={`Show ${entry.title}`}
                aria-current={at === slide ? "true" : undefined}
                onClick={() => setSlide(at)}
              />
            ))}
          </div>
        ) : null}
      </div>
      <p className="prc-uses__note">
        Student Plans aren&rsquo;t on sale yet, so none of these features is unlocked by a plan today.
      </p>
    </section>
  );
}
