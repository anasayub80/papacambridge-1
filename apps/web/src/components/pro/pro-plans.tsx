"use client";

import { LEGACY_DURATION_PARAM, SESSION_PARAM } from "@/lib/pro-links";
import {
  defaultPackage,
  getPackage,
  isOnSale,
  packageAvailability,
  PRO_PACKAGES,
  purchasablePackages,
  SAMPLE_TODAY,
  unavailableReason,
} from "@/data/pro-sessions";
import { formatDay } from "@/lib/calendar-date";
import { replaceSearchParams } from "@/lib/url-state";
import { ArrowRight, Info } from "lucide-react";
import dynamic from "next/dynamic";
import { useState, useSyncExternalStore } from "react";
import { ClosedSessions, SessionPicker } from "./session-picker";

const noopSubscribe = () => () => {};
const loadDialog = () => import("./pro-summary-dialog");
// The summary dialog loads on first use (or when the button is hovered or focused).
const ProSummaryDialog = dynamic(() => loadDialog().then((module) => module.ProSummaryDialog), { ssr: false });

interface UrlChoice {
  readonly session: string | null;
  readonly legacyDuration: boolean;
}

const NO_CHOICE: UrlChoice = { session: null, legacyDuration: false };
let lastSearch = "";
let lastChoice: UrlChoice = NO_CHOICE;

/** `?session=` and the pre-1B.2 `?duration=`, read once the page is hydrated (stable snapshot). */
function readUrlChoice(): UrlChoice {
  const search = window.location.search;
  if (search !== lastSearch) {
    const params = new URLSearchParams(search);
    lastSearch = search;
    lastChoice = { session: params.get(SESSION_PARAM), legacyDuration: params.has(LEGACY_DURATION_PARAM) };
  }
  return lastChoice;
}

/** What to tell a student whose link asked for something that can't be chosen. */
function urlNotice(choice: UrlChoice, today: string): string | null {
  if (choice.session !== null) {
    const pkg = getPackage(choice.session);
    if (!pkg) return "That Pro session isn’t available. Choose a session below.";
    if (!isOnSale(pkg, today)) return `The ${pkg.name} is no longer on sale. ${unavailableReason(pkg, today)} Choose another session below.`;
    return null;
  }
  if (choice.legacyDuration) {
    return "Pro is now sold by exam session, not by length. Your earlier choice hasn’t been carried over: choose a session below.";
  }
  return null;
}

/**
 * The sessions on sale, then what is selected, then "Review", which opens a labelled prototype
 * summary (never a payment). The choice is kept in the URL (`?session=`), so refresh and Back keep
 * it. A session that isn't on sale, an unknown one, or an old `?duration=` link is never turned
 * into a package: the page says so and the student chooses.
 */
export function ProPlans({ today = SAMPLE_TODAY }: { today?: string }) {
  const fromUrl = useSyncExternalStore(noopSubscribe, readUrlChoice, () => NO_CHOICE);
  const [picked, setPicked] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [requested, setRequested] = useState(false);
  const onSale = purchasablePackages(today);
  const fallback = defaultPackage(today);
  const urlPackage = fromUrl.session ? getPackage(fromUrl.session) : null;
  const value = picked ?? (urlPackage && isOnSale(urlPackage, today) ? urlPackage.id : (fallback?.id ?? null));
  const chosen = value ? getPackage(value) : null;
  const notice = picked ? null : urlNotice(fromUrl, today);
  const others = PRO_PACKAGES.filter((pkg) => {
    const availability = packageAvailability(pkg, today);
    return availability === "upcoming" || availability === "sales-ended";
  });

  const choose = (next: string) => {
    setPicked(next);
    replaceSearchParams({ [SESSION_PARAM]: next === fallback?.id ? null : next, [LEGACY_DURATION_PARAM]: null });
  };

  return (
    <div className="pro-plans">
      <div className="pro-plans__bar">
        <p className="pro-plans__note">One-time payment · Access until your session&rsquo;s date · No automatic renewal</p>
        <p className="pro-plans__sample">
          <span className="tag tag--amber">Sample</span>
          Sessions and dates are examples, not decided. No price or currency is set.
        </p>
      </div>

      {notice ? (
        <p className="note pro-plans__notice" role="status">
          <Info width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
          <span>{notice}</span>
        </p>
      ) : null}

      {chosen && value ? (
        <>
          <SessionPicker packages={onSale} value={value} onChange={choose} today={today} />

          <div className="pro-pick">
            <p className="pro-pick__text">
              <span className="pro-pick__label">Selected</span>
              <b>{chosen.name}</b>
              <span aria-hidden="true"> · </span>
              <span>Access until {formatDay(chosen.accessUntil)}</span>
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
              Review {chosen.name}
              <ArrowRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
          <p className="sample-note pro-pick__why">
            Prototype: Pro can&rsquo;t be bought here. Reviewing shows a summary only; no payment details are asked for.
          </p>
        </>
      ) : (
        <p className="note pro-plans__notice">
          <Info width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
          <span>No Pro session is on sale on {formatDay(today)}.</span>
        </p>
      )}

      <ClosedSessions packages={others} title="Other sessions" today={today} />

      {requested && chosen ? <ProSummaryDialog open={open} onOpenChange={setOpen} pkg={chosen} /> : null}
    </div>
  );
}
