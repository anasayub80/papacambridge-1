import { readFileSync } from "node:fs";
import { isBoardSlug } from "@/data/boards";
import { getSolvedPaperVisualFile } from "@/lib/yearly-solved-papers/store";

/*
 * Serves verified diagram/figure assets (SVG/PNG) referenced by `subjects/` Yearly Solved Past Papers
 * JSON files. Only serves files explicitly listed in a valid paper's `visuals[]` and confirmed to
 * resolve inside the `subjects/` root.
 */
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ board: string; qualification: string; subject: string; item: string; visualId: string }> },
) {
  const { board, qualification, subject, item, visualId } = await params;
  if (!isBoardSlug(board)) {
    return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  }
  const file = getSolvedPaperVisualFile(board, qualification, subject, item, visualId);
  if (!file) {
    return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  }
  return new Response(readFileSync(file.path), {
    headers: {
      "Content-Type": file.contentType,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
