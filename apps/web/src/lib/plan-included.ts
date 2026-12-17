import type { BoardSlug } from "@/data/boards";
import { subjectZoneMapping, zoneScheme, type MappedComponent, type SubjectZoneMapping, type ZoneScheme } from "@/data/plan-zones";
import { PLAN_EXAM_SERIES, planSlots, PREDICTED_DEPTH, PREDICTED_SLOT, ruleAllows, type PlanAnswers, type PlanLevel, type PlanSlot, type StudentPlanTier } from "@/data/student-plans";
import { variationValues, type OptionGroup, type OptionValue, type ProductConfiguration, type Variation } from "@/lib/commerce/configuration";
import { isSimpleConfiguration } from "@/lib/commerce/selection";
import { lineIdFor } from "@/lib/commerce/store-product";
import { includedPredictedView, includedView, slotProduct, variationFacts } from "@/lib/plan-addon-view";
import type { PlanAddonCategory, PlanAddonProduct } from "@/lib/plan-addons";

/*
 * What a Student Plan includes for one subject, worked out without the student setting anything up
 * (owner brief "Simplify Student Plan Checkout", 17 Dec 2026). From the subject, its plan and level, the
 * variants the student chooses and any essential answer, it finds the papers the student sits, then the
 * one shop variation of every included product for each of those papers in each chosen variant (the
 * plan's own years, type and package: `PLAN_COVERAGE`), and the one included Predicted Papers variant.
 *
 * No administrative zone (owner, 17 Dec 2026: "remove administrative zone, rather have only Variants
 * option"): the student chooses one or more variants ("Paper 12, 22 … are Variant 2"); each variant adds
 * the plan's price again (`PlanAddonOffer.variants`). No paper selection either (owner, 17 Dec 2026: "No
 * need for paper selection"): every paper of the subject at the level is included, Core and Extended, a
 * practical and its alternative, and every tier, from the subject's mapping (data/plan-zones.ts) where it
 * has one, else every paper its included products sell. The variants are the one question, on the
 * Subjects step. A product the catalogue doesn't sell for those papers, or sells in more than one way that fits,
 * is named as not set up (`unresolved`), never swapped for another option.
 *
 * Pure: the same inputs give the same answer on the plans page (with the catalogue loaded on demand) and
 * in the plan checkout on the server (`planAddonOffer` in lib/plan-addons.ts).
 */

/** One essential question for a subject, answered on the Subjects step. */
export interface PlanQuestion {
  /** The answer's key in `PlanAnswers` (and the URL). */
  readonly id: string;
  readonly label: string;
  /** Several options may be chosen (the papers). */
  readonly multiple: boolean;
  readonly options: readonly { readonly id: string; readonly label: string }[];
}

/** A paper the student sits, by the shop's option value ("p2"), and its variant ("v1"), or null without one. */
export interface SatPaper {
  readonly paper: string;
  readonly label: string;
  readonly variant: string | null;
  /** The plan levels it belongs to ("as"), from the mapping; left out, every level. */
  readonly levels?: readonly string[];
}

/** An included product the plan can't set up for the subject, and why: shown, never charged, never swapped. */
export interface UnresolvedProduct {
  readonly slot: string;
  readonly title: string;
  readonly reason: string;
}

/** One included product of the plan for the subject, and its shop lines (one per paper, where it is sold by paper). */
export interface IncludedProductSet {
  readonly slot: string;
  readonly title: string;
  /** Cart line ids (`lineIdFor`). */
  readonly lines: readonly string[];
}

export interface SubjectPlanDetails {
  /** The board's mapped session and subjects for the level, or null where none is mapped. */
  readonly scheme: ZoneScheme | null;
  readonly mapping: SubjectZoneMapping | null;
  /** Where the papers come from: the subject's mapping, or every paper its products sell. */
  readonly source: "mapping" | "products";
  /** The essential questions, in order; one may appear once an earlier one is answered. */
  readonly questions: readonly PlanQuestion[];
  /** Question ids still to answer. Empty once the plan can be set up. */
  readonly missing: readonly string[];
  /**
   * The variants the plan is set up for, in the catalogue's order ("v1", "v2"); [null] where the subject's
   * products aren't sold by variant. Empty while they are still to choose. Each one is the plan's price (owner, 17 Dec 2026).
   */
  readonly variants: readonly (string | null)[];
  /** The papers the student sits, once known; null while a question is open (or the products have no papers). */
  readonly papers: readonly SatPaper[] | null;
  /** The exam session the plan's Predicted Papers are for (the shop's option id), or null when none matches. */
  readonly session: string | null;
  /** The included Predicted Papers variant (a cart line id), or null. */
  readonly predicted: string | null;
  /** Every other included product, set up. */
  readonly products: readonly IncludedProductSet[];
  /** Included products that can't be set up for the subject, with the reason. */
  readonly unresolved: readonly UnresolvedProduct[];
  /** Why the student is asked for papers. */
  readonly notes: readonly string[];
}

/** The question every subject sold in more than one variant asks (its answer key, `variants=` in `answers`). */
export const VARIANTS_QUESTION = "variants";

/** How many variants a subject's plan is priced for: at least one. */
export function variantCount(details: Pick<SubjectPlanDetails, "variants">): number {
  return Math.max(1, details.variants.length);
}

export interface PlanDetailsInput {
  readonly board: BoardSlug;
  readonly level: PlanLevel;
  readonly tier: StudentPlanTier;
  readonly subject: string | null;
  readonly subjectName?: string;
  readonly answers: PlanAnswers | undefined;
  readonly catalogue: readonly PlanAddonCategory[];
  readonly predicted: readonly PlanAddonProduct[];
}

const PAPER_ATTRIBUTES: readonly string[] = ["paper", "component", "unit"];

const plain = (group: OptionGroup) => group.values.filter((value) => !value.covers?.length);

/** The values a variation has in a group, a bundle ("Both AS & A Level") counted as its parts. */
function expanded(group: OptionGroup, variation: Variation): Set<string> {
  return new Set(
    variationValues(variation, group.id).flatMap((id) => {
      const covers = group.values.find((value) => value.id === id)?.covers;
      return covers?.length ? covers : [id];
    }),
  );
}

const same = (a: ReadonlySet<string>, b: readonly string[]) => a.size === b.length && b.every((id) => a.has(id));

/** The values of one attribute across several products' options, once each, in the order first seen. */
function unionValues(views: readonly ProductConfiguration[], attributes: readonly string[]): OptionValue[] {
  const seen = new Map<string, OptionValue>();
  for (const view of views) for (const group of view.groups) if (attributes.includes(group.attribute)) for (const value of plain(group)) if (!seen.has(value.id)) seen.set(value.id, value);
  return [...seen.values()];
}

const paperId = (paper: string) => `p${paper.toLowerCase().replace(/[^a-z0-9]+/g, "")}`;

interface SlotView {
  readonly slot: PlanSlot;
  readonly product: PlanAddonProduct | null;
  readonly view: ProductConfiguration | null;
}

/** The answer to a question, when it is one of its options (all of them, for a question with several). */
function answered(question: PlanQuestion, answers: PlanAnswers | undefined): readonly string[] | null {
  const given = answers?.[question.id] ?? [];
  const valid = given.filter((id) => question.options.some((option) => option.id === id));
  if (!valid.length || valid.length !== given.length) return null;
  return question.multiple ? valid : valid.length === 1 ? valid : null;
}

/** The levels a plan level's student sits: its own, or for Both AS & A Level every level the product sells. */
function levelsWanted(level: PlanLevel, views: readonly ProductConfiguration[]): readonly string[] {
  return level.levelValues ?? unionValues(views, ["level"]).map((value) => value.id);
}

export function subjectPlanDetails(input: PlanDetailsInput): SubjectPlanDetails {
  const { board, level, tier, subject, answers } = input;
  const scheme = zoneScheme(board, level.qualification);
  const empty: SubjectPlanDetails = {
    scheme,
    mapping: null,
    source: "products",
    questions: [],
    missing: [],
    variants: [],
    papers: null,
    session: null,
    predicted: null,
    products: [],
    unresolved: [],
    notes: [],
  };
  if (!subject) return empty;
  const mapping = scheme ? subjectZoneMapping(scheme, subject) : null;

  // Each included product of the plan, the subject's own, with only the options the plan gives.
  const slots: SlotView[] = planSlots(tier).map((slot) => {
    if (slot.id === PREDICTED_SLOT) {
      const product = input.predicted.find((entry) => entry.subjectId === subject) ?? null;
      return { slot, product, view: product ? includedPredictedView(product, tier) : null };
    }
    const product = slotProduct(input.catalogue, slot.id, subject);
    return { slot, product, view: product && slot.rule ? includedView(product, slot.rule) : null };
  });
  const views = slots.flatMap((entry) => (entry.view ? [entry.view] : []));
  const session = scheme?.session.id ?? sessionFor(board, views);
  const questions: PlanQuestion[] = [];
  const notes: string[] = [];
  const missing: string[] = [];
  const ask = (question: PlanQuestion) => {
    questions.push(question);
    const answer = answered(question, answers);
    if (!answer) missing.push(question.id);
    return answer;
  };
  // Every paper of the subject at the level: the mapping's, else every paper its products sell (no paper selection).
  const levelComponents = mapping
    ? mapping.components.filter((component) => !component.levels || !level.levelValues || component.levels.some((id) => level.levelValues!.includes(id)))
    : [];
  const source: SubjectPlanDetails["source"] = mapping && levelComponents.length ? "mapping" : "products";
  const papers: SatPaper[] = source === "mapping" ? fromMapping(levelComponents, views) : fromProducts(views);

  // The variants: every one the student chooses, each the plan's price; one sold is simply taken.
  const variantValues = unionValues(views, ["variant"]);
  let variants: (string | null)[];
  if (!variantValues.length) variants = [null];
  else if (variantValues.length === 1) variants = [variantValues[0]!.id];
  else {
    const answer = ask({
      id: VARIANTS_QUESTION,
      label: "Which variants do you want?",
      multiple: true,
      options: variantValues.map((value) => ({ id: value.id, label: value.label })),
    });
    variants = answer ? variantValues.filter((value) => answer.includes(value.id)).map((value) => value.id) : [];
  }
  const ready = missing.length === 0 && variants.length > 0;
  // The papers in each chosen variant (a paper with no variant, such as coursework, once).
  const sat = ready ? variants.map((variant) => ({ variant, papers: papers.map((paper) => ({ ...paper, variant: paper.variant === null ? null : variant })) })) : [];

  // The one included Predicted Papers variant, where the plan includes one and the subject sells it: the first variant chosen.
  const predictedSlot = slots.find((entry) => entry.slot.id === PREDICTED_SLOT && entry.view);
  const predictedVariation = predictedSlot && sat[0] ? choosePredicted(predictedSlot.view!, sat[0], { session, level, tier: null }) : null;

  const products: IncludedProductSet[] = [];
  const unresolved: UnresolvedProduct[] = [];
  let predicted: string | null = null;
  for (const entry of slots) {
    const title = entry.slot.title;
    if (!entry.product) {
      unresolved.push({ slot: entry.slot.id, title, reason: "Not sold for this subject yet." });
      continue;
    }
    if (!entry.product.config) {
      unresolved.push({ slot: entry.slot.id, title, reason: "Its options and prices aren’t confirmed yet." });
      continue;
    }
    if (!entry.view) {
      unresolved.push({ slot: entry.slot.id, title, reason: notSoldReason(entry.slot, tier, entry.product) });
      continue;
    }
    if (!ready) continue;
    const simple = isSimpleConfiguration(entry.product.config);
    if (entry.slot.id === PREDICTED_SLOT) {
      if (predictedVariation && predictedVariation !== "none" && predictedVariation !== "several") predicted = lineIdFor(entry.product.slug, predictedVariation.id, simple);
      else unresolved.push({ slot: entry.slot.id, title, reason: predictedVariation === "several" ? "More than one option fits, so it isn’t set up." : "Not sold for your exam session and variant yet." });
      continue;
    }
    const lines = new Set<string>();
    const reasons = new Set<string>();
    for (const unit of sat) {
      const found = linesFor(entry.view, unit.papers, { session, levels: levelsWanted(level, [entry.view]), variant: unit.variant, tier: null });
      for (const reason of found.missing) reasons.add(reason);
      for (const variation of found.variations) lines.add(lineIdFor(entry.product.slug, variation.id, simple));
    }
    if (reasons.size) unresolved.push({ slot: entry.slot.id, title, reason: [...reasons].join(" ") });
    if (lines.size) products.push({ slot: entry.slot.id, title, lines: [...lines] });
  }
  return { scheme, mapping, source, questions, missing, variants: ready ? variants : [], papers: ready ? papers : null, session, predicted, products, unresolved, notes };
}

/** The plan's exam series as the shop names its session ("May/June 2027"), where one session matches it exactly. */
function sessionFor(board: BoardSlug, views: readonly ProductConfiguration[]): string | null {
  const series = PLAN_EXAM_SERIES[board];
  const sessions = unionValues(views, ["session"]);
  return sessions.find((value) => value.label === series)?.id ?? null;
}

function notSoldReason(slot: PlanSlot, tier: StudentPlanTier, product: PlanAddonProduct): string {
  if (slot.id === PREDICTED_SLOT) return `Not sold as one ${tier.predictedDepth ? PREDICTED_DEPTH[tier.predictedDepth].name : "Predicted Papers"} variant for this subject yet.`;
  // Sold with the plan's options (the latest 3 years), but with no confirmed price: never "not sold".
  const view = product.view;
  const offered = Boolean(view && slot.rule && view.variations.some((variation) => ruleAllows(slot.rule!, variationFacts(product.slug, product.category, view, variation))));
  if (offered) return "Its price isn’t confirmed yet.";
  if (slot.rule?.where?.years) return "Not sold for the latest 3 years for this subject yet.";
  return "Not sold with a confirmed price for this subject yet.";
}

/** Every paper of the subject's mapping at the level, each "in a variant" (any) or with none (sat in no variant). */
function fromMapping(components: readonly MappedComponent[], views: readonly ProductConfiguration[]): SatPaper[] {
  const paperLabels = unionValues(views, PAPER_ATTRIBUTES);
  return components.map((component) => {
    const id = paperId(component.paper);
    const label = paperLabels.find((value) => value.id === id)?.label ?? `Paper ${component.paper}`;
    const variant = Object.values(component.zones).some((sat) => sat && sat.length) ? "any" : null;
    return { paper: id, label, variant, ...(component.levels ? { levels: component.levels } : {}) };
  });
}

/** Without a mapping: every paper the included products sell (none where they aren't sold by paper). */
function fromProducts(views: readonly ProductConfiguration[]): SatPaper[] {
  return unionValues(views, PAPER_ATTRIBUTES).map((value) => ({ paper: value.id, label: value.label, variant: "any" }));
}

/**
 * The included Predicted Papers variation: its exam session, the variant the papers are sat in (or the
 * student's answer where they are sat in several), and for Both AS & A Level the level the student names.
 * "none" when nothing fits, "several" when more than one still does.
 */
function choosePredicted(
  view: ProductConfiguration,
  sat: { papers: readonly SatPaper[]; variant: string | null },
  wanted: { session: string | null; level: PlanLevel; tier: string | null },
): Variation | "none" | "several" | null {
  const group = (attribute: string) => view.groups.find((entry) => entry.attribute === attribute) ?? null;
  const variantGroup = group("variant");
  const levelGroup = group("level");
  let variant: string | null = null;
  if (variantGroup) {
    const offered = plain(variantGroup);
    const papersIn = [...new Set(sat.papers.flatMap((paper) => (paper.variant ? [paper.variant] : [])))].filter((id) => offered.some((value) => value.id === id));
    if (sat.variant && offered.some((value) => value.id === sat.variant)) variant = sat.variant;
    else if (papersIn.length === 1 && sat.papers.every((paper) => paper.variant === papersIn[0])) variant = papersIn[0]!;
    else if (offered.length === 1) variant = offered[0]!.id;
    else {
      const choices = papersIn.length > 1 ? offered.filter((value) => papersIn.includes(value.id)) : offered;
      // No plan includes Predicted Papers since 17 Dec 2026 (owner): more than one fitting variant is left unset.
      if (choices.length !== 1) return "several";
      variant = choices[0]!.id;
    }
  }
  const fits = view.variations.filter((variation) => {
    if (!matches(view, variation, "session", wanted.session) || !matches(view, variation, "tier", wanted.tier)) return false;
    if (variantGroup && variationValues(variation, variantGroup.id).join() !== variant) return false;
    if (levelGroup) {
      const levels = expanded(levelGroup, variation);
      const allowed = levelsWanted(wanted.level, [view]);
      if (![...levels].every((id) => allowed.includes(id))) return false;
    }
    return true;
  });
  if (levelGroup && fits.length > 1) {
    // One variant for one level: a student of Both AS & A Level says which level it is for.
    const levels = plain(levelGroup).filter((value) => fits.some((variation) => same(expanded(levelGroup, variation), [value.id])));
    if (levels.length > 1) {
      return "several";
    }
  }
  return fits.length === 1 ? fits[0]! : fits.length ? "several" : "none";
}

/** A variation has exactly this value in the attribute's group, or the product has no such group. */
function matches(view: ProductConfiguration, variation: Variation, attribute: string, wanted: string | null): boolean {
  const group = view.groups.find((entry) => entry.attribute === attribute);
  if (!group) return true;
  return wanted !== null && same(expanded(group, variation), [wanted]);
}

interface Wanted {
  readonly session: string | null;
  readonly levels: readonly string[];
  /** The student's one variant (asked without a mapping), for a product sold by variant but not by paper. */
  readonly variant: string | null;
  /** One tier, or null for every tier the product sells (no tier is asked since 17 Dec 2026). */
  readonly tier: string | null;
}

/**
 * The variations of one included product for the papers sat: one exact variation per paper where it is
 * sold by paper, else one for the subject; for Both AS & A Level the one covering both levels, else one
 * per level. A paper it isn't sold for, or one where several variations fit, is named in `missing`, never
 * filled with another option.
 */
function linesFor(view: ProductConfiguration, papers: readonly SatPaper[], wanted: Wanted): { variations: Variation[]; missing: string[] } {
  const groupOf = (attributes: readonly string[]) => view.groups.find((group) => attributes.includes(group.attribute)) ?? null;
  const paperGroup = groupOf(PAPER_ATTRIBUTES);
  const variantGroup = groupOf(["variant"]);
  const levelGroup = groupOf(["level"]);
  const tierGroup = groupOf(["tier"]);
  const tiers: readonly (string | null)[] = wanted.tier !== null ? [wanted.tier] : tierGroup ? plain(tierGroup).map((value) => value.id) : [null];
  const missing: string[] = [];
  const found: Variation[] = [];
  const units: { paper: SatPaper | null; variant: string | null }[] = paperGroup
    ? papers.map((paper) => ({ paper, variant: paper.variant }))
    : [{ paper: null, variant: wanted.variant ?? soleVariant(papers) }];
  for (const unit of units) for (const tier of tiers) {
    const levels = unit.paper?.levels ? unit.paper.levels.filter((id) => wanted.levels.includes(id)) : wanted.levels;
    const fit = (levelSet: readonly string[] | null) =>
      view.variations.filter((variation) => {
        if (!matches(view, variation, "session", wanted.session) || !matches(view, variation, "tier", tier)) return false;
        if (levelGroup && levelSet && !same(expanded(levelGroup, variation), levelSet)) return false;
        if (paperGroup && unit.paper && variationValues(variation, paperGroup.id).join() !== unit.paper.paper) return false;
        if (variantGroup && !(unit.variant && variationValues(variation, variantGroup.id).join() === unit.variant)) return false;
        return true;
      });
    const what = unit.paper ? `${unit.paper.label}${variantGroup && unit.variant ? `, ${variantLabel(variantGroup, unit.variant)}` : ""}` : null;
    // Every level the paper is sat at in one variation, else one variation per level it is sold at.
    const whole = fit(levelGroup ? levels : null);
    const groups = whole.length || !levelGroup || levels.length < 2 ? [whole] : levels.map((id) => fit([id])).filter((list) => list.length > 0);
    if (!groups.length || groups.every((list) => !list.length)) {
      missing.push(what ? `Not sold for ${what} yet.` : "Not sold for your exam session or variant yet.");
      continue;
    }
    for (const list of groups) {
      if (list.length === 1) found.push(list[0]!);
      else missing.push(what ? `More than one option fits ${what}, so it isn’t set up.` : "More than one option fits, so it isn’t set up.");
    }
  }
  return { variations: [...new Map(found.map((variation) => [variation.id, variation])).values()], missing };
}

/** The one variant every paper is sat in, else null (several variants, or none). */
function soleVariant(papers: readonly SatPaper[]): string | null {
  const variants = new Set(papers.map((paper) => paper.variant));
  return variants.size === 1 ? [...variants][0]! : null;
}

function variantLabel(group: OptionGroup | null, id: string): string {
  return group?.values.find((value) => value.id === id)?.label ?? `Variant ${id.replace(/^v/, "")}`;
}

/** Every included line of the subject (the Predicted Papers variant first), for the offer and the quote. */
export function includedLineIds(details: Pick<SubjectPlanDetails, "predicted" | "products">): readonly string[] {
  return [...(details.predicted ? [details.predicted] : []), ...details.products.flatMap((set) => set.lines)];
}
