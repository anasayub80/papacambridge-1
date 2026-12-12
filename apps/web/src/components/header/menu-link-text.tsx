import type { NavLink } from "./nav-data";

/** A menu link's text: the label and an optional muted line under it. */
export function MenuLinkText({ link }: { link: NavLink }) {
  return (
    <>
      {link.label}
      {link.sub ? <small>{link.sub}</small> : null}
    </>
  );
}
