import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";
import { Suspense } from "react";

/* Admin prototype only; see app/admin/layout.tsx for the production check. */
const ReviewQueue =
  process.env.NODE_ENV !== "production" || process.env.PC_ADMIN_PROTOTYPE === "1"
    ? dynamic(() => import("@/components/admin/review-queue").then((module) => module.ReviewQueue))
    : null;

export function generateMetadata(): Metadata {
  return ReviewQueue ? { title: "Review and publishing" } : {};
}

export default function AdminReviewPage() {
  if (!ReviewQueue) notFound();
  // The queue reads its filters from the address bar, which exists only in the browser.
  return (
    <Suspense fallback={<div role="status" aria-busy="true" aria-label="Loading the review queue" style={{ minHeight: "60vh" }} />}>
      <ReviewQueue />
    </Suspense>
  );
}
