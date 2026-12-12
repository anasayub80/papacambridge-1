import type { BoardSlug } from "@/data/boards";
import { getQualifications, type Qualification } from "@/data/curriculum";
import { routes } from "@/lib/routes";
import { Check } from "lucide-react";
import Link from "next/link";

/**
 * Move between a board's qualifications without going back to the hub. The current one is
 * marked with a tint, a check and aria-current, never by colour alone. `href` keeps a page's
 * purpose (a qualification's past papers opens the other qualifications' past papers);
 * `qualifications` limits the list to those that have it.
 */
export function QualificationSwitcher({
  board,
  boardCode,
  qualificationTerm,
  current,
  qualifications = getQualifications(board),
  href = (qualification) => routes.qualification(board, qualification.slug),
}: {
  board: BoardSlug;
  boardCode: string;
  qualificationTerm: string;
  current: string;
  qualifications?: readonly Qualification[];
  href?: (qualification: Qualification) => string;
}) {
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
                href={href(qualification)}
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
