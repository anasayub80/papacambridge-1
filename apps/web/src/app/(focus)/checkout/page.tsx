import { CheckoutFlow } from "@/components/checkout/checkout-flow";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Demo checkout",
  description: "Prototype checkout with sample amounts. No payment is taken and no order is created.",
  robots: { index: false, follow: false },
};

export default function CheckoutPage() {
  return (
    <div className="wrap fs__page">
      <CheckoutFlow />
    </div>
  );
}
