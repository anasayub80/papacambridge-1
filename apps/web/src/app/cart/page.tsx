import { CartContents } from "@/components/cart/cart-page";
import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Cart",
  description: "Prototype cart for sample study packs, courses and Pro access. Amounts are samples; nothing is charged.",
  robots: { index: false, follow: false },
};

export default function CartPage() {
  return (
    <PageContainer>
      <PageIntro crumbs={[{ label: "Home", href: "/" }, { label: "Cart" }]} title="Your cart" />
      <CartContents />
      <PrototypeNote>
        Prototype: the cart holds sample items in this browser tab only, with sample amounts. Nothing is sent, ordered
        or paid for, and no personal details are asked for.
      </PrototypeNote>
    </PageContainer>
  );
}
