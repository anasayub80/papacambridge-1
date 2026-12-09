"use client";

import {
  AVAILABILITY_LABELS,
  packageAvailability,
  plural,
  SAMPLE_TODAY,
  unavailableReason,
  type ProSessionPackage,
} from "@/data/pro-sessions";
import { daysBetween, formatDay } from "@/lib/calendar-date";
import { useRadioGroup } from "@papacambridge/ui";
import { Check, CircleCheck } from "lucide-react";
import type { ReactNode } from "react";

/** Days of access a purchase on `today` would give, both days included. */
export function accessDaysIfBought(pkg: ProSessionPackage, today: string = SAMPLE_TODAY): number {
  return Math.max(0, daysBetween(today, pkg.accessUntil) + 1);
}

export interface SessionPickerProps {
  /** Packages that can be chosen (on sale). Anything else is listed by `ClosedSessions`. */
  packages: readonly ProSessionPackage[];
  value: string;
  onChange: (next: string) => void;
  /** "cards" on the Pro page; "rows" inside the choose-another-session dialog. */
  variant?: "cards" | "rows";
  /** Rows only: an extra line under an option. */
  detail?: (pkg: ProSessionPackage) => ReactNode;
  label?: string;
  today?: string;
}

/**
 * The exam-session choice: one named radiogroup (one Tab stop, arrows move and select). Cards adapt
 * the reference pricing cards; nothing is promoted, every session is a sample, and each states its
 * own last day of access, which never depends on when it is bought.
 */
export function SessionPicker({
  packages,
  value,
  onChange,
  variant = "cards",
  detail,
  label = "Pro exam session",
  today = SAMPLE_TODAY,
}: SessionPickerProps) {
  const ids = packages.map((pkg) => pkg.id);
  const radio = useRadioGroup({ values: ids, value, onChange });

  if (variant === "rows") {
    return (
      <div role="radiogroup" aria-label={label} className="pdur-rows">
        {packages.map((pkg) => {
          const on = pkg.id === value;
          return (
            <button key={pkg.id} type="button" className="pdur-row" {...radio(pkg.id)} onClick={() => onChange(pkg.id)}>
              <span className="pdur-row__dot" aria-hidden="true">
                {on ? <Check width={14} height={14} strokeWidth={3} /> : null}
              </span>
              <span className="pdur-row__text">
                <b>{pkg.name}</b>
                <small>
                  Access until {formatDay(pkg.accessUntil)} · {plural(accessDaysIfBought(pkg, today), "day")} if bought today
                </small>
                {detail ? <small>{detail(pkg)}</small> : null}
              </span>
              <span className="tag tag--amber">Sample</span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div role="radiogroup" aria-label={label} className="pdur" data-count={Math.min(packages.length, 3)}>
      {packages.map((pkg) => {
        const on = pkg.id === value;
        return (
          <article key={pkg.id} className="pdur__card" data-selected={on ? "" : undefined}>
            <p className="pdur__eyebrow">
              {pkg.session.label} {pkg.session.year} exams
              <span className="tag tag--amber">Sample</span>
            </p>
            <h3 className="pdur__name">{pkg.name}</h3>
            <p className="pdur__until">
              Access until <b>{formatDay(pkg.accessUntil)}</b>
            </p>
            <p className="pdur__desc">
              That day included, whenever you buy it. Bought today, that&rsquo;s {plural(accessDaysIfBought(pkg, today), "day")}{" "}
              of access.
            </p>
            <div className="pdur__pricebox">
              <p className="pdur__price">Price not set</p>
              <p className="pdur__billed">One-time payment · no automatic renewal</p>
            </div>
            <button
              type="button"
              className={`btn btn--block ${on ? "btn--primary" : "btn--neutral"} pdur__choose`}
              {...radio(pkg.id)}
              onClick={() => onChange(pkg.id)}
            >
              {on ? <Check width={18} height={18} strokeWidth={2.4} aria-hidden="true" /> : null}
              {on ? `${pkg.name} selected` : `Choose ${pkg.name}`}
            </button>
            <p className="pdur__base">
              <CircleCheck width={20} height={20} strokeWidth={1.8} aria-hidden="true" />
              Every session
            </p>
            <ul className="pdur__feats">
              <li>
                <Check width={18} height={18} strokeWidth={2.2} aria-hidden="true" />
                <span>
                  The four Pro benefits until <b>{formatDay(pkg.accessUntil)}</b>
                </span>
              </li>
              <li>
                <Check width={18} height={18} strokeWidth={2.2} aria-hidden="true" />
                <span>On sale until {formatDay(pkg.sales.until)}</span>
              </li>
              <li>
                <Check width={18} height={18} strokeWidth={2.2} aria-hidden="true" />
                <span>Buy another session only if you choose</span>
              </li>
            </ul>
          </article>
        );
      })}
    </div>
  );
}

/**
 * Sessions that can't be chosen today (not on sale yet, sales over, ended), as plain rows with the
 * reason: never a disabled radio, so the choice above keeps one Tab stop.
 */
export function ClosedSessions({
  packages,
  title = "Other sessions",
  currentId,
  today = SAMPLE_TODAY,
  headingLevel = 3,
}: {
  packages: readonly ProSessionPackage[];
  title?: string;
  /** Marks the student's own pass. */
  currentId?: string | null;
  today?: string;
  headingLevel?: 2 | 3;
}) {
  if (packages.length === 0) return null;
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <section className="pclosed" aria-label={title}>
      <Heading className="pclosed__h">{title}</Heading>
      <ul className="pclosed__list">
        {packages.map((pkg) => (
          <li key={pkg.id} className="pclosed__row" data-availability={packageAvailability(pkg, today)}>
            <span className="pclosed__text">
              <b>
                {pkg.name}
                {pkg.id === currentId ? " · your pass" : ""}
              </b>
              <small>
                {unavailableReason(pkg, today)} Access until {formatDay(pkg.accessUntil)}.
              </small>
            </span>
            <span className="tag">{AVAILABILITY_LABELS[packageAvailability(pkg, today)]}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
