import { CELL_LABELS, COMPARISON, type CellStatus, type CompareCell, type CompareGroup } from "@/data/pro";
import { Check, CircleCheck, CircleHelp, Minus, Tag } from "lucide-react";

/** "Proposed": a check in a dashed circle (adapted from the reference's plan cards). */
function ProposedMark() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" className="cmark cmark--proposed">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.6" strokeDasharray="3 2.2" />
      <path d="M8 12.3l2.7 2.7L16 9.6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** The status mark beside every cell's text: shape and words carry the meaning, never colour alone. */
export function CellMark({ status }: { status: CellStatus }) {
  if (status === "proposed") return <ProposedMark />;
  if (status === "available") return <Check className="cmark cmark--available" width={20} height={20} strokeWidth={2.4} aria-hidden="true" />;
  if (status === "included") return <CircleCheck className="cmark cmark--included" width={20} height={20} strokeWidth={1.9} aria-hidden="true" />;
  if (status === "separate") return <Tag className="cmark cmark--separate" width={20} height={20} strokeWidth={1.8} aria-hidden="true" />;
  if (status === "undecided") return <CircleHelp className="cmark cmark--undecided" width={20} height={20} strokeWidth={1.8} aria-hidden="true" />;
  return <Minus className="cmark cmark--excluded" width={20} height={20} strokeWidth={2} aria-hidden="true" />;
}

function Cell({ plan, cell }: { plan: string; cell: CompareCell }) {
  return (
    <td role="cell" data-status={cell.status} data-plan={plan === "Pro" ? "pro" : "free"}>
      {/* Phones show each row as a card: the plan's name moves into the cell (headers stay linked). */}
      <span className="cmp__plan" aria-hidden="true">
        {plan}
      </span>
      <span className="cmp__cell">
        <CellMark status={cell.status} />
        <span>
          {CELL_LABELS[cell.status]}
          {cell.note ? <small>{cell.note}</small> : null}
        </span>
      </span>
    </td>
  );
}

export function ComparisonLegend() {
  const items: CellStatus[] = ["available", "included", "excluded", "separate", "proposed", "undecided"];
  const meaning: Record<CellStatus, string> = {
    available: "open today in this prototype",
    included: "part of it, decided (Pro benefits are still being built)",
    excluded: "not part of it",
    separate: "bought on its own, outside Free and Pro",
    proposed: "a suggestion, not decided",
    undecided: "open question",
  };
  return (
    <ul className="cmp-legend" aria-label="What the marks mean">
      {items.map((status) => (
        <li key={status}>
          <CellMark status={status} />
          <span>
            <b>{CELL_LABELS[status]}</b>: {meaning[status]}
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Free and Pro, row by row, from `COMPARISON` (data/pro.ts). A real table on wide screens; on
 * phones each row becomes a card with Free and Pro side by side, so nothing scrolls sideways.
 * Explicit roles keep the table semantics when CSS changes the display.
 */
export function FeatureComparison({ groups = COMPARISON }: { groups?: readonly CompareGroup[] }) {
  return (
    <div className="cmp">
      <table className="cmp__table" role="table">
        <caption className="sr-only">Free and Pro compared. Planned features say when they are planned; open questions say so.</caption>
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader" scope="col">
              <span className="sr-only">Feature</span>
            </th>
            <th role="columnheader" scope="col" data-plan="free">
              Free
              <small>Today, in this prototype</small>
            </th>
            <th role="columnheader" scope="col" data-plan="pro">
              Pro
              <small>One-time exam-session pass</small>
            </th>
          </tr>
        </thead>
        {groups.map((group) => (
          <tbody key={group.title} role="rowgroup">
            <tr role="row" className="cmp__group">
              <th role="rowheader" scope="rowgroup" colSpan={3}>
                {group.title}
              </th>
            </tr>
            {group.rows.map((row) => (
              <tr key={row.id} role="row" className="cmp__row">
                <th role="rowheader" scope="row">
                  {row.label}
                </th>
                <Cell plan="Free" cell={row.free} />
                <Cell plan="Pro" cell={row.pro} />
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}
