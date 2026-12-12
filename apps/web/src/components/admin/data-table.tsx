"use client";

import { Checkbox } from "@papacambridge/ui/checkbox";
import { Menu } from "@papacambridge/ui/menu";
import { Select } from "@papacambridge/ui/select";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Ellipsis } from "lucide-react";
import type { MouseEvent, ReactNode } from "react";

/*
 * The admin data table (Phase 1C.1D), adapted from the reference admin's table: a column config,
 * sortable headers with aria-sort, row selection with a mixed "select all", a row action menu,
 * and stacked rows when the content area is narrow (CSS container query). Client-side over
 * fixtures for now; the same props take a server page later. No grid library.
 */

export interface Column<T> {
  readonly id: string;
  readonly header: string;
  readonly cell: (row: T) => ReactNode;
  /** Sortable by this key. */
  readonly sortKey?: string;
  /** Cell classes: "astack-meta" (shown under the title when stacked), "astack-hide", "acol-wide". */
  readonly className?: string;
}

export interface DataTableProps<T> {
  /** Read by screen readers before the table: what it lists and its order. */
  readonly caption: string;
  readonly rows: readonly T[];
  readonly rowKey: (row: T) => string;
  /** The row's name, for its checkbox and action menu ("Select …", "Actions for …"). */
  readonly rowLabel: (row: T) => string;
  readonly columns: readonly Column<T>[];
  readonly sort?: { readonly key: string; readonly dir: "asc" | "desc" };
  readonly onSort?: (key: string) => void;
  readonly selected?: ReadonlySet<string>;
  readonly onSelectedChange?: (next: Set<string>) => void;
  /** The action menu's items for a row (MenuItem and MenuSeparator from @papacambridge/ui/menu). */
  readonly rowActions?: (row: T) => ReactNode;
  /** A click anywhere on a row that is not a control (keyboard users use the title's button). */
  readonly onRowClick?: (row: T) => void;
}

function SortIcon({ dir }: { dir: "asc" | "desc" | null }) {
  const Icon = dir === "asc" ? ArrowUp : dir === "desc" ? ArrowDown : ArrowUpDown;
  return <Icon width={14} height={14} strokeWidth={2.2} aria-hidden="true" />;
}

export function DataTable<T>({ caption, rows, rowKey, rowLabel, columns, sort, onSort, selected, onSelectedChange, rowActions, onRowClick }: DataTableProps<T>) {
  const selectable = !!selected && !!onSelectedChange;
  const keys = rows.map(rowKey);
  const chosen = keys.filter((key) => selected?.has(key)).length;
  const all = rows.length > 0 && chosen === rows.length;
  const setAll = (checked: boolean) => {
    if (!onSelectedChange) return;
    const next = new Set(selected);
    for (const key of keys) {
      if (checked) next.add(key);
      else next.delete(key);
    }
    onSelectedChange(next);
  };
  const setOne = (key: string, checked: boolean) => {
    if (!onSelectedChange) return;
    const next = new Set(selected);
    if (checked) next.add(key);
    else next.delete(key);
    onSelectedChange(next);
  };
  const onClick = (row: T) => (event: MouseEvent<HTMLTableRowElement>) => {
    if (!onRowClick || (event.target as Element).closest("a, button, input, label, [role='checkbox'], [role='menu']")) return;
    if (window.getSelection()?.toString()) return;
    onRowClick(row);
  };
  return (
    <div className="atable-wrap">
      {selectable ? (
        // The stacked layout (narrow content) has no header row: select-all moves above the list.
        <label className="atable-stackall">
          <Checkbox checked={all} indeterminate={chosen > 0 && !all} onCheckedChange={setAll} aria-label="Select all on this page" />
          <span aria-hidden="true">Select all on this page</span>
        </label>
      ) : null}
      <table className="atable">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {selectable ? (
              <th scope="col" className="acol-chk">
                <Checkbox checked={all} indeterminate={chosen > 0 && !all} onCheckedChange={setAll} aria-label="Select all on this page" />
              </th>
            ) : null}
            {columns.map((column) => {
              const dir = sort && column.sortKey === sort.key ? sort.dir : null;
              return (
                <th key={column.id} scope="col" className={column.className} aria-sort={dir ? (dir === "asc" ? "ascending" : "descending") : undefined}>
                  {column.sortKey && onSort ? (
                    <button type="button" className="asort" onClick={() => onSort(column.sortKey!)}>
                      {column.header}
                      <SortIcon dir={dir} />
                    </button>
                  ) : (
                    column.header
                  )}
                </th>
              );
            })}
            {rowActions ? (
              <th scope="col" className="acol-act">
                <span className="sr-only">Actions</span>
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const key = rowKey(row);
            const isSelected = !!selected?.has(key);
            return (
              <tr key={key} data-selected={isSelected ? "" : undefined} onClick={onClick(row)} style={onRowClick ? { cursor: "pointer" } : undefined}>
                {selectable ? (
                  <td className="acol-chk">
                    <Checkbox checked={isSelected} onCheckedChange={(checked) => setOne(key, checked)} aria-label={`Select ${rowLabel(row)}`} />
                  </td>
                ) : null}
                {columns.map((column) => (
                  <td key={column.id} className={column.className}>
                    {column.cell(row)}
                  </td>
                ))}
                {rowActions ? (
                  <td className="acol-act">
                    <Menu
                      trigger={
                        <button type="button" className="aib" aria-label={`Actions for ${rowLabel(row)}`}>
                          <Ellipsis width={20} height={20} strokeWidth={2} aria-hidden="true" />
                        </button>
                      }
                    >
                      {rowActions(row)}
                    </Menu>
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const PER_PAGE_OPTIONS = [10, 25, 50].map((n) => ({ value: String(n), label: `${n} rows` }));

/** Pages of a list: where you are, previous and next, the pages, and rows per page. */
export function Pager({ page, per, total, onPage, onPer }: { page: number; per: number; total: number; onPage: (page: number) => void; onPer: (per: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / per));
  const first = total ? (page - 1) * per + 1 : 0;
  const last = Math.min(total, page * per);
  return (
    <div className="apager">
      <span className="apager__info">
        {first}–{last} of {total}
      </span>
      <nav className="apager__pages" aria-label="Pages">
        <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          <ChevronLeft width={16} height={16} strokeWidth={2.2} aria-hidden="true" />
        </button>
        {Array.from({ length: pages }, (_, index) => index + 1).map((n) => (
          <button key={n} type="button" aria-label={`Page ${n}`} aria-current={n === page ? "page" : undefined} onClick={() => onPage(n)}>
            {n}
          </button>
        ))}
        <button type="button" aria-label="Next page" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          <ChevronRight width={16} height={16} strokeWidth={2.2} aria-hidden="true" />
        </button>
      </nav>
      <span className="apager__per">
        <Select value={String(per)} onValueChange={(value) => onPer(Number(value))} options={PER_PAGE_OPTIONS} className="afilter" aria-label={`Rows per page, ${per}`} align="end" />
      </span>
    </div>
  );
}
