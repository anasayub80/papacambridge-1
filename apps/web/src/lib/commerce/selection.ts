import {
  isPurchasable,
  variationValues,
  type OptionGroup,
  type OptionValue,
  type PriceSummary,
  type ProductConfiguration,
  type Variation,
} from "./configuration";

/*
 * The selection engine (board-specific variations, 12 Dec 2026): pure functions over a product's
 * configuration (lib/commerce/configuration.ts). Everything is worked out from the variations the
 * product really sells, never from a template or a full cross-product of the options:
 *
 * - What a group offers depends on the choices in the groups before it (the product's order). A
 *   value no listed variation has with those choices is "not offered", with the choice that rules
 *   it out; a value only unavailable or discontinued variations have says so.
 * - Changing a choice keeps every later choice that still fits and clears the ones that don't,
 *   reporting what was cleared so the page can say why. Earlier choices are never changed.
 * - A group whose values every variation shares is fixed: shown, never asked. A group no variation
 *   uses with the earlier choices is hidden (a conditional group).
 * - Nothing is chosen for the shopper except owner-approved `defaults`.
 * - Resolution needs every visible required group; it then finds the one exact variation.
 */

/** Group id → chosen value ids (one for single-choice groups). Missing or empty: not chosen. */
export type Selection = Readonly<Record<string, readonly string[]>>;

export const EMPTY_SELECTION: Selection = {};

const chosenIn = (selection: Selection, groupId: string): readonly string[] => selection[groupId] ?? [];

const sameSet = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((id) => b.includes(id));

/**
 * Whether a variation fits the choices in `groups`. "partial" lets a multiple-choice group's chosen
 * values be part of the variation's set (the shopper is still choosing); "exact" needs the same set.
 */
function fits(variation: Variation, selection: Selection, groups: readonly OptionGroup[], mode: "partial" | "exact"): boolean {
  for (const group of groups) {
    const chosen = chosenIn(selection, group.id);
    if (chosen.length === 0) continue;
    const has = variationValues(variation, group.id);
    if (group.selection === "multiple" && mode === "partial") {
      if (!chosen.every((id) => has.includes(id))) return false;
    } else if (!sameSet(has, chosen)) return false;
  }
  return true;
}

const before = (config: ProductConfiguration, group: OptionGroup) => config.groups.slice(0, config.groups.indexOf(group));

/** Distinct value sets the variations have for a group ("" stands for "not used"). */
function distinctSets(config: ProductConfiguration, group: OptionGroup): Set<string> {
  return new Set(config.variations.map((variation) => [...variationValues(variation, group.id)].sort().join("+")));
}

/** Groups the shopper chooses in: the variations differ in them. */
export function choiceGroups(config: ProductConfiguration): OptionGroup[] {
  return config.groups.filter((group) => distinctSets(config, group).size > 1);
}

/** Groups every variation has with the same value(s): shown as a fact ("Exam series: May June 2027"). */
export function fixedGroups(config: ProductConfiguration): { group: OptionGroup; values: OptionValue[] }[] {
  const choices = choiceGroups(config);
  return config.groups
    .filter((group) => !choices.includes(group))
    .map((group) => {
      const ids = config.variations[0] ? variationValues(config.variations[0], group.id) : [];
      return { group, values: group.values.filter((value) => ids.includes(value.id)) };
    })
    .filter((fixed) => fixed.values.length > 0);
}

/** A product with nothing to choose (one variation, or only fixed groups). */
export const isSimpleConfiguration = (config: ProductConfiguration) => choiceGroups(config).length === 0;

/** A group is shown when some variation that fits the earlier choices uses it. */
export function isGroupApplicable(config: ProductConfiguration, selection: Selection, group: OptionGroup): boolean {
  const earlier = before(config, group);
  return config.variations.some((variation) => fits(variation, selection, earlier, "partial") && variationValues(variation, group.id).length > 0);
}

/** The choice groups to show now, in order. */
export function visibleGroups(config: ProductConfiguration, selection: Selection): OptionGroup[] {
  return choiceGroups(config).filter((group) => isGroupApplicable(config, selection, group));
}

export type ValueState =
  | { readonly status: "offered" }
  /** Offered with the earlier choices only by variations that can't be ordered now. */
  | { readonly status: "unavailable" | "discontinued"; readonly note?: string }
  /** No variation has it with the earlier choices; `because` names the choices that rule it out. */
  | { readonly status: "not-offered"; readonly because: readonly { group: OptionGroup; values: OptionValue[] }[] };

function candidates(config: ProductConfiguration, selection: Selection, group: OptionGroup, value: OptionValue, earlier: readonly OptionGroup[]) {
  const wanted = group.selection === "multiple" ? [...new Set([...chosenIn(selection, group.id), value.id])] : [value.id];
  return config.variations.filter((variation) => {
    if (!fits(variation, selection, earlier, "partial")) return false;
    const has = variationValues(variation, group.id);
    return group.selection === "multiple" ? wanted.every((id) => has.includes(id)) : sameSet(has, wanted);
  });
}

/** Whether each value of a group can be chosen now, given the choices before it. */
export function valueStates(config: ProductConfiguration, selection: Selection, group: OptionGroup): Map<string, ValueState> {
  const earlier = before(config, group);
  const states = new Map<string, ValueState>();
  for (const value of group.values) {
    if (group.selection === "multiple" && chosenIn(selection, group.id).includes(value.id)) {
      states.set(value.id, { status: "offered" }); // a chosen value can always be removed
      continue;
    }
    const found = candidates(config, selection, group, value, earlier);
    if (found.length === 0) {
      const because = earlier
        .filter((other) => chosenIn(selection, other.id).length > 0)
        .filter((other) => candidates(config, { ...selection, [other.id]: [] }, group, value, earlier).length > 0)
        .map((other) => ({ group: other, values: other.values.filter((v) => chosenIn(selection, other.id).includes(v.id)) }));
      states.set(value.id, { status: "not-offered", because });
    } else if (found.some((variation) => variation.availability === "available" || variation.availability === "preorder")) {
      states.set(value.id, { status: "offered" });
    } else {
      const discontinued = found.every((variation) => variation.availability === "discontinued");
      const note = found.find((variation) => variation.availabilityNote)?.availabilityNote;
      states.set(value.id, { status: discontinued ? "discontinued" : "unavailable", ...(note ? { note } : {}) });
    }
  }
  return states;
}

export interface Cleared {
  readonly group: OptionGroup;
  readonly values: readonly OptionValue[];
}

/**
 * Keeps each choice, in the product's order, only while some variation still fits it with the
 * choices kept before it; drops unknown groups and values, extra values in single-choice groups,
 * and choices for groups that no longer apply. `pinned` is kept first (the choice just made).
 */
function settle(config: ProductConfiguration, raw: Selection, pinned?: string): { selection: Selection; cleared: Cleared[] } {
  const kept: Record<string, readonly string[]> = {};
  const cleared: Cleared[] = [];
  const clean = (group: OptionGroup) => {
    const ids = chosenIn(raw, group.id).filter((id, index, all) => group.values.some((v) => v.id === id) && all.indexOf(id) === index);
    return group.selection === "single" ? ids.slice(0, 1) : ids;
  };
  const order = pinned ? [...config.groups.filter((g) => g.id === pinned), ...config.groups.filter((g) => g.id !== pinned)] : config.groups;
  for (const group of order) {
    const ids = clean(group);
    if (ids.length === 0) continue;
    const trial = { ...kept, [group.id]: ids };
    const keptGroups = config.groups.filter((g) => trial[g.id] !== undefined);
    const ok =
      isGroupApplicable(config, kept, group) || group.id === pinned
        ? config.variations.some((variation) => fits(variation, trial, keptGroups, "partial"))
        : false;
    if (ok) kept[group.id] = ids;
    else cleared.push({ group, values: group.values.filter((v) => ids.includes(v.id)) });
  }
  return { selection: kept, cleared };
}

/** A selection from a cart line, a link or saved state, cleaned against the configuration. */
export function normalizeSelection(config: ProductConfiguration, raw: Selection): { selection: Selection; cleared: Cleared[] } {
  return settle(config, raw);
}

/** The starting selection: owner-approved defaults only, otherwise nothing. */
export function initialSelection(config: ProductConfiguration): Selection {
  return config.defaults ? normalizeSelection(config, config.defaults).selection : EMPTY_SELECTION;
}

/**
 * Sets a group's choice (an empty list clears it). Earlier choices stay; later choices that no
 * longer fit are cleared and returned, so the page can say what changed and why.
 */
export function applyChoice(
  config: ProductConfiguration,
  selection: Selection,
  groupId: string,
  values: readonly string[],
): { selection: Selection; cleared: Cleared[] } {
  const group = config.groups.find((g) => g.id === groupId);
  if (!group) return { selection, cleared: [] };
  const index = config.groups.indexOf(group);
  const next: Record<string, readonly string[]> = { ...selection, [groupId]: values };
  // Earlier choices are kept as they are: the value was offered because it fits them.
  const result = settle(config, next, values.length > 0 ? groupId : undefined);
  const earlierLost = result.cleared.filter((c) => config.groups.indexOf(c.group) < index);
  if (earlierLost.length > 0) return settle(config, next); // a value that was not offered: settle in order instead
  return result;
}

/** Toggles one value of a multiple-choice group, or picks one in a single-choice group. */
export function chooseValue(config: ProductConfiguration, selection: Selection, group: OptionGroup, valueId: string) {
  if (group.selection === "single") return applyChoice(config, selection, group.id, [valueId]);
  const chosen = chosenIn(selection, group.id);
  const next = chosen.includes(valueId) ? chosen.filter((id) => id !== valueId) : group.values.map((v) => v.id).filter((id) => id === valueId || chosen.includes(id));
  return applyChoice(config, selection, group.id, next);
}

/** Visible required groups that still need a choice, in order. */
export function missingGroups(config: ProductConfiguration, selection: Selection): OptionGroup[] {
  return visibleGroups(config, selection).filter((group) => group.required && chosenIn(selection, group.id).length === 0);
}

export type Resolution =
  | { readonly status: "incomplete"; readonly missing: readonly OptionGroup[] }
  /** Every group is chosen but no listed variation has this combination (multiple-choice sets). */
  | { readonly status: "no-match" }
  | {
      readonly status: "resolved";
      readonly variation: Variation;
      readonly purchasable: boolean;
      /** Why it can't be ordered. */
      readonly blocked?: "price-missing" | "unavailable" | "discontinued";
    };

/** The one exact variation for a complete selection. Never substitutes another. */
export function resolveSelection(config: ProductConfiguration, selection: Selection): Resolution {
  const missing = missingGroups(config, selection);
  if (missing.length > 0) return { status: "incomplete", missing };
  const choices = choiceGroups(config);
  const matches = config.variations.filter(
    (variation) =>
      fits(variation, selection, config.groups, "exact") &&
      choices.every((group) => chosenIn(selection, group.id).length > 0 || variationValues(variation, group.id).length === 0),
  );
  if (matches.length !== 1) return { status: "no-match" };
  const variation = matches[0]!;
  if (isPurchasable(variation)) return { status: "resolved", variation, purchasable: true };
  const blocked =
    variation.availability === "discontinued"
      ? "discontinued"
      : variation.availability === "unavailable"
        ? "unavailable"
        : "price-missing";
  return { status: "resolved", variation, purchasable: false, blocked };
}

/** The selection a variation stands for (to reopen a cart line or show a resolved choice). */
export function selectionOf(config: ProductConfiguration, variation: Variation): Selection {
  const result: Record<string, readonly string[]> = {};
  for (const group of choiceGroups(config)) {
    const ids = variationValues(variation, group.id);
    if (ids.length > 0) result[group.id] = ids;
  }
  return result;
}

export const variationById = (config: ProductConfiguration, id: string) => config.variations.find((variation) => variation.id === id);

/**
 * "Use the same choices" for a recommended pack: for each of its groups with the same attribute as
 * a choice in `from` (session, variants, level, package…), the same value id if it is offered
 * there. Applied in the target's order and checked like any other choice; nothing is invented.
 */
export function carryOver(
  from: { config: ProductConfiguration; selection: Selection },
  to: ProductConfiguration,
  start: Selection = EMPTY_SELECTION,
): { selection: Selection; applied: OptionGroup[] } {
  const byAttribute = new Map<string, readonly string[]>();
  for (const group of from.config.groups) {
    const chosen = chosenIn(from.selection, group.id);
    const fixed = fixedGroups(from.config).find((f) => f.group.id === group.id)?.values.map((v) => v.id) ?? [];
    const ids = chosen.length > 0 ? chosen : fixed;
    if (ids.length > 0 && !byAttribute.has(group.attribute)) byAttribute.set(group.attribute, ids);
  }
  let selection = start;
  const applied: OptionGroup[] = [];
  for (const group of choiceGroups(to)) {
    const ids = byAttribute.get(group.attribute);
    if (!ids || chosenIn(selection, group.id).length > 0) continue;
    const wanted = ids.filter((id) => group.values.some((value) => value.id === id));
    if (wanted.length === 0 || (group.selection === "single" && wanted.length !== 1)) continue;
    if (!isGroupApplicable(to, selection, group)) continue;
    const states = valueStates(to, selection, group);
    if (!wanted.every((id) => states.get(id)?.status === "offered")) continue;
    const result = applyChoice(to, selection, group.id, wanted);
    if (result.cleared.length > 0) continue;
    selection = result.selection;
    applied.push(group);
  }
  return { selection, applied };
}

/**
 * What one value of a single-choice group costs with the other groups' choices as they stand (the plans page's
 * Predicted Papers packages, owner brief of 19 Dec 2026): the one price while every orderable variation with it
 * costs the same (once the other choices pin it down), "from" the lowest while they still differ, and none when
 * no orderable variation has it. Read only from the listed variations' own prices, never worked out.
 */
export function valuePrice(config: ProductConfiguration, selection: Selection, group: OptionGroup, valueId: string): PriceSummary {
  const others = config.groups.filter((other) => other.id !== group.id);
  const prices = config.variations
    .filter((variation) => isPurchasable(variation) && sameSet(variationValues(variation, group.id), [valueId]) && fits(variation, selection, others, "partial"))
    .map((variation) => variation.price!.amount);
  if (!prices.length) return { kind: "none" };
  const low = Math.min(...prices);
  const money = { amount: low, currency: config.currency };
  return prices.some((amount) => amount !== low) ? { kind: "from", money } : { kind: "exact", money };
}

/** True when two selections choose the same values in every group. */
export function sameSelection(a: Selection, b: Selection): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].every((key) => sameSet(chosenIn(a, key), chosenIn(b, key)));
}
