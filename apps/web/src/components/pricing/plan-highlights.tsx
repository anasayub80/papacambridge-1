"use client";

import { highlightsFor, PRICING_TIERS, TIER_ORDER, type PricingHighlightId } from "@/data/pricing";
import {
  BookOpenText,
  CirclePlay,
  ClipboardList,
  FileStack,
  MessageSquareText,
  NotebookText,
  Rocket,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useId, useRef, useState, type KeyboardEvent } from "react";

/*
 * "What each plan adds" (adapted from the reference pricing page's benefit tabs): one tab per plan,
 * each showing what that plan brings on top of the one before. Arrow keys, Home and End move between
 * tabs (roving tab index). Text comes from `PRICING_HIGHLIGHTS` in `data/pricing.ts`.
 */

const ICONS: Readonly<Record<PricingHighlightId, LucideIcon>> = {
  notes: NotebookText,
  "flash-reveal": Zap,
  assistant: MessageSquareText,
  "crash-course": Rocket,
  "topical-papers": FileStack,
  "topical-videos": CirclePlay,
  "yearly-papers": BookOpenText,
  "mock-papers": ClipboardList,
};

const TABS = TIER_ORDER.map((id, index) => {
  const tier = PRICING_TIERS.find((entry) => entry.id === id)!;
  return { id, label: index === 0 ? `Every plan` : `${tier.name} adds` };
});

export function PlanHighlights() {
  const [index, setIndex] = useState(0);
  const uid = useId();
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const current = TABS[index]!;
  const items = highlightsFor(current.id);

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, at: number) => {
    let next: number;
    if (event.key === "ArrowRight") next = (at + 1) % TABS.length;
    else if (event.key === "ArrowLeft") next = (at - 1 + TABS.length) % TABS.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = TABS.length - 1;
    else return;
    event.preventDefault();
    setIndex(next);
    tabs.current[next]?.focus();
  };

  return (
    <div className="prc-hl">
      <div className="prc-seg" role="tablist" aria-label="What each plan adds">
        {TABS.map((tab, at) => (
          <button
            key={tab.id}
            ref={(node) => {
              tabs.current[at] = node;
            }}
            type="button"
            role="tab"
            id={`${uid}-tab-${tab.id}`}
            aria-selected={at === index}
            aria-controls={`${uid}-panel`}
            tabIndex={at === index ? 0 : -1}
            className="prc-seg__btn"
            onClick={() => setIndex(at)}
            onKeyDown={(event) => onKeyDown(event, at)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div
        id={`${uid}-panel`}
        role="tabpanel"
        aria-labelledby={`${uid}-tab-${current.id}`}
        className="prc-hl__grid"
        data-count={items.length}
        key={current.id}
      >
        {items.map((item) => {
          const Icon = ICONS[item.id];
          return (
            <div className="prc-hl__item" key={item.id}>
              <Icon className="prc-hl__ic" width={32} height={32} strokeWidth={1.7} aria-hidden="true" />
              <h3>{item.title}</h3>
              <p>{item.body}</p>
              <div className="prc-hl__tile" aria-hidden="true">
                <Icon width={56} height={56} strokeWidth={1.4} />
                <small>{item.tile}</small>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
