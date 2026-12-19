import { readFileSync } from "node:fs";
import { isBoardSlug } from "@/data/boards";
import { getRevisionNoteVisualFile } from "@/lib/revision-notes/store";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

type Context = {
  params: Promise<{
    board: string;
    qualification: string;
    subject: string;
    topic: string;
    visualId: string;
  }>;
};

export async function GET(_request: Request, context: Context) {
  const { board, qualification, subject, topic, visualId } = await context.params;
  if (!isBoardSlug(board)) return new NextResponse("Not found", { status: 404 });
  const asset = getRevisionNoteVisualFile(board, qualification, subject, topic, decodeURIComponent(visualId));
  if (!asset) return new NextResponse("Not found", { status: 404 });

  const body = readFileSync(/* turbopackIgnore: true */ asset.filePath);
  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": asset.contentType,
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
