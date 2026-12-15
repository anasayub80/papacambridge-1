import dynamic from "next/dynamic";
import Link from "next/link";

/* Only the tab title needs parent code; it loads behind the same production check as every portal route. */
const PortalTitle =
  process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"
    ? dynamic(() => import("@/components/parent/parts").then((module) => module.PortalTitle))
    : null;

/** S23: a /parent address that does not exist, inside the portal shell. */
export default function ParentNotFound() {
  return (
    <div className="gd-center">
      {PortalTitle ? <PortalTitle parts={["Page not found"]} /> : null}
      <header className="gd-head">
        <p className="gd-head__eyebrow">Not found</p>
        <div className="gd-head__row">
          <h1 className="gd-head__title">There is no page here</h1>
        </div>
        <p className="gd-head__lede">Check the address, or go back to the portal home.</p>
        <p className="gd-head__cta">
          <Link className="btn btn--primary" href="/parent">
            Portal home
          </Link>
        </p>
      </header>
    </div>
  );
}
