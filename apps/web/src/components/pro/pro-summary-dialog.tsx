"use client";

import { useCart } from "@/context/cart-provider";
import { returnLabel } from "@/lib/pro-links";
import { SAMPLE_TODAY, type ProSessionPackage } from "@/data/pro-sessions";
import { proCartLine } from "@/lib/cart-lines";
import { formatDay } from "@/lib/calendar-date";
import { routes } from "@/lib/routes";
import { ModalDialog } from "@papacambridge/ui";
import { Check, Info, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { AccessSummary } from "./access-summary";
import { useReturnPath } from "./return-to-study";

/**
 * Add to cart, then Go to demo checkout / View cart (Phase 1A.7; one Pro line at a time, so
 * another session replaces it). With `blockedReason` the button stays disabled and says why.
 */
export function ProCartAction({ pkg, blockedReason = null, idBase }: { pkg: ProSessionPackage; blockedReason?: string | null; idBase: string }) {
  const { addItem } = useCart();
  // Which package was just added (so the confirmation goes away if another one is chosen).
  const [added, setAdded] = useState<string | null>(null);
  // The Add button is replaced by the confirmation: move focus to its first link, not the page.
  const goRef = useRef<HTMLAnchorElement>(null);
  const whyId = `${idBase}-why`;
  return (
    <div className="psum__pay">
      {added === pkg.id ? (
        <>
          <p className="psum__added" role="status">
            <Check width={18} height={18} strokeWidth={2.2} aria-hidden="true" />
            The {pkg.name} pass is in your cart.
          </p>
          <Link ref={goRef} href={routes.checkout()} className="btn btn--primary btn--block">
            Go to demo checkout
          </Link>
          <Link href={routes.cart()} className="btn btn--outline btn--block">
            View cart
          </Link>
        </>
      ) : (
        <button
          type="button"
          className="btn btn--primary btn--block"
          aria-describedby={whyId}
          disabled={blockedReason !== null}
          onClick={() => {
            addItem(proCartLine(pkg), { open: false });
            setAdded(pkg.id);
            requestAnimationFrame(() => goRef.current?.focus());
          }}
        >
          <ShoppingBag width={18} height={18} strokeWidth={2} aria-hidden="true" />
          Add to cart
        </button>
      )}
      <p id={whyId} className="sample-note">
        {blockedReason ??
          "Prototype: the cart and demo checkout show sample amounts only. No card or account details are taken, nothing is charged and no access is granted."}
      </p>
    </div>
  );
}

export interface ProSummaryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pkg: ProSessionPackage;
}

/**
 * A labelled prototype summary before the cart: the session, the one-time payment and its last
 * day. Nothing is collected here. Closing returns focus to the button that opened it.
 */
export function ProSummaryDialog({ open, onOpenChange, pkg }: ProSummaryDialogProps) {
  const back = useReturnPath();
  return (
    <ModalDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Review your Pro session"
      description="Prototype summary · no payment is taken"
      className="max-w-[560px]!"
    >
      <div className="psum">
        <AccessSummary pkg={pkg} />
        <p className="note psum__note">
          <Info width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
          <span>
            Sessions and dates are samples; &ldquo;today&rdquo; is fixed at {formatDay(SAMPLE_TODAY)}. Prices, currency,
            board coverage and the cut-off time zone are not decided.
          </span>
        </p>
        <ProCartAction pkg={pkg} idBase="psum" />
        <div className="psum__actions">
          <button type="button" className="btn btn--outline btn--md" onClick={() => onOpenChange(false)}>
            Change session
          </button>
          {back ? (
            <Link href={back} className="btn btn--neutral btn--md">
              {returnLabel(back)}
            </Link>
          ) : (
            <Link href={routes.boards()} className="btn btn--neutral btn--md">
              Keep studying
            </Link>
          )}
        </div>
      </div>
    </ModalDialog>
  );
}
