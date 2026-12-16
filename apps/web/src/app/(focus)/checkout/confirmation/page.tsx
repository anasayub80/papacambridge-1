import { DemoConfirmation } from "@/components/checkout/demo-confirmation";
import { PlanConfirmationPreview } from "@/components/checkout/plan-access-preview";
import type { Metadata } from "next";
// A plan demo's access preview draws My Library's own cards (fixture environment, 16 Dec 2026).
import "../../../learn/library.css";

export const metadata: Metadata = {
  title: "Demo order confirmation",
  description: "What an order confirmation could look like. Demo only: nothing was ordered or charged.",
  robots: { index: false, follow: false },
};

export default function ConfirmationPage() {
  return (
    <div className="wrap fs__page">
      <DemoConfirmation />
      <PlanConfirmationPreview />
    </div>
  );
}
