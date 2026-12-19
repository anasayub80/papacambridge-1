#!/usr/bin/env node
/**
 * Option A Question Extractor for Yearly Solved Past Papers.
 *
 * Scans every JSON + PDF pair in `<repoRoot>/subjects/` (including `more-subjects/` and any future
 * subjects added progressively), locates the exact question stems, parent intros and front-matter
 * reference/insert/formulae pages in each PDF, crops them cleanly (excluding printed answers,
 * headers, footers and margin watermarks) via `crop-pdf.swift`, and writes a per-paper manifest
 * under `apps/web/public/yearly-solved-questions/<board>/<qualification>/<subject>/<paperSlug>/`.
 *
 * Original JSON and PDF files are NEVER modified.
 *
 * Usage:
 *   node apps/web/scripts/solved-papers/extract-questions.mjs [--force]
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, "../../../..");
const subjectsRoot = resolve(process.env.PC_SUBJECTS_DIR || join(repoRoot, "subjects"));
const publicOutRoot = join(repoRoot, "apps/web/public/yearly-solved-questions");
const swiftCropper = join(here, "crop-pdf.swift");
const force = process.argv.includes("--force");

const pdfjsPath = join(repoRoot, "apps/web/node_modules/pdfjs-dist/legacy/build/pdf.mjs");
const pdfjs = await import(pdfjsPath);

// ---------- Curriculum & slug helpers (matching lib/yearly-solved-papers/store.ts) ----------

function mapBoardSlug(boardName) {
  const s = String(boardName || "").toLowerCase();
  if (s.includes("cambridge") || s.includes("caie")) return "caie";
  if (s.includes("edexcel") || s.includes("pearson")) return "edexcel";
  if (s.includes("aqa")) return "aqa";
  if (s.includes("ocr")) return "ocr";
  if (s.includes("international baccalaureate") || s === "ib") return "ib";
  if (s.includes("wjec") || s.includes("eduqas")) return "wjec";
  if (s.includes("ccea")) return "ccea";
  if (s.includes("sqa") || s.includes("scottish")) return "sqa";
  return null;
}

function mapQualSlug(board, qualName) {
  const s = String(qualName || "").toLowerCase();
  if (board === "caie") {
    if (s.includes("as") || s.includes("a level") || s.includes("a-level")) return "as-a-level";
    if (s.includes("igcse")) return "igcse";
    if (s.includes("o level") || s.includes("o-level")) return "o-level";
    if (s.includes("pre-u")) return "pre-u";
  }
  if (board === "edexcel") {
    if (s.includes("international a")) return "international-a-level";
    if (s.includes("international gcse") || s.includes("igcse")) return "international-gcse";
    if (s.includes("a level") || s.includes("a-level")) return "a-level";
    if (s.includes("gcse")) return "gcse";
  }
  if (s.includes("as") || s.includes("a level") || s.includes("a-level")) return "as-a-level";
  if (s.includes("gcse")) return "gcse";
  return null;
}

function slugifySubject(name, code) {
  const base = String(name || "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const cleanCode = String(code || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
  return cleanCode ? `${base}-${cleanCode}` : base;
}

function sessionToSlug(session) {
  const s = String(session || "").trim().toLowerCase();
  if (/may|jun/.test(s)) return "mj";
  if (/oct|nov/.test(s)) return "on";
  if (/feb|mar/.test(s)) return "fm";
  if (/jan/.test(s)) return "jan";
  return s.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "series";
}

function parseLabel(label) {
  const clean = String(label || "").replace(/\s+/g, "");
  const m = clean.match(/^(\d+)(?:\(([a-z])\))?(?:\(([ivx]+)\))?$/i);
  if (!m) return { clean, qNum: null, letter: null, roman: null };
  return {
    clean,
    qNum: Number(m[1]),
    letter: m[2] ? m[2].toLowerCase() : null,
    roman: m[3] ? m[3].toLowerCase() : null,
  };
}

function walkJsonFiles(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || entry.name === "PDFs" || entry.name === "visuals" || entry.name === "notes") continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walkJsonFiles(full, out);
    else if (entry.isFile() && entry.name.toLowerCase().endsWith(".json")) out.push(full);
  }
  return out;
}

// ---------- Clip-aware PDF line extraction ----------

const HEADER_CUTOFF = 56; // skip barcodes, running headers, page numbers at top
const FOOTER_CUTOFF = 776; // skip Cambridge copyright, Trace ID, footer at bottom
const LEFT_CROP = 36; // strip left "DO NOT WRITE IN THIS MARGIN"
const RIGHT_CROP = 564; // strip right "DO NOT WRITE IN THIS MARGIN"

const toArr6 = (a) => (a && a.length === 1 && a[0]?.length >= 6 ? Array.from(a[0]) : Array.from(a));

function mulMatrix(m1, m2) {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
  ];
}

function transformRect(m, r) {
  const pts = [
    [r[0], r[1]],
    [r[2], r[1]],
    [r[2], r[3]],
    [r[0], r[3]],
  ].map(([x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]);
  return [
    Math.min(pts[0][0], pts[1][0], pts[2][0], pts[3][0]),
    Math.min(pts[0][1], pts[1][1], pts[2][1], pts[3][1]),
    Math.max(pts[0][0], pts[1][0], pts[2][0], pts[3][0]),
    Math.max(pts[0][1], pts[1][1], pts[2][1], pts[3][1]),
  ];
}

function intersectRect(a, b) {
  return [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];
}

/**
 * Extract ONLY visually visible text lines from each PDF page by replaying the PDF operator list
 * with CTM + clipping-box tracking (`paintFormXObjectBegin` BBox + `clip`/`eoClip` `constructPath`).
 * This discards hidden/clipped text inside stamped full-page Cambridge XObjects (e.g. Chemistry
 * 9701/52, Mathematics 9709/12) so question boundaries never land inside printed answers.
 */
async function extractPageLines(pdfPath) {
  const { OPS } = pdfjs;
  const data = new Uint8Array(readFileSync(pdfPath));
  const doc = await pdfjs.getDocument({ data, useSystemFonts: true, disableFontFace: true, verbosity: 0 }).promise;
  const pages = [];

  for (let pn = 1; pn <= doc.numPages; pn++) {
    const page = await doc.getPage(pn);
    const vp = page.getViewport({ scale: 1 });
    const opList = await page.getOperatorList();

    let ctm = [1, 0, 0, 1, 0, 0];
    let clip = [0, 0, vp.width, vp.height];
    const stack = [];
    let tm = [1, 0, 0, 1, 0, 0];
    let tlm = [1, 0, 0, 1, 0, 0];
    let leading = 0;
    let fontSize = 10;
    let hScale = 1;
    const rawItems = [];

    const emitGlyphs = (glyphs) => {
      const m = mulMatrix(ctm, tm);
      const x = m[4];
      const yPdf = m[5];
      const y = vp.height - yPdf;
      let str = "";
      let adv = 0;
      for (const g of glyphs || []) {
        if (typeof g === "number") {
          adv -= (g / 1000) * fontSize * hScale;
          if (g < -180 && str && !str.endsWith(" ")) str += " ";
        } else if (g && typeof g === "object") {
          if (g.unicode) str += g.unicode;
          if (g.width) adv += (g.width / 1000) * fontSize * hScale;
        }
      }
      const scaleX = Math.hypot(m[0], m[1]) || 1;
      const width = Math.abs(adv) * scaleX;
      const visible =
        clip[2] > clip[0] &&
        clip[3] > clip[1] &&
        x + width >= clip[0] - 2 &&
        x <= clip[2] + 2 &&
        yPdf >= clip[1] - 4 &&
        yPdf <= clip[3] + 4;
      if (visible && str.trim()) {
        rawItems.push({ x, endX: x + width, y, str });
      }
      tm = mulMatrix(tm, [1, 0, 0, 1, adv, 0]);
    };

    for (let i = 0; i < opList.fnArray.length; i++) {
      const fn = opList.fnArray[i];
      const args = opList.argsArray[i];
      if (fn === OPS.save) {
        stack.push({ ctm: [...ctm], clip: [...clip] });
      } else if (fn === OPS.restore || fn === OPS.paintFormXObjectEnd) {
        const s = stack.pop();
        if (s) {
          ctm = s.ctm;
          clip = s.clip;
        }
      } else if (fn === OPS.transform) {
        ctm = mulMatrix(ctm, toArr6(args));
      } else if (fn === OPS.paintFormXObjectBegin) {
        stack.push({ ctm: [...ctm], clip: [...clip] });
        if (args[0]) ctm = mulMatrix(ctm, Array.from(args[0]));
        if (args[1]) {
          clip = intersectRect(clip, transformRect(ctm, Array.from(args[1])));
        }
      } else if (fn === OPS.clip || fn === OPS.eoClip) {
        const nextFn = opList.fnArray[i + 1];
        const nextArgs = opList.argsArray[i + 1];
        if (nextFn === OPS.constructPath && nextArgs?.[2]) {
          clip = intersectRect(clip, transformRect(ctm, Array.from(nextArgs[2])));
        }
      } else if (fn === OPS.beginText) {
        tm = [1, 0, 0, 1, 0, 0];
        tlm = [1, 0, 0, 1, 0, 0];
      } else if (fn === OPS.setFont) {
        fontSize = Math.abs(args[1] || 10);
      } else if (fn === OPS.setHScale) {
        hScale = (args[0] || 100) / 100;
      } else if (fn === OPS.setLeading) {
        leading = args[0] || 0;
      } else if (fn === OPS.setTextMatrix) {
        tm = toArr6(args);
        tlm = [...tm];
      } else if (fn === OPS.moveText) {
        tlm = mulMatrix(tlm, [1, 0, 0, 1, args[0], args[1]]);
        tm = [...tlm];
      } else if (fn === OPS.setLeadingMoveText) {
        leading = -args[1];
        tlm = mulMatrix(tlm, [1, 0, 0, 1, args[0], args[1]]);
        tm = [...tlm];
      } else if (fn === OPS.nextLine) {
        tlm = mulMatrix(tlm, [1, 0, 0, 1, 0, -leading]);
        tm = [...tlm];
      } else if (fn === OPS.showText || fn === OPS.showSpacedText) {
        emitGlyphs(args[0]);
      } else if (fn === OPS.nextLineShowText) {
        tlm = mulMatrix(tlm, [1, 0, 0, 1, 0, -leading]);
        tm = [...tlm];
        emitGlyphs(args[0]);
      } else if (fn === OPS.nextLineSetSpacingShowText) {
        tlm = mulMatrix(tlm, [1, 0, 0, 1, 0, -leading]);
        tm = [...tlm];
        emitGlyphs(args[2]);
      }
    }

    const byY = new Map();
    for (const item of rawItems) {
      if (item.x < LEFT_CROP - 4 || item.x > RIGHT_CROP + 4) continue;
      if (item.y < HEADER_CUTOFF || item.y > FOOTER_CUTOFF) continue;
      if (/DO NOT WRITE IN THIS MARGIN|Trace ID:|Licensed for hosting|Downloaded from PapaCambridge/i.test(item.str)) continue;
      const yBucket = Math.round(item.y / 2.5) * 2.5;
      const arr = byY.get(yBucket) || [];
      arr.push(item);
      byY.set(yBucket, arr);
    }

    const lines = [...byY.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([, items]) => {
        items.sort((a, b) => a.x - b.x);
        let text = "";
        for (let k = 0; k < items.length; k++) {
          const prev = items[k - 1];
          const cur = items[k];
          if (prev && cur.x - prev.endX > 1.8 && !text.endsWith(" ") && !cur.str.startsWith(" ")) {
            text += " ";
          }
          text += cur.str;
        }
        text = text.replace(/\s+/g, " ").trim();
        return {
          page: pn,
          y: Math.min(...items.map((i) => i.y)),
          minX: items[0].x,
          text,
          items,
        };
      })
      .filter((l) => l.text.length > 0);
    pages.push({ page: pn, width: vp.width, height: vp.height, lines });
  }
  return pages;
}

// ---------- Question & Answer landmark detection ----------

const ANSWER_EXPLICIT_RE = /\b(?:Answer|Solution)\s+(\d+(?:\s*\([a-z0-9ivx]+\))*)\b/i;
const ANSWER_GENERIC_RE = /^(?:Answer|Solution)(?:\s*\[\d+\])?$/i;
const DOTS_LINE_RE = /^\.{12,}/;
const TOTAL_MARKS_RE = /^\[Total:\s*\d+\]$/i;

function comparePos(a, b) {
  return a.page !== b.page ? a.page - b.page : a.y - b.y;
}

/**
 * Find the exact vertical crop regions (one or more page slices) between `start` and `end`,
 * clamping each page to `[HEADER_CUTOFF, FOOTER_CUTOFF]`.
 */
function regionsBetween(pages, start, end) {
  const out = [];
  if (comparePos(start, end) >= 0) return out;
  for (let pn = start.page; pn <= end.page; pn++) {
    const p = pages[pn - 1];
    if (!p) continue;
    const top = pn === start.page ? Math.max(HEADER_CUTOFF, start.y - 15) : HEADER_CUTOFF;
    const bottom = pn === end.page ? Math.min(FOOTER_CUTOFF, end.y - 12) : FOOTER_CUTOFF;
    if (bottom - top >= 10) {
      out.push({ page: pn, top, bottom, left: LEFT_CROP, right: Math.min(RIGHT_CROP, p.width - 28) });
    }
  }
  return out;
}

/**
 * Locate each question's start, optional parent intro, and answer start across all pages of a PDF.
 */
function segmentPaper(pages, jsonQuestions) {
  const allLines = pages.flatMap((p) => p.lines);
  const parsedQs = jsonQuestions.map((q) => ({ q, ...parseLabel(q.label) }));

  // 1. Collect all explicit "Answer <label>" / "Solution <label>" markers in document order
  const explicitAnswers = new Map(); // normalized label -> line
  for (const line of allLines) {
    const m = line.text.match(ANSWER_EXPLICIT_RE);
    if (m) {
      const lbl = m[1].replace(/\s+/g, "").toLowerCase();
      if (!explicitAnswers.has(lbl)) explicitAnswers.set(lbl, line);
    }
  }

  // 2. Scan lines in order to find question starts & answer starts for each JSON part sequentially.
  const partSpans = new Map(); // part.id -> { start, answerStart }
  const qIntroStarts = new Map(); // qNum -> line (when Q N intro appears before N(a))
  const letterIntroStarts = new Map(); // `${qNum}(${letter})` -> line (when (b) intro appears before (b)(i))

  let cursor = { page: 1, y: HEADER_CUTOFF };
  let firstQuestionPage = pages.length + 1;
  let lastQNum = null;
  let lastLetter = null;

  function findLineAfter(fromPos, predicate, beforePos = null) {
    for (const line of allLines) {
      if (comparePos(line, fromPos) < 0) continue;
      if (beforePos && comparePos(line, beforePos) >= 0) break;
      if (predicate(line)) return line;
    }
    return null;
  }

  /** Find the LAST line matching `predicate` in `[fromPos, beforePos)` — immune to clipped PDF XObjects. */
  function findLastLineBefore(fromPos, predicate, beforePos) {
    if (!beforePos) return findLineAfter(fromPos, predicate, null);
    let found = null;
    for (const line of allLines) {
      if (comparePos(line, fromPos) < 0) continue;
      if (comparePos(line, beforePos) >= 0) break;
      if (predicate(line)) found = line;
    }
    return found;
  }

  const pickLine = (fromPos, predicate, limit) =>
    limit ? findLastLineBefore(fromPos, predicate, limit) : findLineAfter(fromPos, predicate, null);

  function findAnswerStartAfter(startLine, expectedLabel, nextBoundaryPos) {
    const key = expectedLabel.toLowerCase();
    const explicit = explicitAnswers.get(key);
    if (explicit && comparePos(explicit, startLine) >= 0 && (!nextBoundaryPos || comparePos(explicit, nextBoundaryPos) <= 0)) {
      return explicit;
    }
    // Fallback 1: standalone "Answer" / "Solution" line after startLine (e.g. Math 9709/42)
    const generic = findLineAfter(
      { page: startLine.page, y: startLine.y + 4 },
      (l) => ANSWER_GENERIC_RE.test(l.text) || /^(?:Answer|Solution)\b/i.test(l.text),
      nextBoundaryPos,
    );
    if (generic) return generic;

    // Fallback 2: dotted answer line after startLine (e.g. Physics 42 Q8(a)(i)-(ii), Math 62)
    const dotted = findLineAfter(
      { page: startLine.page, y: startLine.y + 4 },
      (l) => DOTS_LINE_RE.test(l.text) || l.text.includes("................"),
      nextBoundaryPos,
    );
    if (dotted) return dotted;

    // Fallback 3: line ending with `[marks]` followed by next line
    const markEnd = findLineAfter(
      startLine,
      (l) => /\[\d+\]\s*$/.test(l.text) && !TOTAL_MARKS_RE.test(l.text),
      nextBoundaryPos,
    );
    if (markEnd) return { page: markEnd.page, y: markEnd.y + 18 };

    return nextBoundaryPos;
  }

  for (let idx = 0; idx < parsedQs.length; idx++) {
    const cur = parsedQs[idx];
    const next = parsedQs[idx + 1] || null;
    const { q, clean, qNum, letter, roman } = cur;

    // Bound search before the explicit answer of this part (if known)
    const knownAns = explicitAnswers.get(clean.toLowerCase()) || null;
    const searchLimit = knownAns && comparePos(knownAns, cursor) > 0 ? knownAns : null;

    let partStart = null;

    // If entering a new numbered Question N, find Question N header first!
    const isRealQuestionLine = (l, num) =>
      l.minX <= 72 &&
      new RegExp(`^${num}(?:\\s|$)`).test(l.text) &&
      !/^\d{4}\b/.test(l.text) &&
      (l.text.length > String(num).length + 2 || l.minX <= 58);

    if (qNum !== null && qNum !== lastQNum) {
      const qLine = pickLine(cursor, (l) => isRealQuestionLine(l, qNum), searchLimit);
      if (qLine) {
        if (qLine.page < firstQuestionPage) firstQuestionPage = qLine.page;
        // Check if `(a)` is on the same line (e.g. "1 (a) With reference...") or later
        if (letter) {
          const sameLinePart = new RegExp(`^${qNum}\\s+\\(${letter}\\)`, "i").test(qLine.text);
          if (sameLinePart) {
            if (roman) {
              const sameLineRoman = new RegExp(`^${qNum}\\s+\\(${letter}\\)\\s*\\(${roman}\\)`, "i").test(qLine.text);
              if (sameLineRoman) {
                partStart = qLine;
              } else {
                letterIntroStarts.set(`${qNum}(${letter})`, qLine);
                partStart = pickLine(
                  { page: qLine.page, y: qLine.y + 4 },
                  (l) => l.minX <= 135 && new RegExp(`^\\(${roman}\\)`, "i").test(l.text),
                  searchLimit,
                );
              }
            } else {
              partStart = qLine;
            }
          } else {
            // Shared Question N intro sits between qLine and part `(a)`!
            qIntroStarts.set(qNum, qLine);
            const letterLine = pickLine(
              { page: qLine.page, y: qLine.y + 4 },
              (l) => l.minX <= 115 && new RegExp(`^\\(${letter}\\)`, "i").test(l.text),
              searchLimit,
            );
            if (letterLine) {
              if (roman) {
                const sameLineRoman = new RegExp(`^\\(${letter}\\)\\s*\\(${roman}\\)`, "i").test(letterLine.text);
                if (sameLineRoman) {
                  partStart = letterLine;
                } else {
                  letterIntroStarts.set(`${qNum}(${letter})`, letterLine);
                  partStart = pickLine(
                    { page: letterLine.page, y: letterLine.y + 4 },
                    (l) => l.minX <= 135 && new RegExp(`^\\(${roman}\\)`, "i").test(l.text),
                    searchLimit,
                  );
                }
              } else {
                partStart = letterLine;
              }
            }
          }
        } else {
          // Single-part question (e.g. MCQ "1 ..." or Math "1 Ten random values...")
          partStart = qLine;
        }
      } else if (letter) {
        // Fallback when Question N number is on an earlier page or stripped: look directly for `(a)` / `(i)`
        const letterLine = pickLine(
          cursor,
          (l) => l.minX <= 115 && new RegExp(`^\\(${letter}\\)`, "i").test(l.text),
          searchLimit,
        );
        if (letterLine) {
          partStart = roman
            ? pickLine(
                { page: letterLine.page, y: letterLine.y + 4 },
                (l) => l.minX <= 135 && new RegExp(`^\\(${roman}\\)`, "i").test(l.text),
                searchLimit,
              ) || letterLine
            : letterLine;
        }
      }
      lastQNum = qNum;
      lastLetter = letter;
    } else if (letter && letter !== lastLetter) {
      // Same Question N, new lettered part `(b)`
      const letterLine = pickLine(
        cursor,
        (l) => l.minX <= 115 && new RegExp(`^\\(${letter}\\)`, "i").test(l.text),
        searchLimit,
      );
      if (letterLine) {
        if (roman) {
          const sameLineRoman = new RegExp(`^\\(${letter}\\)\\s*\\(${roman}\\)`, "i").test(letterLine.text);
          if (sameLineRoman) {
            partStart = letterLine;
          } else {
            // Shared `(b)` intro (e.g. Physics 42 Q1(b) aircraft + Fig 1.1 + Fig 1.2) before `(i)`!
            letterIntroStarts.set(`${qNum}(${letter})`, letterLine);
            partStart = pickLine(
              { page: letterLine.page, y: letterLine.y + 4 },
              (l) => l.minX <= 135 && new RegExp(`^\\(${roman}\\)`, "i").test(l.text),
              searchLimit,
            );
          }
        } else {
          partStart = letterLine;
        }
      }
      lastLetter = letter;
    } else if (roman) {
      // Same Question N and same letter `(b)`, next roman sub-part `(ii)`
      partStart = pickLine(
        cursor,
        (l) => l.minX <= 135 && new RegExp(`^\\(${roman}\\)`, "i").test(l.text),
        searchLimit,
      );
    }

    if (!partStart) {
      // Fallback: if we have an explicit Answer marker, use the previous cursor as start
      if (knownAns && comparePos(knownAns, cursor) > 0) {
        partStart = cursor;
      } else {
        continue;
      }
    }

    // Estimate upper bound for answer search (before the next part's explicit answer or next question header)
    let nextBound = null;
    if (next) {
      const nextAns = explicitAnswers.get(next.clean.toLowerCase());
      if (nextAns && comparePos(nextAns, partStart) > 0) nextBound = nextAns;
      if (!nextBound) {
        const nextLine = findLineAfter(
          { page: partStart.page, y: partStart.y + 8 },
          (l) => {
            if (next.qNum !== null && next.qNum !== qNum) {
              return l.minX <= 72 && new RegExp(`^${next.qNum}(?:\\s|$)`).test(l.text) && !/^\d{4}\b/.test(l.text);
            }
            if (next.letter && next.letter !== letter) {
              return l.minX <= 115 && new RegExp(`^\\(${next.letter}\\)`, "i").test(l.text);
            }
            if (next.roman) {
              return l.minX <= 135 && new RegExp(`^\\(${next.roman}\\)`, "i").test(l.text);
            }
            return false;
          },
        );
        if (nextLine) nextBound = nextLine;
      }
    }

    const answerStart = findAnswerStartAfter(partStart, clean, nextBound);
    if (!answerStart || comparePos(answerStart, partStart) <= 0) continue;

    partSpans.set(q.id, { start: partStart, answerStart });
    // Advance cursor past the answer header so next question search starts after this answer
    cursor = { page: answerStart.page, y: answerStart.y + 10 };
  }

  // Build crop specs:
  // A. Reference pages (all full pages strictly before Question 1 starts)
  const referencePages = [];
  if (firstQuestionPage > 1 && firstQuestionPage <= pages.length) {
    for (let pn = 1; pn < firstQuestionPage; pn++) {
      const p = pages[pn - 1];
      if (p.lines.length >= 2) {
        referencePages.push({ page: pn, top: HEADER_CUTOFF, bottom: FOOTER_CUTOFF, left: LEFT_CROP, right: Math.min(RIGHT_CROP, p.width - 28) });
      }
    }
  }

  // B. Question-level intros (between Q N start and first part or first letter intro)
  const questionIntros = {};
  for (const [qNum, introLine] of qIntroStarts.entries()) {
    const firstPartOfQ = parsedQs.find((entry) => entry.qNum === qNum);
    if (!firstPartOfQ) continue;
    const firstLetterIntro = firstPartOfQ.letter ? letterIntroStarts.get(`${qNum}(${firstPartOfQ.letter})`) : null;
    const endLine = firstLetterIntro || partSpans.get(firstPartOfQ.q.id)?.start;
    if (endLine) {
      const regions = regionsBetween(pages, introLine, endLine);
      if (regions.length) questionIntros[`q${qNum}`] = regions;
    }
  }

  // C. Letter-level intros (e.g. Physics 42 Q1(b) before 1(b)(i)) attached to the first roman sub-part
  const partIntros = {};
  for (const [key, introLine] of letterIntroStarts.entries()) {
    const m = key.match(/^(\d+)\(([a-z])\)$/);
    if (!m) continue;
    const qNum = Number(m[1]);
    const letter = m[2];
    const firstRoman = parsedQs.find((entry) => entry.qNum === qNum && entry.letter === letter);
    if (!firstRoman) continue;
    const endLine = partSpans.get(firstRoman.q.id)?.start;
    if (endLine) {
      const regions = regionsBetween(pages, introLine, endLine);
      if (regions.length) partIntros[firstRoman.q.id] = regions;
    }
  }

  // D. Individual part crops (start -> answerStart)
  const partCrops = {};
  for (const [partId, span] of partSpans.entries()) {
    const regions = regionsBetween(pages, span.start, span.answerStart);
    if (regions.length) partCrops[partId] = regions;
  }

  return { referencePages, questionIntros, partIntros, partCrops };
}

// ---------- Main extraction runner ----------

const jsonFiles = walkJsonFiles(subjectsRoot).sort();
console.log(`Found ${jsonFiles.length} JSON files under ${subjectsRoot}`);

let totalPapers = 0;
let totalParts = 0;
let totalCroppedParts = 0;
let totalImages = 0;
let skipped = 0;

for (const jsonPath of jsonFiles) {
  const raw = JSON.parse(readFileSync(jsonPath, "utf8"));
  const p = raw.paper;
  if (!p || !Array.isArray(raw.questions) || raw.questions.length === 0) continue;

  const pdfPath = join(dirname(dirname(jsonPath)), "PDFs", `${basename(jsonPath, ".json")}.pdf`);
  if (!existsSync(pdfPath)) {
    console.warn(`SKIP (no matching PDF): ${jsonPath}`);
    continue;
  }

  const board = mapBoardSlug(p.board);
  const qual = board ? mapQualSlug(board, p.qualification) : null;
  if (!board || !qual) {
    console.warn(`SKIP (unmapped board/qual): ${p.board} / ${p.qualification}`);
    continue;
  }
  const subjectSlug = slugifySubject(p.subject, p.syllabus_code);
  const paperSlug = `${p.year}-${sessionToSlug(p.session)}-${String(p.component).trim().toLowerCase()}`;
  const paperId = `${board}/${qual}/${subjectSlug}/${paperSlug}`;
  const relDir = join(board, qual, subjectSlug, paperSlug);
  const outDir = join(publicOutRoot, relDir);
  const manifestPath = join(outDir, "manifest.json");
  const pdfMtime = statSync(pdfPath).mtimeMs;

  if (!force && existsSync(manifestPath)) {
    try {
      const existing = JSON.parse(readFileSync(manifestPath, "utf8"));
      if (existing.pdfMtime === pdfMtime && existing.version === 1) {
        totalPapers++;
        totalParts += raw.questions.length;
        totalCroppedParts += Object.keys(existing.partCrops || {}).length;
        skipped++;
        continue;
      }
    } catch {
      // regenerate
    }
  }

  const pages = await extractPageLines(pdfPath);
  const seg = segmentPaper(pages, raw.questions);

  // Audit: verify no cropped question/intro region accidentally contains a visible answer header
  const LEAK_RE = /^(?:Answer\s+\d|Solution\s+\d|Why it earns marks)/i;
  const checkLeak = (kind, key, regions) => {
    for (const r of regions) {
      const p = pages[r.page - 1];
      if (!p) continue;
      for (const l of p.lines) {
        if (l.y >= r.top + 4 && l.y <= r.bottom - 2 && LEAK_RE.test(l.text)) {
          console.warn(`  WARN answer-leak in ${paperId} ${kind}[${key}] p${r.page}: "${l.text.slice(0, 60)}"`);
        }
      }
    }
  };
  for (const [k, regs] of Object.entries(seg.questionIntros)) checkLeak("qIntro", k, regs);
  for (const [k, regs] of Object.entries(seg.partIntros)) checkLeak("pIntro", k, regs);
  for (const [k, regs] of Object.entries(seg.partCrops)) checkLeak("part", k, regs);

  // Clean old outputs for this paper before writing new crops
  if (existsSync(outDir)) rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });

  const crops = [];
  const metaByFile = new Map();

  const enqueue = (bucket, key, regions, prefix) => {
    regions.forEach((r, idx) => {
      const suffix = regions.length > 1 ? `-p${idx + 1}` : "";
      const filename = `${prefix}${suffix}.jpg`;
      const absFile = join(outDir, filename);
      const url = `/yearly-solved-questions/${board}/${qual}/${subjectSlug}/${paperSlug}/${filename}`;
      crops.push({ file: absFile, page: r.page, top: r.top, bottom: r.bottom, left: r.left, right: r.right });
      metaByFile.set(absFile, { bucket, key, url, page: r.page });
    });
  };

  seg.referencePages.forEach((r, idx) => {
    const filename = `ref-p${r.page}.jpg`;
    const absFile = join(outDir, filename);
    const url = `/yearly-solved-questions/${board}/${qual}/${subjectSlug}/${paperSlug}/${filename}`;
    crops.push({ file: absFile, page: r.page, top: r.top, bottom: r.bottom, left: r.left, right: r.right });
    metaByFile.set(absFile, { bucket: "referencePages", key: String(idx), url, page: r.page });
  });

  for (const [qId, regions] of Object.entries(seg.questionIntros)) {
    enqueue("questionIntros", qId, regions, `intro-${qId}`);
  }
  for (const [partId, regions] of Object.entries(seg.partIntros)) {
    enqueue("partIntros", partId, regions, `pintro-${partId}`);
  }
  for (const [partId, regions] of Object.entries(seg.partCrops)) {
    enqueue("partCrops", partId, regions, `part-${partId}`);
  }

  const jobFile = join(tmpdir(), `pc-crop-${Date.now()}-${Math.random().toString(36).slice(2)}.json`);
  writeFileSync(jobFile, JSON.stringify({ pdf: pdfPath, scale: 1.75, quality: 0.78, crops }));
  let stdout = "";
  try {
    stdout = execFileSync("swift", [swiftCropper, jobFile], { encoding: "utf8", maxBuffer: 20 * 1024 * 1024 });
  } finally {
    rmSync(jobFile, { force: true });
  }

  const manifest = {
    version: 1,
    paperId,
    pdfMtime,
    referencePages: [],
    questionIntros: {},
    partIntros: {},
    partCrops: {},
  };

  for (const line of stdout.split("\n")) {
    if (!line.trim()) continue;
    const res = JSON.parse(line);
    if (res.empty) continue;
    const info = metaByFile.get(res.file);
    if (!info) continue;
    const entry = { src: info.url, width: res.width, height: res.height, page: info.page };
    totalImages++;
    if (info.bucket === "referencePages") {
      manifest.referencePages.push(entry);
    } else {
      const target = manifest[info.bucket];
      if (!target[info.key]) target[info.key] = [];
      target[info.key].push(entry);
    }
  }

  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  const croppedCount = Object.keys(manifest.partCrops).length;
  totalPapers++;
  totalParts += raw.questions.length;
  totalCroppedParts += croppedCount;
  console.log(
    `OK ${paperId}: ${croppedCount}/${raw.questions.length} parts, ${Object.keys(manifest.questionIntros).length} qIntros, ${Object.keys(manifest.partIntros).length} pIntros, ${manifest.referencePages.length} refPages`,
  );
}

console.log(
  `\nDone: ${totalPapers} papers (${skipped} unchanged), ${totalCroppedParts}/${totalParts} parts cropped, ${totalImages} images written.`,
);
