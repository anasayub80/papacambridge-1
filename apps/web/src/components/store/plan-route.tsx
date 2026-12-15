"use client";

import type { BoardSlug } from "@/data/boards";
import { STUDENT_PLAN_TIERS, planLevels } from "@/data/student-plans";
import { PRICING_PATH, priceLabel } from "@/data/pricing";
import Link from "next/link";
import { OPTIONS_ID, usePurchase } from "./purchase";
import { PURCHASE_UNAVAILABLE } from "@/lib/commerce/availability";

const INCLUDE_ONE = STUDENT_PLAN_TIERS.filter((tier) => tier.predicted === "includes-one");
const ADD_ON = STUDENT_PLAN_TIERS.filter((tier) => tier.predicted === "add-on");
const and = (names: readonly string[]) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : (names[0] ?? ""));

/**
 * "Two ways to get it" (owner brief, 14 Dec 2026): a resource a Student Plan includes shows both
 * options, the plan (A) and buying it on its own (B), and never forces the plan. Predicted-paper
 * products show this: Pro and Ultra include one variant and Plus offers them as an add-on
 * (`data/student-plans.ts`). Nothing shows once the student
 * owns the product. A pack whose purchase options aren't confirmed yet has no options to point to,
 * so option B says it can't be bought on its own yet (QA-09).
 */
export function PlanRoute({ board, qualification, title }: { board: BoardSlug; qualification: string; title: string }) {
  const { ownership, config } = usePurchase();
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
            {and(INCLUDE_ONE.map((tier) => `${tier.name} (${priceLabel(tier.price)})`))} include Predicted Papers in one variant you choose. With{" "}
            {and(ADD_ON.map((tier) => tier.name))} they are an add-on.
          </p>
          <Link className="btn btn--sm btn--neutral" href={href}>
            See Student Plans
          </Link>
        </div>
        <div className="proute__opt">
          <p className="proute__k">Option B · buy it on its own</p>
          {config ? (
            <>
              <p>Choose this product&rsquo;s options above and buy it without a plan.</p>
              <a className="btn btn--sm btn--neutral" href={`#${OPTIONS_ID}`}>
                Choose options
              </a>
            </>
          ) : (
            <p>{PURCHASE_UNAVAILABLE}: its options and price haven&rsquo;t been confirmed, so it can&rsquo;t be bought on its own.</p>
          )}
        </div>
      </div>
    </section>
  );
}
