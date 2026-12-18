import { describe, expect, it } from "vitest";
import { BOARD_SLUGS } from "@/data/boards";
import { runSyntheticSearch } from "./search-engine";

describe("runSyntheticSearch", () => {
  it("matches by syllabus code and an alias code", () => {
    const byPrimary = runSyntheticSearch({ query: "0610", board: "caie" });
    expect(byPrimary[0]?.syllabusCode).toBe("0610");

    // Real catalogue (18 Dec 2026): an AS code is its merged A Level subject's alias.
    const byAlias = runSyntheticSearch({ query: "7401", board: "aqa" });
    expect(byAlias[0]?.id).toBe("subj-aqa-biology-7402");
  });

  it("puts the subject first for a bare syllabus code on its own board", () => {
    for (const [board, code] of [["caie", "0610"], ["caie", "9709"], ["edexcel", "4BI1"], ["aqa", "8461"]] as const) {
      const [first] = runSyntheticSearch({ query: code, board });
      expect(first?.kind).toBe("subject");
      expect(first?.syllabusCode).toBe(code);
    }
  });

  it("matches paper identifiers across slash and underscore notations", () => {
    const slashHit = runSyntheticSearch({ query: "0580/42/M/J/26", board: "caie" });
    expect(slashHit[0]?.id).toBe("paper-0580-42-mj26");

    const underscoreHit = runSyntheticSearch({ query: "9709_w25_qp_12", board: "caie" });
    expect(underscoreHit[0]?.id).toBe("paper-9709-12-on25");
  });

  it("matches by qualification, subject, resource and course within the board", () => {
    expect(runSyntheticSearch({ query: "4BI1", board: "edexcel" })[0]?.boardSlug).toBe("edexcel");
    expect(runSyntheticSearch({ query: "Higher", board: "sqa" })[0]?.boardSlug).toBe("sqa");
    // A course category's name finds its courses (owner brief, 17 Dec 2026).
    expect(runSyntheticSearch({ query: "Yearly Solved Past Papers Video Courses", board: "caie" })[0]?.kind).toBe("course");
    expect(runSyntheticSearch({ query: "Timetables", board: "caie" })[0]?.kind).toBe("resource");
  });

  // Owner brief, 14 Dec 2026: search runs on the chosen board only, at the source, never by
  // filtering mixed-board results afterwards.
  it("never returns another board's results, for any board or query", () => {
    for (const board of BOARD_SLUGS) {
      for (const query of ["Biology", "Mathematics", "0610", "4BI1", "8461", "Video Courses", "Timetables", "Notes"]) {
        const results = runSyntheticSearch({ query, board, limit: 50 });
        expect(results.every((item) => item.boardSlug === board), `${board}: ${query}`).toBe(true);
      }
    }
    // Another board's syllabus code or paper identifier finds nothing on this board.
    expect(runSyntheticSearch({ query: "0580/42/M/J/26", board: "edexcel" }).some((item) => item.id === "paper-0580-42-mj26")).toBe(false);
    expect(runSyntheticSearch({ query: "0610", board: "aqa" }).some((item) => item.syllabusCode === "0610")).toBe(false);
  });

  it("filters by kind and never repeats a result", () => {
    const coursesOnly = runSyntheticSearch({ query: "0580", board: "caie", kind: "course" });
    expect(coursesOnly.length).toBeGreaterThan(0);
    expect(coursesOnly.every((item) => item.kind === "course")).toBe(true);

    const all = runSyntheticSearch({ query: "mathematics", board: "caie", limit: 100 });
    expect(new Set(all.map((item) => item.id)).size).toBe(all.length);
  });

  it("returns empty array cleanly for unmatched queries", () => {
    expect(runSyntheticSearch({ query: "zzzz-unmatched-subject-9999", board: "caie" })).toEqual([]);
  });
});
