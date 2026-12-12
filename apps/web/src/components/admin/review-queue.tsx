"use client";

import { CONTENT_STATES } from "@/data/admin/lifecycle";
import { CONTENT_KINDS, formatSampleTime, type AdminReviewItem } from "@/data/admin/review-items";
import {
  CHECK_OPTIONS,
  filterQueue,
  QUEUE_TABS,
  queueParams,
  readQueueFilters,
  SORT_LABELS,
  SUBJECT_OPTIONS,
  tabCounts,
  TYPE_OPTIONS,
  type QueueFilters,
  type QueueTab,
  type SortKey,
} from "@/data/admin/review-queue";
import { replaceSearchParams } from "@/lib/url-state";
import { ConfirmDialog } from "@papacambridge/ui/confirm-dialog";
import { MenuItem, MenuSeparator } from "@papacambridge/ui/menu";
import { Tabs } from "@papacambridge/ui/tabs";
import { Archive, Eye, History, Inbox, PenLine, UsersRound } from "lucide-react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { useAdminUi } from "./admin-context";
import { DataTable, Pager, type Column } from "./data-table";
import { PageHeader, PlannedDialog, SampleTag, SectionError, SkeletonRows, StatusLabel, type PlannedAction } from "./page-parts";
import { useSectionState } from "./section-state";
import { FilterSelect, SearchField } from "./toolbar";

// The detail panel loads when an item is first opened.
const ReviewPanel = dynamic(() => import("./review-panel").then((module) => module.ReviewPanel));

export type PanelView = "details" | "review" | "history";

interface QueueState {
  readonly filters: QueueFilters;
  readonly item: string | null;
  readonly view: PanelView;
}

/** Address-bar states this page wrote itself (so their arrival is not mistaken for a link). */
const written = new Set<string>();

const canonical = (params: string) => [...new URLSearchParams(params)].map(([key, value]) => `${key}=${value}`).sort().join("&");

function stateParams(state: QueueState): Record<string, string | null> {
  return { ...queueParams(state.filters), item: state.item, view: state.item && state.view !== "details" ? state.view : null };
}

function readState(params: URLSearchParams | ReturnType<typeof useSearchParams>): QueueState {
  const view = params.get("view");
  return { filters: readQueueFilters(params), item: params.get("item"), view: view === "review" || view === "history" ? view : "details" };
}

/**
 * The queue's state lives in the address bar: read when the page opens or a link changes it (the
 * dashboard, search), and mirrored back without a navigation as filters change, so refresh, Back and
 * shared links keep the same list and the same open item.
 */
function useQueueState(): [QueueState, (change: Partial<QueueState> | ((current: QueueState) => Partial<QueueState>)) => void] {
  const params = useSearchParams();
  const current = canonical(params.toString());
  const [state, setState] = useState(() => ({ value: readState(params), seen: current }));
  if (state.seen !== current) {
    // Our own mirror arriving, or a link to this page with other filters.
    setState({ value: written.has(current) ? state.value : readState(params), seen: current });
  }
  // Called from event handlers, where `state` is current.
  const update = (change: Partial<QueueState> | ((current: QueueState) => Partial<QueueState>)) => {
    const next = { ...state.value, ...(typeof change === "function" ? change(state.value) : change) };
    const record = stateParams(next);
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(record)) if (value) query.set(key, value);
    if (written.size > 200) written.clear();
    written.add(canonical(query.toString()));
    replaceSearchParams(record, 0);
    setState({ value: next, seen: state.seen });
  };
  return [state.value, update];
}

/**
 * Review and publishing (Phase 1C.1D): the component demonstration on sample content. Queues as
 * tabs, search and filters, a sortable, selectable table with row menus and pages, a detail panel
 * with a review form, and confirmations. Decisions change this page only ("preview only"); the
 * workflow itself (who publishes, history, notifications) is Phase 1C.8.
 */
export function ReviewQueue() {
  const { items, setItemState, showToast } = useAdminUi();
  const [state, update] = useQueueState();
  const [section, retry] = useSectionState("lists");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [planned, setPlanned] = useState<PlannedAction | null>(null);
  const [archiving, setArchiving] = useState<AdminReviewItem | null>(null);

  const f = state.filters;
  const source = section === "empty" ? [] : items;
  const rows = filterQueue(source, f);
  const counts = tabCounts(source, f);
  const pages = Math.max(1, Math.ceil(rows.length / f.per));
  const page = Math.min(f.page, pages);
  const pageRows = rows.slice((page - 1) * f.per, page * f.per);
  const filtersOn = !!f.q.trim() || f.type !== "all" || f.subject !== "all" || f.check !== "all";
  const open = state.item ? (items.find((item) => item.id === state.item) ?? null) : null;
  const tabLabel = QUEUE_TABS.find((tab) => tab.value === f.tab)!.label;

  const setFilters = (change: Partial<QueueFilters>) => update((current) => ({ filters: { ...current.filters, page: 1, ...change } }));
  // The panel unmounts on close, so focus is returned here: to the control that opened it, else the
  // item's row (a menu item has gone), else the page heading (the decision moved it out of this list).
  const opener = useRef<HTMLElement | null>(null);
  const openItem = (item: AdminReviewItem, view: PanelView = "details") => {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    update({ item: item.id, view });
  };
  const closeItem = () => {
    const id = state.item;
    update({ item: null, view: "details" });
    requestAnimationFrame(() => {
      const row = id ? document.querySelector<HTMLElement>(`[data-open-item="${CSS.escape(id)}"]`) : null;
      const target = opener.current?.isConnected && opener.current !== document.body ? opener.current : (row ?? document.querySelector<HTMLElement>("main h1"));
      target?.focus();
      opener.current = null;
    });
  };
  const sortBy = (key: string) =>
    setFilters({ sort: key as SortKey, dir: f.sort === key ? (f.dir === "asc" ? "desc" : "asc") : key === "updated" ? "desc" : "asc" });

  const columns: Column<AdminReviewItem>[] = [
    {
      id: "title",
      header: "Title",
      sortKey: "title",
      cell: (item) => (
        <div className="acell-title">
          <button type="button" onClick={() => openItem(item)} aria-haspopup="dialog" data-open-item={item.id}>
            {item.title}
          </button>
          <span className="acell-sub">{item.id}</span>
        </div>
      ),
    },
    { id: "kind", header: "Type", sortKey: "kind", className: "astack-meta anowrap", cell: (item) => CONTENT_KINDS[item.kind].label },
    {
      id: "subject",
      header: "Subject and topic",
      className: "astack-hide",
      cell: (item) => (
        <span className="acell-2">
          <span>{item.subject}</span>
          <span className="amuted">{item.topic}</span>
        </span>
      ),
    },
    { id: "state", header: "Status", sortKey: "state", className: "astack-meta", cell: (item) => <StatusLabel state={item.state} /> },
    { id: "updated", header: "Updated", sortKey: "updated", className: "astack-hide anowrap", cell: (item) => formatSampleTime(item.updated) },
    { id: "editor", header: "Editor", className: "astack-hide acol-wide anowrap", cell: (item) => item.editor },
  ];

  let body;
  if (section === "loading") body = <SkeletonRows rows={6} label="Loading items" />;
  else if (section === "error") body = <SectionError what="These items" onRetry={retry} />;
  else if (!rows.length)
    body = (
      <div className="aempty">
        <Inbox width={28} height={28} strokeWidth={1.75} aria-hidden="true" style={{ margin: "0 auto 8px", color: "var(--muted)" }} />
        <b>{filtersOn ? "Nothing matches these filters" : `Nothing in “${tabLabel}”`}</b>
        {filtersOn ? "Try another type, subject or check, or clear the filters." : "Items appear here as editors and reviewers work."}
        {filtersOn ? (
          <div style={{ marginTop: 12 }}>
            <button type="button" className="btn btn--neutral btn--sm" onClick={() => setFilters({ q: "", type: "all", subject: "all", check: "all" })}>
              Clear filters
            </button>
          </div>
        ) : null}
      </div>
    );
  else
    body = (
      <>
        <DataTable
          caption={`${tabLabel}, sorted by ${SORT_LABELS[f.sort]}, ${f.dir === "asc" ? "ascending" : "descending"}. Sample data.`}
          rows={pageRows}
          rowKey={(item) => item.id}
          rowLabel={(item) => item.title}
          columns={columns}
          sort={{ key: f.sort, dir: f.dir }}
          onSort={sortBy}
          selected={selected}
          onSelectedChange={setSelected}
          onRowClick={(item) => openItem(item)}
          rowActions={(item) => (
            <>
              <MenuItem onClick={() => openItem(item)}>
                <Eye width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
                Open details
              </MenuItem>
              {item.state === "in-review" ? (
                <MenuItem onClick={() => openItem(item, "review")}>
                  <PenLine width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
                  Review
                </MenuItem>
              ) : null}
              <MenuItem onClick={() => setPlanned({ label: "Assign a reviewer", phase: "1C.8" })}>
                <UsersRound width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
                Assign reviewer
              </MenuItem>
              {item.state !== "archived" ? (
                <>
                  <MenuSeparator />
                  <MenuItem onClick={() => setArchiving(item)}>
                    <Archive width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
                    Archive…
                  </MenuItem>
                </>
              ) : null}
            </>
          )}
        />
        <Pager page={page} per={f.per} total={rows.length} onPage={(next) => setFilters({ page: next })} onPer={(per) => setFilters({ per: per as QueueFilters["per"] })} />
      </>
    );

  const next = filterQueue(items, { ...f, tab: "review", q: "", type: "all", subject: "all", check: "all" })[0];

  return (
    <>
      <PageHeader
        eyebrow="Operations"
        title="Review and publishing"
        lede="Content sent for review, waiting for changes, or ready to publish. Nobody approves their own work."
        actions={
          <>
            <button type="button" className="btn btn--neutral" aria-haspopup="dialog" onClick={() => setPlanned({ label: "Publishing history", phase: "1C.8" })}>
              <History width={18} height={18} strokeWidth={2} aria-hidden="true" />
              Publishing history
            </button>
            <button type="button" className="btn btn--primary" disabled={!next} aria-haspopup="dialog" onClick={() => next && openItem(next, "review")}>
              <Eye width={18} height={18} strokeWidth={2} aria-hidden="true" />
              Review next
            </button>
          </>
        }
      />
      <Tabs
        label="Review queues"
        value={f.tab}
        onValueChange={(tab: QueueTab) => {
          setSelected(new Set());
          setFilters({ tab });
        }}
        items={QUEUE_TABS.map((tab) => ({ value: tab.value, label: tab.label, count: section === "loading" ? undefined : counts[tab.value] }))}
      >
        <div className="atoolbar" role="search" aria-label="Filter the list">
          <SearchField label="Search by title or ID" placeholder="Title or ID, e.g. Q-PHY-1040" value={f.q} onChange={(q) => setFilters({ q })} />
          <FilterSelect label="Type" value={f.type} onChange={(type) => setFilters({ type })} options={TYPE_OPTIONS} />
          <FilterSelect label="Subject" value={f.subject} onChange={(subject) => setFilters({ subject })} options={SUBJECT_OPTIONS} />
          <FilterSelect label="Check" value={f.check} onChange={(check) => setFilters({ check })} options={CHECK_OPTIONS} />
          {filtersOn ? (
            <button type="button" className="btn btn--neutral btn--sm" onClick={() => setFilters({ q: "", type: "all", subject: "all", check: "all" })}>
              Clear filters
            </button>
          ) : null}
          <span className="atoolbar__end">
            <SampleTag />
          </span>
        </div>
        {selected.size ? (
          <div className="abulk" role="region" aria-label="Selection">
            <b>{selected.size} selected</b>
            <button type="button" className="btn btn--neutral" aria-haspopup="dialog" onClick={() => setPlanned({ label: "Assign a reviewer", phase: "1C.8" })}>
              Assign reviewer
            </button>
            <button type="button" className="btn btn--neutral" onClick={() => setSelected(new Set())}>
              Clear selection
            </button>
          </div>
        ) : null}
        <p className="sr-only" role="status">
          {section === "ready" || section === "empty" ? `${rows.length} ${rows.length === 1 ? "item" : "items"}` : ""}
        </p>
        {body}
      </Tabs>

      {open ? (
        <ReviewPanel
          key={open.id}
          item={open}
          view={state.view}
          onView={(view) => update({ view })}
          onClose={closeItem}
          onDecision={(decision) => {
            setItemState(open.id, decision);
            closeItem();
            showToast(`${CONTENT_STATES[decision].label} in this preview only. Nothing was saved.`);
          }}
        />
      ) : null}

      <ConfirmDialog
        open={archiving !== null}
        onOpenChange={(value) => (value ? undefined : setArchiving(null))}
        title="Archive this item?"
        description={
          <>
            Students stop seeing <b>{archiving?.title}</b>. Attempts and progress keep the version they used, and it can be restored from All content. In this preview nothing is saved.
          </>
        }
        confirmLabel="Archive"
        tone="danger"
        onConfirm={() => {
          if (archiving) setItemState(archiving.id, "archived");
          setArchiving(null);
          showToast("Archived in this preview only. Nothing was saved.");
        }}
      />
      <PlannedDialog action={planned} onClose={() => setPlanned(null)} />
    </>
  );
}
