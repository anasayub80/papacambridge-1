"use client";

import { ProductCard } from "@/components/my-library/cards";
import { SAMPLE_YEARS } from "@/data/past-papers";
import { getProduct, getProductType, productConfiguration } from "@/data/products";
import { INTERACTIVE_PAPERS, type InteractivePaperEntry } from "@/data/papers/interactive/catalog";
import { SAMPLE_TODAY } from "@/data/pro-sessions";
import { planBenefits, STUDENT_PLAN_TIERS } from "@/data/student-plans";
import type { OwnedProduct } from "@/data/library-fixtures";
import { aiMarkingOffered, aiMarkingPapers, variationCoverage } from "@/lib/access/ai-marking-access";
import { variationById } from "@/lib/commerce/selection";
import { isSolvedType, SOLVED_TYPE_TITLES } from "@/lib/commerce/solved-type";
import { previewProductView } from "@/lib/library/sources";
import { isPlanOrder, useDemoOrder } from "@/lib/demo-state";
import { planTermsText, subjectPlanNames, type DemoPlanLine, type DemoPlanSnapshot } from "@/lib/plan-checkout";
import { routes } from "@/lib/routes";
import { useHydrated } from "@/lib/tab-store";
import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";

/*
 * The purchase confirmation's access preview (owner brief "Complete End-to-End Purchase Experience",
 * 16 Dec 2026): how a Student Plan order would appear once paid, drawn with My Library's own cards, the
 * plan's benefits and where AI marking would open. Fixture environment only (a plan demo exists nowhere
 * else) and a preview only: it reads the demo order in this tab and writes nothing, so nothing becomes
 * owned, no entitlement is made and My Library, the orders and AI marking stay exactly as they were.
 */

const LATEST_SERIES = Math.max(...SAMPLE_YEARS);

/** A product line of the order as My Library would hold it: never stored, never owned. */
export function previewProducts(plan: DemoPlanSnapshot): OwnedProduct[] {
  return plan.lines.flatMap((line) => {
    const item = previewProduct(line);
    return item ? [item] : [];
  });
}

function previewProduct(line: DemoPlanLine): OwnedProduct | null {
  if (line.kind !== "product" && line.kind !== "variant" && line.kind !== "included-variant" && line.kind !== "included-product") return null;
  // A quote line's id is its kind's prefix and the shop line id ("product-{slug}~{variation}").
  const [slug = "", variationId] = line.id.replace(/^(included|includes|added|product)-/, "").split("~");
  const product = getProduct(slug);
  if (!product) return null;
  const config = productConfiguration(slug);
  const variation = config ? (variationId ? variationById(config, variationId) : config.variations[0]) : undefined;
  const type = config && variation ? config.groups.find((group) => group.attribute === "type") : undefined;
  const chosen = type && variation ? variation.options[type.id] : undefined;
  const solvedType = product.type === "solved-papers" && isSolvedType(chosen) ? chosen : undefined;
  const coverage = config && variation ? variationCoverage(config, variation, LATEST_SERIES) : null;
  return {
    id: line.id,
    productSlug: slug,
    type: product.type,
    title: line.label,
    subjectKey: `${product.board}/${product.qualification.slug}/${product.subject.slug}`,
    category: solvedType ? SOLVED_TYPE_TITLES[solvedType] : getProductType(product.type).title,
    ...(solvedType ? { solvedType } : {}),
    variations: [],
    session: line.detail ?? "",
    ...(coverage ? { paperCoverage: coverage } : {}),
    status: "available",
    terms: line.included ? "Included with your plan" : "Sample terms",
    download: false,
    purchasedOn: SAMPLE_TODAY,
    open: { label: "View product", href: routes.product(slug) },
  };
}

/** The Answer Online papers these products would include AI marking for, once each. */
function markedPapers(items: readonly OwnedProduct[]): InteractivePaperEntry[] {
  const found = new Map<string, InteractivePaperEntry>();
  for (const item of items) {
    if (!item.type) continue;
    for (const paper of aiMarkingPapers({ type: item.type, subjectKey: item.subjectKey, coverage: item.paperCoverage ?? null })) found.set(paper.id, paper);
  }
  return [...found.values()];
}

function answerHref(paper: InteractivePaperEntry): string {
  const [board, qualification = "", subject = ""] = paper.subjectKey.split("/");
  return routes.paperAnswer(board as Parameters<typeof routes.paperAnswer>[0], qualification, subject, paper.item);
}

/** On the confirmation page, under the demo confirmation: the preview of this tab's demo plan order, if there is one. */
export function PlanConfirmationPreview() {
  const order = useDemoOrder();
  const hydrated = useHydrated();
  if (!hydrated || !order || !isPlanOrder(order)) return null;
  return <PlanAccessPreview plan={order.plan} />;
}

export function PlanAccessPreview({ plan }: { plan: DemoPlanSnapshot }) {
  // Each plan in the order (subjects may be on different plans, owner brief 17 Dec 2026), in plan order, with its benefits.
  const ids = new Set(plan.subjectPlans ?? [plan.planId]);
  const tiers = STUDENT_PLAN_TIERS.filter((entry) => ids.has(entry.id));
  const items = previewProducts(plan);
  const benefitsOf = (tier: (typeof tiers)[number]) => (({ own, also }) => [...own, ...also])(planBenefits(tier));
  const subjectPlans = subjectPlanNames(plan);
  const marked = aiMarkingOffered() ? markedPapers(items) : [];
  const sampleAnswer = INTERACTIVE_PAPERS[0];

  return (
    <section className="ocf-prev" aria-labelledby="ocf-prev-h">
      <div className="ocf-prev__head">
        <p className="ocf__tags">
          <span className="tag tag--amber">Preview · nothing is owned</span>
        </p>
        <h2 className="pg-h2" id="ocf-prev-h">
          How your purchase would appear
        </h2>
        <p className="ocf-prev__lede">
          Once a real payment is confirmed, {plan.planName} and these products would open in My Library straight away. This demo
          grants nothing: the cards below only show what you would see.
        </p>
        <dl className="ocf-prev__facts">
          <div>
            <dt>Plan</dt>
            <dd>
              {plan.planName} · {plan.boardCode} {plan.levelName}
              {plan.subjects
                ? ` · ${plan.subjects.map((name, index) => (subjectPlans?.[index] ? `${name} (${subjectPlans[index]})` : name)).join(", ")}`
                : plan.subjectName
                  ? ` · ${plan.subjectName}`
                  : null}
            </dd>
          </div>
          <div>
            <dt>Access</dt>
            <dd>{planTermsText(plan)}</dd>
          </div>
        </dl>
        <div className="ph__ctas ocf-prev__ctas">
          <Link className="btn btn--primary" href={routes.learn()}>
            Continue to learning
          </Link>
          <Link className="btn btn--outline" href={`${routes.learnOrders()}#ord-demo`}>
            View order
          </Link>
          <Link className="btn btn--outline" href={routes.learnLibrary()}>
            My Library
          </Link>
        </div>
      </div>

      {items.length ? (
        <div className="ocf-prev__block">
          <h3 className="ocf-prev__h">Products in this order</h3>
          <ul className="mlib-grid" aria-label="Products in this order (preview)">
            {items.map((item) => (
              <ProductCard key={item.id} view={previewProductView(item)} />
            ))}
          </ul>
        </div>
      ) : null}

      {tiers.map((tier) => {
        const benefits = benefitsOf(tier);
        return benefits.length ? (
          <div key={tier.id} className="ocf-prev__block">
            <h3 className="ocf-prev__h">What {tier.name} gives you</h3>
            <ul className="ocf-prev__benefits" aria-label={`${tier.name} benefits (preview)`}>
              {benefits.map((feature) => (
                <li key={feature.name}>
                  <Check width={16} height={16} strokeWidth={2.4} aria-hidden="true" />
                  {feature.name}
                </li>
              ))}
            </ul>
          </div>
        ) : null;
      })}

      {aiMarkingOffered() ? (
        <div className="ocf-prev__block">
          <h3 className="ocf-prev__h">AI marking in Answer Online</h3>
          {marked.length ? (
            <>
              <p className="ocf-prev__note">This order would include AI marking on these papers, as soon as payment is confirmed:</p>
              <ul className="ocf-prev__papers">
                {marked.map((paper) => (
                  <li key={paper.id}>
                    <Link className="link-arrow" href={answerHref(paper)}>
                      {paper.label}
                      <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="ocf-prev__note">
              No product in this order covers an Answer Online paper, so it would add no AI marking there. AI marking comes with
              products that hold whole past papers, for the papers they cover.
            </p>
          )}
          <p className="ocf-prev__note">
            Mark My Answers is listed in every plan. Whether a plan on its own opens AI marking is not decided yet, so this preview
            shows only what the products in the order would open.
          </p>
          {sampleAnswer ? (
            <Link className="link-arrow" href={answerHref(sampleAnswer)}>
              Try AI marking on a sample paper the demo account owns
              <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
            </Link>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
