import { HomeDashboard } from "@/components/learner/home-dashboard";
import type { HomeLibrary } from "@/components/learner/home-products";
import { buildLibraryCatalog } from "@/data/library-catalog";
import { OWNED_PRODUCTS } from "@/data/library-fixtures";
import "../progress.css";
import "../library.css";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Home" };

/**
 * Learner Home (Phase 1B.1, redesigned 14 Dec 2026): demo session, sample data. Its product cards
 * are My Library's; the one catalog fact they need (which sample products are still on sale) is
 * worked out here on the server, so the browser loads no catalog for Home.
 */
export default function LearnerHomePage() {
  const owned = new Set(OWNED_PRODUCTS.map((product) => product.productSlug));
  const library: HomeLibrary = { products: buildLibraryCatalog().products.filter((slug) => owned.has(slug)) };
  return <HomeDashboard library={library} />;
}
