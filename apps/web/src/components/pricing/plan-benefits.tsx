"use client";

import { PRICING_BENEFITS, type PricingBenefitTile } from "@/data/pricing";
import {
  BookOpenCheck,
  BookOpenText,
  CalendarCheck,
  Check,
  ChevronRight,
  CirclePlay,
  ClipboardList,
  FileStack,
  Layers,
  ReceiptText,
  type LucideIcon,
} from "lucide-react";
import { useId, useState } from "react";
import { SegTabs } from "./seg-tabs";

/*
 * What every plan includes and what Pro and Premium add, adapted from the reference pricing page's
 * benefit tabs: a large headline, segmented tabs, then three benefits with an icon, title, text, a
 * "Learn more" link and a tinted tile. Text and tile figures come from `PRICING_BENEFITS`.
 */

const ICONS: Readonly<Record<string, LucideIcon>> = {
  subjects: BookOpenCheck,
  access: CalendarCheck,
  payment: ReceiptText,
  "topical-papers": FileStack,
  "topical-videos": CirclePlay,
  "everything-basic": Layers,
  "yearly-papers": BookOpenText,
  "mock-papers": ClipboardList,
  "everything-pro": Layers,
};

function Tile({ tile, icon: Icon }: { tile: PricingBenefitTile; icon: LucideIcon }) {
  if (tile.kind === "figure") {
    return (
      <span className="prc-tile__big">
        {tile.value}
        <small>{tile.caption}</small>
      </span>
    );
  }
  if (tile.kind === "icon") {
    return (
      <span className="prc-tile__big prc-tile__big--icon">
        <Icon width={56} height={56} strokeWidth={1.5} />
        <small>{tile.caption}</small>
      </span>
    );
  }
  return (
    <span className="prc-tile__rows">
      {tile.rows.map((row) => (
        <i key={row.label}>
          {row.label}
          {row.value ? <small>{row.value}</small> : <Check width={16} height={16} strokeWidth={2.4} />}
        </i>
      ))}
    </span>
  );
}

export function PlanBenefits() {
  const [index, setIndex] = useState(0);
  const uid = useId();
  const current = PRICING_BENEFITS[index]!;
  return (
    <section className="prc-also reveal" aria-labelledby={`${uid}-h`}>
      <h2 id={`${uid}-h`} className="prc-sec__title">
        Every plan includes <span className="prc-accent">all 7 subjects</span>, and more as you go up
      </h2>
      <SegTabs tabs={PRICING_BENEFITS} index={index} onChange={setIndex} label="Plan benefits" idBase={uid} />
      <div
        id={`${uid}-panel`}
        role="tabpanel"
        aria-labelledby={`${uid}-tab-${current.id}`}
        className="prc-perks"
        key={current.id}
      >
        {current.benefits.map((benefit) => {
          const Icon = ICONS[benefit.id] ?? Layers;
          return (
            <div className="prc-perk" key={benefit.id}>
              <Icon className="prc-perk__ic" width={36} height={36} strokeWidth={1.6} aria-hidden="true" />
              <h3>{benefit.title}</h3>
              <p>{benefit.body}</p>
              <a className="prc-link" href={benefit.href}>
                Learn more <span className="sr-only">about {benefit.title}</span>
                <ChevronRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
              </a>
              <div className="prc-tile" aria-hidden="true">
                <Tile tile={benefit.tile} icon={Icon} />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
