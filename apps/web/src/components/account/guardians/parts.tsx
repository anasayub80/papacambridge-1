"use client";

import { PageHead, useSectionState } from "@/components/learner/parts";
import type { ShareCategory } from "@/lib/guardian-links/contract";
import { routes } from "@/lib/routes";
import { Checkbox } from "@papacambridge/ui/checkbox";
import { AlertCircle, Check, EyeOff } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import { ALWAYS_SHARED, NEVER_SHARED, STUDENT_CATEGORIES } from "./copy";
import type { GuardianLinks } from "./use-guardian-links";
import "./guardians.css";

/*
 * Parts of the student's Parents and guardians pages (Phase 1B.12B), in the 1B.10 account look:
 * plain titles over hairline rows, bare icons, the shared checkbox, and the theme's small type.
 */

// The reviewer's "Simulate the guardian's side" (T21): development builds with fixtures only. A
// production build drops it, even one built with the Parent / Guardian prototype.
const GuardianSim =
  process.env.NODE_ENV !== "production" && process.env.PC_FIXTURES === "1"
    ? dynamic(() => import("./guardian-sim").then((module) => module.GuardianSim), { ssr: false })
    : null;

export function ReviewerSim({ links, focus }: { links: GuardianLinks; focus?: string }) {
  return process.env.NODE_ENV !== "production" && process.env.PC_FIXTURES === "1" && GuardianSim ? <GuardianSim links={links} focus={focus} /> : null;
}

/** Moves focus to the page title once, after a page-changing action (when nothing else holds focus). */
export function useTitleFocus(ready: boolean): void {
  const done = useRef(false);
  useEffect(() => {
    if (!ready || done.current) return;
    done.current = true;
    const active = document.activeElement;
    if (active && active !== document.body) return;
    document.querySelector<HTMLElement>(".acc__main .lhead__title")?.focus({ preventScroll: false });
  }, [ready]);
}

/** Puts focus on the page title now (after an action on this page removed the control that had it). */
export function focusTitle(): void {
  window.setTimeout(() => document.querySelector<HTMLElement>(".acc__main .lhead__title")?.focus(), 0);
}

export function SampleTag() {
  return <span className="tag tag--amber">Sample</span>;
}

/**
 * One group of the section with its own loading and error state (T15, T16): the shell, the settings
 * column and the other groups stay as they are while this one loads, fails or is tried again.
 */
export function GroupState({
  id,
  title,
  links,
  rows = 2,
  children,
}: {
  id: string;
  title: string;
  links: GuardianLinks;
  rows?: number;
  children: ReactNode;
}) {
  const [state, retry] = useSectionState(links.status === "loading" ? "loading" : links.preview.sections);
  // Try again removes its own button: focus waits on the group's title while it loads, then moves to the
  // loaded group's title (the page title if the group comes back empty), never to the page body.
  const retried = useRef(false);
  useEffect(() => {
    if (state !== "ready" || !retried.current) return;
    retried.current = false;
    const heading = document.getElementById(id);
    if (!heading) return focusTitle();
    heading.tabIndex = -1;
    heading.focus();
  }, [state, id]);
  if (state === "ready") return <>{children}</>;
  return (
    <section className="acc-group" aria-labelledby={id} aria-busy={state === "loading" || undefined}>
      <div className="acc-group__head">
        <div className="acc-group__text">
          <h2 className="acc-group__title" id={id} tabIndex={-1}>
            {title}
          </h2>
        </div>
      </div>
      {state === "loading" ? (
        <div className="gl-skel">
          <p className="sr-only" role="status">
            Loading {title.toLowerCase()}
          </p>
          {Array.from({ length: rows }, (_, index) => (
            <div key={index} className="lskel lskel--row" />
          ))}
        </div>
      ) : (
        <div className="lsec__error" role="alert">
          <AlertCircle width={20} height={20} strokeWidth={1.9} aria-hidden="true" />
          <p>
            <b>{title} didn&rsquo;t load.</b> The rest of this page still works. This failure is simulated.
          </p>
          <button
            type="button"
            className="btn btn--neutral btn--sm"
            onClick={() => {
              retried.current = true;
              document.getElementById(id)?.focus();
              retry();
            }}
          >
            Try again
          </button>
        </div>
      )}
    </section>
  );
}

/**
 * The five categories as checkboxes, all ticked to start (the approved default: a link shares every
 * category until the student narrows it, G21). A fieldset whose legend names who will see them.
 */
export function ShareChoices({
  legend,
  value,
  onChange,
  idPrefix,
  disabled,
}: {
  legend: string;
  value: readonly ShareCategory[];
  onChange: (next: readonly ShareCategory[]) => void;
  idPrefix: string;
  disabled?: boolean;
}) {
  return (
    <fieldset className="gl-choices" disabled={disabled}>
      <legend className="gl-choices__legend">{legend}</legend>
      <p className="gl-choices__hint">All five are ticked to start. Untick anything you&rsquo;d rather keep to yourself.</p>
      <ul className="gl-choices__list">
        {STUDENT_CATEGORIES.map((category) => {
          const id = `${idPrefix}-${category.id}`;
          const checked = value.includes(category.id);
          return (
            <li key={category.id} className="gl-choice">
              <Checkbox
                id={id}
                checked={checked}
                disabled={disabled}
                aria-describedby={`${id}-detail`}
                onCheckedChange={(on) => onChange(on ? [...value, category.id] : value.filter((item) => item !== category.id))}
              />
              <span className="gl-choice__text">
                <label htmlFor={id} className="gl-choice__label">
                  {category.label}
                </label>
                <span id={`${id}-detail`} className="gl-choice__detail">
                  {category.detail}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
      {value.length === 0 ? <p className="gl-choices__hint">Nothing ticked: they&rsquo;ll still see what&rsquo;s under Always shared.</p> : null}
    </fieldset>
  );
}

/** What is always shared while linked, and what never is (approved 1B.12A §7.2). */
export function SharingLists({ headingLevel = 2 }: { headingLevel?: 2 | 3 }) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <div className="gl-lists">
      <div>
        <Heading className="gl-lists__title">Always shared, while you&rsquo;re linked</Heading>
        <ul className="gl-list">
          {ALWAYS_SHARED.map((item) => (
            <li key={item}>
              <Check width={16} height={16} strokeWidth={2} aria-hidden="true" />
              {item}
            </li>
          ))}
        </ul>
      </div>
      <div>
        <Heading className="gl-lists__title">Never shared, whatever you choose</Heading>
        <ul className="gl-list">
          {NEVER_SHARED.map((item) => (
            <li key={item}>
              <EyeOff width={16} height={16} strokeWidth={2} aria-hidden="true" />
              {item}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** One "not available" for an unknown, ended, withdrawn or another account's id (T14): it never says which. */
export function NotAvailable() {
  useTitleFocus(true);
  return (
    <div className="lpage">
      <PageHead title="This link isn’t available" lede="It may have ended, or the address may be wrong." />
      <p>
        <Link className="btn btn--neutral btn--md" href={routes.learnGuardians()}>
          Back to Parents and guardians
        </Link>
      </p>
    </div>
  );
}

/** "Prototype default" after a value that comes from G14's labelled defaults. */
export function DefaultTag() {
  return <span className="tag">Prototype default</span>;
}
