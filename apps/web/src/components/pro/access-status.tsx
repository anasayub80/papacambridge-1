import {
  ACCESS_STATE_LABELS,
  daysLeftText,
  describeAccess,
  plural,
  type AccessStateId,
  type SessionPass,
} from "@/data/pro-sessions";
import { STUDENT_PLAN } from "@/data/pricing";
import { formatDay } from "@/lib/calendar-date";
import { routes } from "@/lib/routes";
import { CalendarClock, Info } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export interface AccessStatusProps {
  access: SessionPass | null;
  /** Opens the choose-another-session prototype (for any pass, running or ended). */
  onChooseSession?: () => void;
  today?: string;
  /** Where "Choose your exam session" goes for a free account (the learner portal adds its return path). */
  plansHref?: string;
  /** Where "Keep studying" goes (the learner portal sends it to the student's Home). */
  studyHref?: string;
  /** "plan" in the learner area (Student Plan wording); "pro" on the /pro page. */
  wording?: "pro" | "plan";
}

/**
 * A student's Pro status as a card: Free, active, ending soon or ended (back on Free). Shows the
 * session pass, its last day (included), the access left and that nothing renews. Display only:
 * the state comes from sample data and never allows or blocks anything.
 */
export function AccessStatus({ access, onChooseSession, today, plansHref, studyHref, wording = "pro" }: AccessStatusProps) {
  // The learner area says "Student Plan" (owner, 12 Dec 2026); the /pro page keeps the earlier Pro pass's words.
  const plan = wording === "plan";
  const info = describeAccess(access, today);
  const state: AccessStateId = info.state;
  const pkg = info.pkg;
  const lastDay = info.lastDay;

  let title: string;
  let lede: string;
  let notice: string;
  if (!pkg || !lastDay || !info.start) {
    title = "You're using PapaCambridge free";
    lede = `Past papers, the reader, topical past papers, the MCQ solver and course previews are open to everyone in this prototype. ${plan ? `A ${STUDENT_PLAN}` : "Pro"} is optional.`;
    notice = `${plan ? `A ${STUDENT_PLAN}` : "Pro"} is a one-time payment for an exam-session pass. Nothing starts or charges you unless you choose it.`;
  } else if (state === "expired") {
    title = `Your ${pkg.name} pass ended on ${formatDay(lastDay)}`;
    lede = `You're back on Free. It ran from ${formatDay(info.start)} to ${formatDay(lastDay)}, that day included.`;
    notice =
      "It ended on its own and nothing was charged. Your subjects, study history, free resources and purchases all stay. Choose another session only if you want to.";
  } else if (state === "expiring") {
    title = `Your ${pkg.name} pass ends on ${formatDay(lastDay)}`;
    lede = info.daysLeft === 1 ? "Today is the last day of access." : `${plural(info.daysLeft, "day")} left, that day included.`;
    notice = `It doesn't renew automatically. After ${formatDay(lastDay)} you're back on Free unless you choose another session.`;
  } else {
    title = `${plan ? `Your ${STUDENT_PLAN}` : "Pro"} is active until ${formatDay(lastDay)}`;
    lede = `${pkg.name} pass, bought ${formatDay(info.start)}.`;
    notice = `It doesn't renew automatically and ends on ${formatDay(lastDay)}, that day included, whenever it was bought.`;
  }

  return (
    <section className="acard" data-state={state} aria-labelledby="acard-title">
      <div className="acard__top">
        <span className="acard__state">{state === "expired" ? "Expired · back on Free" : ACCESS_STATE_LABELS[state]}</span>
        <span className="acard__tags">
          {pkg ? <span className="tag tag--navy">Exam-session pass</span> : null}
          <span className="tag tag--amber">Sample</span>
        </span>
      </div>
      <h2 id="acard-title">{title}</h2>
      <p className="acard__lede">{lede}</p>

      {pkg && lastDay ? (
        <>
          <div
            className="acard__meter"
            role="meter"
            aria-label="Access period used"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(info.elapsed * 100)}
            aria-valuetext={state === "expired" ? "Ended" : `${daysLeftText(info.daysLeft)} of ${plural(info.total, "day")}`}
          >
            <i style={{ width: `${Math.round(info.elapsed * 100)}%` }} />
          </div>
          <dl className="acard__facts">
            <div>
              <dt>Pass</dt>
              <dd>{pkg.name}</dd>
            </div>
            <div>
              <dt>{state === "expired" ? "Ended" : "Access until"}</dt>
              <dd>{formatDay(lastDay)}</dd>
            </div>
            <div>
              <dt>{state === "expired" ? "Since then" : "Access left"}</dt>
              <dd>
                {state === "expired" ? plural(info.daysSinceEnd, "day") : info.daysLeft === 1 ? "Last day" : plural(info.daysLeft, "day")}
              </dd>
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
        {!pkg ? (
          <Link href={plansHref ?? `${routes.pro()}#plans`} className="btn btn--primary btn--md">
            Choose your exam session
          </Link>
        ) : (
          <button
            type="button"
            className={`btn btn--md ${state === "active" ? "btn--outline" : "btn--primary"}`}
            aria-haspopup="dialog"
            onClick={onChooseSession}
          >
            {state === "expired" ? "Choose your exam session" : "Choose another session"}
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
export function AccessLine({ access, today }: { access: SessionPass | null; today?: string }) {
  const info = describeAccess(access, today);
  let text: ReactNode;
  if (!info.pkg || !info.lastDay) text = <b>Free</b>;
  else if (info.state === "expired")
    text = (
      <>
        <b>Free</b> · {info.pkg.name} pass ended {formatDay(info.lastDay)}
      </>
    );
  else
    text = (
      <>
        <b>Pro</b> · {info.pkg.name} · {daysLeftText(info.daysLeft)} · until {formatDay(info.lastDay)} · doesn&rsquo;t renew
      </>
    );
  return (
    <p className="abanner">
      <span className="abanner__k">Compact status</span>
      <span>{text}</span>
    </p>
  );
}
