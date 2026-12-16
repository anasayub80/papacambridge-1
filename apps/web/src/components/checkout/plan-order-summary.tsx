import { formatUsd, spokenSampleAmount, spokenUsd } from "@/data/commerce";
import { planTermsText, type DemoPlanLine, type DemoPlanSnapshot } from "@/lib/plan-checkout";
import Link from "next/link";

/**
 * A Student Plan demo's summary (fixture environment only, Batch 5): the plan for its board and level
 * at its confirmed price, the included variant, any additional variants and shop products at their
 * sample prices (with the chosen options), and the total, a demo total when a sample price is in it.
 * An order for several subjects shows each subject apart, with its subtotal, then the one total.
 * Every figure is the snapshot's, which `planQuote` worked out. Shared by the student's checkout and
 * confirmation and the Parent / Guardian prototype's plan checkout (1D.3C); it reads no state.
 */
function PlanLines({ plan, lines }: { plan: DemoPlanSnapshot; lines: readonly DemoPlanLine[] }) {
  return (
    <ul className="plines">
      {lines.map((line) => (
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
  );
}

/**
 * One subject's part of an order for several subjects (owner brief "Multi-Subject Student Plans", 16 Dec
 * 2026): its name, its own lines and its subtotal, each subject apart, all in the one order.
 */
function SubjectGroup({ plan, name, lines }: { plan: DemoPlanSnapshot; name: string; lines: readonly DemoPlanLine[] }) {
  const subtotal = lines.reduce((all, line) => all + (line.amount ?? 0), 0);
  const sample = lines.some((line) => line.sample && line.amount !== null);
  return (
    <section className="plines__group" aria-label={name}>
      <p className="plines__subject">{name}</p>
      <PlanLines plan={plan} lines={lines} />
      <p className="plines__subtotal">
        <span>Subject subtotal</span>
        <span className="pc-tabular">
          <span aria-hidden="true">{formatUsd(subtotal)}</span>
          <span className="sr-only">{sample ? spokenSampleAmount(subtotal) : spokenUsd(subtotal)}</span>
        </span>
      </p>
    </section>
  );
}

export function PlanOrderSummary({ plan, changeHref }: { plan: DemoPlanSnapshot; changeHref?: string }) {
  return (
    <>
      {plan.subjects ? (
        plan.subjects.map((name) => <SubjectGroup key={name} plan={plan} name={name} lines={plan.lines.filter((line) => line.subject === name)} />)
      ) : (
        <PlanLines plan={plan} lines={plan.lines} />
      )}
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
            {plan.subjects ? "Change plan, subjects or add-ons" : "Change plan or add-ons"}
          </Link>
        </p>
      ) : null}
    </>
  );
}
