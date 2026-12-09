"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";

export interface FaqItem {
  readonly id: string;
  readonly q: string;
  readonly a: string;
  /** The answer depends on an owner decision that has not been made: shown with a "Not decided" tag. */
  readonly undecided?: boolean;
  /** An onward link under the answer (a page on this site). */
  readonly link?: { readonly href: string; readonly label: string };
}

/**
 * Questions as an accordion, adapted from the reference's FAQ: one button per question
 * (`aria-expanded`), panels that grow with `grid-template-rows`, and Expand all / Collapse all.
 * A closed panel is `inert`, so its text is skipped by Tab and screen readers until opened.
 */
export function ProFaq({ items }: { items: readonly FaqItem[] }) {
  const [open, setOpen] = useState<readonly boolean[]>(() => items.map(() => false));
  const uid = useId();
  const allOpen = open.every(Boolean);

  return (
    <div className="pfaq">
      <div className="pfaq__tools">
        <button type="button" className="pfaq__all" onClick={() => setOpen(items.map(() => !allOpen))}>
          {allOpen ? "Collapse all" : "Expand all"}
        </button>
      </div>
      <div className="pfaq__list">
        {items.map((item, index) => {
          const expanded = open[index] ?? false;
          return (
            <div key={item.id} className="pfaq__item" data-open={expanded ? "" : undefined} id={`faq-${item.id}`}>
              <h3>
                <button
                  type="button"
                  id={`${uid}-q${index}`}
                  aria-expanded={expanded}
                  aria-controls={`${uid}-a${index}`}
                  onClick={() => setOpen((prev) => prev.map((value, at) => (at === index ? !value : value)))}
                >
                  <span className="pfaq__q">
                    {item.q}
                    {item.undecided ? <span className="tag tag--amber pfaq__tag">Not decided</span> : null}
                  </span>
                  <ChevronDown width={22} height={22} strokeWidth={2} aria-hidden="true" />
                </button>
              </h3>
              <div
                className="pfaq__panel"
                id={`${uid}-a${index}`}
                role="region"
                aria-labelledby={`${uid}-q${index}`}
                inert={!expanded}
              >
                <div>
                  <p>{item.a}</p>
                  {item.link ? (
                    <p className="pfaq__more">
                      <Link className="link-arrow" href={item.link.href}>
                        {item.link.label}
                      </Link>
                    </p>
                  ) : null}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
