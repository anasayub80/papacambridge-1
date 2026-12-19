import "../features.css";
import { FeatureLanding } from "@/components/features/feature-landing";
import { featureDemo } from "@/data/features/demos";
import { featurePageContent, type FeaturePageContent } from "@/data/features/page-content";
import { feature, featureAccess, featurePagePath, featureToolHref, liveFeatureBySlug, liveFeatures } from "@/data/features/registry";
import { NOT_FOUND_METADATA } from "@/lib/not-found-metadata";
import { SITE_URL } from "@/lib/site-url";
import { BRAND_MANIFEST } from "@papacambridge/theme";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

type Props = PageProps<"/features/[feature]">;

/*
 * Feature landing pages (owner brief, 19 Dec 2026, `qa/briefs/feature-landing-pages-brief.md`): one
 * public, server-rendered page per live feature in the registry, built ahead. Any other address under
 * `/features/` is a 404 (no page is promised before it exists). The MCQ Solver page is the design
 * reference (approved by the owner, 19 Dec 2026); the others follow it.
 */
export const dynamicParams = false;

export function generateStaticParams() {
  return liveFeatures()
    .filter((entry) => featurePageContent(entry.id))
    .map((entry) => ({ feature: entry.slug }));
}

function pageFor(slug: string): { content: FeaturePageContent; path: string } | null {
  const entry = liveFeatureBySlug(slug);
  const content = entry ? featurePageContent(entry.id) : null;
  return entry && content ? { content, path: featurePagePath(entry.id)! } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { feature: slug } = await params;
  const page = pageFor(slug);
  if (!page) return NOT_FOUND_METADATA;
  const { content, path } = page;
  return {
    title: content.metaTitle,
    description: content.metaDescription,
    // The root layout's `metadataBase` (the production domain) makes both addresses absolute.
    alternates: { canonical: path },
    // No og:image yet: no approved share image exists.
    openGraph: { type: "website", siteName: BRAND_MANIFEST.name, title: content.metaTitle, description: content.metaDescription, url: path },
  };
}

/**
 * Structured data: the tool as a free web application and the page's questions. No ratings, reviews
 * or prices beyond "free" (none exist). The address is the canonical one on the production domain.
 */
function structuredData(content: FeaturePageContent, path: string) {
  const entry = feature(content.id);
  const free = featureAccess(entry).tier === "free";
  const faq = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: content.faqs.map((item) => ({ "@type": "Question", name: item.q, acceptedAnswer: { "@type": "Answer", text: item.a } })),
  };
  // A web application only where there is a tool to use; a plan benefit alone gets its questions only.
  if (featureToolHref(entry.id, null) === null) return [faq];
  return [
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: `${BRAND_MANIFEST.name} ${entry.name}`,
      description: content.metaDescription,
      url: new URL(path, SITE_URL).toString(),
      applicationCategory: "EducationalApplication",
      operatingSystem: "Any (web browser)",
      isAccessibleForFree: free,
      ...(free ? { offers: { "@type": "Offer", price: "0", priceCurrency: "USD" } } : {}),
    },
    faq,
  ];
}

/** JSON for a script element: `<` escaped so no text can close the element early. */
const jsonForScript = (value: unknown) => JSON.stringify(value).replace(/</g, "\\u003c");

export default async function FeaturePage({ params }: Props) {
  const { feature: slug } = await params;
  const page = pageFor(slug);
  if (!page) notFound();
  const demo = featureDemo(page.content.id);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonForScript(structuredData(page.content, page.path)) }} />
      <FeatureLanding content={page.content} demo={demo} />
    </>
  );
}
