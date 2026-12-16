import { formatUsd, spokenSampleAmount, spokenUsd } from "@/data/commerce";
import { planTermsText, type DemoPlanSnapshot } from "@/lib/plan-checkout";
import Link from "next/link";

/**
 * A Student Plan demo's summary (fixture environment only, Batch 5): the plan for its board and level
 * at its confirmed price, the included variant, any additional variants and shop products at their
 * sample prices (with the chosen options), and the total, a demo total when a sample price is in it.
 * Every figure is the snapshot's, which `planQuote` worked out. Shared by the student's checkout and
 * confirmation and the Parent / Guardian prototype's plan checkout (1D.3C); it reads no state.
 */
export function PlanOrderSummary({ plan, changeHref }: { plan: DemoPlanSnapshot; changeHref?: string }) {
  return (
    <>
      <ul className="plines">
        {plan.lines.map((line) => (
          <li key={line.id} className="plines__row">
            <span className="plines__name">
              <b>{line.label}</b>
              {line.kind === "plan" ? (
                <small>
                  {plan.boardCode} {plan.levelName} · {planTermsText(plan)}
                </small>
              ) : line.detail ? (
                <small>{line.detail}</small>
              ) : null}
              {/* An included variant isn't charged: it is sample data, not a sample price. */}
              {line.sample ? <span className="tag tag--amber">{line.amount === null ? "Sample" : "Sample price"}</span> : null}
            </span>
            <span className="plines__amount pc-tabular">
              {line.amount === null ? (
                "Included"
              ) : (
                <>
                  <span aria-hidden="true">{line.amount < 0 ? `−${formatUsd(-line.amount)}` : formatUsd(line.amount)}</span>
                  <span className="sr-only">
                    {line.amount < 0 ? `minus ${spokenUsd(-line.amount)}` : line.sample ? spokenSampleAmount(line.amount) : spokenUsd(line.amount)}
                  </span>
                </>
              )}
            </span>
          </li>
        ))}
      </ul>
      <dl className="otot">
        <div>
          <dt>Taxes and discounts</dt>
          <dd>Not decided</dd>
        </div>
        <div className="otot__total">
          <dt>
            {plan.sampleTotal ? "Demo total" : "Total"}
            {plan.sampleTotal ? <span className="tag tag--amber">Sample</span> : null}
          </dt>
          <dd className="pc-tabular">
            <span aria-hidden="true">{formatUsd(plan.total)}</span>
            <span className="sr-only">{plan.sampleTotal ? spokenSampleAmount(plan.total) : spokenUsd(plan.total)}</span>
          </dd>
        </div>
      </dl>
      {changeHref ? (
        <p className="cko__edit">
          <Link className="link-arrow" href={changeHref}>
            Change plan or add-ons
          </Link>
        </p>
      ) : null}
    </>
  );
}
