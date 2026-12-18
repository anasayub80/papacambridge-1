import { Crown } from "lucide-react";

/**
 * The menus' premium mark (owner brief, 18 Dec 2026): the plans page's crown (Ultra's "A* Pass" tag),
 * bare, with no container or fill, in the accent text colour. Decorative: the label beside it already
 * says Premium, so it is hidden from assistive technology.
 */
export function PremiumMark({ size = 16 }: { size?: number }) {
  return <Crown className="premium-mark" width={size} height={size} strokeWidth={2} aria-hidden="true" data-premium-mark="" />;
}
