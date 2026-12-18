import { StoreCatalog } from "@/components/store/catalog";
import { currentCatalogAddress } from "@/data/compiled-past-papers";
import { getSection, readSection } from "@/data/resource-catalog";
import { currentSolvedCatalogAddress } from "@/data/solved-past-papers";
import { routes } from "@/lib/routes";
import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import "./store.css";

const DESCRIPTION = "Sample catalog of compiled, yearly solved, topical solved and topical past papers, with predicted and mock papers, notes and books.";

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
    : { title: "Products & books", description: DESCRIPTION, alternates: { canonical: routes.products() } };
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
  return (
    <div className="wrap pg store-pg">
      <StoreCatalog key={key} />
    </div>
  );
}
