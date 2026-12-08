"use client";

import { CELL_LABELS, featureRule, getFeature, proHref, type CompareCell, type FeatureId } from "@/data/pro";
import { ModalDialog } from "@papacambridge/ui";
import { ArrowRight, Info } from "lucide-react";
import Link from "next/link";
import { useRef } from "react";
import { CellMark } from "./feature-comparison";

export interface FeatureInfoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  feature: FeatureId;
  /** The study page to come back to from the Pro page (`?from=`). */
  from?: string | null;
  /** The close button's words, e.g. "Back to the paper". */
  closeLabel?: string;
  /** Hide "Try the sample" when the student is already in it. */
  hideSample?: boolean;
  /** On the Pro page itself: show the durations in place instead of linking to the page. */
  onShowPlans?: () => void;
}

function Rule({ plan, cell }: { plan: string; cell: CompareCell }) {
  return (
    <div className="fdlg__rule" data-status={cell.status}>
      <dt>{plan}</dt>
      <dd>
        <CellMark status={cell.status} />
        <span>
          {CELL_LABELS[cell.status]}
          {cell.note ? <small>{cell.note}</small> : null}
        </span>
      </dd>
    </div>
  );
}

/**
 * The "locked feature" information dialog: what the feature is, who could use it under the
 * proposed rules, and where to go next. It never blocks anything: in this prototype every built
 * feature stays open, and the dialog says the rules are proposals.
 */
export function FeatureInfoDialog({
  open,
  onOpenChange,
  feature: id,
  from = null,
  closeLabel = "Close",
  hideSample = false,
  onShowPlans,
}: FeatureInfoDialogProps) {
  const toPlans = useRef(false);
  const feature = getFeature(id);
  const rule = featureRule(id);
  if (!feature) return null;
  return (
    <ModalDialog
      open={open}
      onOpenChange={onOpenChange}
      title={feature.title}
      description="Proposed for PapaCambridge Pro"
      className="max-w-[520px]!"
      // "See Pro durations" hands focus to the selected duration instead of the opener.
      finalFocus={() => {
        const plans = toPlans.current;
        toPlans.current = false;
        return plans ? (document.querySelector<HTMLElement>('#plans [role="radio"][aria-checked="true"]') ?? true) : true;
      }}
    >
      <div className="fdlg">
        <p className="fdlg__body">{feature.body}</p>
        {rule ? (
          <dl className="fdlg__rules" aria-label="Proposed access">
            <Rule plan="Free" cell={rule.free} />
            <Rule plan="Pro" cell={rule.pro} />
          </dl>
        ) : null}
        <p className="note fdlg__note">
          <Info width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
          <span>Who can use this is not decided. Nothing is locked in this prototype, and no access is checked.</span>
        </p>
        <div className="fdlg__actions">
          {onShowPlans ? (
            <button
              type="button"
              className="btn btn--primary btn--md"
              onClick={() => {
                toPlans.current = true;
                onOpenChange(false);
                onShowPlans();
              }}
            >
              See Pro durations
              <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
            </button>
          ) : (
            <Link href={proHref(from, "plans")} className="btn btn--primary btn--md">
              See Pro access
              <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
            </Link>
          )}
          {feature.sample && !hideSample ? (
            <Link href={feature.sample.href} className="btn btn--outline btn--md">
              {feature.sample.label}
            </Link>
          ) : null}
          <button type="button" className="btn btn--neutral btn--md" onClick={() => onOpenChange(false)}>
            {closeLabel}
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
