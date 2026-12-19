import { Crown } from "lucide-react";

/**
 * The menus' premium mark (owner brief, 18 Dec 2026): the plans page's crown (Ultra's "A* Pass" tag),
 * bare, with no container or fill, in the accent text colour. Decorative: the label beside it already
 * says Premium, so it is hidden from assistive technology.
 */
export function PremiumMark({ size = 16 }: { size?: number }) {
  return <Crown className="premium-mark" width={size} height={size} strokeWidth={2} aria-hidden="true" data-premium-mark="" />;
}

/**
 * A label with the crown after it, the crown held to the label's last word so it never wraps onto a
 * line of its own (the phone and tablet sheet's 18px names wrap in narrow columns; 19 Dec 2026).
 */
export function WithPremiumMark({ label, size }: { label: string; size?: number }) {
  const cut = label.lastIndexOf(" ") + 1;
  return (
    <>
      {label.slice(0, cut)}
      <span className="premium-glue">
        {label.slice(cut)}
        <PremiumMark size={size} />
      </span>
    </>
  );
}
