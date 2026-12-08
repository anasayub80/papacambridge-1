import { Breadcrumbs, PageContainer, PrototypeNote } from "@/components/discovery/page-intro";
import { PRO_BENEFITS, ProVisual } from "@/components/home/pro-visual";
import { CalendarCheck, Check, ChevronDown, CircleSlash, CreditCard, RefreshCw } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "PapaCambridge Pro",
  description: "Pro is a one-time pass for a fixed period, with a visible end date and no automatic renewal.",
};

/** The confirmed rules only (docs/PRODUCT.md §2): one-time payment, fixed period, visible end, no renewal. */
const STEPS = [
  {
    Icon: CalendarCheck,
    title: "Choose a period",
    text: "Pro is sold for a fixed length of time. The lengths on offer are not decided yet.",
  },
  {
    Icon: CreditCard,
    title: "Pay once",
    text: "One payment for the whole period. No subscription and no recurring charge.",
  },
  {
    Icon: Check,
    title: "See your end date",
    text: "The date your access ends stays in view, so it never takes you by surprise.",
  },
  {
    Icon: RefreshCw,
    title: "Extend only if you choose",
    text: "When the period ends, Pro stops. Extend or buy again yourself, if and when you want to.",
  },
] as const;

/** Only answers PRODUCT.md settles; the open ones say they are open. */
const QUESTIONS = [
  {
    q: "Does Pro renew automatically?",
    a: "No. Pro is a one-time payment for a fixed period. Nothing renews or charges you again by itself.",
  },
  {
    q: "How do I know when my access ends?",
    a: "Your end date is shown while you have Pro, so you can decide in good time whether to extend.",
  },
  {
    q: "Can I extend Pro?",
    a: "Yes, by extending or buying again yourself. It never happens without you.",
  },
  {
    q: "How much does Pro cost, and for how long?",
    a: "Not decided yet. Lengths, prices and currency will be shown here once they are set.",
  },
  {
    q: "What does Pro include?",
    a: "Not decided yet. Which study tools, boards and courses Pro covers is still being worked out.",
  },
  {
    q: "Can I get a refund?",
    a: "The refund and extension rules are not decided yet.",
  },
] as const;

export default function ProPage() {
  return (
    <>
      <section className="ph pro-hero" aria-labelledby="pro-heading">
        <div className="wrap">
          <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "PapaCambridge Pro" }]} />
          <div className="split pro-hero__grid">
            <div className="split__copy">
              <p className="eyebrow">PapaCambridge Pro</p>
              <h1 id="pro-heading">Pro for a fixed period. No automatic renewal.</h1>
              <p className="ph__lede">
                A one-time pass, not a subscription: it ends on the date shown and never renews by itself.
              </p>
              <ul className="checks">
                {PRO_BENEFITS.map((point) => (
                  <li key={point}>
                    <Check width={20} height={20} strokeWidth={2.4} aria-hidden="true" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
              <div className="ph__ctas">
                <button type="button" className="btn btn--primary" disabled aria-describedby="pro-buy-why">
                  Get Pro
                </button>
              </div>
              <p id="pro-buy-why" className="sample-note pro-hero__why">
                Buying Pro isn&rsquo;t available in this prototype: lengths and prices are not set.
              </p>
            </div>
            <div className="split__media">
              <ProVisual />
            </div>
          </div>
        </div>
      </section>

      <PageContainer>
        <section className="pg__block" aria-labelledby="how-heading">
          <h2 id="how-heading" className="pg-h2">
            How a Pro pass works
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
        </section>

        <section className="pg__block" aria-labelledby="plans-heading">
          <h2 id="plans-heading" className="pg-h2">
            Lengths and prices
          </h2>
          <div className="state">
            <CircleSlash width={28} height={28} strokeWidth={1.7} aria-hidden="true" />
            <p className="state__title">Not decided yet</p>
            <p>
              Which periods Pro is sold for, what each costs and in which currency are still open. Nothing here is a
              price or an offer.
            </p>
          </div>
        </section>

        <section className="pg__block" aria-labelledby="faq-heading">
          <h2 id="faq-heading" className="pg-h2">
            Questions
          </h2>
          <ul className="olist">
            {QUESTIONS.map(({ q, a }) => (
              <li key={q}>
                <details className="olist__item">
                  <summary className="olist__sum">
                    <span className="olist__name">{q}</span>
                    <ChevronDown className="olist__chev" width={20} height={20} strokeWidth={2} aria-hidden="true" />
                  </summary>
                  <div className="olist__body olist__body--flush">
                    <p className="pro-faq__a">{a}</p>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </section>

        <PrototypeNote>
          Prototype: only the confirmed Pro rules are stated here. Price, lengths, inclusions, board coverage and
          refund rules are not decided. The access card is a sample.
        </PrototypeNote>
      </PageContainer>
    </>
  );
}
