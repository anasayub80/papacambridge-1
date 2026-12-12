import { StoreCatalog } from "@/components/store/catalog";
import { getProductType, isProductType } from "@/data/products";
import type { Metadata } from "next";
import "./store.css";

const DESCRIPTION = "Sample catalog of predicted, solved, topical and practice papers, yearly packs, notes and books.";

export async function generateMetadata({ searchParams }: PageProps<"/products">): Promise<Metadata> {
  const { type } = await searchParams;
  const category = isProductType(type) ? getProductType(type) : undefined;
  return category
    ? { title: `${category.title} · Study packs`, description: `${category.description} ${DESCRIPTION}` }
    : { title: "Study packs & books", description: DESCRIPTION };
}

/**
 * The shop catalog. Rendered per request, so a shared or refreshed filtered URL arrives filtered;
 * the catalog is keyed by the URL so a link to another filtered view (the header's menus) starts
 * from that view rather than keeping the old filters.
 */
export default async function ProductsPage({ searchParams }: PageProps<"/products">) {
  const params = await searchParams;
  const key = new URLSearchParams(
    Object.entries(params).flatMap(([name, value]) => (typeof value === "string" ? [[name, value]] : [])),
  ).toString();
  return (
    <div className="wrap pg store-pg">
      <StoreCatalog key={key} />
    </div>
  );
}
