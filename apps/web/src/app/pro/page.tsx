import { Breadcrumbs, PrototypeNote } from "@/components/discovery/page-intro";
import { BenefitExplorer } from "@/components/pro/benefit-explorer";
import { ComparisonLegend, FeatureComparison } from "@/components/pro/feature-comparison";
import { ProFaq } from "@/components/pro/pro-faq";
import { ProPlans } from "@/components/pro/pro-plans";
import { ReturnToStudy } from "@/components/pro/return-to-study";
import { PRO_FAQ } from "@/data/pro";
import { routes } from "@/lib/routes";
import { ArrowRight, CalendarCheck, Check, CircleHelp, CreditCard, RefreshCw } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import "./pro.css";

export const metadata: Metadata = {
  title: "PapaCambridge Pro",
  description: "Pro is a one-time pass for your exam session, with a visible last day of access and no automatic renewal.",
};

/** The confirmed rules only (docs/PRODUCT.md §2): an exam-session pass, one payment, a set last day, no renewal. */
const STEPS = [
  {
    Icon: CalendarCheck,
    title: "Choose your exam session",
    text: "Each session has its own last day of access. The sessions and dates shown here are samples.",
  },
  { Icon: CreditCard, title: "Pay once", text: "One payment for the session. No subscription and no recurring charge." },
  {
    Icon: Check,
    title: "Study until the session's date",
    text: "Access lasts until that date, the last day included, whenever you buy. The days left stay in view.",
  },
  {
    Icon: RefreshCw,
    title: "Choose another session only if you want",
    text: "When the pass ends you're back on Free. Nothing renews, and nothing you have is removed.",
  },
] as const;

const CONFIRMED = [
  "A one-time payment for an exam-session pass",
  "Access until the session's set date, whenever you buy it",
  "Your last day of access is always visible",
  "Nothing renews, extends or charges you automatically",
  "When it ends you're back on Free: your history, subjects, free resources and purchases stay",
  "Pro includes solving videos, notes and crash courses, AI study tools and topical past-paper questions",
] as const;

const OPEN = [
  "Which sessions are sold, their dates, prices and currency (the sessions here are samples)",
  "Which boards and qualifications each session covers",
  "Which written notes and crash courses Pro includes, and whether it includes any separately sold course",
  "When access starts, and the time zone of the last day",
  "Buying while a pass still runs: overlaps, upgrades, stacking and early repurchase",
  "Refund rules",
  "What the AI study tools do, their limits, and how they keep students safe",
] as const;

export default function ProPage() {
  return (
    <div className="pro">
      <section className="pro-hero" aria-labelledby="pro-heading">
        <div className="wrap">
          <div className="pro-hero__top">
            <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "PapaCambridge Pro" }]} />
            <ReturnToStudy />
          </div>
          <p className="eyebrow pro-hero__eyebrow">PapaCambridge Pro</p>
          <h1 id="pro-heading" className="pro-hero__title">
            Pro for your exam session. <span className="pro-accent">Never a subscription.</span>
          </h1>
          <p className="pro-hero__sub">
            Pay once, study until your session&rsquo;s date, and choose another session only if you want to.
          </p>

          <section id="plans" className="pro-hero__plans" aria-labelledby="plans-heading">
            <h2 id="plans-heading" className="sr-only">
              Choose your exam session
            </h2>
            <ProPlans />
          </section>
        </div>
      </section>

      <div className="wrap">
        <section className="pro-sec" aria-labelledby="benefits-heading">
          <h2 id="benefits-heading" className="pro-sec__title">
            What Pro includes
          </h2>
          <p className="pro-sec__sub">
            Four benefits, each beside what stays free, on sample screens. They are planned for later phases and not
            available yet.
          </p>
          <BenefitExplorer />
        </section>

        <section className="pro-sec" id="compare" aria-labelledby="compare-heading">
          <h2 id="compare-heading" className="pro-sec__title">
            Free and Pro, side by side
          </h2>
          <p className="pro-sec__sub">
            Decided rules, proposals and open questions are marked as such. Nothing in this prototype is locked, and no
            access is checked.
          </p>
          <ComparisonLegend />
          <FeatureComparison />
        </section>

        <section className="pro-sec" aria-labelledby="how-heading">
          <h2 id="how-heading" className="pro-sec__title">
            How Pro access works
          </h2>
          <ol className="points points--4 pro-steps">
            {STEPS.map(({ Icon, title, text }, index) => (
              <li key={title} className="points__card">
                <span className="pro-steps__n pc-tabular" aria-hidden="true">
                  {index + 1}
                </span>
                <Icon className="points__ic" width={26} height={26} strokeWidth={1.8} aria-hidden="true" />
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>

          <div className="pro-terms">
            <div className="pro-terms__col">
              <h3>Confirmed</h3>
              <ul>
                {CONFIRMED.map((line) => (
                  <li key={line}>
                    <Check width={20} height={20} strokeWidth={2.4} aria-hidden="true" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="pro-terms__col">
              <h3>Not decided yet</h3>
              <ul>
                {OPEN.map((line) => (
                  <li key={line}>
                    <CircleHelp width={20} height={20} strokeWidth={1.8} aria-hidden="true" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          {process.env.PC_FIXTURES === "1" ? (
            <p className="pro-terms__more">
              <Link className="link-arrow" href={routes.proAccess()}>
                See how active, ending and expired passes look
                <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
              </Link>
            </p>
          ) : null}
        </section>

        <section className="pro-sec" aria-labelledby="faq-heading">
          <h2 id="faq-heading" className="pro-sec__title">
            Questions about Pro
          </h2>
          <ProFaq items={PRO_FAQ} />
        </section>
      </div>

      <section className="pro-close" aria-labelledby="close-heading">
        <div className="wrap pro-close__in">
          <h2 id="close-heading">Choose your exam session when you&rsquo;re ready.</h2>
          <p>Reviewing a session shows a summary only. Nothing is charged in this prototype.</p>
          <div className="ph__ctas ph__ctas--center">
            <a className="btn btn--primary" href="#plans">
              Choose your exam session
            </a>
            <Link className="btn btn--outline" href={routes.boards()}>
              Browse exam boards
            </Link>
          </div>
        </div>
      </section>

      <div className="wrap pro-foot">
        <PrototypeNote>
          Prototype: only the confirmed Pro rules are stated as facts. Sessions and dates are samples, prices are not set,
          and the four benefits are planned, not available. Access states are demonstrations, not real access.
        </PrototypeNote>
      </div>
    </div>
  );
}
