import { ThemeArt } from "./theme-art";

/*
 * Shared by the homepage Pro band (a client module) and the /pro page (a server component), so it
 * lives outside home-bands.tsx: a server component cannot read plain values from a client module.
 */

// Only confirmed Pro rules (docs/PRODUCT.md §2). Sessions, boards and prices are undecided.
export const PRO_RULES = [
  "One-time payment for an exam-session pass",
  "Access until your session's date, which is always visible",
  "Nothing renews automatically; choose another session only if you want to",
] as const;

/** Student Plans artwork: the laptop illustration with a sample access card that shows the last day of access. */
export function ProVisual() {
  return (
    <figure className="pro-art">
      <div className="pro-art__plate">
        <ThemeArt name="proLaptop" className="pro-art__img" />
        <div className="pro-art__card" aria-hidden="true">
          <span className="pro-art__tags">
            <span className="tag tag--navy">Student Plan</span>
            <span className="tag tag--amber">Sample</span>
          </span>
          <b>Access until 30 June 2027</b>
          <span>One payment · No automatic renewal</span>
          <span className="pro-art__meter">
            <i />
          </span>
        </div>
      </div>
      <figcaption>Sample preview: the session&rsquo;s last day of access stays in view.</figcaption>
    </figure>
  );
}
