"use client";

import { CONTENT_STATES, type ContentState } from "@/data/admin/lifecycle";
import { ModalDialog } from "@papacambridge/ui";
import { CircleAlert, RefreshCw } from "lucide-react";
import { useId, type ReactNode } from "react";

/** The page's title block: an eyebrow (the sidebar group), the title, one line, and its actions. */
export function PageHeader({ eyebrow, title, lede, actions }: { eyebrow: string; title: string; lede?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="aph">
      <div className="aph__text">
        <p className="aph__eyebrow">{eyebrow}</p>
        <h1 className="aph__title" tabIndex={-1}>
          {title}
        </h1>
        {lede ? <p className="aph__lede">{lede}</p> : null}
      </div>
      {actions ? <div className="aph__actions">{actions}</div> : null}
    </div>
  );
}

/** A titled part of a page. Each section loads, fails and retries on its own. */
export function Section({ title, sub, action, children, className }: { title: string; sub?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  const id = useId();
  return (
    <section className={className ? `asec ${className}` : "asec"} aria-labelledby={id}>
      <div className="asec__head">
        <h2 className="asec__title" id={id}>
          {title}
        </h2>
        {sub ? <span className="asec__sub">{sub}</span> : null}
        {action}
      </div>
      {children}
    </section>
  );
}

/** Every screen that shows fixtures says so. */
export function SampleTag() {
  return <span className="tag tag--amber">Sample data</span>;
}

/** A lifecycle state as a dot or ring plus the word: colour never carries it alone. */
export function StatusLabel({ state }: { state: ContentState }) {
  const info = CONTENT_STATES[state];
  return (
    <span className="astatus" data-tone={info.tone} data-mark={info.mark}>
      <span className="astatus__mark" aria-hidden="true" />
      {info.label}
    </span>
  );
}

/** Skeleton rows for a list that is still loading; the rest of the page stays usable. */
export function SkeletonRows({ rows = 5, label }: { rows?: number; label: string }) {
  return (
    <div role="status" aria-busy="true" aria-label={label}>
      {Array.from({ length: rows }, (_, index) => (
        <div className="askel-row" key={index} aria-hidden="true">
          <span className="askel pc-shimmer" style={{ width: "34%" }} />
          <span className="askel pc-shimmer" style={{ width: "18%" }} />
          <span className="askel pc-shimmer" style={{ width: "14%" }} />
        </div>
      ))}
    </div>
  );
}

/** A section that failed: what failed, that the rest still works, and a retry. */
export function SectionError({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <div className="aerr" role="alert">
      <CircleAlert width={20} height={20} strokeWidth={2} aria-hidden="true" />
      <p>
        <b>{what} didn’t load.</b> The rest of this page still works.
      </p>
      <button type="button" className="btn btn--neutral btn--sm" onClick={onRetry}>
        <RefreshCw width={16} height={16} strokeWidth={2} aria-hidden="true" />
        Try again
      </button>
    </div>
  );
}

export interface PlannedAction {
  readonly label: string;
  readonly phase: string;
}

/**
 * The honest answer for an action whose module is not built: which phase adds it, and that nothing
 * was created or changed. Focus returns to the button that opened it.
 */
export function PlannedDialog({ action, onClose }: { action: PlannedAction | null; onClose: () => void }) {
  return (
    <ModalDialog
      open={action !== null}
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={action?.label ?? "Not built yet"}
      description={action ? `Planned for Phase ${action.phase}.` : undefined}
    >
      <div className="px-6 pt-4 pb-6">
        <p className="text-[15px] leading-[22px] text-text-2">
          This is not built yet, so nothing was created or changed. It arrives with the module that holds it, after the owner approves that phase.
        </p>
        <div className="mt-6 flex justify-end">
          <button type="button" className="btn btn--primary btn--sm" onClick={onClose}>
            OK
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
