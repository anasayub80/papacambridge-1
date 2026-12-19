import { SHOWCASE, SHOWCASE_DISCLOSURE } from "@/components/home/showcase-data";
import { ProFaq } from "@/components/pro/pro-faq";
import type { FeatureDemo } from "@/data/features/demo-types";
import { featurePageContent, type FeaturePageContent } from "@/data/features/page-content";
import { feature, featureAccess, featurePagePath, featureToolHref, type FeatureEntry, type FeatureId } from "@/data/features/registry";
import { listNames, STUDENT_PLAN, STUDENT_PLANS } from "@/data/pricing";
import { ArrowRight, Check, ChevronRight, Crown } from "lucide-react";
import Link from "next/link";
import { Fragment, Suspense } from "react";
import { BoardLink, FeatureBoardParam } from "./feature-board-links";
import { FeatureDemoSlot } from "./feature-demo-slot";
import { FeatureIcon } from "./feature-icon";

/*
 * One feature landing page (owner brief, 19 Dec 2026, Phase 4's ten sections), drawn from the page's
 * words (`FeaturePageContent`) and the registry (access, plans, related features, links). Open
 * layouts on the page background, typography and one large product demonstration; the only framed
 * surface is the demo itself, as a product window (UI_GUIDELINES §4 "Feature landing pages").
 * Server-rendered: only the board-aware links, the demo slot and the questions are client islands.
 */

const THEMES = ["light", "dark"] as const;

/** A feature's name in running headings: "Parent / Guardian Dashboard" breaks after the slash, never before it. */
const headingName = (name: string) => name.replace(/ \/ /g, "\u00a0/ ");

export function FeatureLanding({ content, demo }: { content: FeaturePageContent; demo: FeatureDemo | null }) {
  const entry = feature(content.id);
  const access = featureAccess(entry);
  const free = access.tier === "free";
  // A tool to open (on any board); a feature with nothing built offers the plans instead.
  const hasTool = featureToolHref(entry.id, null) !== null;
  const primary = hasTool ? (
    <BoardLink to={{ kind: "tool", id: entry.id }} className="btn btn--primary">
      Open {entry.name}
      <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
    </BoardLink>
  ) : (
    <BoardLink to={{ kind: "plans" }} className="btn btn--primary">
      Explore {STUDENT_PLANS}
      <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
    </BoardLink>
  );
  return (
    <article className="fl" aria-labelledby="fl-title">
      <Suspense fallback={null}>
        <FeatureBoardParam />
      </Suspense>

      {/* 1. Hero */}
      <header className="fl-hero">
        <div className="wrap">
          {/* Wraps between its parts on a narrow screen, the icon staying with the name. */}
          <p className="fl-hero__eyebrow">
            <span className="fl-hero__eyebrow-name">
              <FeatureIcon icon={entry.icon} size={20} />
              <span>{headingName(entry.name)}</span>
            </span>
            <span className="fl-hero__eyebrow-tier">
              <span aria-hidden="true">·</span>
              <span>{free ? "Free" : "Premium"}</span>
              {free ? null : <Crown className="premium-mark" width={14} height={14} strokeWidth={2} aria-hidden="true" />}
            </span>
            {content.soon ? <span className="tag">Coming soon</span> : null}
          </p>
          <h1 id="fl-title" className="fl-hero__title">
            {/* One line per phrase; the space keeps them two words apart for assistive technology. */}
            {content.hero.title.map((line, index) => (
              <Fragment key={line}>
                {index ? " " : null}
                <span>{line}</span>
              </Fragment>
            ))}
          </h1>
          <p className="fl-hero__lede">{content.hero.lede}</p>
          <div className="fl-hero__ctas">
            {primary}
            {content.demo ? (
              <a className="btn btn--outline" href="#demo">
                {content.demo.title}
              </a>
            ) : null}
          </div>
          <p className="fl-hero__access">
            {accessLine(entry)}
            {content.soon ? " · Not available yet" : null}
          </p>
        </div>
      </header>

      {/* 2. The demonstration: the live tool, or a labelled design preview of a feature not built yet */}
      {content.demo ? (
        <section className="fl-demo" id="demo" aria-labelledby="fl-demo-title">
          <div className="wrap">
            <div className="fl-demo__head">
              <h2 id="fl-demo-title" className="fl-h2">
                {content.demo.title}
              </h2>
              {content.demo.preview ? <span className="tag tag--amber">Design preview</span> : null}
              <p className="fl-lede">{content.demo.lede}</p>
            </div>
            <div className="fl-demo__frame">
              {demo ? (
                <FeatureDemoSlot demo={demo} />
              ) : (
                <p className="fl-demo__state">The sample for this demonstration isn’t available in this build.</p>
              )}
            </div>
            <p className="fl-demo__note">{content.demo.note}</p>
          </div>
        </section>
      ) : null}

      {/* 3. Key benefits */}
      <section className="fl-band" aria-labelledby="fl-benefits-title">
        <div className="wrap">
          <h2 id="fl-benefits-title" className="fl-h2 reveal">
            {content.benefits.title}
          </h2>
          <ul className="fl-benefits">
            {content.benefits.items.map((item, index) => (
              <li key={item.title} className={`reveal${index ? ` d${index}` : ""}`}>
                <FeatureIcon icon={item.icon} size={28} className="fl-benefits__ic" />
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 4. How it works */}
      <section className="fl-band fl-band--soft" aria-labelledby="fl-steps-title">
        <div className="wrap">
          <h2 id="fl-steps-title" className="fl-h2 reveal">
            {content.steps.title}
          </h2>
          <ol className="fl-steps">
            {content.steps.items.map((step, index) => (
              <li key={step.title} className="reveal">
                <span className="fl-steps__n" aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 5. Capabilities */}
      <section className="fl-band" aria-labelledby="fl-caps-title">
        <div className="wrap fl-caps">
          <div className="fl-caps__head reveal">
            <h2 id="fl-caps-title" className="fl-h2 fl-h2--left">
              {content.capabilities.title}
            </h2>
            <p className="fl-lede fl-lede--left">{content.capabilities.lede}</p>
          </div>
          <div className="fl-caps__groups">
            {content.capabilities.groups.map((group) => (
              <div key={group.title} className="fl-caps__group reveal">
                <h3>{group.title}</h3>
                <ul>
                  {group.items.map((item) => (
                    <li key={item}>
                      <Check width={18} height={18} strokeWidth={2.2} aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Recorded screens */}
      {content.screens ? <Screens content={content} screens={content.screens} /> : null}

      {/* 7. Access */}
      <section className="fl-band" aria-labelledby="fl-access-title">
        <div className="wrap fl-access reveal">
          <div>
            <p className="eyebrow">{free ? "Free" : "Premium"}</p>
            <h2 id="fl-access-title" className="fl-h2 fl-h2--left">
              {content.access.title}
            </h2>
            <p className="fl-lede fl-lede--left">{content.access.text}</p>
          </div>
          <dl className="fl-access__facts">
            <div>
              <dt>Access</dt>
              <dd>{free ? "Free for everyone" : `With a ${STUDENT_PLAN}`}</dd>
            </div>
            <div>
              <dt>{STUDENT_PLANS}</dt>
              <dd>{plansSentence(entry)}</dd>
            </div>
            {content.soon ? (
              <div>
                <dt>Availability</dt>
                <dd>Coming soon</dd>
              </div>
            ) : null}
            <div className="fl-access__more">
              <BoardLink to={{ kind: "plans" }} className="link-arrow">
                Explore {STUDENT_PLANS}
                <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
              </BoardLink>
            </div>
          </dl>
        </div>
      </section>

      {/* 8. Related features */}
      <section className="fl-band fl-band--soft" aria-labelledby="fl-related-title">
        <div className="wrap">
          <h2 id="fl-related-title" className="fl-h2 reveal">
            Related features
          </h2>
          <ul className="rows fl-related reveal">
            {entry.related.map((id) => (
              <li key={id}>
                <RelatedRow id={id} />
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 9. Questions */}
      <section className="fl-band" aria-labelledby="fl-faq-title">
        <div className="wrap">
          <h2 id="fl-faq-title" className="fl-h2 reveal">
            Questions about {headingName(entry.name)}
          </h2>
          <div className="reveal">
            <ProFaq items={content.faqs} />
          </div>
        </div>
      </section>

      {/* 10. Closing */}
      <section className="fl-band fl-close" aria-labelledby="fl-close-title">
        <div className="wrap reveal">
          <h2 id="fl-close-title" className="fl-close__title">
            {content.closing.title}
          </h2>
          <p className="fl-lede">{content.closing.text}</p>
          <div className="fl-hero__ctas">
            {primary}
            {hasTool ? (
              <BoardLink to={{ kind: "plans" }} className="btn btn--outline">
                Explore {STUDENT_PLANS}
              </BoardLink>
            ) : null}
          </div>
        </div>
      </section>
    </article>
  );
}

/** "Free for everyone · Also in every Student Plan", from the access rules and the plans. */
function accessLine(entry: FeatureEntry): string {
  const access = featureAccess(entry);
  if (access.tier === "free") return access.everyPlan ? `Free for everyone · Also in every ${STUDENT_PLAN}` : "Free for everyone";
  if (access.tier === "premium") return `Included in ${listNames(access.plans.map((plan) => plan.name))}`;
  return "Access not decided yet";
}

/** Which plans list it, from the plans' own benefit lists. */
function plansSentence(entry: FeatureEntry): string {
  const { plans, everyPlan } = featureAccess(entry);
  if (!plans.length) return "Not a plan benefit";
  const names = listNames(plans.map((plan) => plan.name));
  return everyPlan ? `In every plan: ${names}` : `In ${names}`;
}

/** A related feature: its landing page while live, else its tool on the chosen board, else "Coming soon". */
function RelatedRow({ id }: { id: FeatureId }) {
  const entry = feature(id);
  const premium = featureAccess(entry).tier === "premium";
  const soon = featurePageContent(id)?.soon === true;
  const body = (
    <>
      <FeatureIcon icon={entry.icon} size={24} className="row-link__ic" />
      <span className="row-link__txt">
        <span className="row-link__title">
          {entry.name}
          {premium ? (
            <span className="fl-related__tier">
              <Crown width={14} height={14} strokeWidth={2} aria-hidden="true" />
              Premium
            </span>
          ) : (
            <span className="fl-related__tier">Free</span>
          )}
          {soon ? <span className="fl-related__tier">Coming soon</span> : null}
        </span>
        <span className="row-link__sub">{entry.summary}</span>
      </span>
    </>
  );
  const page = featurePagePath(id);
  if (page)
    return (
      <Link className="row-link" href={page}>
        {body}
        <ChevronRight className="fl-related__go" width={20} height={20} strokeWidth={2} aria-hidden="true" />
      </Link>
    );
  if (entry.tool)
    return (
      <BoardLink to={{ kind: "tool", id }} className="row-link">
        {body}
        <ChevronRight className="fl-related__go" width={20} height={20} strokeWidth={2} aria-hidden="true" />
      </BoardLink>
    );
  return (
    <div className="row-link">
      {body}
      <span className="tag">Coming soon</span>
    </div>
  );
}

/** 6. The tool recorded on a phone (the homepage showcase's own captures, one per step, active theme only). */
function Screens({ content, screens }: { content: FeaturePageContent; screens: NonNullable<FeaturePageContent["screens"]> }) {
  const show = SHOWCASE.find((item) => item.id === screens.showcase);
  if (!show) return null;
  return (
    <section className="fl-band fl-band--soft fl-screens" aria-labelledby="fl-screens-title">
      <div className="wrap">
        <h2 id="fl-screens-title" className="fl-h2 reveal">
          {screens.title}
        </h2>
        <p className="fl-lede reveal">{screens.lede}</p>
        <ol className="fl-screens__row">
          {show.steps.map((step, index) => (
            <li key={step}>
              <figure>
                <div className="fl-screens__shot">
                  {THEMES.map((theme) => (
                    <picture key={theme} className={`art art--${theme}`}>
                      {/* Plain markup: images.unoptimized, so next/image would only add runtime JS. */}
                      <img
                        src={`/showcase/${show.id}/phone-${theme}-${index + 1}.webp`}
                        width={390}
                        height={844}
                        alt={`${feature(content.id).name} on a phone: ${step.toLowerCase()}`}
                        loading="lazy"
                        decoding="async"
                      />
                    </picture>
                  ))}
                </div>
                <figcaption>
                  <span className="fl-screens__n">{index + 1}</span>
                  {step}
                </figcaption>
              </figure>
            </li>
          ))}
        </ol>
        <p className="fl-screens__note">{SHOWCASE_DISCLOSURE}</p>
      </div>
    </section>
  );
}
