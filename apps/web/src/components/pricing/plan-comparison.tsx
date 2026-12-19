"use client";

import { useBoard } from "@/context/board-provider";
import type { BoardSlug, ExamBoardCandidate } from "@/data/boards";
import { COMPARE_HEADING_ID, COMPARE_ID, featurePageHref, type ComparisonCell, type ComparisonRow, type PlanComparison } from "@/data/plan-comparison";
import { ArrowRight, Check, ChevronDown, ChevronRight, Crown } from "lucide-react";
import Link from "next/link";
import { Suspense, useId, useState } from "react";
import { useBenefitLink } from "./benefit-links";
import { BenefitIcon, Note } from "./plan-cards";
import { useHydrated, usePlanLevel } from "./plan-configurator";

/*
 * "Compare Student Plans" (owner brief, 15 Dec 2026): under the plan cards, every feature of Go, Plus,
 * Pro and Ultra in one table, in categories a student can fold away. Rows and cells come from
 * `data/plan-comparison.ts`, worked out on the server from the same plan data as the cards, so the
 * table is in the page's HTML. A semantic table: one header row of plans, a row header per feature,
 * and a row-group header per category whose button shows and hides that category's rows (all shown at
 * first). Below 900px the table scrolls sideways in its own box, with the feature column kept in view.
 * A feature's name opens its page (`FeaturePage`, owner 18 Dec 2026), for the student's board once known.
 */
export function PlanComparisonTable({ comparison }: { comparison: PlanComparison }) {
  const [closed, setClosed] = useState<ReadonlySet<string>>(() => new Set());
  // The board joins the feature links after hydration only, so the server's HTML and the first render agree.
  const hydrated = useHydrated();
  const { selectedBoard, boardKnown } = useBoard();
  const board = hydrated && boardKnown ? (selectedBoard?.slug ?? null) : null;
  const baseId = useId();
  const toggle = (id: string) =>
    setClosed((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const columns = comparison.plans.length + 1;

  return (
    <section className="spc-cmp" id={COMPARE_ID} aria-labelledby={COMPARE_HEADING_ID}>
      <div className="spc-cmp__intro">
        <h2 id={COMPARE_HEADING_ID} className="spc-cmp__title" tabIndex={-1}>
          Compare Student Plans
        </h2>
        <p className="spc-cmp__lede">See exactly what’s included in each plan and choose the right option for your exams.</p>
        <Suspense fallback={null}>
          <ComparisonContext />
        </Suspense>
      </div>
      {/* Shown by CSS only below 720px, where the table is wider than its box. No state: an update right after
          hydration made the plan picker above hydrate against the remembered board and fail. */}
      <p className="spc-cmp__hint" aria-hidden="true">
        Scroll sideways to see every plan
        <ArrowRight width={14} height={14} strokeWidth={2} />
      </p>
      <div className="spc-cmp__scroll" role="region" aria-labelledby={COMPARE_HEADING_ID} tabIndex={0}>
        <table className="spc-cmp__table">
          <caption className="sr-only">What Go, Plus, Pro and Ultra include, feature by feature</caption>
          <colgroup>
            <col className="spc-cmp__col-feature" />
            {comparison.plans.map((plan) => (
              <col key={plan.id} />
            ))}
          </colgroup>
          <thead>
            <tr>
              <th scope="col" className="spc-cmp__corner">
                Feature
              </th>
              {comparison.plans.map((plan) => (
                <th key={plan.id} scope="col" data-plan={plan.id}>
                  <span className="spc-cmp__plan">
                    {plan.name}
                    {plan.tag ? (
                      <span className="spc-cmp__tag">
                        {plan.tagIcon === "crown" ? <Crown width={11} height={11} aria-hidden="true" /> : null}
                        {plan.tag}
                      </span>
                    ) : null}
                  </span>
                  <span className="spc-cmp__price">
                    <b>{plan.price}</b> {plan.unit}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          {comparison.categories.map((category) => {
            const open = !closed.has(category.id);
            const rowIds = category.rows.map((row, index) => `${baseId}-${category.id}-${index}`);
            return (
              <tbody key={category.id} className="spc-cmp__group" data-open={open ? "" : undefined}>
                <tr className="spc-cmp__cat">
                  <th scope="rowgroup" colSpan={columns}>
                    <button type="button" aria-expanded={open} aria-controls={rowIds.join(" ")} onClick={() => toggle(category.id)}>
                      <BenefitIcon icon={category.icon} />
                      <span>{category.title}</span>
                      <ChevronDown className="spc-cmp__chev" width={18} height={18} strokeWidth={2} aria-hidden="true" />
                    </button>
                  </th>
                </tr>
                {category.rows.map((row, index) => (
                  <tr key={row.id} id={rowIds[index]} hidden={!open}>
                    <FeatureHeader row={row} board={board} />
                    {comparison.plans.map((plan) => (
                      <td key={plan.id}>
                        <Cell cell={row.cells[plan.id]} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            );
          })}
        </table>
      </div>
    </section>
  );
}

function FeatureHeader({ row, board }: { row: ComparisonRow; board: BoardSlug | null }) {
  // The feature's landing page once live (feature landing pages brief, Phase 6), else the page that offers it.
  const landing = useBenefitLink(row.name);
  const href = landing ?? (row.page ? featurePageHref(row.page, board) : null);
  return (
    <th scope="row">
      <span className="spc-cmp__feat">
        <BenefitIcon icon={row.icon} />
        <span>
          <b>
            {href ? (
              <Link className="spc-cmp__name" href={href}>
                {row.name}
                {/* A word joiner (CSS) and no wrapping keep the chevron on the name's last line. */}
                <span className="spc-cmp__go" aria-hidden="true">
                  <ChevronRight width={14} height={14} strokeWidth={2} />
                </span>
              </Link>
            ) : (
              row.name
            )}
            <Note n={row.note} />
          </b>
          <span>{row.detail}</span>
          {row.soldAs ? (
            <Link className="spc-cmp__sold" href={row.soldAs.href}>
              Also sold on its own
            </Link>
          ) : null}
        </span>
      </span>
    </th>
  );
}

/** One plan's answer for one feature: the kinds are fixed by the data; only the wording lives here. */
function Cell({ cell }: { cell: ComparisonCell }) {
  switch (cell.kind) {
    case "included":
      return (
        <span className="spc-cmp__yes">
          <Check width={20} height={20} strokeWidth={2.2} aria-hidden="true" />
          <span className="sr-only">Included</span>
          {cell.label ? <span className="spc-cmp__label">{cell.label}</span> : null}
          {cell.detail ? <small className="spc-cmp__detail">{cell.detail}</small> : null}
          {cell.more ? <small>{cell.more}</small> : null}
        </span>
      );
    case "add-on":
      return (
        <span className="spc-cmp__addon">
          <span className="spc-cmp__badge">Add-on</span>
          {cell.label ? <small>{cell.label}</small> : null}
        </span>
      );
    case "buy":
      return (
        <Link className="spc-cmp__buy" href={cell.href}>
          Buy individually
        </Link>
      );
    case "none":
      return (
        <span className="spc-cmp__none">
          <span aria-hidden="true">–</span>
          <span className="sr-only">Not included</span>
        </span>
      );
  }
}

/**
 * "Comparing CAIE IGCSE plans": the board and level the cards above show. It waits until the page has
 * hydrated, so it never differs from the server's HTML (the board is only known in the browser).
 */
function ComparisonContext() {
  const hydrated = useHydrated();
  const { selectedBoard, boardKnown } = useBoard();
  if (!hydrated || !boardKnown || !selectedBoard) return null;
  return <BoardLevel board={selectedBoard} />;
}

function BoardLevel({ board }: { board: ExamBoardCandidate }) {
  const level = usePlanLevel(board.slug);
  if (!level) return null;
  return (
    <p className="spc-cmp__context">
      Comparing{" "}
      <b>
        {board.code} {level.name}
      </b>{" "}
      plans
    </p>
  );
}
