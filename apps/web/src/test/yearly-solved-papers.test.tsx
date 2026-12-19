import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SolvedPaperWorkspace } from "@/components/papers/solved/solved-workspace";
import { isWorkspacePath } from "@/components/site-chrome";
import { parseLatex } from "@/lib/yearly-solved-papers/latex";
import { parseSolvedInlines, parseSolvedMarkdown } from "@/lib/yearly-solved-papers/markdown";
import { parseQuestionLabel } from "@/lib/yearly-solved-papers/model";
import {
  getSolvedPaper,
  getSolvedPapersForProduct,
  getSolvedPapersForSubject,
  getSolvedPaperVisualFile,
  listSolvedPapers,
  listSolvedPapersBySubject,
  resetSolvedPapersCache,
} from "@/lib/yearly-solved-papers/store";
import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

afterEach(() => {
  delete process.env.PC_SUBJECTS_DIR;
  resetSolvedPapersCache();
});

describe("Yearly Solved Past Papers — subjects/ loader", () => {
  it("loads all 13 supplied JSON files across Accounting 9706, Economics 9708 and Physics 9702 without dropping questions", () => {
    const all = listSolvedPapers();
    expect(all).toHaveLength(13);

    const bySubject = listSolvedPapersBySubject("caie");
    expect(bySubject.map((g) => `${g.subjectSlug}:${g.papers.length}`)).toEqual([
      "accounting-9706:4",
      "economics-9708:4",
      "physics-9702:5",
    ]);

    const totalParts = all.reduce((sum, p) => sum + p.partCount, 0);
    expect(totalParts).toBe(305);

    for (const summary of all) {
      const doc = getSolvedPaper(summary.boardSlug, summary.qualificationSlug, summary.subjectSlug, summary.paperSlug);
      expect(doc, summary.id).not.toBeNull();
      expect(doc!.parts).toHaveLength(summary.partCount);
      // Every question preserves non-empty prompt and answer, and every referenced visual resolves to a real file.
      for (const part of doc!.parts) {
        expect(part.task_summary.trim().length, `${summary.id} ${part.id} prompt`).toBeGreaterThan(0);
        expect(part.answer_markdown.trim().length, `${summary.id} ${part.id} answer`).toBeGreaterThan(0);
        for (const vid of part.visual_ids) {
          const visual = doc!.visuals[vid];
          expect(visual, `${summary.id} ${part.id} visual ${vid}`).toBeDefined();
          expect(visual!.assetUrl).toContain(`/yearly-solved-papers/assets/`);
          const file = getSolvedPaperVisualFile(summary.boardSlug, summary.qualificationSlug, summary.subjectSlug, summary.paperSlug, vid);
          expect(file, `${summary.id} visual file ${vid}`).not.toBeNull();
          expect(existsSync(file!.path)).toBe(true);
          expect(["image/svg+xml", "image/png"]).toContain(file!.contentType);
        }
      }
    }
  });

  it("maps product slugs and subject lookups consistently", () => {
    const physicsProductPapers = getSolvedPapersForProduct("caie-as-a-level-physics-9702-yearly-solved-papers");
    expect(physicsProductPapers.map((p) => p.paperSlug)).toEqual([
      "2026-mj-12",
      "2026-mj-22",
      "2026-mj-32",
      "2026-mj-42",
      "2026-mj-52",
    ]);

    const accountingPapers = getSolvedPapersForSubject("caie", "as-a-level", "accounting-9706");
    expect(accountingPapers.map((p) => p.component)).toEqual(["12", "22", "32", "42"]);
  });

  it("preserves Economics 9708 Paper 22 source gap and blocked question status verbatim", () => {
    const econ22 = getSolvedPaper("caie", "as-a-level", "economics-9708", "2026-mj-22");
    expect(econ22).not.toBeNull();
    expect(econ22!.status).toBe("review_needed");
    expect(econ22!.gaps).toHaveLength(1);
    expect(econ22!.gaps[0]!.description).toContain("Table 1.1");
    const q01a = econ22!.parts.find((p) => p.id === "q01a");
    expect(q01a?.status).toBe("blocked");
    expect(q01a?.marking_note).toContain("Table 1.1");
  });

  it("automatically integrates additional compatible JSON files dropped into subjects/ without frontend code changes", () => {
    const dir = mkdtempSync(join(tmpdir(), "pc-solved-test-"));
    try {
      const jsonDir = join(dir, "Biology", "2026", "May June", "JSON");
      mkdirSync(jsonDir, { recursive: true });
      writeFileSync(
        join(jsonDir, "Biology 9700 May June 2026 Paper 22.json"),
        JSON.stringify({
          schema_version: "1.0",
          status: "ready",
          paper: {
            board: "Cambridge International Education",
            qualification: "Cambridge International AS & A Level",
            subject: "Biology",
            syllabus_code: "9700",
            year: 2026,
            session: "May/June",
            component: "22",
            variant_or_tier: "2",
            total_marks: 60,
          },
          questions: [
            {
              id: "q01a",
              label: "1(a)",
              marks: 2,
              command: "State",
              status: "verified",
              task_summary: "State two structural features of cellulose.",
              answer_markdown: "Cellulose consists of **β-glucose** monomers joined by 1,4-glycosidic bonds.",
              visual_ids: [],
            },
          ],
          visuals: [],
          gaps: [],
        }),
      );
      // Malformed JSON and non-JSON files must be ignored without breaking discovery.
      writeFileSync(join(jsonDir, "broken.json"), "{ invalid json");
      writeFileSync(join(jsonDir, "ignore.pdf"), "%PDF-1.4");

      process.env.PC_SUBJECTS_DIR = dir;
      resetSolvedPapersCache();

      const papers = listSolvedPapers();
      expect(papers).toHaveLength(1);
      expect(papers[0]!.subjectSlug).toBe("biology-9700");
      expect(papers[0]!.paperSlug).toBe("2026-mj-22");
      const loaded = getSolvedPaper("caie", "as-a-level", "biology-9700", "2026-mj-22");
      expect(loaded?.parts[0]?.answer_markdown).toContain("β-glucose");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("Yearly Solved Past Papers — LaTeX & Markdown parser", () => {
  it("parses question labels cleanly", () => {
    expect(parseQuestionLabel("1", 1)).toEqual({ questionNumber: 1, partLabel: "" });
    expect(parseQuestionLabel("1(a)", 1)).toEqual({ questionNumber: 1, partLabel: "(a)" });
    expect(parseQuestionLabel("2(b)(ii)", 2)).toEqual({ questionNumber: 2, partLabel: "(b)(ii)" });
  });

  it("parses LaTeX fractions, roots, Greek letters, units and superscripts into MathNodes", () => {
    const nodes = parseLatex(String.raw`\alpha = \frac{0.097 \times 9.81}{4\pi^{2}} = 2.4 \times 10^{-2}\,\mathrm{m\,s^{-2}}`);
    expect(nodes.some((n) => typeof n === "object" && "frac" in n)).toBe(true);
    expect(nodes.some((n) => typeof n === "string" && n.includes("α"))).toBe(true);
    expect(nodes.some((n) => typeof n === "object" && "sup" in n)).toBe(true);

    const root = parseLatex(String.raw`\sqrt{75}`);
    expect(root).toEqual([{ sqrt: ["75"] }]);
  });

  it("never misparses accounting currency headers or escaped dollar figures as math", () => {
    const tableMd = [
      "| Item | Detail ($) | Total ($) |",
      "|:--|--:|--:|",
      "| Revenue | | 66,210 |",
      "| **Discount** | \\$305 | **\\$51,410** |",
    ].join("\n");
    const blocks = parseSolvedMarkdown(tableMd);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]!.kind).toBe("table");
    if (blocks[0]!.kind === "table") {
      expect(blocks[0]!.align).toEqual(["left", "right", "right"]);
      expect(blocks[0]!.head[1]).toEqual(["Detail ($)"]);
      expect(blocks[0]!.head[2]).toEqual(["Total ($)"]);
      expect(blocks[0]!.rows[1]![1]).toEqual(["$305"]);
      expect(blocks[0]!.rows[1]![2]).toEqual([{ kind: "b", children: ["$51,410"] }]);
    }

    const noteInlines = parseSolvedInlines("Use the full $147,200 as the denominator.");
    expect(noteInlines).toEqual(["Use the full $147,200 as the denominator."]);
  });

  it("parses display math, inline math inside bold, bullet lists and Physics tables", () => {
    const md = [
      "Acceleration = gradient from $t = 35\\,\\mathrm{s}$ to $t = 40\\,\\mathrm{s}$.",
      "",
      "$$a = \\dfrac{\\Delta v}{\\Delta t} = -2.4\\,\\mathrm{m\\,s^{-2}}$$",
      "",
      "- **maximum at $t = 40\\,\\mathrm{s}$**",
    ].join("\n");
    const blocks = parseSolvedMarkdown(md);
    expect(blocks.map((b) => b.kind)).toEqual(["p", "math", "ul"]);
  });
});

describe("Yearly Solved Past Papers — workspace UI", () => {
  it("treats the solved-paper viewer route as a full-window workspace and the listing route as a normal page", () => {
    expect(isWorkspacePath("/boards/caie/as-a-level/physics-9702/yearly-solved-papers/2026-mj-22")).toBe(true);
    expect(isWorkspacePath("/boards/caie/as-a-level/physics-9702/yearly-solved-papers")).toBe(false);
  });

  it("renders questions with provided solutions underneath, diagrams, marking notes, and zero answer-writing inputs", () => {
    const paper = getSolvedPaper("caie", "as-a-level", "physics-9702", "2026-mj-22")!;
    expect(paper).not.toBeNull();

    render(
      <SolvedPaperWorkspace
        paper={paper}
        ctx={{
          subjectLabel: "Physics 9702",
          backHref: "/boards/caie/as-a-level/physics-9702/yearly-solved-papers",
          backLabel: "Physics solved papers",
          listHref: "/boards/caie/as-a-level/physics-9702/yearly-solved-papers",
          productHref: "/products/caie-as-a-level-physics-9702-yearly-solved-papers",
          readerHref: "/boards/caie/as-a-level/physics-9702/past-papers/2026-mj-22",
          prevPaper: null,
          nextPaper: null,
        }}
        partParam={null}
      />,
    );

    // Paper header & metadata
    expect(screen.getByRole("heading", { level: 1, name: /Physics 9702\/22,\s*Solved paper/i })).toBeInTheDocument();

    // First question prompt + provided solution + table + marking note
    const q1a = document.getElementById("sp-part-q01a")!;
    expect(q1a).not.toBeNull();
    expect(within(q1a).getByText(/Tick Table 1\.1 to classify amplitude/i)).toBeInTheDocument();
    expect(within(q1a).getByText(/Solution/i)).toBeInTheDocument();
    expect(within(q1a).getByRole("table")).toBeInTheDocument();
    expect(within(q1a).getByText(/Marking note/i)).toBeInTheDocument();

    // Diagram in q01b-v
    const q1bv = document.getElementById("sp-part-q01b-v")!;
    expect(q1bv).not.toBeNull();
    const img = within(q1bv).getByRole("img");
    expect(img).toHaveAttribute("src", "/yearly-solved-papers/assets/caie/as-a-level/physics-9702/2026-mj-22/fig-1-2-displacement");

    // Must NOT render any answer-writing inputs or Solve Online marking actions
    expect(screen.queryAllByRole("textbox")).toHaveLength(0);
    expect(screen.queryByRole("button", { name: /Check answer/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /Show the mark scheme/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /AI Mark Answer/i })).toBeNull();
  });

  it("renders source content notice for Economics 9708 Paper 22", () => {
    const paper = getSolvedPaper("caie", "as-a-level", "economics-9708", "2026-mj-22")!;
    render(
      <SolvedPaperWorkspace
        paper={paper}
        ctx={{
          subjectLabel: "Economics 9708",
          backHref: "/boards/caie/as-a-level/economics-9708/yearly-solved-papers",
          backLabel: "Economics solved papers",
          listHref: "/boards/caie/as-a-level/economics-9708/yearly-solved-papers",
          productHref: "/products/caie-as-a-level-economics-9708-yearly-solved-papers",
          readerHref: null,
          prevPaper: null,
          nextPaper: null,
        }}
        partParam={null}
      />,
    );

    expect(screen.getByText(/Source content note/i)).toBeInTheDocument();
    expect(screen.getByText(/omits substantial portions of the nickel case study/i)).toBeInTheDocument();
  });
});
