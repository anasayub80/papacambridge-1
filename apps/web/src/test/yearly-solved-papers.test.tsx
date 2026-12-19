import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PaperAnswerWorkspace } from "@/components/papers/answer/answer-workspace";
import { SolvedPaperWorkspace } from "@/components/papers/solved/solved-workspace";
import { isWorkspacePath } from "@/components/site-chrome";
import { parseLatex } from "@/lib/yearly-solved-papers/latex";
import { parseSolvedInlines, parseSolvedMarkdown } from "@/lib/yearly-solved-papers/markdown";
import { formatVariantLabel, parseQuestionLabel } from "@/lib/yearly-solved-papers/model";
import {
  getSolvedPaper,
  getSolvedPapersForProduct,
  getSolvedPapersForSubject,
  getSolvedPaperVisualFile,
  listSolvedPapers,
  listSolvedPapersBySubject,
  resetSolvedPapersCache,
} from "@/lib/yearly-solved-papers/store";
import { extractCorrectChoice, isMcqPart, solvedPaperToInteractive } from "@/lib/yearly-solved-papers/to-interactive";
import { paperAttemptsStore } from "@/lib/papers/store";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/boards/caie/as-a-level/physics-9702/past-papers/2026-mj-22/answer",
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  delete process.env.PC_SUBJECTS_DIR;
  resetSolvedPapersCache();
  paperAttemptsStore.write([]);
});

describe("Yearly Solved Past Papers — subjects/ loader", () => {
  it("loads all 33 supplied JSON files across all 7 subjects without dropping questions", () => {
    const all = listSolvedPapers();
    expect(all).toHaveLength(33);

    const bySubject = listSolvedPapersBySubject("caie");
    expect(bySubject.map((g) => `${g.subjectSlug}:${g.papers.length}`)).toEqual([
      "accounting-9706:4",
      "biology-9700:5",
      "business-9609:4",
      "chemistry-9701:5",
      "economics-9708:4",
      "mathematics-9709:6",
      "physics-9702:5",
    ]);

    const totalParts = all.reduce((sum, p) => sum + p.partCount, 0);
    expect(totalParts).toBe(742);

    let croppedParts = 0;
    for (const summary of all) {
      const doc = getSolvedPaper(summary.boardSlug, summary.qualificationSlug, summary.subjectSlug, summary.paperSlug);
      expect(doc, summary.id).not.toBeNull();
      expect(doc!.parts).toHaveLength(summary.partCount);
      // Every question has either an Option A PDF question crop or a non-empty task_summary, plus a non-empty answer.
      for (const part of doc!.parts) {
        const hasQuestion = Boolean(part.questionCrops?.length) || part.task_summary.trim().length > 0;
        expect(hasQuestion, `${summary.id} ${part.id} question`).toBe(true);
        expect(part.answer_markdown.trim().length, `${summary.id} ${part.id} answer`).toBeGreaterThan(0);
        if (part.questionCrops?.length) croppedParts++;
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
    expect(croppedParts).toBeGreaterThan(700);
  });

  it("attaches Option A PDF question crops, shared intros and reference pages for Physics 9702/42", () => {
    const p42 = getSolvedPaper("caie", "as-a-level", "physics-9702", "2026-mj-42")!;
    expect(p42).not.toBeNull();
    expect(p42.referencePages).toHaveLength(2);
    const q1bi = p42.parts.find((p) => p.id === "q01b-i")!;
    expect(q1bi.introCrops?.length).toBeGreaterThan(0);
    expect(q1bi.questionCrops?.length).toBeGreaterThan(0);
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
  it("parses question labels and variant labels cleanly without duplicating Variant", () => {
    expect(parseQuestionLabel("1", 1)).toEqual({ questionNumber: 1, partLabel: "" });
    expect(parseQuestionLabel("1(a)", 1)).toEqual({ questionNumber: 1, partLabel: "(a)" });
    expect(parseQuestionLabel("2(b)(ii)", 2)).toEqual({ questionNumber: 2, partLabel: "(b)(ii)" });
    expect(formatVariantLabel("2")).toBe("Variant 2");
    expect(formatVariantLabel("Variant 2")).toBe("Variant 2");
    expect(formatVariantLabel("Extended")).toBe("Extended");
    expect(formatVariantLabel(null)).toBeNull();
  });

  it("parses LaTeX aligned equations, pmatrix column vectors, hats, and Chemistry/Maths symbols", () => {
    const aligned = parseLatex(String.raw`\begin{aligned} 3u^2 - 8u - 16 &= 0 \\ (3u+4)(u-4) &= 0 \end{aligned}`);
    expect(aligned).toHaveLength(1);
    expect(typeof aligned[0] === "object" && "stack" in aligned[0]!).toBe(true);
    if (typeof aligned[0] === "object" && "stack" in aligned[0]!) {
      expect(aligned[0]!.stack).toHaveLength(2);
    }

    const pmat = parseLatex(String.raw`\begin{pmatrix} 1 \\ 10 \end{pmatrix}`);
    expect(pmat[0]).toBe("(");
    expect(pmat[2]).toBe(")");
    expect(typeof pmat[1] === "object" && "stack" in pmat[1]!).toBe(true);

    const hat = parseLatex(String.raw`\hat{p}`);
    expect(hat).toEqual([{ over: [{ v: "p" }], accent: "hat" }]);

    const syms = parseLatex(String.raw`a \leqslant b \geqslant c \rightleftharpoons d \longrightarrow e^{\ominus}`);
    const flat = JSON.stringify(syms);
    expect(flat).toContain("≤");
    expect(flat).toContain("≥");
    expect(flat).toContain("⇌");
    expect(flat).toContain("⟶");
    expect(flat).toContain("⊖");
  });

  it("parses all 33 supplied papers without leaking raw LaTeX environment or symbol names", () => {
    const forbidden = /\b(?:beginaligned|endaligned|beginpmatrix|endpmatrix|rightleftharpoons|geqslant|leqslant|longrightarrow)\b/;
    for (const summary of listSolvedPapers()) {
      const doc = getSolvedPaper(summary.boardSlug, summary.qualificationSlug, summary.subjectSlug, summary.paperSlug)!;
      for (const part of doc.parts) {
        const blocks = parseSolvedMarkdown(part.answer_markdown);
        expect(JSON.stringify(blocks), `${summary.id} ${part.id}`).not.toMatch(forbidden);
      }
    }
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
          solveOnlineHref: "/boards/caie/as-a-level/physics-9702/past-papers/2026-mj-22/answer",
          prevPaper: null,
          nextPaper: null,
        }}
        partParam={null}
      />,
    );

    // Paper header & metadata
    expect(screen.getByRole("heading", { level: 1, name: /Physics 9702\/22,\s*Solved paper/i })).toBeInTheDocument();

    // First question prompt (cropped PDF image with accessible alt) + provided solution + table + marking note
    const q1a = document.getElementById("sp-part-q01a")!;
    expect(q1a).not.toBeNull();
    expect(within(q1a).getByRole("img", { name: /Tick Table 1\.1 to classify amplitude/i })).toBeInTheDocument();
    expect(within(q1a).getByText(/Solution/i)).toBeInTheDocument();
    expect(within(q1a).getByRole("table")).toBeInTheDocument();
    expect(within(q1a).getByText(/Marking note/i)).toBeInTheDocument();

    // Diagram in q01b-v (both cropped question image and solution SVG diagram)
    const q1bv = document.getElementById("sp-part-q01b-v")!;
    expect(q1bv).not.toBeNull();
    const imgs = within(q1bv).getAllByRole("img");
    expect(
      imgs.some(
        (img) =>
          img.getAttribute("src") === "/yearly-solved-papers/assets/caie/as-a-level/physics-9702/2026-mj-22/fig-1-2-displacement",
      ),
    ).toBe(true);

    // Must NOT render any answer-writing inputs or Solve Online marking actions
    expect(screen.queryAllByRole("textbox")).toHaveLength(0);
    expect(screen.queryByRole("button", { name: /Check answer/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /Show the mark scheme/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /AI Mark Answer/i })).toBeNull();
    expect(screen.getByRole("link", { name: /Solve online/i })).toHaveAttribute(
      "href",
      "/boards/caie/as-a-level/physics-9702/past-papers/2026-mj-22/answer",
    );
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
          solveOnlineHref: "/boards/caie/as-a-level/economics-9708/past-papers/2026-mj-22/answer",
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

describe("Yearly Solved Past Papers — Complete Solve Online mode", () => {
  it("converts all 33 supplied papers into valid Solve Online interactive papers with extracted MCQ keys", () => {
    const all = listSolvedPapers();
    expect(all).toHaveLength(33);

    let mcqCount = 0;
    let writtenCount = 0;
    for (const summary of all) {
      const doc = getSolvedPaper(summary.boardSlug, summary.qualificationSlug, summary.subjectSlug, summary.paperSlug)!;
      const bundle = solvedPaperToInteractive(doc);
      expect(bundle.paper.id).toBe(summary.id);
      expect(bundle.paper.totalMarks).toBe(summary.totalMarks);
      expect(Object.keys(bundle.solutions)).toHaveLength(summary.partCount);
      expect(bundle.scheme.parts).toHaveLength(summary.partCount);
      for (const part of doc.parts) {
        if (isMcqPart(part)) {
          mcqCount++;
          const letter = extractCorrectChoice(part);
          expect(["A", "B", "C", "D"], `${summary.id} ${part.id}`).toContain(letter);
        } else {
          writtenCount++;
        }
      }
    }
    expect(mcqCount).toBe(210);
    expect(writtenCount).toBe(532);
  });

  it("lets students answer written questions online, reveal the provided solution and self-mark their attempt", () => {
    const doc = getSolvedPaper("caie", "as-a-level", "physics-9702", "2026-mj-22")!;
    const bundle = solvedPaperToInteractive(doc);

    render(
      <PaperAnswerWorkspace
        paper={bundle.paper}
        solvedSolutions={bundle.solutions}
        solvedScheme={bundle.scheme}
        gaps={doc.gaps}
        ctx={{
          subjectLabel: "Physics 9702",
          paperLabel: "May/June 2026 · Paper 22 · Variant 2",
          readerHref: "/boards/caie/as-a-level/physics-9702/past-papers/2026-mj-22",
          backHref: "/boards/caie/as-a-level/physics-9702/yearly-solved-papers",
          backLabel: "Physics solved papers",
          progressHref: "/learn/subjects/caie/as-a-level/physics-9702/progress",
          isActualPaper: true,
          solvedPaperHref: "/boards/caie/as-a-level/physics-9702/yearly-solved-papers/2026-mj-22",
        }}
        attemptParam={null}
        partParam={null}
      />,
    );

    expect(screen.queryByText(/Synthetic sample/i)).toBeNull();
    expect(screen.getByRole("link", { name: /^Solved paper$/i })).toHaveAttribute(
      "href",
      "/boards/caie/as-a-level/physics-9702/yearly-solved-papers/2026-mj-22",
    );

    const q1a = document.getElementById("pa-part-q01a")!;
    const box = within(q1a).getByRole("textbox");
    fireEvent.change(box, { target: { value: "Amplitude and power are scalars; force and momentum are vectors." } });
    fireEvent.blur(box);

    fireEvent.click(within(q1a).getByRole("button", { name: /Check answer/i }));
    expect(within(q1a).getByText(/Worked solution/i)).toBeInTheDocument();
    expect(within(q1a).getByRole("table")).toBeInTheDocument();
    expect(within(q1a).getByText(/Marking note/i)).toBeInTheDocument();

    fireEvent.click(within(q1a).getByRole("button", { name: /Save my marks \(2 \/ 2\)/i }));
    expect(within(q1a).getByText(/You gave yourself 2 of 2/i)).toBeInTheDocument();
  });

  it("auto-grades MCQ choices when checked and reveals the provided explanation", () => {
    const doc = getSolvedPaper("caie", "as-a-level", "accounting-9706", "2026-mj-12")!;
    const bundle = solvedPaperToInteractive(doc);

    render(
      <PaperAnswerWorkspace
        paper={bundle.paper}
        solvedSolutions={bundle.solutions}
        solvedScheme={bundle.scheme}
        gaps={doc.gaps}
        ctx={{
          subjectLabel: "Accounting 9706",
          paperLabel: "May/June 2026 · Paper 12 · Variant 2",
          readerHref: "/boards/caie/as-a-level/accounting-9706/past-papers/2026-mj-12",
          backHref: "/boards/caie/as-a-level/accounting-9706/yearly-solved-papers",
          backLabel: "Accounting solved papers",
          progressHref: "/learn/subjects/caie/as-a-level/accounting-9706/progress",
          isActualPaper: true,
          solvedPaperHref: "/boards/caie/as-a-level/accounting-9706/yearly-solved-papers/2026-mj-12",
        }}
        attemptParam={null}
        partParam={null}
      />,
    );

    const q1 = document.getElementById("pa-part-q01")!;
    fireEvent.click(within(q1).getByRole("radio", { name: /Option C/i }));
    fireEvent.click(within(q1).getByRole("button", { name: /Check answer/i }));
    expect(within(q1).getByText(/Correct \(C\)/i)).toBeInTheDocument();
    expect(within(q1).getByText(/A limited company has its own legal identity/i)).toBeInTheDocument();
  });
});
