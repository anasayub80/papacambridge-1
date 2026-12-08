import type { BoardSlug } from "@/data/boards";
import { getQualifications } from "@/data/curriculum";
import { routes } from "@/lib/routes";
import { Check } from "lucide-react";
import Link from "next/link";

/**
 * Move between a board's qualifications without going back to the hub. The current one is
 * marked with a tint, a check and aria-current, never by colour alone.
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
    <nav aria-label={label} className="pg__switch">
      <ul>
        {qualifications.map((qualification) => {
          const selected = qualification.slug === current;
          return (
            <li key={qualification.slug}>
              <Link
                href={routes.qualification(board, qualification.slug)}
                aria-current={selected ? "page" : undefined}
                className="pill-link"
              >
                {selected ? <Check width={14} height={14} strokeWidth={2.6} aria-hidden="true" /> : null}
                {qualification.name}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
