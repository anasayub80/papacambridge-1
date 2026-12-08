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
  description: "Pro is a one-time payment for a fixed period, with a visible end date and no automatic renewal.",
};

/** The confirmed rules only (docs/PRODUCT.md §2): one-time payment, fixed period, visible end, no renewal. */
const STEPS = [
  { Icon: CalendarCheck, title: "Choose a duration", text: "Pro is sold for a fixed length of time. The durations shown here are samples." },
  { Icon: CreditCard, title: "Pay once", text: "One payment for the whole period. No subscription and no recurring charge." },
  { Icon: Check, title: "See your end date", text: "Your end date and the time left stay in view, so the end never takes you by surprise." },
  { Icon: RefreshCw, title: "Extend only if you choose", text: "When the period ends, Pro stops. Extend or buy again yourself, if and when you want to." },
] as const;

const CONFIRMED = [
  "One-time payment for a fixed period",
  "Your end date is always visible",
  "Nothing renews or charges you automatically",
  "Extend or buy again only when you choose",
] as const;

const OPEN = [
  "Durations, prices and currency (the durations here are samples)",
  "What Pro includes and which boards it covers",
  "Whether courses and study packs are part of Pro",
  "When access starts, and how an extension adds time",
  "Refund rules",
  "What the study assistant does, who answers, and how it keeps students safe",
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
            Pro for a fixed period. <span className="pro-accent">Never a subscription.</span>
          </h1>
          <p className="pro-hero__sub">
            Pay once, see your end date the whole time, and extend only if you choose.
          </p>

          <section id="plans" className="pro-hero__plans" aria-labelledby="plans-heading">
            <h2 id="plans-heading" className="sr-only">
              Choose an access duration
            </h2>
            <ProPlans />
          </section>
        </div>
      </section>

      <div className="wrap">
        <section className="pro-sec" aria-labelledby="benefits-heading">
          <h2 id="benefits-heading" className="pro-sec__title">
            What Pro could include
          </h2>
          <p className="pro-sec__sub">
            Proposals for review, shown on sample screens. Which features Pro includes is not decided.
          </p>
          <BenefitExplorer />
        </section>

        <section className="pro-sec" id="compare" aria-labelledby="compare-heading">
          <h2 id="compare-heading" className="pro-sec__title">
            Free and Pro, side by side
          </h2>
          <p className="pro-sec__sub">
            Every Pro rule below is a proposal. Nothing in this prototype is locked, and no access is checked.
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
          <p className="pro-terms__more">
            <Link className="link-arrow" href={routes.proAccess()}>
              See how access, expiry and extending look
              <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
            </Link>
          </p>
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
          <h2 id="close-heading">Choose a duration when you&rsquo;re ready.</h2>
          <p>Reviewing a duration shows a summary only. Nothing is charged in this prototype.</p>
          <div className="ph__ctas ph__ctas--center">
            <a className="btn btn--primary" href="#plans">
              Choose a duration
            </a>
            <Link className="btn btn--outline" href={routes.boards()}>
              Browse exam boards
            </Link>
          </div>
        </div>
      </section>

      <div className="wrap pro-foot">
        <PrototypeNote>
          Prototype: only the confirmed Pro rules are stated as facts. Durations are samples, prices are not set, and
          every Pro inclusion is a proposal. Access states are demonstrations, not real access.
        </PrototypeNote>
      </div>
    </div>
  );
}
