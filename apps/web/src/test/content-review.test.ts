/*
 * Real-content integration: the Office Math converter, the solved-answers parser and the local
 * review-mode gate. Every input here is synthetic: no imported content is read.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { DocxParagraph, DocxRun } from "../../scripts/content/lib/docx.mjs";
import { convertMath, speakMath } from "../../scripts/content/lib/omml.mjs";
import { parseSolved } from "../../scripts/content/lib/structure.mjs";
import { parseXml, type XmlElement } from "../../scripts/content/lib/xml.mjs";
import { CONTENT_BUNDLE_SCHEMA } from "@/lib/content/model";
import { contentReviewEnabled } from "@/lib/content/review";
import { packFactsFor } from "@/lib/content/packs";
import { contentBundle, packForProduct, reviewFile, subjectContent } from "@/lib/content/store";

const M = 'xmlns:m="m" xmlns:w="w"';
const math = (body: string) => parseXml(`<m:oMath ${M}>${body}</m:oMath>`).children[0] as XmlElement;
const r = (text: string, upright = false) => `<m:r>${upright ? '<m:rPr><m:sty m:val="p"/></m:rPr>' : ""}<m:t>${text}</m:t></m:r>`;

describe("content importer: Office Math", () => {
  it("italicises letters, keeps upright runs and uses a true minus sign", () => {
    const { nodes, warnings } = convertMath(math(r("2x-3") + r("cm", true)));
    expect(nodes).toEqual(["2", { v: "x" }, "−3cm"]);
    expect(warnings).toEqual([]);
  });

  it("converts fractions, powers, roots with an index, vector arrows and recurring dots", () => {
    const { nodes, warnings } = convertMath(
      math(
        `<m:f><m:num>${r("1")}</m:num><m:den>${r("x")}</m:den></m:f>` +
          `<m:sSup><m:e>${r("y")}</m:e><m:sup>${r("2")}</m:sup></m:sSup>` +
          `<m:rad><m:deg>${r("3")}</m:deg><m:e>${r("8")}</m:e></m:rad>` +
          `<m:acc><m:accPr><m:chr m:val="&#8407;"/></m:accPr><m:e>${r("AB")}</m:e></m:acc>` +
          `<m:acc><m:accPr><m:chr m:val="&#775;"/></m:accPr><m:e>${r("3")}</m:e></m:acc>`,
      ),
    );
    expect(warnings).toEqual([]);
    expect(nodes).toEqual([
      { frac: [["1"], [{ v: "x" }]] },
      { v: "y" },
      { sup: ["2"] },
      { sqrt: ["8"], index: ["3"] },
      { over: [{ v: "AB" }], accent: "vector" },
      { over: ["3"], accent: "dot" },
    ]);
    expect(speakMath(nodes)).toBe("1 over x y squared root 3 of 8 vector AB 3 recurring");
  });

  it("splits an equation at a typed line break, including one inside a text run", () => {
    const split = convertMath(math(r("5x=10") + "<m:r><w:br/></m:r>" + r("x=2")));
    expect(split.lines).toEqual([["5", { v: "x" }, "=10"], [{ v: "x" }, "=2"]]);
    expect(split.nodes).toEqual(["5", { v: "x" }, "=10 ", { v: "x" }, "=2"]);
    const mixed = convertMath(math("<m:r><m:t>a=1</m:t><w:br/><m:t>b=2</m:t></m:r>"));
    expect(mixed.lines).toEqual([[{ v: "a" }, "=1"], [{ v: "b" }, "=2"]]);
    // A break inside a fraction cannot split the equation: it becomes a space.
    const nested = convertMath(math(`<m:f><m:num>${r("1")}<m:r><w:br/></m:r>${r("2")}</m:num><m:den>${r("3")}</m:den></m:f>`));
    expect(nested.lines).toEqual([[{ frac: [["1 2"], ["3"]] }]]);
  });

  it("says brackets aloud, so a product of brackets is not read as one expression", () => {
    expect(speakMath(["(3", { v: "x" }, "+1)(", { v: "x" }, "−2)"])).toBe("open bracket 3 x plus 1 close bracket open bracket x minus 2 close bracket");
  });

  it("keeps an unknown construct as its text and reports it", () => {
    const { nodes, warnings } = convertMath(math(`<m:groupChr><m:e>${r("x")}</m:e></m:groupChr>`));
    expect(JSON.stringify(nodes)).toContain("x");
    expect(warnings.length).toBe(1);
  });
});

/* Paragraphs as docx.mjs returns them. */
const text = (t: string, b = false): DocxRun => ({ t: "text", text: t, b, i: false });
const para = (runs: DocxRun[], list = false): DocxParagraph => ({ style: null, list: list ? { numId: "1", level: 0 } : null, runs });
const heading = (t: string) => para([text(t, true)]);

describe("content importer: solved answers", () => {
  it("reads each part's marks, source, answer, mark groups and common mistakes", () => {
    const { parts, warnings } = parseSolved([
      heading("Synthetic answers"),
      heading("Q3(b)(ii)"),
      para([text("3 marks")]),
      heading("Synthetic source line"),
      heading("Answer"),
      para([text("The answer is 7.")]),
      heading("Guidelines to Score Maximum Marks"),
      para([text("Method (up to 2 marks)")]),
      para([text("Shows the working.")], true),
      para([text("Accuracy (1 mark)")]),
      para([text("States 7.")], true),
      heading("Common Mistakes"),
      para([text("Adds instead of multiplying.")], true),
    ]);
    expect(warnings).toEqual([]);
    expect(parts).toHaveLength(1);
    const [part] = parts;
    expect(part).toMatchObject({ label: "3(b)(ii)", marks: 3, source: "Synthetic source line" });
    expect(part!.answer).toEqual([{ t: "p", c: ["The answer is 7."] }]);
    expect(part!.guidelines.map((g) => [g.title, g.marks, g.points])).toEqual([
      [["Method"], 2, [["Shows the working."]]],
      [["Accuracy"], 1, [["States 7."]]],
    ]);
    expect(part!.mistakes).toEqual([["Adds instead of multiplying."]]);
  });

  it("reports marks that disagree with the mark groups, and a part with no answer", () => {
    const { warnings } = parseSolved([
      heading("Q1"),
      para([text("4 marks")]),
      heading("Guidelines to Score Maximum Marks"),
      para([text("Method (2 marks)")]),
      para([text("Works it out.")], true),
    ]);
    expect(warnings).toEqual(["1: 4 marks but guidelines add up to 2.", "1: no answer."]);
  });
});

describe("content review mode", () => {
  let dir = "";
  const folder = "caie-igcse-synthetic-0000";
  const bundle = {
    schema: CONTENT_BUNDLE_SCHEMA,
    subjectKey: "caie/igcse/synthetic-0000",
    notes: [],
    solved: [],
    packs: [
      {
        id: "synthetic-pack",
        kind: "predicted",
        productSlug: "caie-igcse-synthetic-0000-predicted-papers",
        title: "Synthetic",
        papers: [
          {
            id: "synthetic-paper-1",
            title: "Synthetic Paper 1",
            label: "Paper 1",
            paper: "1",
            pages: 12,
            calculatorLine: null,
            componentByMarks: "",
            sections: [
              {
                title: "Main paper",
                questions: [
                  { id: "q1", number: 1, marks: 3, markSchemeMarks: 3, topic: null, notes: [], question: [{ src: "a.jpg", width: 1, height: 1 }], markScheme: [{ src: "b.jpg", width: 1, height: 1 }] },
                  { id: "q2", number: 2, marks: 4, markSchemeMarks: 4, topic: null, notes: [], question: [{ src: "c.jpg", width: 1, height: 1 }], markScheme: [] },
                ],
              },
            ],
            editorial: { status: "imported", source: { file: "synthetic.pdf", sha256: "0" }, owner: "Synthetic", thirdParty: "suspected", review: "needs-educational-review", issues: [] },
          },
        ],
      },
    ],
  };

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), "pc-content-"));
    mkdirSync(join(dir, "build", folder, "papers"), { recursive: true });
    writeFileSync(join(dir, "build", folder, "bundle.json"), JSON.stringify(bundle));
    writeFileSync(join(dir, "build", folder, "papers", "q1.jpg"), "synthetic");
    writeFileSync(join(dir, "build", folder, "notes.txt"), "synthetic");
    writeFileSync(join(dir, "secret.jpg"), "outside the build folder");
  });
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  afterEach(() => vi.unstubAllEnvs());

  const review = (on: boolean, nodeEnv = "development") => {
    vi.stubEnv("NODE_ENV", nodeEnv);
    vi.stubEnv("PC_CONTENT_REVIEW", on ? "1" : "");
    vi.stubEnv("PC_CONTENT_DIR", dir);
  };

  it("is off unless PC_CONTENT_REVIEW=1, and always off in a production build", () => {
    review(false);
    expect(contentReviewEnabled()).toBe(false);
    review(true);
    expect(contentReviewEnabled()).toBe(true);
    review(true, "production");
    expect(contentReviewEnabled()).toBe(false);
  });

  it("returns no content and no files while it is off", () => {
    review(false);
    expect(contentBundle("caie", "igcse", "synthetic-0000")).toBeNull();
    expect(subjectContent("caie", "igcse", "synthetic-0000")).toBeNull();
    expect(packForProduct("caie-igcse-synthetic-0000-predicted-papers")).toBeNull();
    expect(packFactsFor("caie-igcse-synthetic-0000-predicted-papers")).toBeNull();
    expect(reviewFile([folder, "papers", "q1.jpg"])).toBeNull();
    review(true, "production");
    expect(contentBundle("caie", "igcse", "synthetic-0000")).toBeNull();
    expect(reviewFile([folder, "papers", "q1.jpg"])).toBeNull();
  });

  it("reads the bundle and finds the pack sold as a product when it is on", () => {
    review(true);
    expect(contentBundle("caie", "igcse", "synthetic-0000")?.subjectKey).toBe("caie/igcse/synthetic-0000");
    expect(packForProduct("caie-igcse-synthetic-0000-predicted-papers")?.pack.id).toBe("synthetic-pack");
    expect(packForProduct("caie-igcse-synthetic-0000-notes-and-books")).toBeNull();
    // Product facts are counts and labels only, never the papers' images.
    const facts = packFactsFor("caie-igcse-synthetic-0000-predicted-papers");
    expect(facts).toMatchObject({ reviewed: false, rightsToConfirm: true, reviewHref: "/review/caie/igcse/synthetic-0000" });
    expect(facts?.papers).toEqual([
      { id: "synthetic-paper-1", label: "Paper 1", paper: "1", pages: 12, sections: [{ title: "Main paper", questions: 2, marks: 7 }], markSchemes: false },
    ]);
    expect(JSON.stringify(facts)).not.toContain(".jpg");
    expect(contentBundle("caie", "igcse", "missing-0000")).toBeNull();
  });

  it("serves only images inside the build folder", () => {
    review(true);
    expect(reviewFile([folder, "papers", "q1.jpg"])).toMatchObject({ type: "image/jpeg" });
    expect(reviewFile([folder, "notes.txt"])).toBeNull();
    expect(reviewFile([folder, "bundle.json"])).toBeNull();
    expect(reviewFile(["..", "secret.jpg"])).toBeNull();
    expect(reviewFile([folder, "..", "..", "secret.jpg"])).toBeNull();
    expect(reviewFile([folder, "papers", "%2e%2e", "q1.jpg"])).toBeNull();
    expect(reviewFile([`${folder}/papers/q1.jpg`])).toBeNull();
    expect(reviewFile([])).toBeNull();
  });

  it("ignores a bundle written by another schema version", () => {
    review(true);
    writeFileSync(join(dir, "build", folder, "bundle.json"), JSON.stringify({ ...bundle, schema: CONTENT_BUNDLE_SCHEMA + 1 }));
    expect(contentBundle("caie", "igcse", "synthetic-0000")).toBeNull();
    writeFileSync(join(dir, "build", folder, "bundle.json"), JSON.stringify(bundle));
  });
});
