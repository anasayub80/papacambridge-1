"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { CHILD_SECTIONS, childHref, type ChildSectionId } from "./nav-config";

/**
 * The section row for one child (1D.1 §6): Overview, Progress, Results, Activity, Reports. Links
 * with `aria-current="page"` (they navigate, so they are not ARIA tabs); on a page inside a section
 * (one subject under Progress, 1D.4; one result or report, 1D.5) that section's link is
 * `aria-current="true"`. On phones it is a
 * sticky row that scrolls sideways, with the current section scrolled into view.
 */
export function SectionNav({ linkId, name, active, within = false }: { linkId: string; name: string | null; active: ChildSectionId | null; within?: boolean }) {
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const row = list.current;
    const current = row?.querySelector<HTMLElement>("[aria-current]");
    if (!row || !current) return;
    // Sideways only: never scrolls the page.
    const left = current.offsetLeft - 16;
    const right = current.offsetLeft + current.offsetWidth + 16;
    if (left < row.scrollLeft) row.scrollLeft = left;
    else if (right > row.scrollLeft + row.clientWidth) row.scrollLeft = right - row.clientWidth;
  }, [active, linkId]);
  return (
    <nav className="gd-nav" aria-label={name ? `${name}: sections` : "Child sections"}>
      <div className="gd-nav__in">
        <ul className="gd-nav__list" ref={list}>
          {CHILD_SECTIONS.map((section) => (
            <li key={section.id}>
              <Link className="gd-nav__link" href={childHref(linkId, section.id)} aria-current={section.id === active ? (within ? "true" : "page") : undefined}>
                {section.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
