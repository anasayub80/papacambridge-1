"use client";

import { BoardPrompt, BoardView } from "@/components/board/board-prompt";
import { Breadcrumbs } from "@/components/discovery/page-intro";
import { useBoard, useBoardParam } from "@/context/board-provider";
import type { ExamBoardCandidate } from "@/data/boards";
import { PACK_ICONS } from "@/components/products/pack-icons";
import { getStoreProducts } from "@/data/products";
import { CATALOG_SECTIONS, getSection, sectionOf, type CatalogSection, type SectionId } from "@/data/resource-catalog";
import {
  catalogFacets,
  catalogParams,
  catalogSorts,
  changeQuery,
  filterCatalog,
  readCatalogQuery,
  sortCatalog,
  type CatalogFacets,
  type CatalogQuery,
  type CatalogSort,
} from "@/lib/commerce/catalog";
import type { StoreProduct } from "@/lib/commerce/store-product";
import { routes } from "@/lib/routes";
import { replaceSearchParams, useSearchNavigationKey } from "@/lib/url-state";
import { EmptyState, ModalDialog, useRadioGroup } from "@papacambridge/ui";
import { Select } from "@papacambridge/ui/select";
import { ArrowUpDown, ChevronDown, ChevronRight, Info, Search, SlidersHorizontal, X } from "lucide-react";
import Link from "next/link";
import { OwnedStrip } from "@/components/my-library/owned-strip";
import { useSearchParams } from "next/navigation";
import { useId, useMemo, useRef, useState } from "react";
import { ProductCard } from "./product-card";

/** Cards shown at first; "Show more" adds the same again (6 rows of 4). */
export const PRODUCTS_PER_PAGE = 24;
/** Cards each category shows in the all-categories view: one row of four on a wide screen. */
export const PRODUCTS_PER_SECTION = 4;

const DEFAULT_TITLE = "Products & books";
const DEFAULT_LEDE = "Past papers, yearly and topical solved past papers, and topical past papers for your syllabus, with predicted and mock papers, notes and books.";

type TypeChoice = SectionId | "all";

/**
 * The shop catalog (storefront redesign, 12 Dec 2026; one catalogue by category, owner brief of 14
 * Dec 2026). A compact shopping header (title, one line, search), the main categories (Compiled, Yearly
 * Solved, Topical Solved and Topical Past Papers) as covers with the other products after them, then filters
 * beside the results on wide screens or in a Filters sheet below 1061px, selected filters as removable
 * chips, the result count and sort. With no category chosen the results are grouped by category, a
 * row each with "See all"; a chosen category shows its whole grid. Nothing is grouped as free or
 * paid. Everything the shopper chooses is kept in the URL, so refresh, Back and shared links show
 * the same list.
 */
export function StoreCatalog() {
  const params = useSearchParams();
  useBoardParam(params.get("board"));
  const { selectedBoard } = useBoard();
  const navigation = useSearchNavigationKey();
  // One `board-view` region in every state: it keeps one screen of height while the board is read, so
  // the footer is not in the first view and does not move when the catalog or the prompt arrives
  // (QA-11), and it moves focus to the catalog when a board is chosen in its prompt (QA-38).
  return (
    <BoardView className="store">
      {selectedBoard ? (
        // Re-mounted per board: the level, subject and code chosen for one board never carry over.
        // And per link to this page (the header's product menus), which reads its filters afresh.
        <BoardCatalog key={`${selectedBoard.slug}:${navigation}`} board={selectedBoard} />
      ) : (
        <>
          <header className="store__head">
            <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Products" }]} />
            <div className="store__intro">
              <h1 className="store__title">{DEFAULT_TITLE}</h1>
              <p className="store__lede">{DEFAULT_LEDE}</p>
            </div>
          </header>
          <BoardPrompt lede="The shop lists one exam board’s products at a time." />
        </>
      )}
    </BoardView>
  );
}

/**
 * The shop for one exam board (owner brief, 14 Dec 2026): products are limited to the board before
 * anything is filtered, counted or sorted, so no other board's product can appear; the header's
 * board button is the only way to change it, so there is no board filter.
 */
function BoardCatalog({ board }: { board: ExamBoardCandidate }) {
  const params = useSearchParams();
  const products = useMemo(() => getStoreProducts().filter((product) => product.board === board.slug), [board.slug]);
  const searchId = useId();
  const searchRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState<CatalogQuery>(() => ({ ...readCatalogQuery(params, products), board: board.slug }));
  const [limit, setLimit] = useState(PRODUCTS_PER_PAGE);
  const [sheetOpen, setSheetOpen] = useState(false);
  const resultsRef = useRef<HTMLElement>(null);

  const update = (patch: Parameters<typeof changeQuery>[1], delay = 0) => {
    const next = { ...changeQuery(query, patch), board: board.slug };
    setQuery(next);
    setLimit(PRODUCTS_PER_PAGE);
    replaceSearchParams(catalogParams(next), delay);
  };
  const clearAll = () => update({ type: undefined, qualification: undefined, subject: undefined, code: undefined, q: undefined });

  const facets = useMemo(() => catalogFacets(products, query), [products, query]);
  const matching = useMemo(() => sortCatalog(filterCatalog(products, query), query.sort), [products, query]);
  const boardWithoutPacks = products.length === 0;
  // With no category chosen the list is grouped by category, unless no category has more than one
  // product here (a search for one subject): those few cards read better as one grid, in category order.
  const grouped = !query.type && new Set(matching.map((product) => sectionOf(product.type).id)).size < matching.length;
  const listed = !query.type && !grouped && query.sort === "recommended" ? [...matching].sort((a, b) => sectionIndex(a) - sectionIndex(b)) : matching;
  const shown = listed.slice(0, limit);
  const type = query.type ? getSection(query.type) : undefined;
  const chips = activeChips(query, facets);
  const filterCount = chips.filter((chip) => chip.key !== "type" && chip.key !== "q").length;
  const sorts = catalogSorts(products);
  const seeAll = (section: SectionId) => {
    update({ type: section });
    // The "See all" button goes away with the grouped view: move to the category's results.
    resultsRef.current?.focus({ preventScroll: true });
    resultsRef.current?.scrollIntoView({ block: "start" });
  };

  return (
    <>
      <header className="store__head">
        <Breadcrumbs
          items={
            type
              ? [{ label: "Home", href: "/" }, { label: "Products", href: routes.products() }, { label: type.title }]
              : [{ label: "Home", href: "/" }, { label: "Products" }]
          }
        />
        <div className="store__headrow">
          <div className="store__intro">
            <h1 className="store__title">{type?.title ?? DEFAULT_TITLE}</h1>
            <p className="store__lede">{type?.description ?? DEFAULT_LEDE}</p>
            {type ? <ReadOnline section={type} board={board} qualification={query.qualification} /> : null}
          </div>
          <form role="search" className="store__search" onSubmit={(event) => event.preventDefault()}>
            <label htmlFor={searchId} className="sr-only">
              Search products
            </label>
            <div className="field store__field">
              <Search width={20} height={20} strokeWidth={2} aria-hidden="true" />
              <input
                ref={searchRef}
                id={searchId}
                type="search"
                value={query.q ?? ""}
                onChange={(event) => update({ q: event.target.value }, 250)}
                placeholder="Search by subject or code, e.g. Physics 0625"
                autoComplete="off"
                spellCheck={false}
                enterKeyHint="search"
              />
              {query.q ? (
                <button
                  type="button"
                  className="gx__clear"
                  onClick={() => {
                    update({ q: undefined });
                    searchRef.current?.focus();
                  }}
                  aria-label="Clear search"
                >
                  <X width={18} height={18} strokeWidth={2} aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </form>
        </div>
        <p className="store__notice">
          <Info width={16} height={16} strokeWidth={2} aria-hidden="true" />
          <span>
            <span className="tag tag--amber">Sample catalog</span> Products, covers and options are examples for design review.
            Prices, formats and which products exist are not decided, and nothing is charged.
          </span>
        </p>
      </header>
      <OwnedStrip board={board.slug} only="products" />

      <CategoryStrip facets={facets} value={query.type ?? "all"} onChange={(next) => update({ type: next === "all" ? undefined : next })} />

      <div className="store__layout">
        <aside className="store__aside" aria-label="Filters">
          <FilterPanel facets={facets} query={query} update={update} board={board} />
        </aside>

        <section className="store__main" aria-label="Products" ref={resultsRef} tabIndex={-1}>
          <div className="store__bar">
            <button type="button" className="btn btn--neutral btn--sm store__filters-btn" onClick={() => setSheetOpen(true)}>
              <SlidersHorizontal width={16} height={16} strokeWidth={2} aria-hidden="true" />
              Filters
              {filterCount > 0 ? <span className="store__badge">{filterCount}</span> : null}
            </button>
            <p className="store__count pc-tabular" aria-live="polite">
              {packCount(matching.length)}
            </p>
            <SortSelect value={query.sort} options={sorts} onChange={(sort) => update({ sort })} />
          </div>

          {chips.length > 0 ? (
            <div className="store__chips" role="group" aria-label="Selected filters">
              {chips.map((chip) => (
                <button key={chip.key} type="button" className="schip" onClick={() => update({ [chip.key]: undefined })}>
                  <span className="schip__k">{chip.label}:</span> {chip.value}
                  <X width={14} height={14} strokeWidth={2.2} aria-hidden="true" />
                  <span className="sr-only">, remove</span>
                </button>
              ))}
              <button type="button" className="store__clear" onClick={clearAll}>
                Clear all
              </button>
            </div>
          ) : null}

          {matching.length === 0 ? (
            <EmptyState
              title={
                boardWithoutPacks
                  ? `No sample products for ${board.code}`
                  : query.q
                    ? `No products match “${query.q.trim()}”`
                    : "No products match these filters"
              }
              description={
                boardWithoutPacks
                  ? `The sample catalog has no ${board.code} products. Which products PapaCambridge sells for each board is not decided yet.`
                  : "Try another search or remove a filter. Which products PapaCambridge sells for each board is not decided yet."
              }
              action={
                boardWithoutPacks ? undefined : (
                  <button type="button" onClick={clearAll} className="btn btn--outline btn--sm">
                    Clear all filters
                  </button>
                )
              }
            />
          ) : grouped ? (
            <CategorySections products={matching} board={board} qualification={query.qualification} onSeeAll={seeAll} />
          ) : (
            <>
              <ul className="sgrid">
                {shown.map((product) => (
                  <li key={product.slug}>
                    <ProductCard product={product} headingLevel={2} />
                  </li>
                ))}
              </ul>
              {matching.length > shown.length ? (
                <div className="store__more">
                  <p className="sample-note pc-tabular">
                    Showing {shown.length} of {matching.length}
                  </p>
                  <button type="button" className="btn btn--neutral btn--md" onClick={() => setLimit((current) => current + PRODUCTS_PER_PAGE)}>
                    Show {Math.min(PRODUCTS_PER_PAGE, matching.length - shown.length)} more products
                  </button>
                </div>
              ) : null}
            </>
          )}
        </section>
      </div>

      <ModalDialog
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title="Filters"
        description={matching.length === 1 ? "1 product matches" : `${matching.length} products match`}
        placement="bottom-sheet"
      >
        <div className="store__sheet">
          <FilterPanel facets={facets} query={query} update={update} board={board} />
        </div>
        <div className="store__sheet-foot">
          <button type="button" className="btn btn--neutral btn--md" onClick={clearAll} disabled={filterCount === 0}>
            Clear all
          </button>
          <button type="button" className="btn btn--primary btn--md" onClick={() => setSheetOpen(false)}>
            Show {packCount(matching.length)}
          </button>
        </div>
      </ModalDialog>
    </>
  );
}

const packCount = (count: number) => (count === 1 ? "1 product" : `${count} products`);

/** A product's place in the catalogue's category order. */
const sectionIndex = (product: StoreProduct) => CATALOG_SECTIONS.findIndex((section) => section.id === sectionOf(product.type).id);

interface Chip {
  key: "type" | "qualification" | "subject" | "code" | "q";
  label: string;
  value: string;
}

function activeChips(query: CatalogQuery, facets: CatalogFacets): Chip[] {
  const chips: Chip[] = [];
  if (query.type) chips.push({ key: "type", label: "Category", value: getSection(query.type).title });
  if (query.qualification)
    chips.push({ key: "qualification", label: "Level", value: facets.qualifications.find((q) => q.value === query.qualification)?.label ?? query.qualification });
  if (query.subject) chips.push({ key: "subject", label: "Subject", value: facets.subjects.find((s) => s.value === query.subject)?.label ?? query.subject });
  if (query.code) chips.push({ key: "code", label: "Code", value: query.code });
  if (query.q?.trim()) chips.push({ key: "q", label: "Search", value: `“${query.q.trim()}”` });
  return chips;
}

/**
 * The main categories as small covers, then the other products as a line of smaller choices: one
 * radiogroup (one Tab stop; arrows move and select), so the order is the same for every student.
 */
function CategoryStrip({ facets, value, onChange }: { facets: CatalogFacets; value: TypeChoice; onChange: (next: TypeChoice) => void }) {
  const values: TypeChoice[] = ["all", ...facets.types.map((type) => type.value)];
  const radio = useRadioGroup<TypeChoice>({ values, value, onChange });
  const main: TypeChoice[] = ["all", ...facets.types.filter((type) => getSection(type.value).main).map((type) => type.value)];
  const more = facets.types.filter((type) => !getSection(type.value).main);
  const countOf = (choice: TypeChoice) => (choice === "all" ? facets.allTypes : (facets.types.find((type) => type.value === choice)?.count ?? 0));
  const labelOf = (choice: TypeChoice) => (choice === "all" ? "All products" : getSection(choice).title);
  return (
    <div role="radiogroup" aria-label="Category" className="scats">
      <div className="scats__main">
        {main.map((choice) => {
          const art = choice === "all" ? "all" : getSection(choice).types[0]!;
          const Icon = choice === "all" ? null : PACK_ICONS[getSection(choice).types[0]!];
          return (
            <button key={choice} type="button" {...radio(choice)} onClick={() => onChange(choice)} className="scat" aria-label={`${labelOf(choice)}, ${packCount(countOf(choice))}`}>
              <span className={`scat__art scat__art--${art}`} aria-hidden="true">
                {choice === "all" ? (
                  <>
                    <span className="scat__book scat__book--a" />
                    <span className="scat__book scat__book--b" />
                    <span className="scat__book scat__book--c" />
                  </>
                ) : (
                  <span className="scat__book">{Icon ? <Icon width={18} height={18} strokeWidth={2} /> : null}</span>
                )}
              </span>
              <span className="scat__label" aria-hidden="true">{labelOf(choice)}</span>
              <span className="scat__count pc-tabular" aria-hidden="true">{countOf(choice)}</span>
            </button>
          );
        })}
      </div>
      {more.length > 0 ? (
        <div className="scats__more">
          <span className="scats__more-k" aria-hidden="true">
            More products
          </span>
          {more.map((facet) => (
            <button
              key={facet.value}
              type="button"
              {...radio(facet.value)}
              onClick={() => onChange(facet.value)}
              className="scats__chip"
              aria-label={`${facet.label}, ${packCount(facet.count)}`}
            >
              <span aria-hidden="true">{facet.label}</span>
              <span className="scats__chip-n pc-tabular" aria-hidden="true">
                {facet.count}
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/**
 * The all-categories view: one section per category that has products here, in the catalogue's
 * order, each a row of cards (the same cards as everywhere) with "See all" when it has more.
 */
function CategorySections({
  products,
  board,
  qualification,
  onSeeAll,
}: {
  products: readonly StoreProduct[];
  board: ExamBoardCandidate;
  qualification: string | undefined;
  onSeeAll: (section: SectionId) => void;
}) {
  return (
    <div className="scsecs">
      {CATALOG_SECTIONS.map((section) => {
        const items = products.filter((product) => sectionOf(product.type).id === section.id);
        if (items.length === 0) return null;
        const headingId = `scsec-${section.id}`;
        return (
          <section key={section.id} className={`scsec${section.main ? "" : " scsec--more"}`} aria-labelledby={headingId}>
            <div className="scsec__head">
              <h2 id={headingId} className="scsec__title">
                {section.title} <span className="scsec__count pc-tabular">{items.length}</span>
              </h2>
              {items.length > 2 ? (
                <button type="button" className="btn btn--neutral btn--sm scsec__all" onClick={() => onSeeAll(section.id)}>
                  See all{" "}<span className="sr-only">{packCount(items.length)} in {section.title}</span>
                </button>
              ) : null}
            </div>
            <p className="scsec__lede">{section.description}</p>
            <ReadOnline section={section} board={board} qualification={qualification} />
            <ul className="sgrid scsec__grid">
              {items.slice(0, PRODUCTS_PER_SECTION).map((product) => (
                <li key={product.slug}>
                  <ProductCard product={product} headingLevel={3} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

/**
 * A category's own pages to read online (Past Papers, Topical Past Papers), for the chosen level when
 * there is one: the same pages everyone reads, whatever they bought.
 */
function ReadOnline({ section, board, qualification }: { section: CatalogSection; board: ExamBoardCandidate; qualification: string | undefined }) {
  if (!section.resource) return null;
  const href = qualification ? routes.qualificationResource(board.slug, qualification, section.resource) : routes.boardResource(board.slug, section.resource);
  const label = section.resource === "past-papers" ? "Read question papers and mark schemes online" : "Practise past-paper questions by topic online";
  return (
    <p className="scsec__read">
      <Link href={href} className="link-arrow">
        {label}
        <ChevronRight width={18} height={18} strokeWidth={2} aria-hidden="true" />
      </Link>
    </p>
  );
}

type Update = (patch: Parameters<typeof changeQuery>[1], delay?: number) => void;

/**
 * Level as a radio list, subject and syllabus code as themed selects; shown only when they narrow
 * something. No board filter: the shop shows the header's board only.
 */
function FilterPanel({ facets, query, update, board }: { facets: CatalogFacets; query: CatalogQuery; update: Update; board: ExamBoardCandidate }) {
  const id = useId();
  return (
    <div className="sfil">
      <p className="sfil__board">
        Exam board: <b>{board.code}</b>
        <span>Change it from the board button in the header.</span>
      </p>

      {facets.qualifications.length > 1 ? (
        <fieldset className="sfil__group">
          <legend className="sfil__h">Qualification</legend>
          <RadioRow name={`${id}-qual`} label="All levels" count={undefined} checked={!query.qualification} onChange={() => update({ qualification: undefined })} />
          {facets.qualifications.map((qualification) => (
            <RadioRow
              key={qualification.value}
              name={`${id}-qual`}
              label={qualification.label}
              count={qualification.count}
              checked={query.qualification === qualification.value}
              onChange={() => update({ qualification: qualification.value })}
            />
          ))}
        </fieldset>
      ) : null}

      {facets.subjects.length > 1 || query.subject ? (
        <div className="sfil__group">
          <p className="sfil__h" id={`${id}-subject`}>
            Subject
          </p>
          <FacetSelect
            labelledBy={`${id}-subject`}
            allLabel="All subjects"
            value={query.subject}
            options={facets.subjects}
            onChange={(subject) => update({ subject })}
          />
        </div>
      ) : null}

      {facets.codes.length > 1 || query.code ? (
        <div className="sfil__group">
          <p className="sfil__h" id={`${id}-code`}>
            Syllabus code
          </p>
          <FacetSelect labelledBy={`${id}-code`} allLabel="All codes" value={query.code} options={facets.codes} onChange={(code) => update({ code })} />
        </div>
      ) : null}

      <p className="sfil__note">Exam session, format and price filters will appear once products have those details.</p>
    </div>
  );
}

function RadioRow({ name, label, count, checked, onChange }: { name: string; label: string; count: number | undefined; checked: boolean; onChange: () => void }) {
  return (
    <label className="sfil__row">
      <input type="radio" name={name} checked={checked} onChange={onChange} />
      <span className="sfil__label">{label}</span>
      {count !== undefined ? <span className="sfil__count pc-tabular">{count}</span> : null}
    </label>
  );
}

function FacetSelect({
  labelledBy,
  allLabel,
  value,
  options,
  onChange,
}: {
  labelledBy: string;
  allLabel: string;
  value: string | undefined;
  options: CatalogFacets["subjects"];
  onChange: (value: string | undefined) => void;
}) {
  const current = options.find((option) => option.value === value);
  return (
    <Select
      className="sfil__select"
      aria-labelledby={labelledBy}
      value={value ?? ""}
      options={[{ value: "", label: allLabel }, ...options.map((option) => ({ value: option.value, label: `${option.label} (${option.count})` }))]}
      onValueChange={(raw) => onChange(raw || undefined)}
    >
      <span className="sfil__select-v">{current?.label ?? allLabel}</span>
      <ChevronDown width={16} height={16} strokeWidth={2} aria-hidden="true" />
    </Select>
  );
}

function SortSelect({ value, options, onChange }: { value: CatalogSort; options: { value: CatalogSort; label: string }[]; onChange: (sort: CatalogSort) => void }) {
  const current = options.find((option) => option.value === value) ?? options[0]!;
  return (
    <Select className="ssort" aria-label="Sort by" value={value} options={options} onValueChange={onChange} align="end">
      <ArrowUpDown width={16} height={16} strokeWidth={2} aria-hidden="true" />
      <span className="ssort__k" aria-hidden="true">
        Sort:
      </span>
      <span className="ssort__v">{current.label}</span>
      <ChevronDown width={16} height={16} strokeWidth={2} aria-hidden="true" />
    </Select>
  );
}
