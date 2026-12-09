import {
  ACCESS_STATE_LABELS,
  describeAccess,
  formatDay,
  getDuration,
  plural,
  type AccessStateId,
  type SampleAccess,
} from "@/data/pro";
import { routes } from "@/lib/routes";
import { CalendarClock, Info } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export interface AccessStatusProps {
  access: SampleAccess | null;
  /** Opens the extension (running pass) or repurchase (ended pass) prototype. */
  onExtend?: () => void;
  today?: string;
  /** Where "See Pro durations" goes for a free account (the learner portal adds its return path). */
  plansHref?: string;
  /** Where "Keep studying" goes (the learner portal sends it to the student's Home). */
  studyHref?: string;
}

/**
 * A student's Pro status as a card: free, active, ending soon or ended. Shows the duration, the
 * dates, the time left and that nothing renews. Display only: the state comes from sample data and
 * never allows or blocks anything.
 */
export function AccessStatus({ access, onExtend, today, plansHref, studyHref }: AccessStatusProps) {
  const info = describeAccess(access, today);
  const state: AccessStateId = info.state;
  const duration = access ? getDuration(access.duration) : null;

  let title: string;
  let lede: string;
  let notice: string;
  if (!access || !duration) {
    title = "You're using PapaCambridge free";
    lede = "Past papers, the reader and course previews are open to everyone in this prototype. Pro is optional.";
    notice = "Pro would be a one-time payment for a fixed period. Nothing starts or charges you unless you choose it.";
  } else if (state === "expired") {
    title = `Your Pro access ended on ${formatDay(access.end)}`;
    lede = `It ran for ${duration.label}, from ${formatDay(access.start)}.`;
    notice = "It ended on its own and nothing was charged. Free features stay open; buy Pro again only if you want to.";
  } else if (state === "expiring") {
    title = `Your Pro access ends in ${plural(info.daysLeft, "day")}`;
    lede = `Access until ${formatDay(access.end)}.`;
    notice = `Pro does not renew automatically. Extend before ${formatDay(access.end)} to keep it, or let it end.`;
  } else {
    title = `Pro is active until ${formatDay(access.end)}`;
    lede = `${duration.label} of access, started ${formatDay(access.start)}.`;
    notice = `Pro does not renew automatically. It ends on ${formatDay(access.end)} unless you extend it.`;
  }

  return (
    <section className="acard" data-state={state} aria-labelledby="acard-title">
      <div className="acard__top">
        <span className="acard__state">{ACCESS_STATE_LABELS[state]}</span>
        <span className="acard__tags">
          {access ? <span className="tag tag--navy">Pro access</span> : null}
          <span className="tag tag--amber">Sample</span>
        </span>
      </div>
      <h2 id="acard-title">{title}</h2>
      <p className="acard__lede">{lede}</p>

      {access && duration ? (
        <>
          <div
            className="acard__meter"
            role="meter"
            aria-label="Access period used"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(info.elapsed * 100)}
            aria-valuetext={state === "expired" ? "Ended" : `${plural(info.daysLeft, "day")} left of ${plural(info.total, "day")}`}
          >
            <i style={{ width: `${Math.round(info.elapsed * 100)}%` }} />
          </div>
          <dl className="acard__facts">
            <div>
              <dt>Duration</dt>
              <dd>{duration.label}</dd>
            </div>
            <div>
              <dt>{state === "expired" ? "Ended" : "Ends"}</dt>
              <dd>{formatDay(access.end)}</dd>
            </div>
            <div>
              <dt>{state === "expired" ? "Since then" : "Time left"}</dt>
              <dd>{state === "expired" ? `${plural(info.daysSinceEnd, "day")}` : plural(info.daysLeft, "day")}</dd>
            </div>
          </dl>
        </>
      ) : null}

      <p className="acard__notice">
        {state === "expiring" ? (
          <CalendarClock width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
        ) : (
          <Info width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
        )}
        <span>{notice}</span>
      </p>

      <div className="acard__actions">
        {!access ? (
          <Link href={plansHref ?? `${routes.pro()}#plans`} className="btn btn--primary btn--md">
            See Pro durations
          </Link>
        ) : (
          <button
            type="button"
            className={`btn btn--md ${state === "active" ? "btn--outline" : "btn--primary"}`}
            aria-haspopup="dialog"
            onClick={onExtend}
          >
            {state === "expired" ? "Buy Pro again" : "Extend access"}
          </button>
        )}
        <Link href={studyHref ?? routes.boards()} className="btn btn--neutral btn--md">
          Keep studying
        </Link>
      </div>
    </section>
  );
}

/** The one-line status a header or menu could show (sample, not built into the header). */
export function AccessLine({ access, today }: { access: SampleAccess | null; today?: string }) {
  const info = describeAccess(access, today);
  let text: ReactNode;
  if (!access) text = <b>Free</b>;
  else if (info.state === "expired") text = <><b>Pro ended</b> on {formatDay(access.end)}</>;
  else
    text = (
      <>
        <b>Pro</b> · {plural(info.daysLeft, "day")} left · ends {formatDay(access.end)} · doesn&rsquo;t renew
      </>
    );
  return (
    <p className="abanner">
      <span className="abanner__k">Compact status</span>
      <span>{text}</span>
    </p>
  );
}
