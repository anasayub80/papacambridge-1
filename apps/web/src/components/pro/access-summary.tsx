import {
  formatDay,
  getDuration,
  proposedNewEnd,
  SAMPLE_TODAY,
  type DurationId,
  type SampleAccess,
} from "@/data/pro";

export interface AccessSummaryProps {
  duration: DurationId;
  /** A pass being extended (or bought again): its dates follow the proposed extension rule. */
  current?: SampleAccess | null;
  /** "extend" while the current pass is still running. */
  mode?: "new" | "extend" | "again";
}

/**
 * What the student is choosing, line by line: duration, one-time payment, when access starts and
 * ends, and that nothing renews. Prices are not set, and the dates are samples from the fixed
 * prototype "today"; proposed rules say so beside them.
 */
export function AccessSummary({ duration, current = null, mode = "new" }: AccessSummaryProps) {
  const chosen = getDuration(duration);
  const dates = proposedNewEnd(mode === "new" ? null : current, duration);
  const extending = mode === "extend";
  return (
    <dl className="asum">
      <div>
        <dt>{extending ? "Extension" : "Access"}</dt>
        <dd>
          <b>{chosen.label}</b> <span className="tag tag--amber">Sample duration</span>
        </dd>
      </div>
      <div>
        <dt>Payment</dt>
        <dd>
          One-time payment
          <small>Price not set</small>
        </dd>
      </div>
      <div>
        <dt>{extending ? "Added from" : "Starts"}</dt>
        <dd>
          {extending ? formatDay(dates.start) : "When your payment is confirmed"}
          <small>
            {extending ? "Your current end date · proposed rule" : `Proposed · e.g. ${formatDay(SAMPLE_TODAY)}`}
          </small>
        </dd>
      </div>
      <div>
        <dt>Ends</dt>
        <dd>
          {formatDay(dates.end)}
          <small>
            {extending ? `${chosen.label} after your current end date` : `${chosen.label} after it starts`} · sample date
          </small>
        </dd>
      </div>
      <div>
        <dt>Renewal</dt>
        <dd>
          Never automatic
          <small>When it ends, Pro stops. Extend or buy again only if you choose.</small>
        </dd>
      </div>
    </dl>
  );
}
