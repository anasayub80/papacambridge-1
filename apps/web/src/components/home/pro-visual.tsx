import { ThemeArt } from "./theme-art";
import { PLAN_ACCESS_UNTIL } from "@/data/student-plans";

/* The homepage Student Plans band's artwork (the /pro page that also used it is retired, D1). */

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
          <b>Access until {PLAN_ACCESS_UNTIL}</b>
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
