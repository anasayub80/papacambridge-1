import { readFileSync } from "node:fs";
import { reviewFile } from "@/lib/content/store";

/*
 * Images of imported content (question and mark-scheme crops, note figures) for local review mode
 * only. Outside review mode, and for any path that is not an image the importer wrote, it answers
 * 404. Nothing here is cached, indexed or built statically.
 */
export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const file = reviewFile(path);
  if (!file) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(readFileSync(file.path), {
    headers: {
      "Content-Type": file.type,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
