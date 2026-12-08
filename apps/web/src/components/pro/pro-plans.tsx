"use client";

import { DEFAULT_DURATION, getDuration, isDurationId, type DurationId } from "@/data/pro";
import { replaceSearchParams } from "@/lib/url-state";
import { ArrowRight } from "lucide-react";
import dynamic from "next/dynamic";
import { useState, useSyncExternalStore } from "react";
import { DurationPicker } from "./duration-picker";

const noopSubscribe = () => () => {};
const loadDialog = () => import("./pro-summary-dialog");
// The summary dialog loads on first use (or when the button is hovered or focused).
const ProSummaryDialog = dynamic(() => loadDialog().then((module) => module.ProSummaryDialog), { ssr: false });

function readUrlDuration(): DurationId | null {
  const value = new URLSearchParams(window.location.search).get("duration");
  return isDurationId(value) ? value : null;
}

/**
 * Durations, then what is selected, then "Review access", which opens a labelled prototype summary
 * (never a payment). The choice is kept in the URL (`?duration=`), so refresh and Back keep it.
 */
export function ProPlans() {
  const fromUrl = useSyncExternalStore(noopSubscribe, readUrlDuration, () => null);
  const [picked, setPicked] = useState<DurationId | null>(null);
  const [open, setOpen] = useState(false);
  const [requested, setRequested] = useState(false);
  const value = picked ?? fromUrl ?? DEFAULT_DURATION;
  const chosen = getDuration(value);

  const choose = (next: DurationId) => {
    setPicked(next);
    replaceSearchParams({ duration: next === DEFAULT_DURATION ? null : next });
  };

  return (
    <div className="pro-plans">
      <div className="pro-plans__bar">
        <p className="pro-plans__note">One-time payment · Fixed period · No automatic renewal</p>
        <p className="pro-plans__sample">
          <span className="tag tag--amber">Sample</span>
          Durations are examples, not decided. No price or currency is set.
        </p>
      </div>

      <DurationPicker value={value} onChange={choose} />

      <div className="pro-pick">
        <p className="pro-pick__text">
          <span className="pro-pick__label">Selected</span>
          <b>{chosen.label}</b>
          <span aria-hidden="true"> · </span>
          <span>One-time payment, price not set</span>
          <span aria-hidden="true"> · </span>
          <span>No automatic renewal</span>
        </p>
        <button
          type="button"
          className="btn btn--primary pro-pick__cta"
          aria-haspopup="dialog"
          onPointerEnter={() => void loadDialog()}
          onFocus={() => void loadDialog()}
          onClick={() => {
            setRequested(true);
            setOpen(true);
          }}
        >
          Review {chosen.label} of Pro
          <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
      <p className="sample-note pro-pick__why">
        Prototype: Pro can&rsquo;t be bought here. Reviewing shows a summary only; no payment details are asked for.
      </p>

      {requested ? <ProSummaryDialog open={open} onOpenChange={setOpen} duration={value} /> : null}
    </div>
  );
}
