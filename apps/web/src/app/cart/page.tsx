import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { CartContents } from "@/components/products/cart-page";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Cart",
  description: "Prototype cart with sample study packs. Checkout is not available.",
};

export default function CartPage() {
  return (
    <PageContainer>
      <PageIntro crumbs={[{ label: "Home", href: "/" }, { label: "Cart" }]} title="Your cart" />
      <CartContents />
      <PrototypeNote>
        Prototype: the cart holds sample items in this browser tab only. Nothing is sent, ordered or paid for.
      </PrototypeNote>
    </PageContainer>
  );
}
