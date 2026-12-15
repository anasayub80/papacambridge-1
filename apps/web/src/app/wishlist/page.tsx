import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { WishlistContents, type WishlistPurchase } from "@/components/wishlist/wishlist-page";
import { getStoreProducts } from "@/data/products";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Wishlist",
  description: "Prototype wishlist for products and courses, kept in this browser tab only.",
  robots: { index: false, follow: false },
};

export default function WishlistPage() {
  // The products that can be bought, as the shop sees them (none until configurations are imported;
  // the PC_FIXTURES samples otherwise), so each saved product offers only what its page has (QA-35).
  const purchasable: WishlistPurchase = Object.fromEntries(
    getStoreProducts().flatMap((product) => (product.purchase.kind === "unavailable" ? [] : [[product.slug, product.purchase.kind]])),
  );
  return (
    <PageContainer>
      <PageIntro
        crumbs={[{ label: "Home", href: "/" }, { label: "Wishlist" }]}
        title="Your wishlist"
        description="Products and courses you saved, grouped by exam board."
      />
      <WishlistContents purchasable={purchasable} />
      <PrototypeNote>
        Prototype: saved items stay in this browser tab only. Nothing is synced to an account, sent or used for
        reminders.
      </PrototypeNote>
    </PageContainer>
  );
}
