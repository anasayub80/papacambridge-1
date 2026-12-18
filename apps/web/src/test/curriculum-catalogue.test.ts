import { describe, expect, it } from "vitest";
import { BOARD_SLUGS } from "@/data/boards";
import {
  BOARD_TERMS,
  SUBJECT_GROUPS,
  getAllSubjects,
  getQualifications,
  getSubject,
  getSubjects,
  slugify,
} from "@/data/curriculum";

/**
 * The real subject catalogue (owner brief, 18 Dec 2026): CAIE from pastpapers.papacambridge.com,
 * cross-checked with papafy.com; the other boards from papafy.com. Only board, level, name and code.
 */
const COUNTS: Record<string, number> = {
  "caie/igcse": 148,
  "caie/o-level": 57,
  "caie/as-a-level": 117,
  "caie/pre-u": 37,
  "edexcel/gcse": 38,
  "edexcel/international-gcse": 44,
  "edexcel/a-level": 37,
  "edexcel/international-a-level": 19,
  "aqa/gcse": 41,
  "aqa/as-a-level": 36,
  "ocr/gcse": 33,
  "ocr/as-a-level": 36,
  "ib/dp": 25,
  "ib/myp": 4,
  "wjec/gcse": 39,
  "wjec/as-a-level": 34,
  "ccea/gcse": 37,
  "ccea/as-a-level": 29,
  "sqa/national-5": 45,
  "sqa/higher": 48,
  "sqa/advanced-higher": 28,
};

/** Slugs other data refers to (papers, products, courses, flashcard decks, plan fixtures, orders, the sample family). */
const ESTABLISHED = [
  "caie/igcse/mathematics-0580",
  "caie/igcse/physics-0625",
  "caie/igcse/biology-0610",
  "caie/igcse/chemistry-0620",
  "caie/igcse/accounting-0452",
  "caie/igcse/additional-mathematics-0606",
  "caie/igcse/computer-science-0478",
  "caie/igcse/information-and-communication-technology-0417",
  "caie/o-level/mathematics-syllabus-d-4024",
  "caie/o-level/biology-5090",
  "caie/o-level/chemistry-5070",
  "caie/o-level/physics-5054",
  "caie/o-level/accounting-7707",
  "caie/as-a-level/mathematics-9709",
  "caie/as-a-level/physics-9702",
  "caie/as-a-level/biology-9700",
  "caie/as-a-level/chemistry-9701",
  "caie/as-a-level/accounting-9706",
  "edexcel/gcse/mathematics-1ma1",
  "edexcel/gcse/chemistry-1ch0",
  "edexcel/international-gcse/biology-4bi1",
  "edexcel/international-gcse/mathematics-a-4ma1",
  "edexcel/international-a-level/biology-ybi11",
  "aqa/gcse/biology-8461",
  "aqa/gcse/mathematics-8300",
  "aqa/gcse/physics-8463",
  "ocr/gcse/mathematics-j560",
  "ib/dp/biology",
  "sqa/higher/mathematics",
  "sqa/national-5/mathematics",
  // Kept where the real name would have changed the slug.
  "ib/dp/english-a-language-and-literature",
  "wjec/gcse/mathematics",
];

const find = (key: string) => {
  const [board, qualification, slug] = key.split("/") as [(typeof BOARD_SLUGS)[number], string, string];
  return getSubject(board, qualification, slug);
};

describe("real subject catalogue", () => {
  it("has every board's levels with the real subject counts", () => {
    const counts = Object.fromEntries(
      BOARD_SLUGS.flatMap((board) => getQualifications(board).map((q) => [`${board}/${q.slug}`, getSubjects(board, q.slug).length])),
    );
    expect(counts).toEqual(COUNTS);
    expect(getAllSubjects()).toHaveLength(932);
  });

  it("keeps every established slug that other data uses", () => {
    for (const key of ESTABLISHED) expect(find(key), key).toBeDefined();
    expect(find("ib/dp/english-a-language-and-literature")?.name).toBe("Language A: Language and Literature");
    expect(find("wjec/gcse/mathematics")?.name).toBe("Mathematics and Mathematics – Numeracy");
  });

  it("gives every subject a unique slug in its level and a known group", () => {
    const groups = new Set(SUBJECT_GROUPS.map((g) => g.id));
    for (const board of BOARD_SLUGS) {
      for (const q of getQualifications(board)) {
        const subjects = getSubjects(board, q.slug);
        expect(new Set(subjects.map((s) => s.slug)).size, `${board}/${q.slug}`).toBe(subjects.length);
        for (const s of subjects) expect(groups.has(s.group), s.slug).toBe(true);
      }
    }
  });

  it("has codes only for the boards that show them, and IB names only", () => {
    for (const s of getAllSubjects()) {
      if (BOARD_TERMS[s.boardSlug].codeTerm) expect(s.code, `${s.boardSlug}/${s.slug}`).toBeTruthy();
      else expect(s.code, `${s.boardSlug}/${s.slug}`).toBeUndefined();
    }
  });

  it("tells same-name subjects apart by code and keeps AS with A Level", () => {
    expect(getSubjects("caie", "igcse").filter((s) => s.name === "Accounting").map((s) => s.code)).toEqual(["0452", "0985"]);
    // The sample's 9–1 alias is a subject of its own now.
    expect(getSubject("caie", "igcse", "mathematics-0580")?.aliasCodes).toBeUndefined();
    expect(getSubject("caie", "igcse", "mathematics-uk-0980")?.code).toBe("0980");
    expect(getSubject("aqa", "as-a-level", "biology-7402")?.aliasCodes).toEqual(["7401"]);
    expect(getSubject("caie", "as-a-level", "divinity-9011")?.aliasCodes).toEqual(["8041"]);
  });

  it("applies the clean-up rules", () => {
    expect(getSubject("edexcel", "a-level", "psychology-9ps0")).toBeDefined();
    const names = getAllSubjects().map((s) => s.name);
    for (const name of names) {
      expect(name, name).not.toMatch(/\(9-1\)|\s-$|^AS |UK$| BES$|\s{2}/);
    }
    expect(getSubjects("aqa", "as-a-level").some((s) => s.name === "Mathematics")).toBe(true);
    expect(getSubjects("ocr", "gcse").some((s) => s.name === "Mathematics" && s.code === "J560")).toBe(true);
    // Tiers only where they were already set (or, for IB, from Papafy's SL and HL pages).
    expect(getSubject("caie", "igcse", "biology-0610")?.tiers).toBe("Core & Extended");
    expect(getSubject("caie", "igcse", "biology-uk-0970")?.tiers).toBeUndefined();
    expect(getSubject("ib", "dp", "world-religions")?.tiers).toBe("SL");
  });

  it("folds accents in slugs", () => {
    expect(slugify("Gàidhlig")).toBe("gaidhlig");
    expect(getSubject("sqa", "higher", "gaidhlig")?.name).toBe("Gàidhlig");
  });
});
