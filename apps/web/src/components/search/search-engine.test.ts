import { describe, expect, it } from "vitest";
import { runSyntheticSearch } from "./search-engine";

describe("runSyntheticSearch", () => {
  it("matches by syllabus code and equivalent 9-1 alias code", () => {
    const byPrimary = runSyntheticSearch({ query: "0610" });
    expect(byPrimary[0]?.syllabusCode).toBe("0610");

    const byAlias = runSyntheticSearch({ query: "0970" });
    expect(byAlias[0]?.id).toBe("subj-caie-biology-0610");
  });

  it("puts the subject first for a bare syllabus code", () => {
    for (const code of ["0610", "9709", "4BI1", "8461"]) {
      const [first] = runSyntheticSearch({ query: code });
      expect(first?.kind).toBe("subject");
      expect(first?.syllabusCode).toBe(code);
    }
  });

  it("matches paper identifiers across slash and underscore notations", () => {
    const slashHit = runSyntheticSearch({ query: "0580/42/M/J/26" });
    expect(slashHit[0]?.id).toBe("paper-0580-42-mj26");

    const underscoreHit = runSyntheticSearch({ query: "9709_w25_qp_12" });
    expect(underscoreHit[0]?.id).toBe("paper-9709-12-on25");
  });

  it("matches by exam board, qualification, subject, resource and course", () => {
    expect(runSyntheticSearch({ query: "Edexcel 4BI1" })[0]?.boardSlug).toBe("edexcel");
    expect(runSyntheticSearch({ query: "SQA Higher" })[0]?.boardSlug).toBe("sqa");
    expect(runSyntheticSearch({ query: "Crash Course" })[0]?.kind).toBe("course");
    expect(runSyntheticSearch({ query: "Timetables" })[0]?.kind).toBe("resource");
  });

  it("respects active-board-only and category kind filters", () => {
    const edexcelOnly = runSyntheticSearch({
      query: "Biology",
      activeBoard: "edexcel",
      filterBoardOnly: true,
    });
    expect(edexcelOnly.length).toBeGreaterThan(0);
    expect(edexcelOnly.every((item) => item.boardSlug === "edexcel")).toBe(true);

    const coursesOnly = runSyntheticSearch({
      query: "0580",
      kind: "course",
    });
    expect(coursesOnly.length).toBeGreaterThan(0);
    expect(coursesOnly.every((item) => item.kind === "course")).toBe(true);
  });

  it("returns empty array cleanly for unmatched queries", () => {
    expect(runSyntheticSearch({ query: "zzzz-unmatched-subject-9999" })).toEqual([]);
  });
});
