"use client";

import { useCart } from "@/context/cart-provider";
import { getDuration, returnLabel, type DurationId, type SampleAccess } from "@/data/pro";
import { routes } from "@/lib/routes";
import { ModalDialog } from "@papacambridge/ui";
import { Check, Info, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { AccessSummary } from "./access-summary";
import { useReturnPath } from "./return-to-study";

export interface ProSummaryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  duration: DurationId;
  /** Extension prototype: the sample pass being extended or bought again. */
  current?: SampleAccess | null;
  mode?: "new" | "extend" | "again";
}

const TITLES = {
  new: "Review your Pro access",
  extend: "Review your extension",
  again: "Review buying Pro again",
} as const;

/**
 * A labelled prototype summary before the cart: what was chosen, the one-time payment and the
 * dates. A new pass can be added to the cart for the demo checkout (Phase 1A.7; one Pro line at a
 * time, so another duration replaces it); extending or buying again stays a preview with payment
 * disabled. Nothing is collected here. Closing returns focus to the button that opened it.
 */
export function ProSummaryDialog({ open, onOpenChange, duration, current = null, mode = "new" }: ProSummaryDialogProps) {
  const back = useReturnPath();
  const { addItem } = useCart();
  // Which duration was just added (so the confirmation goes away if another one is chosen).
  const [added, setAdded] = useState<DurationId | null>(null);
  const isAdded = open && added === duration;
  // The Add button is replaced by the confirmation: move focus to its first link, not the page.
  const goRef = useRef<HTMLAnchorElement>(null);
  return (
    <ModalDialog
      open={open}
      onOpenChange={onOpenChange}
      title={TITLES[mode]}
      description="Prototype summary · no payment is taken"
      className="max-w-[560px]!"
    >
      <div className="psum">
        <AccessSummary duration={duration} current={current} mode={mode} />
        <p className="note psum__note">
          <Info width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
          <span>
            Sample dates count from 8 December 2026, the prototype&rsquo;s fixed &ldquo;today&rdquo;. Prices, currency and
            the exact start and end rules are not decided.
          </span>
        </p>
        {mode === "new" ? (
          <div className="psum__pay">
            {isAdded ? (
              <>
                <p className="psum__added" role="status">
                  <Check width={18} height={18} strokeWidth={2.2} aria-hidden="true" />
                  {getDuration(duration).label} of Pro is in your cart.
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
                aria-describedby="psum-why"
                onClick={() => {
                  addItem(
                    {
                      id: "pro",
                      kind: "pro",
                      title: "PapaCambridge Pro",
                      boardCode: "",
                      category: "Pro access",
                      context: "Board coverage not decided",
                      duration,
                      href: `${routes.pro()}?duration=${duration}#plans`,
                    },
                    { open: false },
                  );
                  setAdded(duration);
                  requestAnimationFrame(() => goRef.current?.focus());
                }}
              >
                <ShoppingBag width={18} height={18} strokeWidth={2} aria-hidden="true" />
                Add to cart
              </button>
            )}
            <p id="psum-why" className="sample-note">
              Prototype: the cart and demo checkout show sample amounts only. No card or account details are taken, nothing
              is charged and no access is granted.
            </p>
          </div>
        ) : (
          <div className="psum__pay">
            <button type="button" className="btn btn--primary btn--block" disabled aria-describedby="psum-why">
              Continue to payment
            </button>
            <p id="psum-why" className="sample-note">
              Payment isn&rsquo;t available in this prototype. No card or account details are asked for, and no access is
              granted.
            </p>
          </div>
        )}
        <div className="psum__actions">
          <button type="button" className="btn btn--outline btn--md" onClick={() => onOpenChange(false)}>
            {mode === "new" ? "Change duration" : "Back to access"}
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
