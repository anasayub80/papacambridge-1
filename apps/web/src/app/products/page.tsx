import { CatalogRevisionNotesSection } from "@/components/notes/revision-notes-list";
import { CatalogSolvedPapersSection } from "@/components/papers/solved/yearly-solved-list";
import { StoreCatalog } from "@/components/store/catalog";
import { isBoardSlug } from "@/data/boards";
import { currentCatalogAddress } from "@/data/compiled-past-papers";
import { getSection, readSection } from "@/data/resource-catalog";
import { REVISION_NOTES_ID } from "@/data/revision-notes-product";
import { currentSolvedCatalogAddress, YEARLY_SOLVED_ID } from "@/data/solved-past-papers";
import { listRevisionNotesBySubject } from "@/lib/revision-notes/store";
import { routes } from "@/lib/routes";
import { listSolvedPapersBySubject } from "@/lib/yearly-solved-papers/store";
import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import "../boards/[board]/[qualification]/[subject]/yearly-solved-papers/[item]/solved.css";
import "@/components/notes/supplied-notes.css";
import "./store.css";

const DESCRIPTION = "Sample catalog of compiled, yearly solved, topical solved and topical past papers, with predicted and mock papers, and revision notes.";

/**
 * One canonical URL per category (`/products?type=yearly-solved-papers`), whatever filters, search or sort
 * the shopper added, so a category never has two pages. The launch `noindex` (root layout) still applies.
 */
export async function generateMetadata({ searchParams }: PageProps<"/products">): Promise<Metadata> {
  const { type } = await searchParams;
  const id = readSection(typeof type === "string" ? type : undefined);
  const section = id ? getSection(id) : undefined;
  return section
    ? { title: `${section.title} · Products`, description: `${section.description} ${DESCRIPTION}`, alternates: { canonical: routes.products({ type: section.id }) } }
    : { title: "Products", description: DESCRIPTION, alternates: { canonical: routes.products() } };
}

/**
 * The shop catalog. Rendered per request, so a shared or refreshed filtered URL arrives filtered;
 * the catalog is keyed by the URL so a link to another filtered view (the header's menus) starts
 * from that view rather than keeping the old filters. Addresses from before Compiled Past Papers had
 * its name (`type=past-papers`, `type=compiled-yearly`) move there for good (308), filters kept, and so
 * do those of Solved Past Papers (`type=solved-papers`), to Yearly Solved Past Papers (18 Dec 2026).
 */
export default async function ProductsPage({ searchParams }: PageProps<"/products">) {
  const params = await searchParams;
  const moved = currentCatalogAddress(params) ?? currentSolvedCatalogAddress(params);
  if (moved) permanentRedirect(moved);
  const key = new URLSearchParams(
    Object.entries(params).flatMap(([name, value]) => (typeof value === "string" ? [[name, value]] : [])),
  ).toString();
  const sectionId = readSection(typeof params.type === "string" ? params.type : undefined);
  const boardParam = typeof params.board === "string" && isBoardSlug(params.board) ? params.board : undefined;
  const solvedSubjects = sectionId === YEARLY_SOLVED_ID ? listSolvedPapersBySubject(boardParam) : [];
  const noteSubjects = sectionId === REVISION_NOTES_ID ? listRevisionNotesBySubject(boardParam) : [];
  const fromPath = key ? `/products?${key}` : "/products";
  return (
    <div className="wrap pg store-pg">
      {solvedSubjects.length > 0 ? <CatalogSolvedPapersSection subjects={solvedSubjects} fromPath={fromPath} /> : null}
      {noteSubjects.length > 0 ? <CatalogRevisionNotesSection subjects={noteSubjects} /> : null}
      <StoreCatalog key={key} />
    </div>
  );
}
