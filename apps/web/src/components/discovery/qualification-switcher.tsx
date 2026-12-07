import type { BoardSlug } from "@/data/boards";
import { getQualifications } from "@/data/curriculum";
import { routes } from "@/lib/routes";
import { Check } from "lucide-react";
import Link from "next/link";

/**
 * Move between a board's qualifications without going back to the hub. The current one is
 * marked with a red edge, a check and aria-current, never by colour alone.
 */
export function QualificationSwitcher({
  board,
  boardCode,
  qualificationTerm,
  current,
}: {
  board: BoardSlug;
  boardCode: string;
  qualificationTerm: string;
  current: string;
}) {
  const qualifications = getQualifications(board);
  if (qualifications.length < 2) return null;
  const label = `${boardCode} ${qualificationTerm.toLowerCase()}${qualificationTerm.endsWith("s") ? "" : "s"}`;

  return (
    <nav aria-label={label} className="mt-5">
      <ul className="flex flex-wrap gap-2">
        {qualifications.map((qualification) => {
          const selected = qualification.slug === current;
          return (
            <li key={qualification.slug}>
              <Link
                href={routes.qualification(board, qualification.slug)}
                aria-current={selected ? "page" : undefined}
                className={
                  selected
                    ? "inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-pill)] border border-accent bg-accent-soft px-3.5 text-[13px] font-semibold text-accent-soft-ink shadow-[inset_0_0_0_1px_var(--accent)]"
                    : "inline-flex h-9 items-center rounded-[var(--radius-pill)] border border-border bg-surface px-3.5 text-[13px] font-medium text-text-secondary transition-colors hover:border-border-strong hover:bg-hover hover:text-text"
                }
              >
                {selected ? (
                  <Check className="h-3.5 w-3.5 text-accent-text" strokeWidth={2.4} aria-hidden="true" />
                ) : null}
                {qualification.name}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
