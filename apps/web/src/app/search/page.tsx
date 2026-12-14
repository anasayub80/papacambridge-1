import { PageContainer, PageIntro } from "@/components/discovery/page-intro";
import { SearchResults } from "@/components/search/search-results";
import type { Metadata } from "next";

function firstValue(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

export async function generateMetadata({ searchParams }: PageProps<"/search">): Promise<Metadata> {
  const query = firstValue((await searchParams).q);
  return { title: query ? `Search: ${query}` : "Search" };
}

/**
 * Rendered per request, so a shared or refreshed results URL arrives with its results in the
 * HTML. The client island reads the same URL and keeps it in step while the student types.
 */
export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  await searchParams;
  return (
    <PageContainer>
      <PageIntro
        crumbs={[{ label: "Home", href: "/" }, { label: "Search" }]}
        title="Search"
        description="Find a subject, syllabus code, paper or course on your exam board. Results use sample data in this prototype."
      />
      <SearchResults />
    </PageContainer>
  );
}
