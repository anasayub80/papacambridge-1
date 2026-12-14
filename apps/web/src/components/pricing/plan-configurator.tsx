"use client";

import { BoardPrompt } from "@/components/board/board-prompt";
import { BoardCheck } from "@/components/header/board-check";
import { useBoard, useBoardParam } from "@/context/board-provider";
import type { ExamBoardCandidate } from "@/data/boards";
import { PRICING_AVAILABILITY, PRICING_PAYMENT, priceLabel } from "@/data/pricing";
import {
  isStudentPlanId,
  planLevel,
  planLevels,
  planQuote,
  predictedVariants,
  quoteProblemText,
  selectionFromParam,
  selectionToParam,
  STUDENT_PLAN_TIERS,
  studentPlan,
  type AddonSelection,
  type PlanLevel,
  type PlanQuote,
  type PredictedVariant,
  type StudentPlanTier,
} from "@/data/student-plans";
import { useRadioGroup } from "@papacambridge/ui";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useId, type CSSProperties, type ReactNode } from "react";

/*
 * The plans page's choices (owner brief, 14 Dec 2026), in order: the board (the header's), the level,
 * the plan, its Predicted Papers variants, then the purchase summary. Every figure comes from
 * `data/student-plans.ts` and its one calculation (`planQuote`), shared by the cards and the summary.
 * The choices live in the URL (`?board=…&level=…&plan=…&variants=…`), so Back and a shared link keep
 * them; changing the board clears the level, plan and variants (`boardScopedSwitchHref`).
 */

type Update = { level?: string | null; plan?: string | null; variants?: string | null };

function useChoices() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const update = (change: Update) => {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(change)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const query = next.toString();
    router.replace(`${pathname}${query ? `?${query}` : ""}`, { scroll: false });
  };
  return { params, update };
}

export function PlanConfigurator() {
  const { params } = useChoices();
  useBoardParam(params.get("board"));
  const { selectedBoard, boardKnown } = useBoard();
  if (!boardKnown) return <div className="pcfg pcfg--pending" aria-hidden="true" />;
  if (!selectedBoard) {
    return (
      <BoardPrompt
        className="pcfg__prompt"
        title="Choose your exam board"
        lede="Student Plans are sold for one exam board and level at a time. Start with your board."
      />
    );
  }
  return <BoardPlans key={selectedBoard.slug} board={selectedBoard} />;
}

function Step({ n, title, children, id }: { n: number; title: string; children: ReactNode; id?: string }) {
  const headingId = useId();
  return (
    <section className="pcfg__step" aria-labelledby={headingId} id={id}>
      <h2 id={headingId} className="pcfg__h">
        <span className="pcfg__n" aria-hidden="true">
          {n}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function BoardPlans({ board }: { board: ExamBoardCandidate }) {
  const { params, update } = useChoices();
  const levels = planLevels(board.slug);
  const level = planLevel(board.slug, params.get("level"));
  const planParam = params.get("plan");
  const tier = level && isStudentPlanId(planParam) ? studentPlan(planParam) : null;
  const variants = level ? predictedVariants(board.slug, level.id) : [];
  const selection = selectionFromParam(params.get("variants"));

  return (
    <div className="pcfg">
      <p className="pcfg__board">
        Plans for <b>{board.code}</b>. Change the exam board from the board button in the header.
      </p>
      <Step n={1} title="Choose your level">
        <LevelPicker levels={levels} value={level?.id ?? null} onChange={(id) => update({ level: id, plan: null, variants: null })} />
      </Step>

      {level ? (
        <Step n={2} title={`${level.name} plans`} id="plans-for-level">
          <div className="prc-plans pcfg__plans" data-count={STUDENT_PLAN_TIERS.length}>
            {STUDENT_PLAN_TIERS.map((entry) => (
              <PlanCard
                key={entry.id}
                tier={entry}
                level={level}
                quote={planQuote(entry, entry.id === tier?.id ? selection : { included: null, added: [] }, variants)}
                chosen={entry.id === tier?.id}
                onChoose={() => update({ plan: entry.id, variants: entry.id === tier?.id ? params.get("variants") : null })}
              />
            ))}
          </div>
          <p className="prc-plans__foot">
            Every plan covers {level.name} only. {PRICING_PAYMENT}. What each plan includes, and when its access ends, will be listed here once confirmed.
          </p>
        </Step>
      ) : (
        <p className="pcfg__wait">Choose your level to see its plans. Plans for one level never cover another.</p>
      )}

      {level && tier ? (
        <>
          <Step n={3} title="Predicted Papers" id="predicted">
            <AddonPicker
              tier={tier}
              variants={variants}
              selection={planQuote(tier, selection, variants).selection}
              onChange={(next) => update({ variants: selectionToParam(next) })}
            />
          </Step>
          <Step n={4} title="Purchase summary" id="summary">
            <Summary board={board} level={level} quote={planQuote(tier, selection, variants)} />
          </Step>
        </>
      ) : null}
    </div>
  );
}

function LevelPicker({ levels, value, onChange }: { levels: readonly PlanLevel[]; value: string | null; onChange: (id: string) => void }) {
  const radio = useRadioGroup({ values: levels.map((level) => level.id), value, onChange });
  return (
    <div className="pcfg__levels" role="radiogroup" aria-label="Level">
      {levels.map((level) => (
        <button key={level.id} type="button" className="bchip pcfg__level" {...radio(level.id)} onClick={() => onChange(level.id)}>
          {level.name}
          {level.id === value ? <BoardCheck /> : null}
        </button>
      ))}
    </div>
  );
}

function PlanCard({ tier, level, quote, chosen, onChoose }: { tier: StudentPlanTier; level: PlanLevel; quote: PlanQuote; chosen: boolean; onChoose: () => void }) {
  const nameId = useId();
  const priced = tier.price.amount !== null;
  return (
    <article className="prc-card pcfg__card" data-featured={chosen ? "" : undefined} aria-labelledby={nameId} style={{ "--prc-rows": 7 } as CSSProperties}>
      <p className="prc-card__eyebrow">{level.name}</p>
      <h3 id={nameId} className="prc-card__name">
        {tier.name}
      </h3>
      <div className="prc-card__pricebox">
        <p className="prc-card__price" data-unset={priced ? undefined : ""}>
          <span className="prc-card__amount">{priceLabel(tier.price)}</span>
          {priced ? <span className="prc-card__per">one-time</span> : null}
        </p>
        <p className="prc-card__billed">{priced ? PRICING_PAYMENT : "Not confirmed yet"}</p>
      </div>
      <p className="pcfg__pred">
        {tier.predicted === "includes-one" ? (
          <>
            <b>Includes Predicted Papers</b> in one variant you choose. More variants can be added.
          </>
        ) : (
          <>
            <b>Predicted Papers</b> as an optional add-on, in one or more variants.
          </>
        )}
      </p>
      <p className="pcfg__incl">{tier.includes ? tier.includes.join(" · ") : `What ${tier.name} includes is not confirmed yet.`}</p>
      {chosen && quote.variantCount ? (
        <p className="pcfg__card-total" aria-live="polite">
          {quote.total ? `${priceLabel(quote.total)} with your Predicted Papers` : `${quote.variantCount} ${quote.variantCount === 1 ? "variant" : "variants"} chosen`}
        </p>
      ) : (
        <span aria-hidden="true" />
      )}
      <button type="button" className={`prc-btn${chosen ? "" : " prc-btn--outline"}`} aria-pressed={chosen} onClick={onChoose}>
        {chosen ? `${tier.name} chosen` : `Choose ${tier.name}`}
      </button>
    </article>
  );
}

function AddonPicker({ tier, variants, selection, onChange }: { tier: StudentPlanTier; variants: readonly PredictedVariant[]; selection: AddonSelection; onChange: (next: AddonSelection) => void }) {
  const ultra = tier.predicted === "includes-one";
  const sampleNote = variants.find((variant) => variant.sample)?.sample;
  const includedName = useId();
  if (!variants.length) {
    return (
      <p className="pcfg__note">
        {ultra ? `${tier.name} includes Predicted Papers in one variant of your choice. ` : null}
        The Predicted Papers variants and their add-on prices are not confirmed yet, so none can be chosen here.
      </p>
    );
  }
  const count = (selection.included ? 1 : 0) + selection.added.length;
  const toggle = (id: string, on: boolean) => onChange({ included: selection.included, added: on ? [...selection.added, id] : selection.added.filter((x) => x !== id) });
  return (
    <div className="pcfg__addons">
      {sampleNote ? (
        <p className="pcfg__sample">
          <span className="tag tag--amber">Sample</span> {sampleNote}
        </p>
      ) : null}
      {ultra ? (
        <fieldset className="pcfg__set">
          <legend className="pcfg__legend">Included variant · choose one</legend>
          <div className="pcfg__opts">
            {variants.map((variant) => (
              <label key={variant.id} className="pcfg__opt">
                <input
                  type="radio"
                  name={includedName}
                  checked={selection.included === variant.id}
                  onChange={() => onChange({ included: variant.id, added: selection.added.filter((x) => x !== variant.id) })}
                />
                <span className="pcfg__opt-name">{variant.label}</span>
                <span className="pcfg__opt-price">Included</span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}
      <fieldset className="pcfg__set">
        <legend className="pcfg__legend">{ultra ? "Additional variants · optional" : "Add Predicted Papers · optional"}</legend>
        <div className="pcfg__opts">
          {variants.map((variant) => {
            const isIncluded = selection.included === variant.id;
            return (
              <label key={variant.id} className="pcfg__opt" data-off={isIncluded ? "" : undefined}>
                <input
                  type="checkbox"
                  checked={isIncluded || selection.added.includes(variant.id)}
                  disabled={isIncluded}
                  onChange={(event) => toggle(variant.id, event.target.checked)}
                />
                <span className="pcfg__opt-name">{variant.label}</span>
                <span className="pcfg__opt-price">{isIncluded ? `Included with ${tier.name}` : `+ ${priceLabel(variant.price)}`}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <p className="pcfg__count" role="status">
        {count === 0 ? "No variants chosen" : `${count} ${count === 1 ? "variant" : "variants"} chosen`}
        {ultra && selection.included ? " · 1 included" : null}
      </p>
    </div>
  );
}

function Summary({ board, level, quote }: { board: ExamBoardCandidate; level: PlanLevel; quote: PlanQuote }) {
  return (
    <div className="pcfg__summary">
      <p className="pcfg__for">
        {quote.tier.name} · {board.code} {level.name}
      </p>
      <ul className="pcfg__lines">
        {quote.lines.map((line) => (
          <li key={line.id}>
            <span>
              {line.label}
              {line.sample ? <span className="tag tag--amber">Sample</span> : null}
            </span>
            <span className="pc-tabular">{line.included ? "Included" : line.price ? priceLabel(line.price) : "Price not set"}</span>
          </li>
        ))}
      </ul>
      <p className="pcfg__total">
        <span>Total</span>
        <span className="pc-tabular" aria-live="polite">
          {quote.total ? priceLabel(quote.total) : "Not available"}
        </span>
      </p>
      {quote.problems.length ? (
        <ul className="pcfg__why">
          {quote.problems.map((problem) => (
            <li key={problem}>{quoteProblemText(problem, quote.tier)}</li>
          ))}
        </ul>
      ) : null}
      <p className="pcfg__pay">{PRICING_PAYMENT}.</p>
      <button type="button" className="prc-btn prc-btn--off pcfg__go" disabled>
        Not on sale yet
      </button>
      <p className="pcfg__avail">{PRICING_AVAILABILITY}</p>
    </div>
  );
}
