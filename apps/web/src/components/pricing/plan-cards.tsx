"use client";

import "@/app/pricing/plan-benefit-links.css";
import type { BoardSlug } from "@/data/boards";
import { COMPARE_HEADING_ID, COMPARE_ID } from "@/data/plan-comparison";
import { priceAmountLabel, priceLabel, type PricingPrice } from "@/data/pricing";
import { PACK_ICONS } from "@/components/products/pack-icons";
import type { ProductType } from "@/data/products";
import type { BenefitIconId, PlanFeature, PlanIcon, PlanQuote, StudentPlanTier } from "@/data/student-plans";
import { PLAN_EXAM_SERIES, PLAN_ICON_TONE, PLAN_NOTES, planBenefits, planMonthlyEquivalent, quoteHasSamplePrices } from "@/data/student-plans";
import {
  ArrowDown,
  AudioLines,
  BadgeCheck,
  BookOpen,
  BotMessageSquare,
  BrainCircuit,
  ShieldCheck,
  Calculator,
  CalendarDays,
  ChartColumn,
  CheckCheck,
  CircleCheck,
  CirclePlay,
  ClipboardList,
  Crown,
  Coins,
  Compass,
  Copy,
  Eye,
  FileCheck,
  FileClock,
  FileText,
  Files,
  Gauge,
  Highlighter,
  Keyboard,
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
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useId, useSyncExternalStore, type MouseEvent } from "react";
import { useBenefitLink } from "./benefit-links";

/*
 * The Student Plan cards (pricing redesign brief, 14 Dec 2026), drawn after the Gemini pricing cards:
 * the plan's name (the name only, owner 14 Dec 2026), description, price, a pill button, an
 * "Everything in … and:" heading with a badge icon, the first benefits with small bare icons, and "See
 * more benefits" under a divider, which goes to the comparison table below (owner, 15 Dec 2026). Every card spans the same subgrid rows, so prices, buttons and the bottom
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
  keyboard: Keyboard,
  highlighter: Highlighter,
  users: Users,
  "brain-circuit": BrainCircuit,
  "shield-check": ShieldCheck,
};

/**
 * The plans page's icon stroke (owner, 15 Dec 2026: "icons should be thick everywhere in this page").
 * `pricing.css` sets the same width on every Lucide icon in the page, so icons drawn elsewhere match.
 */
export const PLAN_ICON_STROKE = 2.25;

/**
 * A benefit's small bare icon, coloured by its kind (`PLAN_ICON_TONE`, owner brief 15 Dec 2026): one
 * outline set, one stroke and size, no tile behind it; decorative, as the text beside it names it. A
 * benefit that is a shop category takes that category's glyph (`PACK_ICONS`) and cover colour
 * (`.cover-mark--*` in app/covers.css), as the shop's own tiles and covers do (owner, 15 Dec 2026).
 */
const isCategory = (icon: BenefitIconId): icon is ProductType => Object.hasOwn(PACK_ICONS, icon);

export function BenefitIcon({ icon, size = 18 }: { icon: BenefitIconId; size?: number }) {
  if (isCategory(icon)) {
    const Category = PACK_ICONS[icon]!;
    return <Category width={size} height={size} strokeWidth={PLAN_ICON_STROKE} className={`spc-ic cover-mark--${icon}`} data-category={icon} aria-hidden="true" />;
  }
  const Icon = ICONS[icon];
  return <Icon width={size} height={size} strokeWidth={PLAN_ICON_STROKE} className={`spc-ic spc-ic--${PLAN_ICON_TONE[icon]}`} aria-hidden="true" />;
}

/**
 * A smooth scroll to "Compare Student Plans" under the plans ("Compare all features" and each card's
 * "See more benefits"), unless motion is reduced, then focus on its heading.
 */
export function jumpToComparison(event: MouseEvent<HTMLAnchorElement>) {
  const target = document.getElementById(COMPARE_ID);
  if (!target) return;
  event.preventDefault();
  const reduce = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView?.({ block: "start", behavior: reduce ? "auto" : "smooth" });
  document.getElementById(COMPARE_HEADING_ID)?.focus({ preventScroll: true });
}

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

/**
 * A benefit's name: a link to its feature landing page once live (feature landing pages brief, 19 Dec
 * 2026, Phase 6), in the name's own colour with a quiet underline (`plan-benefit-links.css`); plain
 * text otherwise, and always where no plans page hands the links down (the guardian checkout).
 */
function BenefitName({ name }: { name: string }) {
  const page = useBenefitLink(name);
  if (!page) return <>{name}</>;
  return (
    <Link className="spc-card__link" href={page}>
      {name}
    </Link>
  );
}

function Row({ feature }: { feature: PlanFeature }) {
  return (
    <li>
      <BenefitIcon icon={feature.icon} size={20} />
      <span>
        <b>
          <BenefitName name={feature.name} />
          <Note n={feature.note} />
        </b>
        <span>{feature.detail}</span>
      </span>
    </li>
  );
}

/** A benefit of a plan below, by name only: its description is on that plan's card and in the table. */
function AlsoRow({ feature }: { feature: PlanFeature }) {
  return (
    <li>
      <BenefitIcon icon={feature.icon} size={20} />
      <b>
        <BenefitName name={feature.name} />
        <Note n={feature.note} />
      </b>
    </li>
  );
}

/**
 * The plan's complete benefits (owner, 15 Dec 2026: every card lists its whole package, no "Everything
 * in … and more"): what it adds, in full and first, then "Also included", every benefit of the plans
 * below by name, each once (`planBenefits`). Then "See more benefits", a link down to the comparison
 * table that compares every benefit of every plan.
 */
function Benefits({ tier }: { tier: StudentPlanTier }) {
  const alsoId = useId();
  const { own, also } = planBenefits(tier);
  return (
    <div className="spc-card__benefits">
      <p className="spc-card__lead">
        <BadgeCheck width={20} height={20} strokeWidth={PLAN_ICON_STROKE} aria-hidden="true" />
        {tier.listHeading}
      </p>
      <ul className="spc-card__list">
        {own.map((feature) => (
          <Row key={feature.name} feature={feature} />
        ))}
      </ul>
      {also.length ? (
        <>
          <p id={alsoId} className="spc-card__also-h">
            Also included
          </p>
          <ul className="spc-card__also" aria-labelledby={alsoId}>
            {also.map((feature) => (
              <AlsoRow key={feature.name} feature={feature} />
            ))}
          </ul>
        </>
      ) : null}
      <a className="spc-card__more" href={`#${COMPARE_ID}`} aria-label={`See more benefits: ${tier.name}`} onClick={jumpToComparison}>
        See more benefits
        <ArrowDown width={16} height={16} strokeWidth={PLAN_ICON_STROKE} aria-hidden="true" />
      </a>
    </div>
  );
}

/** The visitor's calendar month as one number (year × 12 + month index), so React compares it by value. */
const monthKey = () => {
  const now = new Date();
  return now.getFullYear() * 12 + now.getMonth();
};
/** The month is read again when the tab comes back into view, so a page left open into a new month catches up. */
const onTabShown = (changed: () => void) => {
  document.addEventListener("visibilitychange", changed);
  return () => document.removeEventListener("visibilitychange", changed);
};

/**
 * The first day of the visitor's own calendar month, from the browser's clock; null on the server and while the page
 * hydrates, so a statically built page never shows the build's month or mismatches the server's HTML. The plan cards
 * are drawn only in the browser (the board is known only there), so they show the figure from their first paint.
 */
function useCalendarMonth(): Date | null {
  const key = useSyncExternalStore(onTabShown, monthKey, () => null);
  return key === null ? null : new Date(Math.floor(key / 12), key % 12, 1);
}

/**
 * "Equivalent to $14.14/month" under the price (owner brief "Student Plans — Dynamic Monthly Price Breakdown", 19 Dec
 * 2026): the one-time price over the calendar months left to the board's exam series (`planMonthlyEquivalent`), for
 * display only. A soft pill, so it reads as a note on the price, never as a second price. Hidden in the series' last
 * month, after it, and for a board whose series has no end month. Screen readers hear "a month", not "slash month".
 */
function MonthlyEquivalent({ price, series }: { price: PricingPrice; series: string | null | undefined }) {
  const now = useCalendarMonth();
  const monthly = now ? planMonthlyEquivalent(price, series, now) : null;
  if (!monthly) return null;
  return (
    <p className="spc-card__monthly" data-months={monthly.months}>
      Equivalent to <b>{priceAmountLabel(monthly.amount)}</b>
      <span aria-hidden="true">/month</span>
      <span className="sr-only"> a month</span>
    </p>
  );
}

export function PlanCard({
  tier,
  quote,
  chosen,
  access = null,
  board = null,
  purchaseText,
  onChoose,
}: {
  tier: StudentPlanTier;
  quote: PlanQuote;
  chosen: boolean;
  /** For a purchase of several subjects, the chosen card's one line ("3 subjects · $387 in all"), in place of its own total. */
  purchaseText?: string;
  /** "Full access through your May June 2027 CAIE exams", for the board chosen (`planAccessLine`); null shows none. */
  access?: string | null;
  /** The board chosen: its exam series (`PLAN_EXAM_SERIES`) ends the months of the monthly equivalent; null shows none. */
  board?: BoardSlug | null;
  onChoose: () => void;
}) {
  const nameId = useId();
  return (
    <article className="spc-card" data-plan={tier.id} data-neutral={tier.neutral ? "" : undefined} data-chosen={chosen ? "" : undefined} aria-labelledby={nameId}>
      <div className="spc-card__head">
        {/* Level 2: step 1 has no heading of its own (owner, 15 Dec 2026), so the plans sit directly under the page's h1 (QA-47). */}
        <h2 id={nameId} className="spc-card__title">
          {tier.name}
        </h2>
        {tier.tag ? (
          <p className="spc-card__tag">
            {tier.tagIcon === "crown" ? <Crown width={14} height={14} strokeWidth={PLAN_ICON_STROKE} aria-hidden="true" /> : null}
            {tier.tag}
          </p>
        ) : null}
      </div>
      <p className="spc-card__desc">{tier.summary}</p>
      <div className="spc-card__pricebox">
        <p className="spc-card__price">
          <span className="spc-card__amount">{priceLabel(tier.price)}</span>
          <span className="spc-card__unit">{tier.priceUnit}</span>
        </p>
        <MonthlyEquivalent price={tier.price} series={board ? PLAN_EXAM_SERIES[board] : null} />
        {access ? <p className="spc-card__access">{access}</p> : null}
      </div>
      <div className="spc-card__cta">
        <button
          type="button"
          className={`spc-btn${tier.neutral ? " spc-btn--outline" : ""}`}
          aria-pressed={chosen}
          aria-label={`${chosen ? "Chosen" : tier.cta}: ${tier.name}`}
          onClick={onChoose}
        >
          {chosen ? (
            <>
              <CircleCheck width={18} height={18} strokeWidth={PLAN_ICON_STROKE} aria-hidden="true" />
              Chosen
            </>
          ) : (
            tier.cta
          )}
        </button>
        {chosen && purchaseText ? (
          <p className="spc-card__total" aria-live="polite">
            {purchaseText}
          </p>
        ) : chosen && quote.lines.length > 1 ? (
          <p className="spc-card__total" aria-live="polite">
            {quote.total
              ? quoteHasSamplePrices(quote)
                ? `Demo total ${priceAmountLabel(quote.total)} with sample add-on prices`
                : `${priceAmountLabel(quote.total)} with your add-ons`
              : "Add-ons chosen"}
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
          <span className="spc-notes__n">{note.n}.</span>
          <p>
            <b>{note.label}:</b> {note.text}
          </p>
        </li>
      ))}
    </ol>
  );
}
