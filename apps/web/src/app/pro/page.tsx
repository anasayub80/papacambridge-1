import { proRedirectTarget } from "@/lib/pro-redirect";
import { redirect } from "next/navigation";

/**
 * `/pro` sold the earlier PapaCambridge Pro exam-session pass. Retired (Batch 4B, owner decision D1,
 * 15 Dec 2026): the Student Plans page is the one public plans page, so old links, bookmarks and the
 * `/preview/pro` placeholder land there, keeping a known board and level. The learner area's
 * `/learn/pro` stays (it shows the account's sample pass and its records).
 */
export default async function ProPage({ searchParams }: PageProps<"/pro">) {
  redirect(proRedirectTarget(await searchParams));
}
