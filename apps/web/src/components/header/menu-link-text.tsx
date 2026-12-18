import type { NavLink } from "./nav-data";
import { PremiumMark } from "./premium-mark";

/** A menu link's text: the label, the crown when it is premium, and an optional muted line under it. */
export function MenuLinkText({ link }: { link: NavLink }) {
  return (
    <>
      {link.label}
      {link.premium ? <PremiumMark /> : null}
      {link.sub ? <small>{link.sub}</small> : null}
    </>
  );
}
