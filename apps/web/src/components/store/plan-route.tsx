"use client";

import type { BoardSlug } from "@/data/boards";
import { STUDENT_PLAN_TIERS, planLevels } from "@/data/student-plans";
import { PRICING_PATH, priceLabel } from "@/data/pricing";
import Link from "next/link";
import { OPTIONS_ID, usePurchase } from "./purchase";

const ULTRA = STUDENT_PLAN_TIERS.find((tier) => tier.predicted === "includes-one")!;

/**
 * "Two ways to get it" (owner brief, 14 Dec 2026): a resource a Student Plan includes shows both
 * options, the plan (A) and buying it on its own (B), and never forces the plan. Only Predicted
 * Papers have a confirmed place in the plans (Ultra includes one variant; Go, Plus and Pro offer
 * them as an add-on), so only predicted-paper products show this. Nothing shows once the student
 * owns the product.
 */
export function PlanRoute({ board, qualification, title }: { board: BoardSlug; qualification: string; title: string }) {
  const { ownership } = usePurchase();
  if (ownership === "product" || ownership === "variation") return null;
  // A plan level that is exactly this product's qualification; CAIE AS & A Level asks on the plans page.
  const levels = planLevels(board).filter((level) => level.qualification === qualification);
  const level = levels.length === 1 ? levels[0]!.id : null;
  const href = `${PRICING_PATH}?${new URLSearchParams({ board, ...(level ? { level } : {}) }).toString()}#plans`;
  return (
    <section className="proute" aria-labelledby="proute-heading">
      <h2 id="proute-heading" className="proute__title">
        Two ways to get {title}
      </h2>
      <div className="proute__opts">
        <div className="proute__opt">
          <p className="proute__k">Option A · with a Student Plan</p>
          <p>
            {ULTRA.name} ({priceLabel(ULTRA.price)}) includes Predicted Papers in one variant you choose. With{" "}
            {STUDENT_PLAN_TIERS.filter((tier) => tier !== ULTRA).map((tier) => tier.name).join(", ")} they are an add-on.
          </p>
          <Link className="btn btn--sm btn--neutral" href={href}>
            See Student Plans
          </Link>
        </div>
        <div className="proute__opt">
          <p className="proute__k">Option B · buy it on its own</p>
          <p>Choose this product&rsquo;s options above and buy it without a plan.</p>
          <a className="btn btn--sm btn--neutral" href={`#${OPTIONS_ID}`}>
            Choose options
          </a>
        </div>
      </div>
    </section>
  );
}
