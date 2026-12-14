import { ChevronRight, Info } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export interface Crumb {
  readonly label: string;
  readonly href?: string;
}

/** Board → qualification → subject trail. The last crumb is the current page. */
export function Breadcrumbs({ items }: { items: readonly Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="crumbs">
      <ol>
        {items.map((item, index) => {
          const last = index === items.length - 1;
          return (
            <li key={`${item.label}-${index}`}>
              {item.href && !last ? (
                <Link href={item.href} className="inline-flex min-h-8 items-center">
                  {item.label}
                </Link>
              ) : (
                <span aria-current="page" className="inline-flex min-h-8 items-center">
                  {item.label}
                </span>
              )}
              {last ? null : <ChevronRight width={16} height={16} strokeWidth={2} aria-hidden="true" />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function PageContainer({ children }: { children: ReactNode }) {
  return <div className="wrap pg">{children}</div>;
}

/** Breadcrumbs, title, short contextual subtitle and optional actions, per the page hierarchy rule. */
export function PageIntro({
  crumbs,
  eyebrow,
  title,
  description,
  titleId,
  children,
}: {
  crumbs: readonly Crumb[];
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  /** An id for the heading, so the page can move focus to it on arrival (`useArrivalFocus`). */
  titleId?: string;
  children?: ReactNode;
}) {
  return (
    <div className="ph ph--plain pg__head">
      <Breadcrumbs items={crumbs} />
      {eyebrow ? <p className="eyebrow pg__eyebrow">{eyebrow}</p> : null}
      <h1 id={titleId} tabIndex={titleId ? -1 : undefined}>
        {title}
      </h1>
      {description ? <p className="ph__lede">{description}</p> : null}
      {children}
    </div>
  );
}

/** Every discovery page states that its subjects and codes are sample data. */
export function PrototypeNote({ children }: { children?: ReactNode }) {
  return (
    <p className="note pg__note">
      <Info width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
      <span>
        {children ??
          "Prototype: boards, subjects and codes on this page are sample data for design review. They do not confirm which boards or subjects PapaCambridge will cover."}
      </span>
    </p>
  );
}
