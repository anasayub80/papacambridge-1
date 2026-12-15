import { PrototypePlaceholder } from "@/components/preview/placeholder";
import { notBuiltPage } from "@/data/not-built-pages";
import { previewRedirect } from "@/lib/preview-redirects";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

/**
 * A not-built page is titled by its own name (QA-13); any other placeholder keeps the site default.
 * Placeholders are never indexed.
 */
export async function generateMetadata({ params }: PageProps<"/preview/[...slug]">): Promise<Metadata> {
  const { slug } = await params;
  const page = notBuiltPage(slug.map((segment) => decodeURIComponent(segment)));
  return page ? { title: page.title, description: page.body, robots: { index: false, follow: false } } : { robots: { index: false, follow: false } };
}

/**
 * Placeholder destinations for pages not built yet. URLs whose page now exists (Phase 1A.4)
 * redirect to it, so earlier links and bookmarks keep working.
 */
export default async function PreviewPage({ params }: PageProps<"/preview/[...slug]">) {
  const { slug } = await params;
  const target = previewRedirect(slug.map((segment) => decodeURIComponent(segment)));
  if (target) redirect(target);
  return <PrototypePlaceholder />;
}
