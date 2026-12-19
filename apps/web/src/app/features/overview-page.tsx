import "./features.css";
import { FeatureOverview, overviewCopy, overviewItemList, OVERVIEW_PATHS, type OverviewScope } from "@/components/features/feature-overview";
import { SITE_URL } from "@/lib/site-url";

/**
 * A feature discovery page (/features, /features/free, /features/premium): the overview and its
 * structured data, a collection of the feature pages it lists (schema.org CollectionPage, ItemList).
 */
export function OverviewPage({ scope }: { scope: OverviewScope }) {
  const items = overviewItemList(scope);
  const data = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: overviewCopy(scope).eyebrow,
    url: new URL(OVERVIEW_PATHS[scope], SITE_URL).toString(),
    mainEntity: {
      "@type": "ItemList",
      itemListElement: items.map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: item.name,
        url: new URL(item.path, SITE_URL).toString(),
      })),
    },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />
      <FeatureOverview scope={scope} />
    </>
  );
}
