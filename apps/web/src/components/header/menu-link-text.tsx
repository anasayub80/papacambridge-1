import type { NavLink } from "./nav-data";
import { WithPremiumMark } from "./premium-mark";

/**
 * A menu link's text: the label, the crown when it is premium, and an optional muted line under it.
 * The phone and tablet sheet leaves the line out (`withSub={false}`, owner brief, 19 Dec 2026): it
 * shows only the names; the header drawer keeps the descriptions.
 */
export function MenuLinkText({ link, withSub = true }: { link: NavLink; withSub?: boolean }) {
  return (
    <>
      {link.premium ? <WithPremiumMark label={link.label} /> : link.label}
      {withSub && link.sub ? <small>{link.sub}</small> : null}
    </>
  );
}
