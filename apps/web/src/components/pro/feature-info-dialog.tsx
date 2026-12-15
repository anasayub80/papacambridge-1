"use client";

import { CELL_LABELS, infoContent, type CompareCell, type InfoTarget } from "@/data/pro";
import { STUDENT_PLAN, STUDENT_PLANS, planHref } from "@/data/pricing";
import { ModalDialog } from "@papacambridge/ui";
import { ArrowRight, Info } from "lucide-react";
import Link from "next/link";
import { Fragment } from "react";
import { CellMark } from "./feature-comparison";

export interface FeatureInfoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** A Pro benefit (all its tools) or one free feature. */
  target: InfoTarget;
  /** The close button's words, e.g. "Back to the paper". */
  closeLabel?: string;
  /** Hide "Try the sample" when the student is already in it. */
  hideSample?: boolean;
  /** "plan" in the learner area (Student Plan wording, owner 12 Dec 2026); "pro" on the /pro page. */
  wording?: "pro" | "plan";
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
 * The feature information dialog: what a Pro benefit or a free feature is, what Free and Pro
 * include (the same rule as the comparison table), what is still open, and where to go next. It
 * never blocks anything: in this prototype every built feature stays open.
 */
export function FeatureInfoDialog({
  open,
  onOpenChange,
  target,
  closeLabel = "Close",
  hideSample = false,
  wording = "pro",
}: FeatureInfoDialogProps) {
  const paid = wording === "plan" ? STUDENT_PLAN : "Pro";
  const content = infoContent(target);
  if (!content) return null;
  const several = content.rows.length > 1;
  return (
    <ModalDialog
      open={open}
      onOpenChange={onOpenChange}
      title={content.title}
      description={content.kind === "pro" ? (wording === "plan" ? `${STUDENT_PLAN} feature` : "PapaCambridge Pro benefit") : "Free for everyone"}
      className="max-w-[520px]!"
    >
      <div className="fdlg">
        <p className="fdlg__body">{content.body}</p>
        {content.rows.map((row) => (
          <Fragment key={row.id}>
            {several ? <p className="fdlg__tool">{row.label}</p> : null}
            <dl className="fdlg__rules" aria-label={several ? `${row.label}: Free and ${paid}` : `Free and ${paid}`}>
              <Rule plan="Free" cell={row.free} />
              <Rule plan={paid} cell={row.pro} />
            </dl>
          </Fragment>
        ))}
        <p className="note fdlg__note">
          <Info width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
          <span>
            {content.open ? `${content.open} ` : ""}
            Planned features aren&rsquo;t available yet. Nothing is locked in this prototype, and no access is checked.
          </span>
        </p>
        <div className="fdlg__actions">
          {/* Exam-session passes are no longer offered (D1): every dialog points to the Student Plans. */}
          <Link href={planHref()} className="btn btn--primary btn--md">
            See {STUDENT_PLANS}
            <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
          </Link>
          {content.sample && !hideSample ? (
            <Link href={content.sample.href} className="btn btn--outline btn--md">
              {content.sample.label}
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
