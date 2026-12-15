import { OrderDetail } from "@/components/account/order-detail";
import { ALL_SAMPLE_ORDERS } from "@/data/sample-orders";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NOT_FOUND_METADATA } from "@/lib/not-found-metadata";

export const dynamicParams = false;

/** The sample orders: none outside the fixture environment (QA-07). */
export function generateStaticParams() {
  return ALL_SAMPLE_ORDERS.map((order) => ({ order: order.id }));
}

export async function generateMetadata({ params }: PageProps<"/learn/settings/orders/[order]">): Promise<Metadata> {
  const { order } = await params;
  const found = ALL_SAMPLE_ORDERS.find((item) => item.id === order);
  // A neutral title: the page cannot know whether this tab's account has the order, and order
  // references are sample data (QA-07). Ordinary builds have no sample orders, so no such pages.
  return found ? { title: "Order details" } : NOT_FOUND_METADATA;
}

/** One sample order (Phase 1B.10C). Whether this account has it is decided in the page (tab state). */
export default async function OrderPage({ params }: PageProps<"/learn/settings/orders/[order]">) {
  const { order } = await params;
  if (!ALL_SAMPLE_ORDERS.some((item) => item.id === order)) notFound();
  return <OrderDetail orderId={order} />;
}
