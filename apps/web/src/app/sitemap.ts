import { featureSitemapEntries, FEATURES_FREE_PATH, FEATURES_PATH, FEATURES_PREMIUM_PATH } from "@/data/features/registry";
import { SITE_URL } from "@/lib/site-url";
import type { MetadataRoute } from "next";

/*
 * /sitemap.xml (feature landing pages brief, 19 Dec 2026, Phase 8): absolute addresses on the
 * production domain (`SITE_URL`, owner, 19 Dec 2026). Today it lists the feature discovery pages
 * (/features, /features/free, /features/premium) and the live feature landing pages from the
 * registry; the other canonical pages join it before indexing (BLUEPRINT "Search and URLs").
 * The site stays `noindex` until launch approval.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const overview = [FEATURES_PATH, FEATURES_FREE_PATH, FEATURES_PREMIUM_PATH].map((path) => ({ url: new URL(path, SITE_URL).toString() }));
  return [...overview, ...featureSitemapEntries(SITE_URL.origin).map((entry) => ({ ...entry }))];
}
