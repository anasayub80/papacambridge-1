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
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-x-1 text-[13px] text-muted">
        {items.map((item, index) => {
          const last = index === items.length - 1;
          return (
            <li key={`${item.label}-${index}`} className="inline-flex items-center gap-1">
              {item.href && !last ? (
                <Link
                  href={item.href}
                  className="inline-flex min-h-8 min-w-6 items-center justify-center rounded-[var(--radius-sm)] underline-offset-4 hover:text-text hover:underline"
                >
                  {item.label}
                </Link>
              ) : (
                <span aria-current="page" className="inline-flex min-h-8 items-center font-medium text-text-secondary">
                  {item.label}
                </span>
              )}
              {last ? null : (
                <ChevronRight className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} aria-hidden="true" />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function PageContainer({ children }: { children: ReactNode }) {
  return <div className="mx-auto max-w-[1200px] px-4 sm:px-6 pt-4 pb-14 sm:pt-6 lg:pb-20">{children}</div>;
}

/** Title, short contextual subtitle and an optional action, per the page hierarchy rule. */
export function PageIntro({
  crumbs,
  eyebrow,
  title,
  description,
  children,
}: {
  crumbs: readonly Crumb[];
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="pb-6 sm:pb-8">
      <Breadcrumbs items={crumbs} />
      {eyebrow ? (
        <p className="mt-4 text-[13px] font-semibold uppercase tracking-[0.06em] text-accent-text">
          {eyebrow}
        </p>
      ) : null}
      <h1
        className={
          eyebrow
            ? "mt-1.5 text-[28px] sm:text-[34px] lg:text-[36px] font-semibold leading-[1.15] tracking-[-0.02em] text-display-ink"
            : "mt-4 text-[28px] sm:text-[34px] lg:text-[36px] font-semibold leading-[1.15] tracking-[-0.02em] text-display-ink"
        }
      >
        {title}
      </h1>
      {description ? (
        <p className="mt-2 max-w-[640px] text-[15px] sm:text-[16px] leading-relaxed text-text-secondary">
          {description}
        </p>
      ) : null}
      {children}
    </div>
  );
}

/** Every discovery page states that its subjects and codes are sample data. */
export function PrototypeNote() {
  return (
    <p className="mt-10 flex items-start gap-2 border-t border-border pt-4 text-[13px] leading-relaxed text-muted">
      <Info className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      <span>
        Prototype: boards, subjects and codes on this page are sample data for design review. They
        do not confirm which boards or subjects PapaCambridge will cover.
      </span>
    </p>
  );
}
