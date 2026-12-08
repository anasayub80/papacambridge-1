import {
  countActiveFilters,
  filterPastPapers,
  filtersToParams,
  findPastPaperItem,
  getFacets,
  getPastPapers,
  getSubjectsWithPastPapers,
  paperHeading,
  parsePaperFilters,
  resolvePaperQuery,
  type PastPaperCollection,
} from "@/data/past-papers";
import { paperSearchItems } from "@/data/synthetic-catalog";
import type { Subject } from "@/data/curriculum";
import { describe, expect, it } from "vitest";

function bySubject(test: (subject: Subject) => boolean): PastPaperCollection {
  const subject = getSubjectsWithPastPapers().find(test);
  if (!subject) throw new Error("subject not found");
  return getPastPapers(subject)!;
}

const igcseMaths = () => bySubject((s) => s.boardSlug === "caie" && s.code === "0580");

describe("synthetic past-paper collections", () => {
  it("builds CAIE series with variants, tiers and series-level examiner reports and thresholds", () => {
    const collection = igcseMaths();
    expect(collection.rules.variantTerm).toBe("Variant");
    const group = collection.groups.find((g) => g.key === "2025-mj")!;
    expect(group.papers.some((p) => p.identifier === "0580/42/M/J/25")).toBe(true);
    // Series documents are listed once for the series, never attached to one paper.
    expect(group.docs.map((d) => d.kind).sort()).toEqual(["er", "gt"]);
    expect(group.docs.every((d) => d.scope !== "paper")).toBe(true);
    expect(group.papers.every((p) => p.docs.every((d) => d.kind !== "gt" && d.kind !== "er"))).toBe(true);
    const paper = group.papers.find((p) => p.component === "42")!;
    expect(paperHeading(collection, paper)).toBe("Paper 4 · Variant 2");
    expect(paper.tier).toBe("Extended");
  });

  it("uses each board's own terms instead of CAIE structures", () => {
    const aqa = bySubject((s) => s.boardSlug === "aqa" && s.code === "8461");
    expect(aqa.rules.variantTerm).toBeUndefined();
    expect(aqa.rules.docs.gt.label).toBe("Grade boundaries");
    expect(aqa.papers.some((p) => p.identifier === "8461/1H/Jun/25")).toBe(true);
    // Per-paper examiner reports; boundaries cover the whole qualification.
    expect(aqa.papers.some((p) => p.docs.some((d) => d.kind === "er"))).toBe(true);
    expect(aqa.groups.flatMap((g) => g.docs).every((d) => d.kind === "gt" && d.scope === "qualification")).toBe(true);

    const ocr = bySubject((s) => s.boardSlug === "ocr");
    expect(ocr.componentTerm).toBe("Component");

    const sqa = bySubject((s) => s.boardSlug === "sqa");
    expect(sqa.rules.docs.ms.label).toBe("Marking instructions");
    expect(sqa.papers.every((p) => p.identifier === undefined)).toBe(true);
  });

  it("leaves out sessions after the prototype reference date", () => {
    const collection = igcseMaths();
    expect(collection.groups.some((g) => g.year === 2026 && g.session.id === "on")).toBe(false);
    expect(collection.groups.some((g) => g.year === 2026 && g.session.id === "mj")).toBe(true);
  });

  it("marks some sample mark schemes as unavailable instead of inventing them", () => {
    const all = getSubjectsWithPastPapers().slice(0, 40).flatMap((s) => getPastPapers(s)?.papers ?? []);
    expect(all.some((p) => p.docs.some((d) => d.kind === "ms" && !d.available))).toBe(true);
  });

  it("finds a paper or a series document by its URL slug", () => {
    const collection = igcseMaths();
    expect(findPastPaperItem(collection, "2025-mj-42")).toMatchObject({ type: "paper" });
    expect(findPastPaperItem(collection, "2025-mj-gt")).toMatchObject({ type: "series" });
    expect(findPastPaperItem(collection, "2025-mj-99")).toBeNull();
    expect(findPastPaperItem(collection, "../../etc")).toBeNull();
  });
});

describe("listing filters", () => {
  it("hides facets that cannot narrow the list", () => {
    const facets = getFacets(igcseMaths());
    expect(facets.years.length).toBeGreaterThan(1);
    expect(facets.variants.map((v) => v.label)).toEqual(["Variant 1", "Variant 2", "Variant 3"]);
    const aqa = getFacets(bySubject((s) => s.boardSlug === "aqa" && s.code === "8461"));
    expect(aqa.variants).toEqual([]);
  });

  it("reads only valid values from the URL and writes them back", () => {
    const collection = igcseMaths();
    const facets = getFacets(collection);
    const filters = parsePaperFilters(
      new URLSearchParams("year=2025&session=mj&paper=4&variant=2&tier=extended&doc=bogus&q=%20quad%20"),
      facets,
    );
    expect(filters).toEqual({ year: 2025, session: "mj", paper: "4", variant: 2, tier: "extended", q: "quad" });
    expect(parsePaperFilters({ year: "1999", session: "zz" }, facets)).toEqual({});
    expect(filtersToParams(filters)).toMatchObject({ year: "2025", session: "mj", doc: null, q: "quad" });
    expect(countActiveFilters(filters)).toBe(6);
  });

  it("filters series and papers together", () => {
    const collection = igcseMaths();
    const groups = filterPastPapers(collection, { year: 2025, session: "mj", paper: "4" });
    expect(groups).toHaveLength(1);
    expect(groups[0]!.papers.map((p) => p.component)).toEqual(["41", "42", "43"]);
    const withMs = filterPastPapers(collection, { doc: "ms" });
    expect(withMs.every((g) => g.papers.every((p) => p.docs.some((d) => d.kind === "ms" && d.available)))).toBe(true);
    expect(filterPastPapers(collection, { q: "0580/42/M/J/25" }).flatMap((g) => g.papers)).toHaveLength(1);
  });
});

describe("paper identifiers in search", () => {
  it.each([
    ["0580/42/M/J/25", "2025-mj-42", undefined],
    ["0580_s25_qp_42", "2025-mj-42", "qp"],
    ["0580_s25_ms_42", "2025-mj-42", "ms"],
    ["9709_w25_qp_12", "2025-on-12", "qp"],
    ["8461/1H/Jun/25", "2025-jun-1h", undefined],
  ])("resolves %s", (query, slug, doc) => {
    const [match] = resolvePaperQuery(query);
    expect(match?.paper?.slug).toBe(slug);
    expect(match?.doc).toBe(doc);
  });

  it("resolves a code with a session and year to the series", () => {
    const [match] = resolvePaperQuery("0580 m/j 2025");
    expect(match?.paper).toBeUndefined();
    expect(match?.group?.key).toBe("2025-mj");
  });

  it("ignores text that is not a paper identifier", () => {
    expect(resolvePaperQuery("quadratic equations")).toEqual([]);
    expect(resolvePaperQuery("0580")).toEqual([]);
    expect(resolvePaperQuery("0580/42/M/J/19")).toEqual([]);
  });

  it("links an exact identifier straight to the reader", () => {
    const [item] = paperSearchItems("0580/42/M/J/25");
    expect(item?.href).toBe("/boards/caie/igcse/mathematics-0580/past-papers/2025-mj-42");
    const [ms] = paperSearchItems("0580_s25_ms_42");
    expect(ms?.href).toBe("/boards/caie/igcse/mathematics-0580/past-papers/2025-mj-42?doc=ms");
  });
});
