import type { Metadata } from "next";

/**
 * Metadata for "Page not found", shared by `app/not-found.tsx` and every dynamic route's
 * `generateMetadata` when its address names nothing. Returning `{}` there let the layout's default
 * (the homepage title) replace "Page not found" once the page loaded (QA-14).
 */
export const NOT_FOUND_METADATA: Metadata = { title: "Page not found", robots: { index: false, follow: false } };
