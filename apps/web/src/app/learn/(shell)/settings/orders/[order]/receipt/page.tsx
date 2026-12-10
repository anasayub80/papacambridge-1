import { SampleReceipt } from "@/components/account/receipt";
import { ALL_SAMPLE_ORDERS } from "@/data/sample-orders";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const dynamicParams = false;

export function generateStaticParams() {
  return ALL_SAMPLE_ORDERS.map((order) => ({ order: order.id }));
}

export async function generateMetadata({ params }: PageProps<"/learn/settings/orders/[order]/receipt">): Promise<Metadata> {
  const { order } = await params;
  const found = ALL_SAMPLE_ORDERS.find((item) => item.id === order);
  return { title: found ? `Sample receipt ${found.receipt}` : "Sample receipt" };
}

/** A sample receipt (Phase 1B.10D): clearly not proof of payment; browser printing only. */
export default async function ReceiptPage({ params }: PageProps<"/learn/settings/orders/[order]/receipt">) {
  const { order } = await params;
  if (!ALL_SAMPLE_ORDERS.some((item) => item.id === order)) notFound();
  return <SampleReceipt orderId={order} />;
}
