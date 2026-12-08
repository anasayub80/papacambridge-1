import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { ProductCatalog } from "@/components/products/product-catalog";
import { Info } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Study packs & books",
  description: "Sample catalog of predicted, solved, topical and practice papers, compiled packs, notes and books.",
};

/** Rendered per request, so a shared or refreshed filtered URL arrives filtered. */
export default async function ProductsPage({ searchParams }: PageProps<"/products">) {
  await searchParams;
  return (
    <PageContainer>
      <PageIntro
        crumbs={[{ label: "Home", href: "/" }, { label: "Study packs & books" }]}
        eyebrow="Study packs"
        title="Study packs & books"
        description="Predicted, solved, topical and practice papers, compiled packs, notes and books, by board and subject."
      />
      <p className="note tt-warn">
        <Info width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
        <span>
          <span className="tag tag--amber">Sample catalog</span> These packs are examples for design review. Prices,
          formats and which packs exist are not decided, and nothing can be bought yet.
        </span>
      </p>
      <ProductCatalog />
      <PrototypeNote>
        Prototype: packs are generated from sample subjects. They are not PapaCambridge&rsquo;s inventory.
      </PrototypeNote>
    </PageContainer>
  );
}
