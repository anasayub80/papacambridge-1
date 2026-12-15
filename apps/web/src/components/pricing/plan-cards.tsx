"use client";

import { priceLabel } from "@/data/pricing";
import type { BenefitGroup, PlanFeature, PlanIcon, PlanQuote, StudentPlanTier } from "@/data/student-plans";
import { inheritedGroups, inheritedHeading, isPaidPlan, PLAN_ICON_TONE, PLAN_NOTES } from "@/data/student-plans";
import {
  ArrowDown,
  AudioLines,
  BadgeCheck,
  BookOpen,
  BotMessageSquare,
  Calculator,
  CalendarDays,
  ChartColumn,
  CheckCheck,
  CircleCheck,
  CirclePlay,
  ClipboardList,
  Coins,
  Compass,
  Copy,
  Eye,
  FileCheck,
  FileClock,
  FileText,
  Files,
  Gauge,
  Layers,
  ListChecks,
  ListTree,
  MessageSquare,
  Mic,
  MonitorPlay,
  PenLine,
  PhoneCall,
  Sparkles,
  TrendingUp,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useId, useState } from "react";

/*
 * The Student Plan cards (pricing redesign brief, 14 Dec 2026), drawn after the Gemini pricing cards:
 * the plan's name (the name only, owner 14 Dec 2026), description, price, a pill button, an
 * "Everything in … and:" heading with a badge icon, the benefits with small bare icons, and "See more
 * benefits" under a divider. Every card spans the same subgrid rows, so prices, buttons and the bottom
 * links line up. Text and figures come from `data/student-plans.ts`; colours and gradients from the
 * theme's `--plan-*` tokens. The add-ons are chosen in the plans page's second step, not as cards.
 */

const ICONS: Record<PlanIcon, LucideIcon> = {
  "list-checks": ListChecks,
  "check-check": CheckCheck,
  copy: Copy,
  eye: Eye,
  compass: Compass,
  gauge: Gauge,
  calculator: Calculator,
  "file-text": FileText,
  "book-open": BookOpen,
  zap: Zap,
  "list-tree": ListTree,
  "pen-line": PenLine,
  "circle-play": CirclePlay,
  "clipboard-list": ClipboardList,
  "file-check": FileCheck,
  coins: Coins,
  "file-clock": FileClock,
  "trending-up": TrendingUp,
  "message-square": MessageSquare,
  "chart-column": ChartColumn,
  "phone-call": PhoneCall,
  mic: Mic,
  "audio-lines": AudioLines,
  "calendar-days": CalendarDays,
  layers: Layers,
  "monitor-play": MonitorPlay,
  "bot-message-square": BotMessageSquare,
  sparkles: Sparkles,
  files: Files,
};

/**
 * A benefit's small bare icon, coloured by its kind (`PLAN_ICON_TONE`, owner brief 15 Dec 2026): one
 * outline set, one stroke and size, no tile behind it; decorative, as the text beside it names it.
 */
export function BenefitIcon({ icon, size = 18 }: { icon: PlanIcon; size?: number }) {
  const Icon = ICONS[icon];
  return <Icon width={size} height={size} strokeWidth={1.8} className={`spc-ic spc-ic--${PLAN_ICON_TONE[icon]}`} aria-hidden="true" />;
}

/** Benefits shown before "See more benefits"; the rest are revealed in place. */
export const VISIBLE_BENEFITS = 6;

/** A benefit's footnote mark, linking to its note under the plans (`PlanNotes`). */
export function Note({ n }: { n?: number }) {
  if (!n) return null;
  return (
    <sup className="spc-sup">
      <a href={`#plan-note-${n}`} aria-label={`Note ${n}`}>
        {n}
      </a>
    </sup>
  );
}

function Row({ feature, extra, open }: { feature: PlanFeature; extra?: boolean; open?: boolean }) {
  return (
    <li hidden={extra && !open} data-extra={extra ? "" : undefined}>
      <BenefitIcon icon={feature.icon} size={20} />
      <span>
        <b>
          {feature.name}
          <Note n={feature.note} />
        </b>
        <span>{feature.detail}</span>
      </span>
    </li>
  );
}

/**
 * The lower plans' benefits, summed up in groups (Ultra; owner brief, 15 Dec 2026): one line per group
 * with how many benefits it holds, opened by "See more benefits" into the full rows.
 */
function Inherited({ heading, groups, open, id }: { heading: string; groups: readonly BenefitGroup[]; open: boolean; id: string }) {
  return (
    <div className="spc-card__inherited" id={id}>
      <p className="spc-card__sublead">{heading}</p>
      <ul className="spc-card__groups">
        {groups.map((group) => {
          return (
            <li key={group.title}>
              <BenefitIcon icon={group.icon} size={20} />
              <span>
                <b>
                  {group.title}
                  <span className="spc-card__count">
                    {group.features.length}
                    <span className="sr-only"> {group.features.length === 1 ? "benefit" : "benefits"}</span>
                  </span>
                </b>
                {open ? (
                  <ul className="spc-card__list spc-card__list--nested">
                    {group.features.map((feature) => (
                      <Row key={feature.name} feature={feature} />
                    ))}
                  </ul>
                ) : null}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Benefits({ tier }: { tier: StudentPlanTier }) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const inheritedId = useId();
  const groups = tier.summarizesInherited ? inheritedGroups(tier) : [];
  const more = tier.features.length > VISIBLE_BENEFITS || groups.length > 0;
  return (
    <div className="spc-card__benefits">
      <p className="spc-card__lead">
        <BadgeCheck width={20} height={20} strokeWidth={1.8} aria-hidden="true" />
        {tier.listHeading}
      </p>
      <ul className="spc-card__list" id={listId}>
        {tier.features.map((feature, index) => (
          <Row key={feature.name} feature={feature} extra={index >= VISIBLE_BENEFITS} open={open} />
        ))}
      </ul>
      {groups.length > 0 ? <Inherited heading={inheritedHeading(tier)} groups={groups} open={open} id={inheritedId} /> : null}
      {more ? (
        <button
          type="button"
          className="spc-card__more"
          aria-expanded={open}
          aria-controls={groups.length > 0 ? `${listId} ${inheritedId}` : listId}
          aria-label={`${open ? "See fewer benefits" : "See more benefits"}: ${tier.name}`}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? "See fewer benefits" : "See more benefits"}
          <ArrowDown width={16} height={16} strokeWidth={2} aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

export function PlanCard({ tier, quote, chosen, onChoose }: { tier: StudentPlanTier; quote: PlanQuote; chosen: boolean; onChoose: () => void }) {
  const nameId = useId();
  const paid = isPaidPlan(tier);
  return (
    <article className="spc-card" data-plan={tier.id} data-free={paid ? undefined : ""} data-chosen={chosen ? "" : undefined} aria-labelledby={nameId}>
      <p className="spc-card__eyebrow">{tier.eyebrow}</p>
      <div className="spc-card__head">
        <h3 id={nameId} className="spc-card__title">
          {tier.name}
        </h3>
        {tier.tag ? <p className="spc-card__tag">{tier.tag}</p> : null}
      </div>
      <p className="spc-card__desc">{tier.summary}</p>
      <div className="spc-card__pricebox">
        <p className="spc-card__price">
          <span className="spc-card__amount">{priceLabel(tier.price)}</span>
          <span className="spc-card__unit">{tier.priceUnit}</span>
        </p>
        <p className="spc-card__note">
          {tier.aiLine}
          <Note n={1} />
        </p>
      </div>
      <div className="spc-card__cta">
        <button
          type="button"
          className={`spc-btn${paid ? "" : " spc-btn--outline"}`}
          aria-pressed={chosen}
          aria-label={`${chosen ? "Chosen" : tier.cta}: ${tier.name}`}
          onClick={onChoose}
        >
          {chosen ? (
            <>
              <CircleCheck width={18} height={18} strokeWidth={2} aria-hidden="true" />
              Chosen
            </>
          ) : (
            tier.cta
          )}
        </button>
        {chosen && quote.lines.length > 1 ? (
          <p className="spc-card__total" aria-live="polite">
            {quote.total ? `${priceLabel(quote.total)} with your add-ons` : "Add-ons chosen"}
          </p>
        ) : null}
      </div>
      <Benefits tier={tier} />
    </article>
  );
}

/** The numbered notes the benefits refer to (AI usage, Predicted Papers, access period, PapaCambridge AI). */
export function PlanNotes() {
  return (
    <ol className="spc-notes" aria-label="Notes">
      {PLAN_NOTES.map((note) => (
        <li key={note.n} id={`plan-note-${note.n}`}>
          <sup>{note.n}</sup> <b>{note.label}:</b> {note.text}
        </li>
      ))}
    </ol>
  );
}
