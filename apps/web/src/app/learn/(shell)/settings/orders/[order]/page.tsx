import { OrderDetail } from "@/components/account/order-detail";
import { ALL_SAMPLE_ORDERS } from "@/data/sample-orders";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const dynamicParams = false;

export function generateStaticParams() {
  return ALL_SAMPLE_ORDERS.map((order) => ({ order: order.id }));
}

export async function generateMetadata({ params }: PageProps<"/learn/settings/orders/[order]">): Promise<Metadata> {
  const { order } = await params;
  const found = ALL_SAMPLE_ORDERS.find((item) => item.id === order);
  return { title: found ? `Order ${found.reference}` : "Order" };
}

/** One sample order (Phase 1B.10C). Whether this account has it is decided in the page (tab state). */
export default async function OrderPage({ params }: PageProps<"/learn/settings/orders/[order]">) {
  const { order } = await params;
  if (!ALL_SAMPLE_ORDERS.some((item) => item.id === order)) notFound();
  return <OrderDetail orderId={order} />;
}
