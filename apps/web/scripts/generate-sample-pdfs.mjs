#!/usr/bin/env node
/**
 * Generates the synthetic sample PDFs used by the Phase 1A.3 reader prototype.
 *
 * Every document is written here from scratch: the questions, answers, sources, figures and
 * numbers are invented for interface testing. None is a past paper or derived from one, and no
 * exam board is named. Each page carries a "Synthetic sample" band.
 *
 * Usage (from the repository root, needs Google Chrome 131+ for @page margin boxes):
 *   node apps/web/scripts/generate-sample-pdfs.mjs [path-to-chrome]
 * Output: apps/web/public/samples/papers/*.pdf
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "..", "public", "samples", "papers");
const chrome = process.argv[2] ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const BAND = "PapaCambridge prototype · Synthetic sample · Not an examination paper";

const base = (title, body) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${title}</title>
<style>
  @page {
    size: A4; margin: 22mm 18mm 20mm;
    @top-center { content: "${BAND}"; font: 600 8pt Helvetica, Arial, sans-serif; color: #7a1014; letter-spacing: .3pt; }
    @bottom-center { content: "Page " counter(page) " of " counter(pages); font: 8pt Helvetica, Arial, sans-serif; color: #555; }
  }
  * { box-sizing: border-box; }
  body { margin: 0; font: 11pt/1.45 Helvetica, Arial, sans-serif; color: #111; }
  h1 { font-size: 20pt; margin: 0 0 6pt; letter-spacing: -.2pt; }
  h2 { font-size: 13pt; margin: 18pt 0 6pt; }
  p { margin: 0 0 8pt; }
  .cover { border: 1.5pt solid #111; padding: 18pt; margin-bottom: 14pt; }
  .cover .tag { display: inline-block; font: 700 9pt Helvetica, Arial, sans-serif; color: #fff; background: #7a1014; padding: 3pt 8pt; border-radius: 3pt; margin-bottom: 10pt; }
  .meta { display: flex; gap: 24pt; font-size: 10pt; color: #333; margin-top: 10pt; }
  .box { border: 1pt solid #888; padding: 10pt 12pt; margin: 10pt 0; font-size: 10pt; }
  .box ul { margin: 4pt 0 0 14pt; padding: 0; }
  .q { position: relative; break-inside: avoid; margin: 0 0 14pt; }
  .q .n { position: absolute; left: 0; top: 0; font-weight: 700; }
  .q > p:not(.part):not(.ans) { margin-left: 22pt; }
  .q > .n + .part, .q > .n + p { margin-top: 0; }
  .part { margin: 6pt 0 0 22pt; }
  .marks { float: right; font-weight: 600; }
  .lines { margin: 6pt 0 4pt 22pt; }
  .lines div { border-bottom: .6pt dotted #555; height: 20pt; }
  .ans { margin: 4pt 0 0 22pt; text-align: right; font-size: 10pt; }
  .ans span { display: inline-block; width: 120pt; border-bottom: .6pt solid #111; margin-left: 6pt; }
  figure { margin: 8pt 0 8pt 22pt; text-align: center; }
  figcaption { font-size: 9pt; color: #333; margin-top: 4pt; }
  table { border-collapse: collapse; margin: 8pt 0 8pt 22pt; font-size: 10pt; }
  th, td { border: .8pt solid #444; padding: 4pt 8pt; text-align: center; }
  th { background: #eee; }
  table.ms { width: 100%; margin-left: 0; }
  table.ms td { text-align: left; vertical-align: top; }
  table.ms td:nth-child(1), table.ms td:nth-child(3) { text-align: center; white-space: nowrap; }
  .pb { break-before: page; }
  .blank { height: 220mm; display: flex; align-items: center; justify-content: center; font-weight: 700; letter-spacing: 2pt; color: #444; }
  .opts { margin: 4pt 0 0 22pt; display: grid; grid-template-columns: 1fr 1fr; gap: 2pt 18pt; font-size: 10.5pt; }
  .src { border-left: 3pt solid #14114d; padding: 4pt 12pt; margin: 8pt 0 10pt 22pt; font-size: 10.5pt; }
  .small { font-size: 9pt; color: #333; }
</style></head><body>${body}</body></html>`;

const lines = (n) => `<div class="lines">${"<div></div>".repeat(n)}</div>`;
const ans = (label = "") => `<p class="ans">${label}<span></span></p>`;
const q = (n, body) => `<section class="q"><span class="n">${n}</span>${body}</section>`;
const part = (label, text, marks) =>
  `<p class="part"><span class="marks">[${marks}]</span>(${label}) ${text}</p>`;

const cover = (subject, kind, extra) => `
<div class="cover">
  <span class="tag">SYNTHETIC SAMPLE</span>
  <h1>${subject} — ${kind}</h1>
  <p>Written for the PapaCambridge reader prototype to test reading, split view and annotation.
  It is not a past paper, is not connected with any exam board and must not be used to prepare
  for a real examination.</p>
  ${extra ?? ""}
</div>`;

// --- Figures (inline SVG; colours chosen so a dimmed or dark reading mode is easy to judge) ---

function graphFigure() {
  const sx = (x) => 40 + (x + 2) * 50;
  const sy = (y) => 260 - (y + 4) * 20;
  let grid = "";
  for (let x = -2; x <= 4; x += 0.5) grid += `<line x1="${sx(x)}" y1="20" x2="${sx(x)}" y2="260" stroke="${Number.isInteger(x) ? "#bbb" : "#e2e2e2"}" stroke-width=".6"/>`;
  for (let y = -4; y <= 8; y += 1) grid += `<line x1="40" y1="${sy(y)}" x2="340" y2="${sy(y)}" stroke="#ddd" stroke-width=".6"/>`;
  let curve = "";
  for (let x = -2; x <= 4.001; x += 0.1) curve += `${curve ? "L" : "M"}${sx(x).toFixed(1)} ${sy(x * x - 2 * x - 3).toFixed(1)} `;
  let labels = "";
  for (let x = -2; x <= 4; x++) labels += `<text x="${sx(x)}" y="${sy(0) + 14}" font-size="9" text-anchor="middle">${x}</text>`;
  for (let y = -4; y <= 8; y += 2) if (y) labels += `<text x="${sx(0) - 6}" y="${sy(y) + 3}" font-size="9" text-anchor="end">${y}</text>`;
  return `<figure><svg width="380" height="290" viewBox="0 0 380 290" xmlns="http://www.w3.org/2000/svg">
    ${grid}
    <line x1="40" y1="${sy(0)}" x2="345" y2="${sy(0)}" stroke="#111" stroke-width="1.2"/>
    <line x1="${sx(0)}" y1="262" x2="${sx(0)}" y2="16" stroke="#111" stroke-width="1.2"/>
    <path d="${curve}" fill="none" stroke="#1d4ed8" stroke-width="2.2"/>
    <line x1="${sx(-2)}" y1="${sy(-3)}" x2="${sx(4)}" y2="${sy(3)}" stroke="#c2410c" stroke-width="2" stroke-dasharray="6 4"/>
    ${labels}
    <text x="350" y="${sy(0) + 4}" font-size="11" font-style="italic">x</text>
    <text x="${sx(0) + 6}" y="16" font-size="11" font-style="italic">y</text>
    <text x="300" y="40" font-size="10" fill="#1d4ed8">y = x² − 2x − 3</text>
    <text x="250" y="${sy(2.6)}" font-size="10" fill="#c2410c">y = x − 1</text>
  </svg><figcaption>Figure 1 (synthetic): the curve and the line for question 3.</figcaption></figure>`;
}

const triangleFigure = `<figure><svg width="300" height="190" viewBox="0 0 300 190" xmlns="http://www.w3.org/2000/svg">
  <polygon points="40,160 240,160 240,30" fill="#f5f7ff" stroke="#111" stroke-width="1.6"/>
  <polyline points="226,160 226,146 240,146" fill="none" stroke="#111"/>
  <text x="30" y="176" font-size="12">A</text><text x="246" y="176" font-size="12">B</text><text x="246" y="28" font-size="12">C</text>
  <text x="130" y="178" font-size="11">8 cm</text><text x="248" y="100" font-size="11">6 cm</text>
  <path d="M70 160 A30 30 0 0 0 66 145" fill="none" stroke="#c41419" stroke-width="1.4"/>
  <text x="74" y="152" font-size="10" fill="#c41419">x°</text>
</svg><figcaption>Figure 2 (synthetic): not drawn to scale.</figcaption></figure>`;

const treeFigure = `<figure><svg width="330" height="200" viewBox="0 0 330 200" xmlns="http://www.w3.org/2000/svg" font-size="11">
  <line x1="20" y1="100" x2="120" y2="50" stroke="#111"/><line x1="20" y1="100" x2="120" y2="150" stroke="#111"/>
  <line x1="150" y1="50" x2="250" y2="25" stroke="#111"/><line x1="150" y1="50" x2="250" y2="75" stroke="#111"/>
  <line x1="150" y1="150" x2="250" y2="125" stroke="#111"/><line x1="150" y1="150" x2="250" y2="175" stroke="#111"/>
  <text x="125" y="54" fill="#b91c1c">Red</text><text x="125" y="154" fill="#1d4ed8">Blue</text>
  <text x="255" y="29" fill="#b91c1c">Red</text><text x="255" y="79" fill="#1d4ed8">Blue</text>
  <text x="255" y="129" fill="#b91c1c">Red</text><text x="255" y="179" fill="#1d4ed8">Blue</text>
  <text x="50" y="66">4/10</text><text x="50" y="142">6/10</text>
  <text x="190" y="30">....</text><text x="190" y="76">....</text><text x="190" y="130">....</text><text x="190" y="176">....</text>
</svg><figcaption>Figure 3 (synthetic): first and second counters.</figcaption></figure>`;

const cellFigure = `<figure><svg width="320" height="210" viewBox="0 0 320 210" xmlns="http://www.w3.org/2000/svg" font-size="12">
  <ellipse cx="140" cy="105" rx="120" ry="80" fill="#eef8ee" stroke="#166534" stroke-width="3"/>
  <ellipse cx="150" cy="100" rx="34" ry="28" fill="#dbeafe" stroke="#1e3a8a" stroke-width="2"/>
  <circle cx="150" cy="100" r="9" fill="#93c5fd"/>
  <ellipse cx="80" cy="130" rx="18" ry="8" fill="#fed7aa" stroke="#c2410c" stroke-width="1.5"/>
  <ellipse cx="205" cy="145" rx="16" ry="7" fill="#fed7aa" stroke="#c2410c" stroke-width="1.5"/>
  <line x1="150" y1="72" x2="285" y2="30" stroke="#111"/><text x="290" y="34">A</text>
  <line x1="245" y1="80" x2="290" y2="80" stroke="#111"/><text x="294" y="84">B</text>
  <line x1="215" y1="145" x2="290" y2="150" stroke="#111"/><text x="294" y="154">C</text>
</svg><figcaption>Figure 1 (synthetic): a generalised cell, not drawn to scale.</figcaption></figure>`;

function rateFigure() {
  const pts = [[10, 8], [20, 22], [30, 40], [37, 48], [45, 30], [50, 12], [55, 2]];
  const sx = (t) => 50 + t * 5;
  const sy = (r) => 220 - r * 4;
  let grid = "";
  for (let t = 0; t <= 60; t += 10) grid += `<line x1="${sx(t)}" y1="20" x2="${sx(t)}" y2="220" stroke="#e2e2e2"/><text x="${sx(t)}" y="236" font-size="9" text-anchor="middle">${t}</text>`;
  for (let r = 0; r <= 50; r += 10) grid += `<line x1="50" y1="${sy(r)}" x2="350" y2="${sy(r)}" stroke="#e2e2e2"/><text x="44" y="${sy(r) + 3}" font-size="9" text-anchor="end">${r}</text>`;
  const d = pts.map(([t, r], i) => `${i ? "L" : "M"}${sx(t)} ${sy(r)}`).join(" ");
  return `<figure><svg width="380" height="260" viewBox="0 0 380 260" xmlns="http://www.w3.org/2000/svg">
    ${grid}<line x1="50" y1="220" x2="352" y2="220" stroke="#111"/><line x1="50" y1="220" x2="50" y2="16" stroke="#111"/>
    <path d="${d}" fill="none" stroke="#15803d" stroke-width="2.4"/>
    ${pts.map(([t, r]) => `<circle cx="${sx(t)}" cy="${sy(r)}" r="3" fill="#15803d"/>`).join("")}
    <text x="200" y="254" font-size="10" text-anchor="middle">temperature / °C</text>
    <text x="14" y="120" font-size="10" transform="rotate(-90 14 120)" text-anchor="middle">rate / arbitrary units</text>
  </svg><figcaption>Figure 2 (synthetic): rate of an enzyme-controlled reaction.</figcaption></figure>`;
}

const circuitFigure = `<figure><svg width="320" height="170" viewBox="0 0 320 170" xmlns="http://www.w3.org/2000/svg" font-size="11">
  <rect x="40" y="30" width="240" height="110" fill="none" stroke="#111" stroke-width="1.6"/>
  <rect x="80" y="20" width="50" height="20" fill="#fff" stroke="#111" stroke-width="1.6"/><text x="92" y="16">4 Ω</text>
  <rect x="180" y="20" width="50" height="20" fill="#fff" stroke="#111" stroke-width="1.6"/><text x="192" y="16">8 Ω</text>
  <line x1="150" y1="128" x2="150" y2="152" stroke="#111" stroke-width="2.2"/><line x1="160" y1="122" x2="160" y2="158" stroke="#111" stroke-width="1.2"/>
  <rect x="145" y="129" width="20" height="22" fill="#fff" stroke="none"/>
  <line x1="150" y1="128" x2="150" y2="152" stroke="#111" stroke-width="3"/><line x1="160" y1="122" x2="160" y2="158" stroke="#111" stroke-width="1.4"/>
  <text x="136" y="168">6.0 V</text>
  <circle cx="40" cy="85" r="14" fill="#fff" stroke="#111" stroke-width="1.6"/><text x="35" y="89">A</text>
</svg><figcaption>Figure 3 (synthetic): a series circuit.</figcaption></figure>`;

const particlesFigure = `<figure><svg width="360" height="120" viewBox="0 0 360 120" xmlns="http://www.w3.org/2000/svg" font-size="11">
  ${[0, 1, 2].map((b) => `<rect x="${10 + b * 120}" y="10" width="100" height="90" fill="none" stroke="#111"/>`).join("")}
  ${[0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => `<circle cx="${28 + c * 21}" cy="${28 + r * 20}" r="9" fill="#93c5fd" stroke="#1e3a8a"/>`).join("")).join("")}
  ${[[140, 70], [160, 82], [182, 72], [204, 84], [150, 50], [172, 54], [194, 52], [214, 64], [138, 88]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="#93c5fd" stroke="#1e3a8a"/>`).join("")}
  ${[[255, 30], [300, 45], [270, 80], [320, 85], [285, 55]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="#93c5fd" stroke="#1e3a8a"/>`).join("")}
  <text x="55" y="114" text-anchor="middle">X</text><text x="175" y="114" text-anchor="middle">Y</text><text x="295" y="114" text-anchor="middle">Z</text>
</svg><figcaption>Figure 4 (synthetic): particle arrangements.</figcaption></figure>`;

const barFigure = `<figure><svg width="360" height="220" viewBox="0 0 360 220" xmlns="http://www.w3.org/2000/svg" font-size="10">
  <line x1="40" y1="180" x2="340" y2="180" stroke="#111"/><line x1="40" y1="180" x2="40" y2="20" stroke="#111"/>
  ${[0, 1, 2, 3, 4].map((i) => `<line x1="40" y1="${180 - i * 35}" x2="340" y2="${180 - i * 35}" stroke="#e5e5e5"/><text x="34" y="${183 - i * 35}" text-anchor="end">${i * 5}</text>`).join("")}
  ${[["1990", 6], ["2000", 9], ["2010", 14], ["2020", 11], ["2030*", 16]].map(([y, v], i) => `<rect x="${60 + i * 56}" y="${180 - v * 7}" width="34" height="${v * 7}" fill="${i === 4 ? "#a5b4fc" : "#14114d"}"/><text x="${77 + i * 56}" y="196" text-anchor="middle">${y}</text>`).join("")}
  <text x="190" y="214" text-anchor="middle">* invented projection</text>
  <text x="12" y="100" transform="rotate(-90 12 100)" text-anchor="middle">visitors (thousands)</text>
</svg><figcaption>Figure 1 (synthetic): visitors to the fictional town of Hallowmere.</figcaption></figure>`;

const instructions = (total) => `<div class="box"><strong>Instructions (sample)</strong><ul>
  <li>Answer all questions. Write your answers in the spaces provided.</li>
  <li>Show your working; marks may be given for a correct method.</li>
  <li>The number of marks is shown in brackets [ ] after each part. Total: ${total} marks.</li>
</ul></div>`;

// --- Documents --------------------------------------------------------------------------------

const docs = {
  "sample-maths-qp": base(
    "Mathematics sample question paper",
    `${cover("Mathematics", "Sample question paper", `<div class="meta"><span>Time: 1 hour (sample)</span><span>Calculator allowed from question 4</span></div>`)}
    ${instructions(48)}
    ${q("1", `${part("a", "Work out ¾ + ⅖. Give your answer as a mixed number.", 2)}${ans("Answer ")}${part("b", "Write 0.000 482 in standard form.", 1)}${ans("Answer ")}`)}
    ${q("2", `${part("a", "Solve 5x − 7 = 2x + 11.", 2)}${ans("x = ")}${part("b", "Expand and simplify (2x + 3)(x − 4).", 2)}${lines(2)}`)}
    <div class="pb"></div>
    ${q("3", `<p>The graph of y = x² − 2x − 3 and the line y = x − 1 are drawn in Figure 1.</p>${graphFigure()}${part("a", "Use the graph to solve x² − 2x − 3 = 0.", 2)}${ans("x = ")}${part("b", "Write down the x-coordinates where the curve meets the line.", 2)}${ans("x = ")}`)}
    <div class="pb"></div>
    ${q("4", `<p>Triangle ABC has a right angle at B.</p>${triangleFigure}${part("a", "Calculate the length AC.", 2)}${ans("AC = ")}${part("b", "Calculate angle x, the angle BAC. Give your answer to 1 decimal place.", 2)}${ans("x = ")}`)}
    ${q("5", `<p>The table shows the times, t minutes, 35 people took to walk to a fictional library.</p>
      <table><tr><th>Time (t min)</th><th>0 &lt; t ≤ 5</th><th>5 &lt; t ≤ 10</th><th>10 &lt; t ≤ 15</th><th>15 &lt; t ≤ 20</th><th>20 &lt; t ≤ 30</th></tr>
      <tr><td>Frequency</td><td>4</td><td>9</td><td>12</td><td>7</td><td>3</td></tr></table>
      ${part("a", "Calculate an estimate of the mean time.", 4)}${ans("Answer ")}${part("b", "Explain why your answer to (a) is an estimate.", 1)}${lines(1)}`)}
    <div class="pb"></div>
    ${q("6", `<p>A bag holds 4 red and 6 blue counters. Two counters are taken without replacement.</p>${treeFigure}${part("a", "Complete the tree diagram.", 2)}${part("b", "Find the probability that both counters are the same colour.", 3)}${ans("Answer ")}`)}
    ${q("7", `${part("a", "Solve the simultaneous equations 3x + 2y = 16 and x − y = 2.", 3)}${ans("x = &nbsp;&nbsp;&nbsp;&nbsp; y = ")}`)}
    <div class="pb"></div>
    ${q("8", `${part("a", "Find the nth term of the sequence 7, 11, 15, 19, …", 2)}${ans("Answer ")}${part("b", "Is 101 a term of the sequence? Give a reason.", 1)}${lines(1)}`)}
    ${q("9", `${part("a", "A sector has radius 9 cm and angle 40°. Calculate its area.", 3)}${ans("Answer &nbsp; cm²")}`)}
    ${q("10", `${part("a", "Factorise fully 6x² − 9x.", 2)}${ans("Answer ")}${part("b", "Make r the subject of A = 4πr².", 2)}${ans("r = ")}`)}
    ${q("11", `${part("a", "A price rises by 12% to $33.60. Find the price before the rise.", 3)}${ans("$ ")}${part("b", "Write 3.6 × 10⁵ ÷ 1.2 × 10⁻² in standard form.", 2)}${ans("Answer ")}`)}
    <div class="pb"></div>
    <div class="blank">BLANK PAGE</div>`,
  ),

  "sample-maths-ms": base(
    "Mathematics sample mark scheme",
    `${cover("Mathematics", "Sample mark scheme", "")}
    <div class="box"><strong>Using this sample</strong><ul>
      <li>M: method mark · A: accuracy mark, depends on M · B: independent mark</li>
      <li>ft: follow through from an earlier error · oe: or equivalent · cao: correct answer only</li>
      <li>Answers and marks are invented to match the sample question paper only.</li></ul></div>
    <h2>General principles (sample)</h2>
    <p>Give marks for correct work shown, even when the final answer is wrong. Where a candidate
    gives two methods, mark the one that leads to the final answer. Do not give marks for a correct
    answer obtained from clearly incorrect working.</p>
    <div class="pb"></div>
    <table class="ms"><tr><th>Question</th><th>Answer</th><th>Marks</th><th>Guidance</th></tr>
      <tr><td>1(a)</td><td>1 3/20</td><td>2</td><td>M1 for 15/20 + 8/20 oe</td></tr>
      <tr><td>1(b)</td><td>4.82 × 10⁻⁴</td><td>1</td><td>cao</td></tr>
      <tr><td>2(a)</td><td>x = 6</td><td>2</td><td>M1 for 3x = 18</td></tr>
      <tr><td>2(b)</td><td>2x² − 5x − 12</td><td>2</td><td>M1 for three of four terms correct</td></tr>
      <tr><td>3(a)</td><td>x = −1, x = 3</td><td>2</td><td>B1 for each</td></tr>
      <tr><td>3(b)</td><td>x = −0.6 and x = 3.6</td><td>2</td><td>Accept ±0.1 read from the graph. B1 for each</td></tr>
      <tr><td>4(a)</td><td>10 cm</td><td>2</td><td>M1 for √(8² + 6²)</td></tr>
      <tr><td>4(b)</td><td>36.9°</td><td>2</td><td>M1 for tan x = 6/8 oe</td></tr>
    </table>
    <div class="pb"></div>
    <table class="ms"><tr><th>Question</th><th>Answer</th><th>Marks</th><th>Guidance</th></tr>
      <tr><td>5(a)</td><td>12.1 minutes</td><td>4</td><td>M1 for midpoints 2.5, 7.5, 12.5, 17.5, 25<br>M1 for Σfx = 425<br>M1 for ÷ 35</td></tr>
      <tr><td>5(b)</td><td>Exact times are not known</td><td>1</td><td>oe, e.g. midpoints are used</td></tr>
      <tr><td>6(a)</td><td>3/9, 6/9, 4/9, 5/9</td><td>2</td><td>B1 for one correct pair</td></tr>
      <tr><td>6(b)</td><td>7/15</td><td>3</td><td>M1 for 4/10 × 3/9 or 6/10 × 5/9<br>M1 for adding both products</td></tr>
      <tr><td>7</td><td>x = 4, y = 2</td><td>3</td><td>M1 for eliminating one variable, A1 A1</td></tr>
      <tr><td>8(a)</td><td>4n + 3</td><td>2</td><td>B1 for 4n + k</td></tr>
      <tr><td>8(b)</td><td>No: 4n + 3 = 101 gives n = 24.5</td><td>1</td><td>Reason required</td></tr>
    </table>
    <div class="pb"></div>
    <table class="ms"><tr><th>Question</th><th>Answer</th><th>Marks</th><th>Guidance</th></tr>
      <tr><td>9</td><td>28.3 cm²</td><td>3</td><td>M1 for 40/360 × π × 9², A1 for 9π</td></tr>
      <tr><td>10(a)</td><td>3x(2x − 3)</td><td>2</td><td>B1 for a partial factorisation</td></tr>
      <tr><td>10(b)</td><td>r = √(A / 4π)</td><td>2</td><td>M1 for r² = A / 4π</td></tr>
      <tr><td>11(a)</td><td>$30.00</td><td>3</td><td>M1 for 33.60 ÷ 1.12</td></tr>
      <tr><td>11(b)</td><td>3 × 10⁷</td><td>2</td><td>M1 for 3 × 10ᵏ</td></tr>
    </table>
    <p class="small">End of sample mark scheme. Total: 48 marks.</p>`,
  ),

  "sample-science-qp": base(
    "Science sample question paper",
    `${cover("Science", "Sample question paper", `<div class="meta"><span>Time: 1 hour 15 minutes (sample)</span></div>`)}
    ${instructions(50)}
    ${q("1", `<p>Figure 1 shows a generalised cell.</p>${cellFigure}${part("a", "Name the parts labelled A, B and C.", 3)}${ans("A ")}${ans("B ")}${ans("C ")}${part("b", "State the function of part C.", 1)}${lines(1)}`)}
    <div class="pb"></div>
    ${q("2", `<p>A student measured the rate of a reaction at different temperatures (Figure 2).</p>${rateFigure()}${part("a", "State the temperature at which the rate is highest.", 1)}${ans("Answer &nbsp; °C")}${part("b", "Explain why the rate decreases above 45 °C.", 2)}${lines(3)}`)}
    <div class="pb"></div>
    ${q("3", `<p>A metal ribbon reacts with dilute acid. The volume of gas is measured.</p>
      <table><tr><th>Time / s</th><td>0</td><td>10</td><td>20</td><td>30</td><td>40</td><td>50</td><td>60</td></tr>
      <tr><th>Volume / cm³</th><td>0</td><td>18</td><td>32</td><td>42</td><td>48</td><td>50</td><td>50</td></tr></table>
      ${part("a", "State the total volume of gas collected.", 1)}${ans("Answer &nbsp; cm³")}${part("b", "Suggest why no more gas is made after 50 s.", 1)}${lines(1)}${part("c", "Calculate the mean rate of reaction in the first 20 s.", 2)}${ans("Answer &nbsp; cm³/s")}`)}
    ${q("4", `${circuitFigure}${part("a", "Calculate the total resistance of the circuit.", 1)}${ans("Answer &nbsp; Ω")}${part("b", "Calculate the current shown on the ammeter.", 2)}${ans("Answer &nbsp; A")}${part("c", "Calculate the potential difference across the 8 Ω resistor.", 1)}${ans("Answer &nbsp; V")}`)}
    <div class="pb"></div>
    ${q("5", `<p>Choose one answer for each question.</p>
      <p class="part">(a) Which unit measures energy? [1]</p><div class="opts"><span>A &nbsp;newton</span><span>B &nbsp;joule</span><span>C &nbsp;watt</span><span>D &nbsp;pascal</span></div>
      <p class="part">(b) Which process releases energy in cells? [1]</p><div class="opts"><span>A &nbsp;osmosis</span><span>B &nbsp;diffusion</span><span>C &nbsp;respiration</span><span>D &nbsp;transpiration</span></div>
      <p class="part">(c) Which particle has a negative charge? [1]</p><div class="opts"><span>A &nbsp;electron</span><span>B &nbsp;neutron</span><span>C &nbsp;proton</span><span>D &nbsp;nucleus</span></div>`)}
    ${q("6", `${particlesFigure}${part("a", "Which diagram, X, Y or Z, shows a gas?", 1)}${ans("Answer ")}${part("b", "Describe the movement of the particles in X.", 2)}${lines(2)}`)}
    <div class="pb"></div>
    ${q("7", `${part("a", "Describe how you would investigate the effect of light intensity on the rate of photosynthesis of a water plant. Include the variables you would control.", 6)}${lines(12)}`)}
    <p class="small">End of sample question paper.</p>`,
  ),

  "sample-science-ms": base(
    "Science sample mark scheme",
    `${cover("Science", "Sample mark scheme", "")}
    <div class="box"><strong>Using this sample</strong><ul><li>/ separates alternative answers · ( ) words not needed · ignore: do not penalise</li>
      <li>Answers and marks are invented to match the sample question paper only.</li></ul></div>
    <table class="ms"><tr><th>Question</th><th>Answer</th><th>Marks</th><th>Guidance</th></tr>
      <tr><td>1(a)</td><td>A nucleus · B cell membrane · C mitochondrion</td><td>3</td><td>Ignore spelling if unambiguous</td></tr>
      <tr><td>1(b)</td><td>(aerobic) respiration / releases energy</td><td>1</td><td>Do not accept “makes energy”</td></tr>
      <tr><td>2(a)</td><td>37 °C</td><td>1</td><td>Accept 36–38</td></tr>
      <tr><td>2(b)</td><td>enzyme denatured; active site changes shape</td><td>2</td><td>One mark each</td></tr>
    </table>
    <div class="pb"></div>
    <table class="ms"><tr><th>Question</th><th>Answer</th><th>Marks</th><th>Guidance</th></tr>
      <tr><td>3(a)</td><td>50 cm³</td><td>1</td><td></td></tr>
      <tr><td>3(b)</td><td>one reactant used up</td><td>1</td><td>Accept named reactant</td></tr>
      <tr><td>3(c)</td><td>1.6 cm³/s</td><td>2</td><td>M1 for 32 ÷ 20</td></tr>
      <tr><td>4(a)</td><td>12 Ω</td><td>1</td><td></td></tr>
      <tr><td>4(b)</td><td>0.5 A</td><td>2</td><td>M1 for I = V / R</td></tr>
      <tr><td>4(c)</td><td>4.0 V</td><td>1</td><td>ft from (b)</td></tr>
      <tr><td>5</td><td>(a) B · (b) C · (c) A</td><td>3</td><td></td></tr>
      <tr><td>6(a)</td><td>Z</td><td>1</td><td></td></tr>
      <tr><td>6(b)</td><td>vibrate; about fixed positions</td><td>2</td><td></td></tr>
    </table>
    <div class="pb"></div>
    <h2>Question 7 (levels of response, sample)</h2>
    <table class="ms"><tr><th>Level</th><th>Descriptor</th><th>Marks</th></tr>
      <tr><td>3</td><td>A clear, logical method with the independent, dependent and two control variables, and how rate is measured.</td><td>5–6</td></tr>
      <tr><td>2</td><td>A method with some variables named; measurement of rate is unclear.</td><td>3–4</td></tr>
      <tr><td>1</td><td>Some relevant points, with little structure.</td><td>1–2</td></tr>
    </table>
    <p class="small">Indicative content: vary lamp distance; count bubbles or measure gas volume per minute; control temperature, CO₂ concentration and plant; repeat and average.</p>`,
  ),

  "sample-general-qp": base(
    "Humanities and languages sample question paper",
    `${cover("Humanities & languages", "Sample question paper", `<div class="meta"><span>Time: 1 hour 30 minutes (sample)</span></div>`)}
    ${instructions(40)}
    <h2>Section A: Source and data</h2>
    <div class="src"><strong>Source A</strong> (invented): The market in Hallowmere moved to the harbour in 1962.
    Traders said the new site was cramped and windy, but within ten years it drew visitors from
    across the region, and the old square became a car park that many residents regretted.</div>
    ${q("1", `${part("a", "Identify two effects of moving the market, using Source A.", 2)}${lines(2)}${part("b", "How reliable is Source A as evidence about the market? Explain your answer.", 4)}${lines(5)}`)}
    <div class="pb"></div>
    ${q("2", `${barFigure}${part("a", "Describe the trend in visitor numbers from 1990 to 2020.", 3)}${lines(3)}${part("b", "Suggest two reasons for the change between 2010 and 2020.", 4)}${lines(4)}`)}
    <div class="pb"></div>
    <h2>Section B: Extended writing</h2>
    ${q("3", `${part("a", "“Local markets matter more to a town than its shops.” How far do you agree? Use your own knowledge and examples.", 12)}${lines(18)}`)}
    <div class="pb"></div>
    ${q("4", `${part("a", "Write a short article for a school magazine about a place in your area that has changed. Write about 250 words.", 15)}${lines(22)}`)}
    <p class="small">End of sample question paper.</p>`,
  ),

  "sample-general-ms": base(
    "Humanities and languages sample mark scheme",
    `${cover("Humanities & languages", "Sample mark scheme", "")}
    <div class="box"><strong>Using this sample</strong><ul><li>Levels-based marking: decide the level first, then the mark within it.</li><li>Descriptors are invented to match the sample question paper only.</li></ul></div>
    <table class="ms"><tr><th>Question</th><th>Indicative content</th><th>Marks</th><th>Guidance</th></tr>
      <tr><td>1(a)</td><td>Drew visitors from the region; old square became a car park</td><td>2</td><td>One mark each</td></tr>
      <tr><td>1(b)</td><td>Provenance unknown; traders’ view may be one-sided; useful for local reaction</td><td>4</td><td>Up to 2 for supported judgement</td></tr>
      <tr><td>2(a)</td><td>Rise from 6 to 14 thousand by 2010, then a fall to 11 thousand</td><td>3</td><td>Use of data needed for 3</td></tr>
      <tr><td>2(b)</td><td>Any two reasonable suggestions, e.g. transport, events, competition</td><td>4</td><td>2 + 2</td></tr>
    </table>
    <div class="pb"></div>
    <h2>Questions 3 and 4: levels (sample)</h2>
    <table class="ms"><tr><th>Level</th><th>Descriptor</th><th>Q3</th><th>Q4</th></tr>
      <tr><td>4</td><td>Sustained, well-supported argument or writing; clear judgement or purpose; accurate expression.</td><td>10–12</td><td>13–15</td></tr>
      <tr><td>3</td><td>Developed points with some support; a judgement is attempted.</td><td>7–9</td><td>9–12</td></tr>
      <tr><td>2</td><td>Some relevant points; limited development.</td><td>4–6</td><td>5–8</td></tr>
      <tr><td>1</td><td>Basic, mostly descriptive response.</td><td>1–3</td><td>1–4</td></tr>
    </table>`,
  ),

  "sample-insert": base(
    "Sample insert",
    `${cover("Insert", "Sample source booklet", `<p class="small">Read the sources before answering. The sources are invented.</p>`)}
    <h2>Source 1</h2>
    <div class="src">The coast road to Hallowmere was rebuilt after the storm of the fictional year 1987.
    Older residents remember the ferry that once crossed the estuary; younger families talk about
    the cycle path. Both agree that the town feels closer to the city than it did.</div>
    <h2>Source 2: rainfall (invented)</h2>
    <table><tr><th>Month</th><td>Jan</td><td>Feb</td><td>Mar</td><td>Apr</td><td>May</td><td>Jun</td></tr>
      <tr><th>Rainfall / mm</th><td>112</td><td>87</td><td>74</td><td>58</td><td>49</td><td>41</td></tr></table>
    <div class="pb"></div>
    <h2>Source 3: sketch map (not to scale)</h2>
    <figure><svg width="360" height="240" viewBox="0 0 360 240" xmlns="http://www.w3.org/2000/svg" font-size="11">
      <path d="M0 170 C80 150 120 190 200 170 S320 140 360 160 L360 240 L0 240 Z" fill="#bfdbfe"/>
      <path d="M20 60 L340 60" stroke="#92400e" stroke-width="4"/><text x="250" y="52">coast road</text>
      <rect x="120" y="90" width="70" height="40" fill="#fde68a" stroke="#92400e"/><text x="126" y="114">Hallowmere</text>
      <path d="M200 140 L260 160" stroke="#166534" stroke-width="3" stroke-dasharray="5 4"/><text x="214" y="138">cycle path</text>
      <text x="40" y="210">estuary</text>
    </svg><figcaption>Source 3 (synthetic).</figcaption></figure>`,
  ),

  "sample-examiner-report": base(
    "Sample examiner report",
    `${cover("Examiner report", "Sample", `<p class="small">Every comment and figure in this report is invented for interface testing.</p>`)}
    <h2>General comments</h2>
    <p>Candidates who planned their time and showed their working clearly tended to score well. The
    most common loss of marks came from rounding too early and from answers that did not refer to
    the data provided.</p>
    <p>Many candidates used the space well. Where a response continued elsewhere in the paper, a
    clear note helped the reader follow it.</p>
    <h2>Comments on specific questions</h2>
    <p><strong>Question 1</strong> was answered well. A few responses gave an improper fraction where a mixed number was asked for.</p>
    <p><strong>Question 3</strong>: readings from the graph were mostly accurate; some candidates gave coordinates where only x-values were needed.</p>
    <div class="pb"></div>
    <p><strong>Question 5</strong>: the most successful responses listed midpoints before multiplying. Dividing by the number of groups rather than the total frequency was a common error.</p>
    <p><strong>Question 7</strong>: stronger answers named the control variables and explained how they would be kept constant.</p>
    <h2>Advice (sample)</h2>
    <p>Read each question twice, underline the command word, and check that the answer is in the form requested.</p>`,
  ),

  "sample-grade-thresholds": base(
    "Sample grade thresholds",
    `${cover("Grade thresholds", "Sample", `<p class="small">Every number below is invented for layout testing. These are not real grade thresholds for any examination.</p>`)}
    <table class="ms"><tr><th>Component</th><th>Maximum mark</th><th>A</th><th>B</th><th>C</th><th>D</th><th>E</th></tr>
      <tr><td>Sample component 1</td><td>48</td><td>38</td><td>32</td><td>26</td><td>20</td><td>14</td></tr>
      <tr><td>Sample component 2</td><td>50</td><td>40</td><td>34</td><td>28</td><td>22</td><td>16</td></tr>
      <tr><td>Sample component 3</td><td>40</td><td>31</td><td>26</td><td>21</td><td>16</td><td>11</td></tr>
      <tr><td>Overall (sample)</td><td>138</td><td>109</td><td>92</td><td>75</td><td>58</td><td>41</td></tr>
    </table>
    <p class="small">A threshold is the minimum mark for a grade. In a real series, thresholds are published by the exam board after marking.</p>`,
  ),
};

mkdirSync(out, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "pc-sample-pdfs-"));
try {
  for (const [name, html] of Object.entries(docs)) {
    const htmlPath = join(tmp, `${name}.html`);
    const pdfPath = join(out, `${name}.pdf`);
    writeFileSync(htmlPath, html);
    execFileSync(chrome, [
      "--headless",
      "--disable-gpu",
      "--no-pdf-header-footer",
      "--run-all-compositor-stages-before-draw",
      `--print-to-pdf=${pdfPath}`,
      `file://${htmlPath}`,
    ], { stdio: "ignore" });
    console.log(`${name}.pdf  ${(statSync(pdfPath).size / 1024).toFixed(1)} KB`);
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
