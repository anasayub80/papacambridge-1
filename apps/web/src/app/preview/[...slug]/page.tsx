import { PrototypePlaceholder } from "@/components/preview/placeholder";
import { previewRedirect } from "@/lib/preview-redirects";
import { redirect } from "next/navigation";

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
