import { CalendarClock } from "lucide-react";
import Link from "next/link";
import { PageHead, SampleFootnote } from "./parts";

/**
 * A main destination that is not built yet (Study planner, My progress). It says so, says which
 * phase it is planned for and what it is meant to do, and links to what exists today. No fake
 * charts, no empty controls.
 */
export function PlannedPage({
  title,
  lede,
  phase,
  plans,
  today,
  open,
}: {
  title: string;
  lede: string;
  phase: string;
  plans: readonly string[];
  today: ReadonlyArray<{ label: string; href: string }>;
  /** Unresolved product decisions that affect the page. */
  open?: string;
}) {
  return (
    <div className="lpage">
      <PageHead title={title} lede={lede} eyebrow={<span className="tag ltag-planned">Planned · Phase {phase}</span>} />
      <div className="lplanned">
        <section className="lplanned__card" aria-labelledby="planned-what">
          <CalendarClock className="lplanned__icon" width={24} height={24} strokeWidth={1.8} aria-hidden="true" />
          <h2 className="lsec__title" id="planned-what">
            Not built yet
          </h2>
          <p className="lplanned__text">This page is a placeholder in the navigation so its place can be reviewed. When it is built, it is meant to:</p>
          <ul className="lplanned__list">
            {plans.map((plan) => (
              <li key={plan}>{plan}</li>
            ))}
          </ul>
          {open ? <p className="lplanned__open">Not decided: {open}</p> : null}
        </section>
        <section className="lplanned__card" aria-labelledby="planned-today">
          <h2 className="lsec__title" id="planned-today">
            What you can use today
          </h2>
          <ul className="ltools">
            {today.map((item) => (
              <li key={item.href}>
                <Link className="ltool" href={item.href}>
                  <span className="ltool__text">
                    <span className="ltool__label">{item.label}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <SampleFootnote>Nothing on this page records or shows your activity.</SampleFootnote>
    </div>
  );
}
