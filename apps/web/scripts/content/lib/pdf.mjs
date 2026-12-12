/**
 * PDF inspection with the app's own pdfjs-dist (no eval, no XFA, no fonts loaded, no network).
 * Returns page sizes, metadata, the text layer with positions, and the "Question N" /
 * "Mark Scheme for Question N" headings PapaCambridge papers use, which locate each question.
 */
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
let pdfjsPromise = null;
function pdfjs() {
  pdfjsPromise ??= import(require.resolve("pdfjs-dist/legacy/build/pdf.mjs"));
  return pdfjsPromise;
}

export async function inspectPdf(buffer) {
  const lib = await pdfjs();
  const task = lib.getDocument({
    data: new Uint8Array(buffer),
    isEvalSupported: false,
    enableXfa: false,
    disableFontFace: true,
    useSystemFonts: false,
    verbosity: 0,
  });
  const doc = await task.promise;
  const meta = await doc.getMetadata().catch(() => ({ info: {} }));
  const pages = [];
  const headings = [];
  let textChars = 0;
  let imageCount = 0;
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const [, , width, height] = page.view;
    const content = await page.getTextContent();
    const ops = await page.getOperatorList();
    const images = ops.fnArray.filter((f) => f === lib.OPS.paintImageXObject || f === lib.OPS.paintInlineImageXObject).length;
    const lines = content.items.filter((item) => typeof item.str === "string" && item.str.trim());
    const text = lines.map((item) => item.str).join(" ");
    textChars += text.length;
    imageCount += images;
    const pageStart = headings.length;
    for (const item of lines) {
      const s = item.str.trim();
      // y from the top of the page, in points, so regions can be cropped later.
      const y = Math.round(height - item.transform[5]);
      const q = s.match(/^Question\s+(\d+)$/);
      const ms = s.match(/^Mark Scheme for Question\s+(\d+)$/);
      if (q) headings.push({ kind: "question", number: Number(q[1]), page: n, y });
      else if (ms) headings.push({ kind: "markScheme", number: Number(ms[1]), page: n, y });
    }
    // Text above the page's first heading names a section ("Other Questions for extra practice").
    const firstHeadingY = headings[pageStart]?.y ?? Infinity;
    const above = lines.filter((item) => Math.round(height - item.transform[5]) < firstHeadingY);
    const lead = above.map((item) => item.str.trim()).join(" ").trim();
    const leadTop = above.length ? Math.min(...above.map((item) => Math.round(height - item.transform[5]))) : null;
    const items = lines.map((item) => ({ y: Math.round(height - item.transform[5]), str: item.str.trim() }));
    pages.push({ page: n, width: Math.round(width), height: Math.round(height), textChars: text.length, images, text, lead, leadTop, items });
    page.cleanup();
  }
  await task.destroy();
  return {
    pageCount: pages.length,
    info: { producer: meta.info?.Producer ?? null, creator: meta.info?.Creator ?? null, author: meta.info?.Author ?? null, title: meta.info?.Title || null },
    textChars,
    imageCount,
    pages,
    headings,
  };
}

/**
 * Questions found by their headings, grouped into sections: numbering that starts again at
 * "Question 1" opens a new section (PapaCambridge papers add "Other Questions for extra practice").
 * Each question has a page span for the question and one for its mark scheme.
 */
export function questionIndex(headings, pages = []) {
  const sections = [];
  let current = null;
  let lastQuestion = 0;
  headings.forEach((h, i) => {
    if (h.kind === "question" && (current === null || h.number <= lastQuestion)) {
      const lead = pages.find((p) => p.page === h.page)?.lead ?? "";
      current = { index: sections.length, title: sections.length === 0 ? null : lead || null, startPage: h.page, questions: new Map() };
      sections.push(current);
    }
    if (h.kind === "question") lastQuestion = h.number;
    if (!current) {
      current = { index: 0, title: null, startPage: h.page, questions: new Map() };
      sections.push(current);
    }
    const next = headings[i + 1] ?? null;
    const entry = current.questions.get(h.number) ?? { number: h.number, question: null, markScheme: null };
    const span = { from: { page: h.page, y: h.y }, to: next ? { page: next.page, y: next.y } : null };
    if (h.kind === "question") entry.question = entry.question ? { ...entry.question, duplicate: true } : span;
    else entry.markScheme = entry.markScheme ? { ...entry.markScheme, duplicate: true } : span;
    current.questions.set(h.number, entry);
  });
  return sections.map((s) => ({ ...s, questions: [...s.questions.values()].sort((a, b) => a.number - b.number) }));
}
