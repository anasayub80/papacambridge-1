"use client";

import { PRO_DURATIONS, type DurationId } from "@/data/pro";
import { useRadioGroup } from "@papacambridge/ui";
import { Check, CircleCheck } from "lucide-react";
import type { ReactNode } from "react";

const IDS = PRO_DURATIONS.map((duration) => duration.id);

export interface DurationPickerProps {
  value: DurationId;
  onChange: (next: DurationId) => void;
  /** "cards" on the Pro page; "rows" inside the extension dialog. */
  variant?: "cards" | "rows";
  /** Rows only: a line under each option, e.g. its sample end date. */
  detail?: (id: DurationId) => ReactNode;
  label?: string;
}

/**
 * The access-duration choice: one named radiogroup (one Tab stop, arrows move and select).
 * Cards adapt the reference pricing cards; nothing is promoted, and every duration is a sample.
 */
export function DurationPicker({ value, onChange, variant = "cards", detail, label = "Pro access duration" }: DurationPickerProps) {
  const radio = useRadioGroup({ values: IDS, value, onChange });

  if (variant === "rows") {
    return (
      <div role="radiogroup" aria-label={label} className="pdur-rows">
        {PRO_DURATIONS.map((duration) => {
          const on = duration.id === value;
          return (
            <button
              key={duration.id}
              type="button"
              className="pdur-row"
              {...radio(duration.id)}
              onClick={() => onChange(duration.id)}
            >
              <span className="pdur-row__dot" aria-hidden="true">
                {on ? <Check width={14} height={14} strokeWidth={3} /> : null}
              </span>
              <span className="pdur-row__text">
                <b>{duration.label}</b>
                {detail ? <small>{detail(duration.id)}</small> : null}
              </span>
              <span className="tag tag--amber">Sample</span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div role="radiogroup" aria-label={label} className="pdur">
      {PRO_DURATIONS.map((duration) => {
        const on = duration.id === value;
        return (
          <article key={duration.id} className="pdur__card" data-selected={on ? "" : undefined}>
            <p className="pdur__eyebrow">
              {duration.eyebrow}
              <span className="tag tag--amber">Sample</span>
            </p>
            <h3 className="pdur__name">{duration.label}</h3>
            <p className="pdur__desc">{duration.summary}</p>
            <div className="pdur__pricebox">
              <p className="pdur__price">Price not set</p>
              <p className="pdur__billed">One-time payment · no automatic renewal</p>
            </div>
            <button
              type="button"
              className={`btn btn--block ${on ? "btn--primary" : "btn--neutral"} pdur__choose`}
              {...radio(duration.id)}
              onClick={() => onChange(duration.id)}
            >
              {on ? <Check width={18} height={18} strokeWidth={2.4} aria-hidden="true" /> : null}
              {on ? `${duration.label} selected` : `Choose ${duration.label}`}
            </button>
            <p className="pdur__base">
              <CircleCheck width={20} height={20} strokeWidth={1.8} aria-hidden="true" />
              Every duration
            </p>
            <ul className="pdur__feats">
              <li>
                <Check width={18} height={18} strokeWidth={2.2} aria-hidden="true" />
                <span>
                  Ends <b>{duration.label}</b> after it starts
                </span>
              </li>
              <li>
                <Check width={18} height={18} strokeWidth={2.2} aria-hidden="true" />
                <span>Your end date stays in view</span>
              </li>
              <li>
                <Check width={18} height={18} strokeWidth={2.2} aria-hidden="true" />
                <span>Extend or buy again only if you choose</span>
              </li>
            </ul>
          </article>
        );
      })}
    </div>
  );
}
