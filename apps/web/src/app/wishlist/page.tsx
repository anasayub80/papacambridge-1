import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { WishlistContents } from "@/components/wishlist/wishlist-page";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Wishlist",
  description: "Prototype wishlist for study packs and courses, kept in this browser tab only.",
  robots: { index: false, follow: false },
};

export default function WishlistPage() {
  return (
    <PageContainer>
      <PageIntro
        crumbs={[{ label: "Home", href: "/" }, { label: "Wishlist" }]}
        title="Your wishlist"
        description="Study packs and courses you saved, grouped by exam board."
      />
      <WishlistContents />
      <PrototypeNote>
        Prototype: saved items stay in this browser tab only. Nothing is synced to an account, sent or used for
        reminders.
      </PrototypeNote>
    </PageContainer>
  );
}
