import { describeAccess, plural, SAMPLE_TODAY, type ProSessionPackage, type SessionPass } from "@/data/pro-sessions";
import { formatDay } from "@/lib/calendar-date";
import { accessDaysIfBought } from "./session-picker";

export interface AccessSummaryProps {
  pkg: ProSessionPackage;
  /** The student's own pass, when they are choosing another session: shown, never changed. */
  current?: SessionPass | null;
  today?: string;
}

/**
 * What the student is choosing, line by line: the session, the one-time payment, when access
 * starts, its configured last day (the same whenever it is bought), the access left if bought
 * today, and that nothing renews. No amount is shown: prices are not set. Sample dates come from
 * the fixed prototype "today"; proposed rules say so beside them.
 */
export function AccessSummary({ pkg, current = null, today = SAMPLE_TODAY }: AccessSummaryProps) {
  const own = current ? describeAccess(current, today) : null;
  const days = accessDaysIfBought(pkg, today);
  return (
    <dl className="asum">
      <div>
        <dt>Session</dt>
        <dd>
          <b>{pkg.name}</b> <span className="tag tag--amber">Sample session</span>
        </dd>
      </div>
      <div>
        <dt>Payment</dt>
        <dd>
          One-time payment
          <small>Amount not set yet</small>
        </dd>
      </div>
      <div>
        <dt>Starts</dt>
        <dd>
          When your payment is confirmed
          <small>Proposed · e.g. {formatDay(today)}</small>
        </dd>
      </div>
      <div>
        <dt>Access until</dt>
        <dd>
          {formatDay(pkg.accessUntil)}
          <small>That day included · the same date whenever you buy it</small>
        </dd>
      </div>
      <div>
        <dt>Access left</dt>
        <dd>
          {plural(days, "day")} if bought on {formatDay(today)}
          <small>Counted in whole days · the cut-off time zone is not decided</small>
        </dd>
      </div>
      {own?.pkg && own.lastDay ? (
        <div>
          <dt>Your pass</dt>
          <dd>
            {own.pkg.name}, {own.state === "expired" ? "ended" : "until"} {formatDay(own.lastDay)}
            <small>
              {own.state === "expired"
                ? "Nothing carries over from it."
                : "Nothing is added to it: each pass ends on its own date."}
            </small>
          </dd>
        </div>
      ) : null}
      <div>
        <dt>Renewal</dt>
        <dd>
          Never automatic
          <small>When it ends you&rsquo;re back on Free. Buy another session only if you choose.</small>
        </dd>
      </div>
    </dl>
  );
}
