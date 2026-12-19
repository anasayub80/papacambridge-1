/*
 * Product configuration (board-specific variations, 12 Dec 2026): the data model every study pack's
 * purchase options use, whatever the board, qualification or category. One product holds its own
 * ordered option groups and the list of variations it really sells; each variation is one valid
 * combination with its own stable id (SKU), price, availability, inclusions and delivery.
 *
 * Rules (owner brief, PRODUCT "Study-pack store"):
 * - The product is the source of truth. Nothing here knows a board, category or subject template:
 *   a CAIE pack may have Session, Variants, Levels and Package; an Edexcel GCSE pack a Tier; an
 *   International A Level pack Units. Labels are the board's own words and come with the data.
 * - Only listed variations exist. Options are never multiplied into combinations, and a price is
 *   never computed: "All variants" is its own value with its own variation and price.
 * - A missing price (`null`) means it can't be bought; it is never guessed.
 * - Product packages (Basic / Pro / Premium of one pack) are values of a "package" group with
 *   `pkg-` ids. They are not Student Plans (data/pricing.ts) and never grant one. On Predicted Papers the
 *   group is named "Plan" and its values Basic / Standard / Premium (owner, 19 Dec 2026: "Name them apart"),
 *   so none is named like a Student Plan; everywhere else "Package".
 *
 * Plain data, so it can travel from the server to the product page, and later come from an import
 * or the Admin Portal. `validateConfiguration` is the gate any importer or editor must pass.
 * The selection engine (what is offered, resolution) is in `lib/commerce/selection.ts`.
 */

/** Configuration attributes the model supports. Not a claim that any board sells all of them. */
export const OPTION_ATTRIBUTES = [
  "session",
  "qualification",
  "level",
  "tier",
  "paper",
  "component",
  "unit",
  "module",
  "variant",
  "specification",
  "years",
  "type",
  "package",
  "format",
  "edition",
  "title",
] as const;
export type OptionAttribute = (typeof OPTION_ATTRIBUTES)[number];

/** An amount in minor units (cents) of an ISO 4217 currency. */
export interface Money {
  readonly amount: number;
  readonly currency: string;
}

export interface OptionValue {
  /** Stable within its group ("2027-may-jun", "v1", "pkg-pro"); cart lines keep it. */
  readonly id: string;
  /** As shown on the option: "May June 2027". */
  readonly label: string;
  /** For summaries and cart lines when shorter than the label: "Paper 1". */
  readonly short?: string;
  /** One line under the option or in the package area: "Questions and mark schemes". */
  readonly note?: string;
  /**
   * A genuine bundle ("All variants"): the values of this group it contains. Shown in summaries;
   * its price is its own variation's price, never a sum of the parts.
   */
  readonly covers?: readonly string[];
  /** Packages: what this version of the pack includes, unless the variation lists its own. */
  readonly includes?: readonly string[];
}

export interface OptionGroup {
  /** Stable within the product ("session", "units"). */
  readonly id: string;
  readonly attribute: OptionAttribute;
  /** The board's own term: "Exam Session", "Exam Series", "Exam Diet", "Tier", "Units". */
  readonly label: string;
  /** "multiple": choose one or more (each chosen set must be a listed variation). */
  readonly selection: "single" | "multiple";
  /** Optional groups may stay empty; the variation without that option must then exist. */
  readonly required: boolean;
  readonly values: readonly OptionValue[];
  /** One short sentence under the group's heading. */
  readonly help?: string;
}

export type Availability = "available" | "preorder" | "unavailable" | "discontinued";

/** An authorized preview file for this exact product (never a placeholder or a borrowed folder). */
export interface PreviewRef {
  readonly id: string;
  readonly label: string;
  /** A same-site path served through a rights-checked route. */
  readonly href: string;
}

export interface Variation {
  /** Stable id (SKU). Cart lines and orders keep it. */
  readonly id: string;
  /** Group id → value id ("single") or value ids ("multiple"). A group left out does not apply. */
  readonly options: Readonly<Record<string, string | readonly string[]>>;
  /** Null: no confirmed price, so this variation can't be bought. */
  readonly price: Money | null;
  readonly availability: Availability;
  /** Why it is unavailable, or when a pre-order is released, in a short sentence. */
  readonly availabilityNote?: string;
  /** The exact materials of this variation; overrides the package's list. */
  readonly includes?: readonly string[];
  /** What it covers, in exam terms: "May June and October November series, 2022 to 2024". */
  readonly coverage?: string;
  /** Delivery for this variation when it differs from the product's. */
  readonly delivery?: string;
  readonly previews?: readonly PreviewRef[];
}

export interface ConfigurationSource {
  /** "fixture": synthetic test data (PC_FIXTURES=1 only); "import": owner-confirmed data. */
  readonly kind: "fixture" | "import";
  /** "Synthetic test fixture", "WooCommerce export, 5 Jan 2027". */
  readonly note: string;
  readonly verifiedOn?: string;
}

export interface ProductConfiguration {
  /** The product's slug: a configuration belongs to exactly one product. */
  readonly productId: string;
  /** Bumped whenever groups, values or variations change; cart lines keep the one they were made with. */
  readonly version: string;
  /** Every price uses this currency. */
  readonly currency: string;
  /** In the order the shopper chooses them: earlier choices decide what later groups offer. */
  readonly groups: readonly OptionGroup[];
  readonly variations: readonly Variation[];
  /** Owner-approved defaults only (never filled in to save a click). */
  readonly defaults?: Readonly<Record<string, readonly string[]>>;
  /** Product-level facts shown under the buy box and in Product information. */
  readonly includes?: readonly string[];
  readonly delivery?: string;
  readonly access?: string;
  readonly previews?: readonly PreviewRef[];
  readonly source: ConfigurationSource;
}

export type PriceSummary =
  | { readonly kind: "none" }
  | { readonly kind: "exact"; readonly money: Money }
  | { readonly kind: "from"; readonly money: Money };

/** The values a variation has for a group, as a list (a group it leaves out gives none). */
export function variationValues(variation: Variation, groupId: string): readonly string[] {
  const raw = variation.options[groupId];
  if (raw === undefined) return [];
  return typeof raw === "string" ? [raw] : raw;
}

/** Can be ordered: available or on pre-order, with a confirmed price. */
export const isPurchasable = (variation: Variation): boolean =>
  (variation.availability === "available" || variation.availability === "preorder") && variation.price !== null;

/**
 * "From" only when the cheapest orderable variation is cheaper than another orderable one; one
 * price for all is shown exactly; nothing orderable with a price gives "none".
 */
export function priceSummary(config: ProductConfiguration): PriceSummary {
  const prices = config.variations.filter(isPurchasable).map((variation) => variation.price!.amount);
  if (prices.length === 0) return { kind: "none" };
  const low = Math.min(...prices);
  const money = { amount: low, currency: config.currency };
  return prices.some((amount) => amount !== low) ? { kind: "from", money } : { kind: "exact", money };
}

export const groupById = (config: ProductConfiguration, id: string) => config.groups.find((group) => group.id === id);

export const valueById = (group: OptionGroup, id: string) => group.values.find((value) => value.id === id);

/** "All variants (Variant 1, Variant 2, Variant 3)"; a plain value's short label. */
export function valueText(group: OptionGroup, value: OptionValue): string {
  const base = value.short ?? value.label;
  if (!value.covers?.length) return base;
  const parts = value.covers.map((id) => valueById(group, id)).filter((v): v is OptionValue => v !== undefined);
  return `${base} (${parts.map((v) => v.short ?? v.label).join(", ")})`;
}

export interface SummaryLine {
  readonly groupId: string;
  readonly label: string;
  readonly value: string;
}

/** What a variation is, group by group, in the product's order: the cart line's summary. */
export function variationSummary(config: ProductConfiguration, variation: Variation): SummaryLine[] {
  const lines: SummaryLine[] = [];
  for (const group of config.groups) {
    const ids = variationValues(variation, group.id);
    if (ids.length === 0) continue;
    const values = group.values.filter((value) => ids.includes(value.id));
    lines.push({ groupId: group.id, label: group.label, value: values.map((value) => valueText(group, value)).join(", ") });
  }
  return lines;
}

/** Ids a Student Plan uses (data/pricing.ts): a product package must never reuse one. */
const PLAN_IDS = new Set(["basic", "pro", "premium"]);
const SITE_PATH = /^\/(?!\/)[^\s\\]*$/;

/**
 * The one category whose package group is named "Plan" (owner brief, 19 Dec 2026,
 * `qa/briefs/predicted-papers-labels-cleanup-brief.md`: "Replace “Package” with “Plan”" across all Predicted Papers
 * products). Its values keep their `pkg-` ids and are still never Student Plans. Every other product keeps the check.
 */
const PLAN_LABELLED_PACKAGES = new Set(["predicted-papers"]);

/**
 * Every problem with a configuration, in words (empty when it is sound). Importers and, later, the
 * Admin Portal must refuse a configuration that fails; tests run it on every fixture. `category` is the product's
 * (data/products.ts `ProductType`); without it, the strictest rules apply.
 */
export function validateConfiguration(config: ProductConfiguration, category?: string): string[] {
  const errors: string[] = [];
  const err = (message: string) => errors.push(`${config.productId}: ${message}`);

  if (!config.productId) err("missing product id");
  if (!config.version) err("missing configuration version");
  if (!/^[A-Z]{3}$/.test(config.currency)) err(`currency "${config.currency}" is not an ISO 4217 code`);

  const groupIds = new Set<string>();
  for (const group of config.groups) {
    if (groupIds.has(group.id)) err(`duplicate group "${group.id}"`);
    groupIds.add(group.id);
    if (!OPTION_ATTRIBUTES.includes(group.attribute)) err(`group "${group.id}" has unknown attribute "${group.attribute}"`);
    if (!group.label.trim()) err(`group "${group.id}" has no label`);
    if (group.values.length === 0) err(`group "${group.id}" has no values`);
    const valueIds = new Set<string>();
    for (const value of group.values) {
      if (valueIds.has(value.id)) err(`group "${group.id}" repeats value "${value.id}"`);
      valueIds.add(value.id);
      if (!value.label.trim()) err(`value "${group.id}.${value.id}" has no label`);
      if (value.covers) {
        if (group.selection !== "single") err(`bundle "${group.id}.${value.id}" must be in a single-choice group`);
        if (value.covers.includes(value.id)) err(`bundle "${group.id}.${value.id}" contains itself`);
        for (const id of value.covers) if (!group.values.some((v) => v.id === id)) err(`bundle "${group.id}.${value.id}" names unknown value "${id}"`);
      }
    }
    if (group.attribute === "package") {
      if (/\bplans?\b/i.test(group.label) && !(category && PLAN_LABELLED_PACKAGES.has(category))) {
        err(`package group "${group.id}" is labelled like the Student Plans`);
      }
      for (const value of group.values) {
        if (!value.id.startsWith("pkg-") || PLAN_IDS.has(value.id)) err(`package value "${value.id}" must use a "pkg-" id, never a Student Plan id`);
      }
    }
  }

  const variationIds = new Set<string>();
  const signatures = new Set<string>();
  for (const variation of config.variations) {
    if (!variation.id) err("a variation has no id");
    if (variationIds.has(variation.id)) err(`duplicate variation id "${variation.id}"`);
    variationIds.add(variation.id);
    for (const [groupId, raw] of Object.entries(variation.options)) {
      const group = config.groups.find((g) => g.id === groupId);
      if (!group) {
        err(`variation "${variation.id}" uses unknown group "${groupId}"`);
        continue;
      }
      if (group.selection === "single" && typeof raw !== "string") err(`variation "${variation.id}" needs one value for "${groupId}"`);
      if (group.selection === "multiple" && (typeof raw === "string" || raw.length === 0 || new Set(raw).size !== raw.length)) {
        err(`variation "${variation.id}" needs a list of distinct values for "${groupId}"`);
      }
      for (const id of typeof raw === "string" ? [raw] : raw) {
        if (!group.values.some((value) => value.id === id)) err(`variation "${variation.id}" uses unknown value "${groupId}.${id}"`);
      }
    }
    const signature = config.groups.map((group) => `${group.id}=${[...variationValues(variation, group.id)].sort().join("+")}`).join("|");
    if (signatures.has(signature)) err(`variation "${variation.id}" repeats another variation's options`);
    signatures.add(signature);
    if (variation.price !== null) {
      if (!Number.isInteger(variation.price.amount) || variation.price.amount < 0) err(`variation "${variation.id}" price must be whole minor units`);
      if (variation.price.currency !== config.currency) err(`variation "${variation.id}" price is not in ${config.currency}`);
    }
    if (!["available", "preorder", "unavailable", "discontinued"].includes(variation.availability)) {
      err(`variation "${variation.id}" has unknown availability`);
    }
    for (const preview of variation.previews ?? []) if (!SITE_PATH.test(preview.href)) err(`preview "${preview.id}" is not a site path`);
  }
  for (const group of config.groups) {
    if (group.required && !config.variations.some((variation) => variationValues(variation, group.id).length > 0)) {
      err(`required group "${group.id}" is used by no variation`);
    }
  }
  for (const [groupId, ids] of Object.entries(config.defaults ?? {})) {
    const group = config.groups.find((g) => g.id === groupId);
    if (!group || ids.some((id) => !group.values.some((value) => value.id === id))) err(`default for "${groupId}" is not a value of that group`);
  }
  for (const preview of config.previews ?? []) if (!SITE_PATH.test(preview.href)) err(`preview "${preview.id}" is not a site path`);
  if (config.variations.length === 0) err("no variations: a product with nothing to sell has no configuration");
  return errors;
}
