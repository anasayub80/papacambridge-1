import type { BoardSlug } from "./boards";
import { sampleZoneData } from "./plan-zone-fixtures";

/*
 * Administrative zones and the component mappings that set up a Student Plan's included products
 * (owner brief "Simplify Student Plan Checkout — Automatic Included Products and Zone-Based
 * Configuration", 17 Dec 2026). A board that times its exams by zone (Cambridge) sits each paper in a
 * zone's own variant; the student's zone and the subject's components then decide which papers and
 * variants a plan includes, so the student never sets them up by hand.
 *
 * Central and data-driven, in the shape an Admin Panel could later edit without a code change: a zone
 * scheme per board, levels and exam session, and one mapping per subject (its components, the variant
 * each is sat in per zone, and the choices a zone can't decide, such as Core or Extended). Nothing here
 * guesses a paper or a variant: a subject without a mapping, or a zone its mapping doesn't list, has no
 * automatic answer, and the plans page asks the student the minimum instead (lib/plan-included.ts).
 *
 * Only VERIFIED mappings may ever reach an ordinary build. None is verified yet: the owner's timetable
 * extract (17 Dec 2026) names no exam session and no level, so it is reviewed in docs/STATUS.md, not
 * loaded. The fixture environment (PC_FIXTURES=1) loads synthetic SAMPLE mappings, labelled as such
 * (data/plan-zone-fixtures.ts).
 */

/** Where a mapping comes from: only "verified" may be used outside the fixture environment. */
export interface MappingSource {
  readonly kind: "verified" | "sample";
  readonly note: string;
}

export interface AdministrativeZone {
  /** URL value (`zone=`). */
  readonly id: string;
  readonly label: string;
}

/** One board's zones for some of its levels and one exam session. */
export interface ZoneScheme {
  readonly id: string;
  readonly board: BoardSlug;
  /** The curriculum qualifications (`PlanLevel.qualification`) whose exams are timed by these zones. */
  readonly qualifications: readonly string[];
  /** The exam session the mappings describe: the shop's session option (its id) and its name. */
  readonly session: { readonly id: string; readonly label: string };
  readonly zones: readonly AdministrativeZone[];
  readonly source: MappingSource;
}

/**
 * A choice a subject's papers depend on that the zone can't decide (Core or Extended, the practical or
 * its alternative). Each option names the papers it brings; a paper in no option is sat by everyone.
 */
export interface ComponentChoice {
  readonly id: string;
  readonly question: string;
  readonly options: readonly { readonly id: string; readonly label: string; readonly papers: readonly string[] }[];
}

export interface MappedComponent {
  /** The paper's number ("2"); the shop's option value for it is `p2`. */
  readonly paper: string;
  /**
   * The plan levels (the shop's "Level" values, `PlanLevel.levelValues`) the paper belongs to, where a
   * qualification sells several ("as", "a"); left out, every level.
   */
  readonly levels?: readonly string[];
  /**
   * The variant it is sat in, by zone id: one number; several, where the timetable lists more than one
   * (the student then says which); or null, a paper with no variant. A zone left out does not sit it.
   */
  readonly zones: Readonly<Record<string, readonly number[] | null>>;
}

export interface SubjectZoneMapping {
  /** The `ZoneScheme` it belongs to. */
  readonly scheme: string;
  /** The curriculum subject slug ("mathematics-0580"). */
  readonly subject: string;
  readonly components: readonly MappedComponent[];
  readonly choices: readonly ComponentChoice[];
  readonly source: MappingSource;
}

export interface ZoneData {
  readonly schemes: readonly ZoneScheme[];
  readonly mappings: readonly SubjectZoneMapping[];
}

/** Verified zone schemes and mappings. None yet: see the note above. */
const VERIFIED: ZoneData = { schemes: [], mappings: [] };

let SAMPLE: ZoneData | null = null;

/** Every scheme and mapping the build may use: verified ones, and in the fixture environment the samples. */
export function zoneData(): ZoneData {
  if (process.env.PC_FIXTURES === "1") {
    SAMPLE ??= sampleZoneData();
    return { schemes: [...VERIFIED.schemes, ...SAMPLE.schemes], mappings: [...VERIFIED.mappings, ...SAMPLE.mappings] };
  }
  return VERIFIED;
}

/** The zone scheme of a board's level, or null where its exams aren't timed by zone (or none is mapped). */
export function zoneScheme(board: BoardSlug, qualification: string): ZoneScheme | null {
  return zoneData().schemes.find((scheme) => scheme.board === board && scheme.qualifications.includes(qualification)) ?? null;
}

/** A subject's component mapping in a scheme, or null when it has none. */
export function subjectZoneMapping(scheme: ZoneScheme, subject: string): SubjectZoneMapping | null {
  return zoneData().mappings.find((mapping) => mapping.scheme === scheme.id && mapping.subject === subject) ?? null;
}

/** A zone of the scheme by its URL value, or null. */
export function schemeZone(scheme: ZoneScheme, id: string | null | undefined): AdministrativeZone | null {
  return scheme.zones.find((zone) => zone.id === id) ?? null;
}

const ZONE_ID = /^[a-z0-9-]{1,20}$/;

/** The zone in the URL (`zone=`): a short id, or null. Checked against the scheme where it is used. */
export function zoneFromParam(value: string | null | undefined): string | null {
  return value && ZONE_ID.test(value) ? value : null;
}
