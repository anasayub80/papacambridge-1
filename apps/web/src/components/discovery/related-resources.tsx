import { hasPastPapers } from "@/data/past-papers";
import { getProduct } from "@/data/products";
import { categorySection, type CategoryId } from "@/data/resource-catalog";
import { TOPICAL_SOLVED_ID, YEARLY_SOLVED_ID } from "@/data/solved-past-papers";
import { routes } from "@/lib/routes";
import { subjectLabel, type ResolvedSubject } from "@/lib/subject-page";
import { ChevronRight, FileText, ListTree, Package, PenLine, type LucideIcon } from "lucide-react";
import Link from "next/link";

interface Row {
  readonly id: string;
  readonly title: string;
  readonly sub: string;
  readonly href: string;
  readonly Icon: LucideIcon;
}

/**
 * "More for {subject}" (owner brief, 14 Dec 2026, "Unified catalogue" §5): links between a subject's
 * past papers, solutions, topical papers and its products, so each resource page leads to the
 * others of the same subject, the same for every student. A page leaves out its own entry; the
 * current category's product comes first. Server-rendered plain links.
 */
export function RelatedResources({ found, current }: { found: ResolvedSubject; current: CategoryId }) {
  const { board, qualification, subject } = found;
  const label = subjectLabel(subject);
  const product = (category: CategoryId) => getProduct(`${board.slug}-${qualification.slug}-${subject.slug}-${categorySection(category).types[0]}`);
  // The solved categories are products only, so they are never `current` (a page to read online).
  const solved = current === YEARLY_SOLVED_ID || current === TOPICAL_SOLVED_ID;
  const own = solved ? undefined : product(current);
  const yearly = current !== YEARLY_SOLVED_ID ? product(YEARLY_SOLVED_ID) : undefined;
  const topical = current !== TOPICAL_SOLVED_ID ? product(TOPICAL_SOLVED_ID) : undefined;
  const topicalPapers = current !== "topical-papers" ? product("topical-papers") : undefined;
  const rows: Row[] = [
    own
      ? { id: "own", title: own.title, sub: current === "past-papers" ? "Every series by component, in one product" : "Every topic's questions, in one product", href: routes.product(own.slug), Icon: Package }
      : null,
    current !== "past-papers" && hasPastPapers(subject)
      ? { id: "past-papers", title: "Past papers", sub: "Question papers and mark schemes by year and series", href: routes.pastPapers(board.slug, qualification.slug, subject.slug), Icon: FileText }
      : null,
    yearly
      ? { id: YEARLY_SOLVED_ID, title: "Yearly solved past papers", sub: "Step-by-step solutions to whole past papers, year by year", href: routes.product(yearly.slug), Icon: PenLine }
      : null,
    topical
      ? { id: TOPICAL_SOLVED_ID, title: "Topical solved past papers", sub: "Step-by-step solutions to past-paper questions, grouped by topic", href: routes.product(topical.slug), Icon: PenLine }
      : null,
    // Topical Past Papers are a product only (owner, 18 Dec 2026).
    topicalPapers
      ? { id: "topical-papers", title: "Topical past papers", sub: "Every topic's questions, in one product", href: routes.product(topicalPapers.slug), Icon: ListTree }
      : null,
  ].filter((row): row is Row => row !== null);
  if (rows.length === 0) return null;
  return (
    <section className="pg__block" aria-labelledby={`related-${current}`}>
      <h2 id={`related-${current}`} className="pg-h2">
        More for {label}
      </h2>
      <ul className="rows">
        {rows.map(({ id, title, sub, href, Icon }) => (
          <li key={id}>
            <Link href={href} className="row-link">
              <Icon className="row-link__ic" width={20} height={20} strokeWidth={2} aria-hidden="true" />
              <span className="row-link__txt">
                <span className="row-link__title">{title}</span>
                <span className="row-link__sub">{sub}</span>
              </span>
              <ChevronRight className="runs__go" width={20} height={20} strokeWidth={2} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
