"use client";

import type { OptionGroup, OptionValue, ProductConfiguration } from "@/lib/commerce/configuration";
import { fixedGroups, valueStates, visibleGroups, type Cleared, type Selection, type ValueState } from "@/lib/commerce/selection";
import { Select } from "@papacambridge/ui/select";
import { ChevronDown } from "lucide-react";
import { Fragment, useId, type CSSProperties, type ReactNode } from "react";

/*
 * The product configurator (board-specific variations, 12 Dec 2026): one component for every pack,
 * board and category, drawn only from the pack's configuration. Groups appear in the product's
 * order; a group every variation shares is a plain fact, not a question; a group no variation uses
 * with the earlier choices is hidden. Small groups are tiles (real radio buttons or checkboxes);
 * long lists use the site's themed dropdown. Values the earlier choices rule out are disabled and
 * the group says which choice rules them out. Nothing is chosen for the shopper.
 */

/** Tiles for short lists; the dropdown beyond this many values or for long labels. */
const MAX_TILES = 6;
const MAX_TILE_LABEL = 28;
/**
 * Papers, components and units are always tiles, named by number ("Paper 1"), however many a subject has
 * (owner, 17 Dec 2026: the same in every subject; the product's description says what each covers).
 */
const ALWAYS_TILES: ReadonlySet<OptionGroup["attribute"]> = new Set(["paper", "component", "unit"]);

/**
 * A label that may wrap after each slash ("February/March 2027"), so a narrow tile breaks the line
 * there instead of letting the text run past its edge. `<wbr>` adds nothing to the accessible name.
 */
function wrappable(label: string): ReactNode {
  const parts = label.split("/");
  if (parts.length === 1) return label;
  return parts.map((part, i) => (
    <Fragment key={i}>
      {i > 0 ? (
        <>
          /<wbr />
        </>
      ) : null}
      {part}
    </Fragment>
  ));
}

/**
 * A group's name inside a sentence: each capitalised word in lower case ("Exam Session" → "exam session"; owner, 19
 * Dec 2026: the name itself is "Exam Session"), an acronym kept ("AS Level" → "AS level").
 */
const lower = (text: string) => text.replace(/\b([A-Z])(?=[a-z])/g, (letter) => letter.toLowerCase());

/** "Exam Session, Variant and Package". */
export function listText(items: readonly string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** The neutral line under the options until every required choice is made. */
export const missingText = (groups: readonly OptionGroup[]) => `Choose ${listText(groups.map((g) => lower(g.label)))} to see the exact price.`;

/** Why later choices were cleared: "Variant 1 isn’t offered with February/March 2027, so Variant was cleared." */
export function clearedText(cleared: readonly Cleared[], changed: OptionGroup, chosen: readonly OptionValue[]): string {
  if (cleared.length === 0) return "";
  const what = listText(cleared.flatMap((c) => c.values.map((v) => v.short ?? v.label)));
  const groups = listText(cleared.map((c) => c.group.label));
  const withText = chosen.length ? listText(chosen.map((v) => v.label)) : `this ${lower(changed.label)}`;
  return `${what} ${cleared.flatMap((c) => c.values).length === 1 ? "isn’t" : "aren’t"} offered with ${withText}, so ${groups} ${cleared.length === 1 ? "was" : "were"} cleared. Choose again.`;
}

function notOfferedText(group: OptionGroup, states: Map<string, ValueState>): string | null {
  const ruled = group.values.filter((value) => states.get(value.id)?.status === "not-offered");
  if (ruled.length === 0) return null;
  const reasons = new Map<string, string[]>();
  for (const value of ruled) {
    const state = states.get(value.id);
    const because = state?.status === "not-offered" ? state.because : [];
    const key = because.length ? listText(because.flatMap((b) => b.values.map((v) => v.label))) : "";
    reasons.set(key, [...(reasons.get(key) ?? []), value.short ?? value.label]);
  }
  return [...reasons]
    .map(([key, names]) => (key ? `Not offered with ${key}: ${listText(names)}.` : `Not offered with your other choices: ${listText(names)}.`))
    .join(" ");
}

/**
 * How wide a group's tiles need to be, in ems of the tile's own type: its widest label, or a note's share (notes are
 * set smaller, and may wrap past `NOTE_EM`), so a tile row holds as many as fit those words on one line and no more
 * (owner brief "Checkout Flow & Predicted Papers", 18 Dec 2026: "only introduce line breaks when the available screen
 * width genuinely requires them"). store.css turns it into each tile's starting width.
 */
const NOTE_SCALE = 0.85;
const NOTE_EM = 17;
/**
 * A line's width in ems of Plus Jakarta Sans at the tiles' weight, by kind of character (measured 18 Dec 2026: space
 * .17, narrow letters and marks .33, lower case .59, figures .62, capitals .67, m and w .9). Close enough to size a
 * tile; store.css allows a little more.
 */
export function textEm(text: string): number {
  let em = 0;
  for (const char of text) {
    if (char === " ") em += 0.17;
    else if (/[fijlrtI1.,:;'()/|!-]/.test(char)) em += 0.33;
    else if (/[mwMW]/.test(char)) em += 0.9;
    else if (/[A-Z]/.test(char)) em += 0.67;
    else if (/[0-9]/.test(char)) em += 0.62;
    else em += 0.59;
  }
  return em;
}
export function tileEm(values: readonly OptionValue[]): number {
  const widest = Math.max(1, ...values.map((value) => Math.max(textEm(value.label), value.note ? Math.min(textEm(value.note) * NOTE_SCALE, NOTE_EM) : 0)));
  return Math.round(widest * 100) / 100;
}

const tagFor = (state: ValueState | undefined) =>
  state?.status === "discontinued" ? "No longer offered" : state?.status === "unavailable" ? "Unavailable" : null;

export function Configurator({
  config,
  selection,
  onChoose,
  missing = [],
  compact = false,
  id,
  labelPrefix,
  priceOf,
  showChosen = true,
}: {
  config: ProductConfiguration;
  selection: Selection;
  onChoose: (group: OptionGroup, valueIds: readonly string[]) => void;
  /** Groups to flag as still needed: only after the shopper tried to add. */
  missing?: readonly string[];
  compact?: boolean;
  id?: string;
  /** Prefixes each group's name for screen readers in the pairing rows ("Predicted Papers: Variant"). */
  labelPrefix?: string;
  /**
   * A tile's price, beside its name and part of its spoken name (the plans page's Predicted Papers packages,
   * owner brief of 19 Dec 2026); null for none. Tiles only: a dropdown's rows stay plain.
   */
  priceOf?: (group: OptionGroup, value: OptionValue) => ReactNode;
  /**
   * The chosen value repeated after each group's name ("Variant  Variant 2"). The plans page's Predicted Papers leave
   * it out (owner, 19 Dec 2026): the chosen tile already shows it.
   */
  showChosen?: boolean;
}) {
  const uid = useId();
  const groups = visibleGroups(config, selection);
  const fixed = fixedGroups(config);

  return (
    <div className={`cfg${compact ? " cfg--compact" : ""}`} id={id}>
      {fixed.length > 0 ? (
        <dl className="cfg__fixed">
          {fixed.map(({ group, values }) => (
            <div key={group.id}>
              <dt>{group.label}</dt>
              <dd>{values.map((v) => v.label).join(", ")}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {groups.map((group) => {
        const states = valueStates(config, selection, group);
        const chosen = selection[group.id] ?? [];
        const flagged = missing.includes(group.id);
        const note = notOfferedText(group, states);
        // A multiple-choice group always says so, in its description (the legend's hint is visual only).
        const help = group.help ?? (group.selection === "multiple" ? "Choose one or more." : undefined);
        const helpId = `${uid}-${group.id}-help`;
        const noteId = `${uid}-${group.id}-note`;
        const errId = `${uid}-${group.id}-err`;
        const describedBy = [help ? helpId : null, note ? noteId : null, flagged ? errId : null].filter(Boolean).join(" ") || undefined;
        const legend = `${labelPrefix ? `${labelPrefix}: ` : ""}${group.label}`;
        const dropdown =
          group.selection === "single" &&
          !ALWAYS_TILES.has(group.attribute) &&
          (group.values.length > MAX_TILES || group.values.some((value) => value.label.length > MAX_TILE_LABEL));
        return (
          <fieldset
            key={group.id}
            className="cfg__group"
            data-group={group.id}
            // The pairing names each group with its pack ("Yearly Solved Past Papers: Years"); the legend shows the group alone.
            aria-label={labelPrefix ? legend : undefined}
            aria-describedby={describedBy}
            aria-invalid={flagged || undefined}
            data-dropdown={dropdown ? "" : undefined}
          >
            <legend className="cfg__legend">
              {group.label}
              {group.selection === "multiple" ? (
                <span className="cfg__legend-hint" aria-hidden="true">
                  · choose one or more
                </span>
              ) : null}
              {showChosen && chosen.length > 0 && !dropdown ? (
                <span className="cfg__legend-val" aria-hidden="true">
                  {group.values
                    .filter((v) => chosen.includes(v.id))
                    .map((v) => v.short ?? v.label)
                    .join(", ")}
                </span>
              ) : null}
            </legend>
            {help ? (
              <p className="cfg__help" id={helpId}>
                {help}
              </p>
            ) : null}
            {dropdown ? (
              <Select
                className="cfg__select"
                aria-label={legend}
                value={chosen[0] ?? ""}
                options={[
                  { value: "", label: `Choose ${lower(group.label)}` },
                  ...group.values.map((value) => {
                    const state = states.get(value.id);
                    const tag = tagFor(state);
                    return {
                      value: value.id,
                      label: tag ? `${value.label} (${lower(tag)})` : state?.status === "not-offered" ? `${value.label} (not offered)` : value.label,
                      disabled: state?.status !== "offered",
                    };
                  }),
                ]}
                onValueChange={(next) => onChoose(group, next ? [next] : [])}
              >
                <span className="cfg__select-v">
                  {group.values.find((v) => v.id === chosen[0])?.label ?? `Choose ${lower(group.label)}`}
                </span>
                <ChevronDown width={18} height={18} strokeWidth={2} aria-hidden="true" />
              </Select>
            ) : (
              <div className="cfg__tiles" style={{ "--cfg-tile-em": tileEm(group.values) } as CSSProperties}>
                {group.values.map((value) => {
                  const state = states.get(value.id);
                  const checked = chosen.includes(value.id);
                  const tag = tagFor(state);
                  const off = state?.status !== "offered";
                  const price = priceOf?.(group, value) ?? null;
                  return (
                    <label
                      key={value.id}
                      className="cfg__tile"
                      data-off={off ? "" : undefined}
                      data-note={value.note ? "" : undefined}
                      data-price={price !== null ? "" : undefined}
                    >
                      <input
                        type={group.selection === "single" ? "radio" : "checkbox"}
                        name={`${uid}-${group.id}`}
                        value={value.id}
                        checked={checked}
                        disabled={off && !checked}
                        onChange={() =>
                          onChoose(
                            group,
                            group.selection === "single"
                              ? [value.id]
                              : group.values.map((v) => v.id).filter((vid) => (vid === value.id ? !checked : chosen.includes(vid))),
                          )
                        }
                      />
                      <span className="cfg__tile-label">{wrappable(value.label)}</span>
                      {value.note ? <span className="cfg__tile-note">{value.note}</span> : null}
                      {price !== null ? <span className="cfg__tile-price">{price}</span> : null}
                      {tag ? <span className="cfg__tile-tag">{tag}</span> : null}
                    </label>
                  );
                })}
              </div>
            )}
            {note ? (
              <p className="cfg__note" id={noteId}>
                {note}
              </p>
            ) : null}
            {flagged ? (
              <p className="cfg__err" id={errId}>
                Choose {group.selection === "multiple" ? `at least one ${lower(group.label).replace(/s$/, "")}` : lower(group.label)}.
              </p>
            ) : null}
          </fieldset>
        );
      })}
    </div>
  );
}

/** Moves focus to the first group that still needs a choice (or the first control) after a failed add. */
export function focusOptions(rootId: string, groupIds: readonly string[] = []) {
  const root = document.getElementById(rootId);
  if (!root) return;
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  root.scrollIntoView?.({ behavior: reduce ? "auto" : "smooth", block: "center" });
  const groups = [...root.querySelectorAll<HTMLFieldSetElement>("fieldset.cfg__group")];
  const target = groups.find((fieldset) => groupIds.includes(fieldset.dataset.group ?? "")) ?? groups[0];
  target?.querySelector<HTMLElement>("input:not([disabled]), button")?.focus({ preventScroll: true });
}
