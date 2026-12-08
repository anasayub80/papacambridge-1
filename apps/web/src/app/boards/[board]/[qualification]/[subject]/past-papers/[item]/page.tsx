import { PaperWorkspace } from "@/components/workspace/paper-workspace";
import { getBoardBySlug, isBoardSlug } from "@/data/boards";
import { getQualification, getSubject } from "@/data/curriculum";
import {
  findPastPaperItem,
  getPastPapers,
  isDocKind,
  paperHeading,
  seriesLabel,
  type DocKind,
} from "@/data/past-papers";
import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import "./workspace.css";

type Props = PageProps<"/boards/[board]/[qualification]/[subject]/past-papers/[item]">;

function resolve(boardParam: string, qualificationParam: string, subjectParam: string, itemParam: string) {
  if (!isBoardSlug(boardParam)) return null;
  const qualification = getQualification(boardParam, qualificationParam);
  const subject = getSubject(boardParam, qualificationParam, subjectParam);
  if (!qualification || !subject) return null;
  const collection = getPastPapers(subject);
  const item = collection ? findPastPaperItem(collection, itemParam) : null;
  if (!collection || !item) return null;
  return { board: getBoardBySlug(boardParam), qualification, subject, collection, item };
}

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
const docParam = (value: string | string[] | undefined): DocKind | null => {
  const raw = first(value);
  return isDocKind(raw) ? raw : null;
};

/** The reader fills the screen: draw under notches, and shrink with the on-screen keyboard.
 *  Merged with the root layout's viewport (width, scale and theme colours come from there). */
export const viewport: Viewport = {
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { board, qualification, subject, item } = await params;
  const found = resolve(board, qualification, subject, item);
  if (!found) return {};
  const { collection } = found;
  const code = found.subject.code ? ` ${found.subject.code}` : "";
  const what =
    found.item.type === "paper"
      ? (found.item.paper.identifier ?? paperHeading(collection, found.item.paper))
      : collection.rules.docs[found.item.doc.kind].label;
  return {
    title: `${what} · ${found.subject.name}${code} ${seriesLabel(found.item.group)}`,
    description: `Synthetic sample reader for ${found.board.code} ${found.qualification.name} ${found.subject.name}${code}.`,
  };
}

export default async function PaperReaderPage({ params, searchParams }: Props) {
  const { board: b, qualification: q, subject: s, item: i } = await params;
  const query = await searchParams;
  const found = resolve(b, q, s, i);
  if (!found) notFound();

  return (
    <PaperWorkspace
      board={found.board.slug}
      qualificationSlug={found.qualification.slug}
      qualificationName={found.qualification.name}
      subjectSlug={found.subject.slug}
      itemSlug={i}
      initialDoc={docParam(query.doc)}
      initialView={first(query.view) === "split" ? "split" : "single"}
      initialSide={docParam(query.side)}
    />
  );
}
