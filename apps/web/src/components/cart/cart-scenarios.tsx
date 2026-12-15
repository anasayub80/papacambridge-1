"use client";

import { useCart } from "@/context/cart-provider";
import { CART_RULES } from "@/data/commerce";
import { itemKind, type PrototypeCartItem } from "@/lib/cart-model";
import { demoOwnedStore, useDemoOwned } from "@/lib/demo-state";
import { routes } from "@/lib/routes";
import { useState } from "react";

/** A printed copy of a sample notes pack: physical products are NOT approved; this only shows how a
 *  quantity control and a conditional shipping step would look (checked against the catalog in tests). */
export const PRINTED_SAMPLE: PrototypeCartItem = {
  id: "caie-igcse-mathematics-0580-notes-and-books:printed",
  kind: "product",
  title: "Mathematics 0580 Premium Notes & Books",
  boardCode: "CAIE",
  board: "caie",
  category: "Premium Notes & Books",
  href: routes.product("caie-igcse-mathematics-0580-notes-and-books"),
  context: "IGCSE · Mathematics 0580",
  code: "0580",
  subject: "Mathematics",
  format: "printed",
  quantity: 1,
};

/** A PapaCambridge Pro line from before the Student Plans (here one saved when Pro was chosen by length): no longer offered (D1). */
export const LEGACY_PRO_LINE: PrototypeCartItem = {
  id: "pro",
  kind: "pro",
  title: "PapaCambridge Pro",
  boardCode: "",
  category: "Pro access",
  context: "Board coverage not decided",
  duration: "3m",
  href: "/pro?duration=3m#plans",
};

/**
 * Prototype scenarios for reviewers, collapsed at the foot of the cart: states the cart and demo
 * checkout must handle but that the sample catalog cannot produce by itself (a printed copy with a
 * quantity, an item the demo account already owns, a duplicate add, a PapaCambridge Pro line from
 * before the Student Plans). Visible in every build, like
 * the rest of this prototype, and labelled; it only changes this tab.
 */
export function CartScenarios() {
  const { items, addItem, clearCart } = useCart();
  const owned = useDemoOwned();
  const [status, setStatus] = useState("");
  const firstOwnable = items.find((item) => itemKind(item) !== "pro" && item.format !== "printed");
  const duplicate = items.find((item) => itemKind(item) !== "pro");

  return (
    <details className="scen">
      <summary>
        Prototype scenarios <span className="tag tag--amber">For review</span>
      </summary>
      <div className="scen__body">
        <p className="sample-note">
          Preview states the cart and the demo checkout handle. These are not business rules (they live in{" "}
          <code>data/commerce.ts</code>) and only change this tab.
        </p>
        <div className="scen__actions">
          <button
            type="button"
            className="btn btn--neutral btn--sm"
            onClick={() => {
              addItem(PRINTED_SAMPLE, { open: false });
              setStatus("Added a sample printed copy. It has a quantity control, and checkout asks for a demo delivery address.");
            }}
          >
            Add a printed copy
          </button>
          <button
            type="button"
            className="btn btn--neutral btn--sm"
            onClick={() => {
              addItem(LEGACY_PRO_LINE, { open: false });
              setStatus(
                "Added a PapaCambridge Pro line from before the Student Plans. It shows as no longer offered, has no amount and holds checkout until you remove it; your other lines are kept.",
              );
            }}
          >
            Add an old Pro line
          </button>
          <button
            type="button"
            className="btn btn--neutral btn--sm"
            aria-disabled={!duplicate}
            onClick={() => {
              if (!duplicate) return setStatus("Add a product or course first.");
              addItem(duplicate, { open: false });
              setStatus(
                duplicate.format === "printed"
                  ? "Added the printed copy again: its quantity went up by one."
                  : `“${duplicate.title}” was already in your cart, so its line was updated instead of adding a second copy.`,
              );
            }}
          >
            Add an item twice
          </button>
          {owned.length > 0 ? (
            <button
              type="button"
              className="btn btn--neutral btn--sm"
              onClick={() => {
                demoOwnedStore.write(null);
                setStatus("Cleared: the demo account owns nothing.");
              }}
            >
              Clear “already owned”
            </button>
          ) : (
            <button
              type="button"
              className="btn btn--neutral btn--sm"
              aria-disabled={!firstOwnable}
              onClick={() => {
                if (!firstOwnable) return setStatus("Add a product or course first.");
                demoOwnedStore.write([firstOwnable.id]);
                setStatus(
                  CART_RULES.ownedItems === "block-checkout"
                    ? `The demo account now “owns” ${firstOwnable.title}. Its line is flagged and the demo order is blocked until you remove it.`
                    : `The demo account now “owns” ${firstOwnable.title}. Its line is flagged.`,
                );
              }}
            >
              Mark one as already owned
            </button>
          )}
          <button
            type="button"
            className="btn btn--neutral btn--sm"
            aria-disabled={items.length === 0}
            onClick={() => {
              if (items.length === 0) return setStatus("The cart is already empty.");
              clearCart();
              setStatus("Emptied the cart.");
            }}
          >
            Empty the cart
          </button>
        </div>
        <p className="scen__status" role="status">
          {status}
        </p>
      </div>
    </details>
  );
}
