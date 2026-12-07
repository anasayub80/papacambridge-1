import { LastViewedBadge } from "@/components/discovery/board-list";
import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { ROW_ITEM, ROW_LINK, ROW_LIST, RowArrow } from "@/components/discovery/rows";
import { BOARD_SLUGS, getBoardBySlug, isBoardSlug } from "@/data/boards";
import { getBoardTerms, getQualifications, getSubjects, searchExample } from "@/data/curriculum";
import { routes } from "@/lib/routes";
import { Search } from "lucide-react";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { notFound } from "next/navigation";

export const dynamicParams = false;

export function generateStaticParams() {
  return BOARD_SLUGS.map((board) => ({ board }));
}

export async function generateMetadata({ params }: PageProps<"/boards/[board]">): Promise<Metadata> {
  const { board } = await params;
  if (!isBoardSlug(board)) return {};
  const terms = getBoardTerms(board);
  return {
    title: terms.displayName,
    description: `Browse ${terms.displayName} ${terms.qualificationTerm.toLowerCase()}s and subjects.`,
  };
}

function plural(term: string): string {
  return term.endsWith("s") ? term : `${term}s`;
}

export default async function BoardHubPage({ params }: PageProps<"/boards/[board]">) {
  const { board: boardParam } = await params;
  if (!isBoardSlug(boardParam)) notFound();

  const board = getBoardBySlug(boardParam);
  const terms = getBoardTerms(board.slug);
  const qualifications = getQualifications(board.slug);
  const qualificationLabel = plural(terms.qualificationTerm);
  const allSubjects = qualifications.flatMap((q) => getSubjects(board.slug, q.slug));
  const example = searchExample(allSubjects);
  // The submit button shares the field, so keep the hint to an example that fits a 320px phone.
  const placeholder = `e.g. ${example}`;

  return (
    <PageContainer>
      <PageIntro
        crumbs={[
          { label: "Home", href: "/" },
          { label: "Exam boards", href: routes.boards() },
          { label: board.code },
        ]}
        eyebrow={board.region}
        title={terms.displayName}
        description={
          terms.codeTerm
            ? `Choose a ${terms.qualificationTerm.toLowerCase()} to see its subjects, or search by subject name or ${terms.codeTerm.toLowerCase()}.`
            : `Choose a ${terms.qualificationTerm.toLowerCase()} to see its subjects, or search by subject name.`
        }
      >
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
          <Form action={routes.search()} role="search" className="w-full sm:max-w-[440px]">
            <input type="hidden" name="board" value={board.slug} />
            <label
              htmlFor="board-hub-search"
              className="mb-1.5 block text-[13px] font-medium text-text-secondary"
            >
              Search {board.code} subjects
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted"
                strokeWidth={1.8}
                aria-hidden="true"
              />
              <input
                id="board-hub-search"
                name="q"
                type="search"
                required
                placeholder={placeholder}
                autoComplete="off"
                spellCheck={false}
                enterKeyHint="search"
                className="h-11 w-full rounded-[var(--radius-md)] border border-border bg-surface pl-10 pr-24 text-[15px] text-text placeholder:text-muted transition-colors hover:border-border-strong [&::-webkit-search-cancel-button]:hidden"
              />
              <button
                type="submit"
                className="absolute right-1.5 top-1/2 inline-flex h-8 -translate-y-1/2 items-center rounded-[var(--radius-sm)] bg-accent px-3 text-[13px] font-semibold text-accent-ink hover:bg-accent-hover cursor-pointer"
              >
                Search
              </button>
            </div>
          </Form>
          <Link
            href={routes.boards()}
            className="inline-flex min-h-11 items-center self-start px-1 text-[14px] font-medium text-text-secondary underline underline-offset-4 decoration-border-strong hover:text-text hover:decoration-current sm:self-auto"
          >
            Change board
          </Link>
        </div>
      </PageIntro>

      <section aria-labelledby="qualifications-heading">
        <h2 id="qualifications-heading" className="mb-3 text-[18px] sm:text-[20px] font-semibold tracking-[-0.01em] text-text">
          {qualificationLabel}
        </h2>
        <ul className={`${ROW_LIST} md:grid-cols-2 md:gap-x-10`}>
          {qualifications.map((qualification) => {
            const subjects = getSubjects(board.slug, qualification.slug);
            const preview = subjects.slice(0, 4).map((s) => s.name).join(", ");
            return (
              <li key={qualification.slug} className={ROW_ITEM}>
                <Link href={routes.qualification(board.slug, qualification.slug)} className={`${ROW_LINK} py-5`}>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <span className="text-[17px] font-semibold tracking-[-0.01em] text-text">
                        {qualification.name}
                      </span>
                      <LastViewedBadge board={board.slug} qualification={qualification.slug} />
                    </span>
                    <span className="mt-1 block text-[14px] text-text-secondary">
                      {subjects.length} sample subjects
                    </span>
                    <span className="mt-0.5 block truncate text-[13px] text-muted">
                      {preview}
                      {subjects.length > 4 ? ", …" : ""}
                    </span>
                  </span>
                  <RowArrow />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <PrototypeNote />
    </PageContainer>
  );
}
