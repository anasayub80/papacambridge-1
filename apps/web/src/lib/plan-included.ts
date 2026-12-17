import type { BoardSlug } from "@/data/boards";
import { schemeZone, subjectZoneMapping, zoneScheme, type AdministrativeZone, type MappedComponent, type SubjectZoneMapping, type ZoneScheme } from "@/data/plan-zones";
import { PLAN_EXAM_SERIES, planSlots, PREDICTED_DEPTH, PREDICTED_SLOT, ruleAllows, type PlanAnswers, type PlanLevel, type PlanSlot, type StudentPlanTier } from "@/data/student-plans";
import { variationValues, type OptionGroup, type OptionValue, type ProductConfiguration, type Variation } from "@/lib/commerce/configuration";
import { isSimpleConfiguration } from "@/lib/commerce/selection";
import { lineIdFor } from "@/lib/commerce/store-product";
import { includedPredictedView, includedView, slotProduct, variationFacts } from "@/lib/plan-addon-view";
import type { PlanAddonCategory, PlanAddonProduct } from "@/lib/plan-addons";

/*
 * What a Student Plan includes for one subject, worked out without the student setting anything up
 * (owner brief "Simplify Student Plan Checkout — Automatic Included Products and Zone-Based
 * Configuration", 17 Dec 2026). From the subject, its plan and level, the administrative zone and any
 * essential answer, it finds the papers the student sits and the variant of each, then the one shop
 * variation of every included product for each of those papers (the latest 3 years, the plan's own type
 * and package: `PLAN_COVERAGE`), and the one included Predicted Papers variant.
 *
 * It never guesses. The zone decides papers and variants only through a mapping (data/plan-zones.ts);
 * where there is none, the zone doesn't list the subject, or a choice is left open (Core or Extended, a
 * paper sat in two variants), it asks the minimum question, which the plans page shows on the Subjects
 * step. A product the catalogue doesn't sell for those papers, or sells in more than one way that fits,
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
  /** The board's zones for the level, or null where its exams aren't timed by zone (or none is mapped). */
  readonly scheme: ZoneScheme | null;
  readonly zone: AdministrativeZone | null;
  readonly mapping: SubjectZoneMapping | null;
  /** How the papers are decided: by the zone's mapping, or by the student's answers. */
  readonly source: "zone" | "answers";
  /** The essential questions, in order; one may appear once an earlier one is answered. */
  readonly questions: readonly PlanQuestion[];
  /** What is still to answer: "zone", then question ids. Empty once the plan can be set up. */
  readonly missing: readonly string[];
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
  /** Why the student is asked for papers or a variant ("Zone 1 doesn't list …"). */
  readonly notes: readonly string[];
}

export interface PlanDetailsInput {
  readonly board: BoardSlug;
  readonly level: PlanLevel;
  readonly tier: StudentPlanTier;
  readonly subject: string | null;
  readonly subjectName?: string;
  readonly zone: string | null | undefined;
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

const variantId = (n: number) => `v${n}`;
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
  const zone = scheme ? schemeZone(scheme, input.zone) : null;
  const empty: SubjectPlanDetails = {
    scheme,
    zone,
    mapping: null,
    source: "answers",
    questions: [],
    missing: [],
    papers: null,
    session: null,
    predicted: null,
    products: [],
    unresolved: [],
    notes: [],
  };
  if (!subject) return empty;
  const mapping = scheme ? subjectZoneMapping(scheme, subject) : null;
  const name = input.subjectName ?? "this subject";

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
  const missing: string[] = scheme && !zone ? ["zone"] : [];
  const ask = (question: PlanQuestion) => {
    questions.push(question);
    const answer = answered(question, answers);
    if (!answer) missing.push(question.id);
    return answer;
  };
  let sat: { papers: SatPaper[]; variant: string | null } | null;
  let source: SubjectPlanDetails["source"] = "answers";

  // The zone's mapping decides the papers, for the level's own components, where the zone sits them.
  const levelComponents = mapping
    ? mapping.components.filter((component) => !component.levels || !level.levelValues || component.levels.some((id) => level.levelValues!.includes(id)))
    : [];
  const inZone = zone ? levelComponents.filter((component) => component.zones[zone.id] !== undefined) : levelComponents;
  if (mapping && levelComponents.length && inZone.length) {
    source = "zone";
    const papers = fromMapping(mapping, levelComponents, zone, ask, views);
    sat = papers ? { papers, variant: null } : null;
  } else {
    if (mapping && zone && levelComponents.length) notes.push(`${zone.label} doesn’t list ${name} in the timetable we hold, so choose its papers and variant.`);
    else if (scheme && !mapping) notes.push(`We don’t hold zone details for ${name} yet, so choose its papers and variant.`);
    sat = fromAnswers(views, ask);
  }

  // The one included Predicted Papers variant, where the plan includes one and the subject sells it.
  const predictedSlot = slots.find((entry) => entry.slot.id === PREDICTED_SLOT && entry.view);
  const predictedVariation = predictedSlot && sat ? choosePredicted(predictedSlot.view!, sat, { session, level, tier: answers?.tier?.[0] ?? null }, ask) : null;

  const ready = missing.length === 0 && sat !== null;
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
    const found = linesFor(entry.view, sat!.papers, { session, levels: levelsWanted(level, [entry.view]), variant: sat!.variant, tier: answers?.tier?.[0] ?? null });
    if (found.missing.length) unresolved.push({ slot: entry.slot.id, title, reason: found.missing.join(" ") });
    if (found.variations.length) products.push({ slot: entry.slot.id, title, lines: found.variations.map((variation) => lineIdFor(entry.product!.slug, variation.id, simple)) });
  }
  return { scheme, zone, mapping, source, questions, missing, papers: ready ? sat!.papers : null, session, predicted, products, unresolved, notes };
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

/** The papers the zone's mapping gives: the level's components, the student's choices, the zone's variants. */
function fromMapping(
  mapping: SubjectZoneMapping,
  components: readonly MappedComponent[],
  zone: AdministrativeZone | null,
  ask: (question: PlanQuestion) => readonly string[] | null,
  views: readonly ProductConfiguration[],
): SatPaper[] | null {
  const levelPapers = new Set(components.map((component) => component.paper));
  const excluded = new Set<string>();
  let open = false;
  for (const choice of mapping.choices) {
    // Only a choice between the level's own papers (AS Level has no A Level choice to make).
    const options = choice.options.filter((option) => option.papers.some((paper) => levelPapers.has(paper)));
    if (options.length < 2) continue;
    const answer = ask({ id: choice.id, label: choice.question, multiple: false, options: options.map((option) => ({ id: option.id, label: option.label })) });
    if (!answer) {
      open = true;
      continue;
    }
    for (const option of options) if (option.id !== answer[0]) for (const paper of option.papers) excluded.add(paper);
  }
  if (open || !zone) return null;
  const paperLabels = unionValues(views, PAPER_ATTRIBUTES);
  const variantLabels = unionValues(views, ["variant"]);
  const papers: SatPaper[] = [];
  for (const component of components) {
    if (excluded.has(component.paper)) continue;
    const sat = component.zones[zone.id];
    if (sat === undefined) continue;
    const id = paperId(component.paper);
    const label = paperLabels.find((value) => value.id === id)?.label ?? `Paper ${component.paper}`;
    let variant: string | null = null;
    if (sat && sat.length === 1) variant = variantId(sat[0]!);
    else if (sat && sat.length > 1) {
      // The timetable lists the paper in more than one variant in this zone: the student says which.
      const options = sat.map((n) => ({ id: variantId(n), label: variantLabels.find((value) => value.id === variantId(n))?.label ?? `Variant ${n}` }));
      const answer = ask({ id: `v-${id}`, label: `Which variant do you sit ${label} in?`, multiple: false, options });
      if (!answer) {
        open = true;
        continue;
      }
      variant = answer[0]!;
    }
    papers.push({ paper: id, label, variant, ...(component.levels ? { levels: component.levels } : {}) });
  }
  return open ? null : papers;
}

/**
 * Without a mapping: the student's tier, papers and variant, each asked only where the included products
 * sell more than one (one is simply taken; none, not asked).
 */
function fromAnswers(views: readonly ProductConfiguration[], ask: (question: PlanQuestion) => readonly string[] | null): { papers: SatPaper[]; variant: string | null } | null {
  let open = false;
  const options = (values: readonly OptionValue[]) => values.map((value) => ({ id: value.id, label: value.label }));
  const choose = (id: string, label: string, multiple: boolean, values: readonly OptionValue[]): readonly string[] => {
    if (values.length <= 1) return values.map((value) => value.id);
    const answer = ask({ id, label, multiple, options: options(values) });
    if (!answer) open = true;
    return answer ?? [];
  };
  const paperValues = unionValues(views, PAPER_ATTRIBUTES);
  choose("tier", "Which tier do you sit?", false, unionValues(views, ["tier"]));
  const papers = choose("papers", "Which papers do you sit?", true, paperValues);
  const variant = choose("variant", "Which variant do you sit?", false, unionValues(views, ["variant"]))[0] ?? null;
  if (open) return null;
  return { papers: papers.map((id) => ({ paper: id, label: paperValues.find((value) => value.id === id)?.label ?? id, variant })), variant };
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
  ask: (question: PlanQuestion) => readonly string[] | null,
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
      const answer = ask({ id: "pv", label: "Which variant should your included Predicted Papers be?", multiple: false, options: choices.map((value) => ({ id: value.id, label: value.label })) });
      if (!answer) return null;
      variant = answer[0]!;
    }
  }
  let fits = view.variations.filter((variation) => {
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
      const answer = ask({ id: "pl", label: "Which level should your included Predicted Papers be for?", multiple: false, options: levels.map((value) => ({ id: value.id, label: value.label })) });
      if (!answer) return null;
      fits = fits.filter((variation) => same(expanded(levelGroup, variation), [answer[0]!]));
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
  const missing: string[] = [];
  const found: Variation[] = [];
  const units: { paper: SatPaper | null; variant: string | null }[] = paperGroup
    ? papers.map((paper) => ({ paper, variant: paper.variant }))
    : [{ paper: null, variant: wanted.variant ?? soleVariant(papers) }];
  for (const unit of units) {
    const levels = unit.paper?.levels ? unit.paper.levels.filter((id) => wanted.levels.includes(id)) : wanted.levels;
    const fit = (levelSet: readonly string[] | null) =>
      view.variations.filter((variation) => {
        if (!matches(view, variation, "session", wanted.session) || !matches(view, variation, "tier", wanted.tier)) return false;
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
