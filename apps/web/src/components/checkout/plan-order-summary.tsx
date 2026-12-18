import { formatUsd, spokenSampleAmount, spokenUsd } from "@/data/commerce";
import type { DemoPlanLine, DemoPlanSnapshot } from "@/lib/plan-checkout";
import Link from "next/link";

/**
 * A Student Plan demo's summary (fixture environment only, Batch 5): the plan for its board and level
 * at its confirmed price, its variants and any Predicted Papers add-ons at their sample prices (with the
 * chosen options), and the total, a demo total when a sample price is in it.
 * An order for several subjects shows each subject apart, with its subtotal, then the one total.
 * Every figure is the snapshot's, which `planQuote` worked out. Shared by the student's checkout and
 * confirmation and the Parent / Guardian prototype's plan checkout (1D.3C); it reads no state.
 */
/**
 * An included product holds one shop variation per paper sat (owner brief "Simplify Student Plan Checkout",
 * 17 Dec 2026): shown as one row, each option listed once ("Latest 3 years · Paper 2, Paper 4 · Variant 1").
 * Rows of one product share their options' order, so they are joined option by option. For showing only.
 */
export function joinIncludedRows(lines: readonly DemoPlanLine[]): DemoPlanLine[] {
  const out: DemoPlanLine[] = [];
  const seen = new Map<string, { index: number; parts: string[][] }>();
  for (const line of lines) {
    const key = line.kind === "included-product" && line.detail ? `${line.subject ?? ""}|${line.label}` : null;
    const parts = line.detail?.split(" · ") ?? [];
    const first = key ? seen.get(key) : undefined;
    if (!key) out.push(line);
    else if (!first || first.parts.length !== parts.length) {
      if (!first) seen.set(key, { index: out.length, parts: parts.map((part) => [part]) });
      out.push(line);
    } else {
      parts.forEach((part, index) => {
        if (!first.parts[index]!.includes(part)) first.parts[index]!.push(part);
      });
      out[first.index] = { ...out[first.index]!, detail: first.parts.map((texts) => texts.join(", ")).join(" · ") };
    }
  }
  return out;
}

/**
 * The charged lines only (owner, 17 Dec 2026: "remove all unnecessary details repeated"): the plan with its
 * variants, then each add-on. What the plan includes is not listed; it is never charged.
 */
function PlanLines({ lines, subject }: { lines: readonly DemoPlanLine[]; subject?: string }) {
  // Under its subject's own heading a line doesn't name the subject again ("Ultra plan", "Predicted Papers").
  const label = (text: string) => (subject ? text.replace(` · ${subject}`, "").replace(`: ${subject}`, "") : text);
  return (
    <ul className="plines">
      {lines.filter((line) => !line.included).map((line) => (
        <li key={line.id} className="plines__row">
          <span className="plines__name">
            <b>{label(line.label)}</b>
            {line.detail ? <small>{line.detail}</small> : null}
            {/* A line with no amount (an older stored order's included variant) is sample data, not a sample price. */}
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
function SubjectGroup({ name, lines }: { name: string; lines: readonly DemoPlanLine[] }) {
  const subtotal = lines.reduce((all, line) => all + (line.amount ?? 0), 0);
  const sample = lines.some((line) => line.sample && line.amount !== null);
  return (
    <section className="plines__group" aria-label={name}>
      <p className="plines__subject">{name}</p>
      <PlanLines lines={lines} subject={name} />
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
        plan.subjects.map((name) => <SubjectGroup key={name} name={name} lines={plan.lines.filter((line) => line.subject === name)} />)
      ) : (
        <PlanLines lines={plan.lines} />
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
            {plan.subjects ? "Change plan, subjects or Predicted Papers" : "Change plan or Predicted Papers"}
          </Link>
        </p>
      ) : null}
    </>
  );
}
