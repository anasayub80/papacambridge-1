"use client";

import { FilterSelect } from "@/components/papers/filter-select";
import { EXAM_BOARDS, isBoardSlug, type BoardSlug } from "@/data/boards";
import { getQualifications } from "@/data/curriculum";
import {
  filterProducts,
  getProducts,
  getProductType,
  isProductType,
  PRODUCT_TYPES,
  productBoards,
  type Product,
  type ProductFilters,
  type ProductType,
} from "@/data/products";
import { routes } from "@/lib/routes";
import { replaceSearchParams } from "@/lib/url-state";
import { EmptyState, useRadioGroup } from "@papacambridge/ui";
import { ChevronRight, Search, X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useId, useMemo, useRef, useState } from "react";

/** Cards shown at first; "Show more" adds the same again. */
export const PRODUCTS_PER_PAGE = 24;

type TypeChoice = ProductType | "all";
const TYPE_VALUES: readonly TypeChoice[] = ["all", ...PRODUCT_TYPES.map((type) => type.id)];

function readFilters(params: { get(name: string): string | null }): ProductFilters {
  const type = params.get("type");
  const board = params.get("board");
  const qualification = params.get("qualification");
  const q = params.get("q")?.trim().slice(0, 80);
  const boardOk = isBoardSlug(board) ? board : undefined;
  return {
    ...(isProductType(type) ? { type } : {}),
    ...(boardOk ? { board: boardOk } : {}),
    ...(boardOk && qualification && getQualifications(boardOk).some((q) => q.slug === qualification)
      ? { qualification }
      : {}),
    ...(q ? { q } : {}),
  };
}

export function ProductCatalog() {
  const params = useSearchParams();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const products = getProducts();
  const [filters, setFilters] = useState<ProductFilters>(() => readFilters(params));
  const [limit, setLimit] = useState(PRODUCTS_PER_PAGE);

  const update = (patch: Partial<ProductFilters>, delay = 0) => {
    const next: ProductFilters = { ...filters, ...patch };
    // A qualification belongs to one board: changing the board clears it.
    if ("board" in patch && patch.board !== filters.board) delete next.qualification;
    for (const key of Object.keys(next) as (keyof ProductFilters)[]) if (next[key] === undefined) delete next[key];
    setFilters(next);
    setLimit(PRODUCTS_PER_PAGE);
    replaceSearchParams(
      {
        type: next.type ?? null,
        board: next.board ?? null,
        qualification: next.qualification ?? null,
        q: next.q?.trim() || null,
      },
      delay,
    );
  };
  const clearAll = () => update({ type: undefined, board: undefined, qualification: undefined, q: undefined });

  const typeRadio = useRadioGroup<TypeChoice>({
    values: TYPE_VALUES,
    value: filters.type ?? "all",
    onChange: (next) => update({ type: next === "all" ? undefined : next }),
  });

  const boards = useMemo(
    () =>
      productBoards().map((slug) => ({ value: slug, label: EXAM_BOARDS.find((b) => b.slug === slug)!.code })),
    [],
  );
  const qualifications = useMemo(() => {
    if (!filters.board) return [];
    const withProducts = new Set(products.filter((p) => p.board === filters.board).map((p) => p.qualification.slug));
    return getQualifications(filters.board)
      .filter((q) => withProducts.has(q.slug))
      .map((q) => ({ value: q.slug, label: q.name }));
  }, [filters.board, products]);

  const matching = useMemo(() => filterProducts(products, filters), [products, filters]);
  const typeCounts = useMemo(() => {
    const base = filterProducts(products, { ...filters, type: undefined });
    const counts = new Map<TypeChoice, number>([["all", base.length]]);
    for (const p of base) counts.set(p.type, (counts.get(p.type) ?? 0) + 1);
    return counts;
  }, [products, filters]);
  const shown = matching.slice(0, limit);
  const active = [filters.type, filters.board, filters.qualification, filters.q?.trim()].filter(Boolean).length;
  const boardCode = filters.board ? EXAM_BOARDS.find((b) => b.slug === filters.board)?.code : undefined;

  return (
    <section aria-label="Study packs" className="pcat">
      <div className="pp__tools">
        <form role="search" className="pg__search-form pp__search" onSubmit={(event) => event.preventDefault()}>
          <label htmlFor={inputId} className="pg__label">
            Find a study pack
          </label>
          <div className="field">
            <Search width={20} height={20} strokeWidth={2} aria-hidden="true" />
            <input
              ref={inputRef}
              id={inputId}
              type="search"
              value={filters.q ?? ""}
              onChange={(event) => update({ q: event.target.value }, 250)}
              placeholder="e.g. Physics or 0625"
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="search"
            />
            {filters.q ? (
              <button
                type="button"
                className="gx__clear"
                onClick={() => {
                  update({ q: undefined });
                  inputRef.current?.focus();
                }}
                aria-label="Clear pack search"
              >
                <X width={18} height={18} strokeWidth={2} aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </form>

        <div role="radiogroup" aria-label="Pack type" className="srch__kinds">
          {TYPE_VALUES.map((value) => (
            <button
              key={value}
              type="button"
              {...typeRadio(value)}
              onClick={() => update({ type: value === "all" ? undefined : value })}
              className="pill-link"
            >
              <span>{value === "all" ? "All packs" : getProductType(value).title}</span>
              <span className="count">{typeCounts.get(value) ?? 0}</span>
            </button>
          ))}
        </div>

        <div className="pp__filters" role="group" aria-label="Filter study packs">
          <FilterSelect
            label="Board"
            allLabel="All boards"
            value={filters.board}
            options={boards}
            onChange={(board: BoardSlug | undefined) => update({ board })}
          />
          {qualifications.length > 1 ? (
            <FilterSelect
              label="Qualification"
              allLabel="All"
              value={filters.qualification}
              options={qualifications}
              onChange={(qualification) => update({ qualification })}
            />
          ) : null}
          {active > 0 ? (
            <button type="button" className="pp__clear" onClick={clearAll}>
              Clear filters
            </button>
          ) : null}
        </div>
      </div>

      <p aria-live="polite" className="srch__status pc-tabular pp__status">
        {matching.length > 0 ? `${matching.length} sample ${matching.length === 1 ? "pack" : "packs"}` : ""}
      </p>

      {matching.length === 0 ? (
        <EmptyState
          title={
            filters.board && !boards.some((b) => b.value === filters.board)
              ? `No sample packs for ${boardCode ?? "this board"}`
              : filters.q
                ? `No packs match “${filters.q.trim()}”`
                : "No packs match these filters"
          }
          description="Which packs PapaCambridge offers for each board is not decided. Clear the filters to see every sample pack."
          action={
            <button type="button" onClick={clearAll} className="btn btn--outline btn--sm">
              Clear filters
            </button>
          }
        />
      ) : (
        <>
          <ul className="cards cards--3">
            {shown.map((product) => (
              <ProductCard key={product.slug} product={product} />
            ))}
          </ul>
          {matching.length > shown.length ? (
            <div className="pp__more-row pcat__more">
              <button
                type="button"
                className="btn btn--neutral btn--md"
                onClick={() => setLimit((current) => current + PRODUCTS_PER_PAGE)}
              >
                Show {Math.min(PRODUCTS_PER_PAGE, matching.length - shown.length)} more packs
                <span className="sr-only"> ({matching.length - shown.length} not shown)</span>
              </button>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}

function ProductCard({ product }: { product: Product }) {
  const type = getProductType(product.type);
  return (
    <li>
      <Link href={routes.product(product.slug)} className="card-link pcard">
        <span className="card-link__top">
          <span className="tag tag--navy">{type.title}</span>
          <ChevronRight className="card-link__go" width={20} height={20} strokeWidth={2} aria-hidden="true" />
        </span>
        <span className="card-link__title pcard__title">{product.title}</span>
        <span className="card-link__name">
          {[product.boardCode, product.qualification.name, product.subject.code].filter(Boolean).join(" · ")}
        </span>
        <span className="card-link__meta">
          <span>Price not set</span>
        </span>
      </Link>
    </li>
  );
}
