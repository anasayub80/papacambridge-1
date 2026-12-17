import type { ComponentChoice, MappedComponent, MappingSource, SubjectZoneMapping, ZoneData, ZoneScheme } from "./plan-zones";

/*
 * SYNTHETIC TEST FIXTURES: sample administrative zones and component mappings for the Student Plans
 * journey (owner brief "Simplify Student Plan Checkout", 17 Dec 2026). Loaded only in the fixture
 * environment (PC_FIXTURES=1: tests and `pnpm dev:fixtures`) through `zoneData` in data/plan-zones.ts.
 *
 * Every variant number here is made up. The shapes follow the patterns found in the owner's timetable
 * extract (17 Dec 2026), without its values: papers that depend on Core or Extended, a practical paper
 * or its alternative, a paper sat in two variants in one zone, papers of one subject on different
 * variants in a zone, a level not sat in every zone, and AS and A Level papers. They match the sample
 * shop catalogue (data/product-configuration-fixtures.ts), which is synthetic too. Seven subjects are
 * mapped; every other subject has no mapping, so the plans page asks for its papers and variant instead.
 */

/**
 * The sample zones and mappings. Everything is built inside this function, so a build without the fixture
 * environment (which never calls it) drops the whole module.
 */
export function sampleZoneData(): ZoneData {
  const SOURCE: MappingSource = { kind: "sample", note: "Synthetic zone mapping fixture: zones, papers and variants are made up." };

  const ZONES = ["1", "2", "3", "4", "5", "6"] as const;

  /** One variant per zone, in zone order (Zone 1 first); null where the zone doesn't sit the paper. */
  const byZone = (...variants: readonly (number | readonly number[] | null)[]): MappedComponent["zones"] =>
    Object.fromEntries(
      ZONES.flatMap((zone, index) => {
        const value = variants[index];
        if (value === null || value === undefined) return [];
        return [[zone, typeof value === "number" ? [value] : value]];
      }),
    );

  const paper = (number: string, zones: MappedComponent["zones"], levels?: readonly string[]): MappedComponent => ({
    paper: number,
    zones,
    ...(levels ? { levels } : {}),
  });

  const TIER: ComponentChoice = {
    id: "tier",
    question: "Which tier do you sit?",
    options: [
      { id: "core", label: "Core", papers: ["1", "3"] },
      { id: "extended", label: "Extended", papers: ["2", "4"] },
    ],
  };

  const PRACTICAL: ComponentChoice = {
    id: "practical",
    question: "Which practical paper do you sit?",
    options: [
      { id: "practical", label: "Practical Test", papers: ["5"] },
      { id: "alternative", label: "Alternative to Practical", papers: ["6"] },
    ],
  };

  const SCHEME: ZoneScheme = {
    id: "caie-sample-2027-may-jun",
    board: "caie",
    qualifications: ["igcse", "o-level", "as-a-level"],
    session: { id: "2027-may-jun", label: "May/June 2027" },
    zones: ZONES.map((id) => ({ id, label: `Zone ${id}` })),
    source: SOURCE,
  };

  const mapping = (subject: string, components: readonly MappedComponent[], choices: readonly ComponentChoice[] = []): SubjectZoneMapping => ({
    scheme: SCHEME.id,
    subject,
    components,
    choices,
    source: SOURCE,
  });

  const sameEverywhere = byZone(2, 1, 2, 3, 3, 1);
  const physicsTheory = byZone(3, 1, 2, 2, 3, 1);
  const as9706 = byZone(2, 3, 1, 2, 1, 3);
  const bio = byZone(1, 2, 3, 1, 2, 3);
  return {
    schemes: [SCHEME],
    mappings: [
      // Core or Extended decides the papers; every zone sits all four papers in one variant.
      mapping("mathematics-0580", ["1", "2", "3", "4"].map((n) => paper(n, sameEverywhere)), [TIER]),
      // Core or Extended, then the practical or its alternative; Zone 4 sits the practical in another variant.
      mapping(
        "physics-0625",
        [
          ...["1", "2", "3", "4"].map((n) => paper(n, physicsTheory)),
          paper("5", byZone(3, 1, 2, 1, 3, 1)),
          paper("6", physicsTheory),
        ],
        [TIER, PRACTICAL],
      ),
      // Nothing to choose: the zone decides both papers.
      mapping("accounting-0452", [paper("1", byZone(1, 2, 3, 1, 2, 3)), paper("2", byZone(1, 2, 3, 1, 2, 3))]),
      // Paper 2 is sat in two variants in every zone: the student says which.
      mapping("information-and-communication-technology-0417", [paper("1", byZone(1, 2, 1, 3, 2, 3)), paper("2", byZone([1, 2], [1, 2], [1, 2], [1, 2], [1, 2], [1, 2]))]),
      // Sat in Zones 3, 4 and 5 only.
      mapping("accounting-7707", [paper("1", byZone(null, null, 1, 2, 1, null)), paper("2", byZone(null, null, 1, 2, 1, null))]),
      // AS Level papers 1 and 2, A Level papers 3 and 4.
      mapping("accounting-9706", [paper("1", as9706, ["as"]), paper("2", as9706, ["as"]), paper("3", as9706, ["a"]), paper("4", as9706, ["a"])]),
      // The AS practical (Paper 3) is sat in two variants in Zones 2 and 5.
      mapping("biology-9700", [
        paper("1", bio, ["as"]),
        paper("2", bio, ["as"]),
        paper("3", byZone(1, [1, 2], 3, 1, [2, 3], 3), ["as"]),
        paper("4", bio, ["a"]),
        paper("5", bio, ["a"]),
      ]),
    ],
  };
}
