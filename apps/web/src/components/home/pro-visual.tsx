import { ThemeArt } from "./theme-art";

/*
 * Shared by the homepage Pro band (a client module) and the /pro page (a server component), so it
 * lives outside home-bands.tsx: a server component cannot read plain values from a client module.
 */

// Only confirmed Pro rules (docs/PRODUCT.md §2). Tools, boards, durations and price are undecided.
export const PRO_BENEFITS = [
  "One-time payment for a fixed access period",
  "Your access end date is always visible",
  "Nothing renews automatically; extend or buy again only if you choose",
] as const;

/** Pro artwork: the laptop illustration with a sample access card that shows the end date. */
export function ProVisual() {
  return (
    <figure className="pro-art">
      <div className="pro-art__plate">
        <ThemeArt name="proLaptop" className="pro-art__img" />
        <div className="pro-art__card" aria-hidden="true">
          <span className="pro-art__tags">
            <span className="tag tag--navy">Pro access</span>
            <span className="tag tag--amber">Sample</span>
          </span>
          <b>Access until 14 June</b>
          <span>Fixed period · No automatic renewal</span>
          <span className="pro-art__meter">
            <i />
          </span>
        </div>
      </div>
      <figcaption>Sample preview: the access end date stays in view.</figcaption>
    </figure>
  );
}
