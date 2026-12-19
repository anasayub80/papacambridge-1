#!/usr/bin/env node
/**
 * Checks a finished production build for the fixture environment's reviewer controls.
 *
 * Synthetic fixtures and reviewer-only controls load only with PC_FIXTURES=1 (see
 * src/lib/prototype-qa.ts). A default build should drop them. This script reads the build output
 * (.next/static and .next/server, without source maps) and fails if a reviewer label is there.
 * It also reports, without failing, the sample data that still ships because pages use it as
 * labelled content until real content replaces it (later batches).
 *
 * Usage, after `pnpm build` without PC_FIXTURES:
 *   pnpm check:fixtures-bundle [path-to-.next]
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = process.argv[2] ?? join(here, "..", ".next");

/** Reviewer controls and sample-student shortcuts: none may ship in a default build. */
const MUST_NOT_SHIP = [
  "Use the demo account",
  "Prototype scenarios",
  "Preview states (dev only)",
  "Prototype QA (dev only)",
  "Show a failed Google sign-in",
  "Choose a sample account for this demo",
  "Preparing a sample reply",
  "Preparing sample feedback",
  "Changes sample data in this tab",
  "Generated for reviewing, not your records",
  "See how active, ending and expired passes look",
  "Pro access states (prototype)",
  "Prototype: a demo account with sample data",
  "shows a wrong password and",
  // Delivery planning notes on the "not available yet" pages (QA-06, 14 Dec 2026).
  "Scheduled delivery slice",
  // Synthetic product configurations (data/product-configuration-fixtures.ts): options and XTS prices.
  "Synthetic test fixture: options, prices and wording are made up.",
  "fixture-2026-12-12",
  // Synthetic predicted-paper variants and add-on prices for the plans page (data/plan-fixtures.ts).
  "Synthetic test fixture: predicted-paper variants and add-on prices are made up.",
  // Synthetic administrative zones and paper/variant mappings for the plans page (data/plan-zone-fixtures.ts).
  "Synthetic zone mapping fixture: zones, papers and variants are made up.",
  // AI marking in Answer Online: sample results written in advance and the reviewer-only tools (lib/papers/ai-marking-fixtures.ts).
  "Synthetic AI marking fixture: results written in advance for prepared answers, not produced by AI.",
  "Prepared answers (prototype)",
  "Slow marking (processing state)",
  "Sample purchases (AI marking, this page)",
  // Sample free access limits and their reviewer reset (lib/access/free-limits-fixtures.ts, components/access/free-access.tsx).
  "Sample limit for review, not approved",
  "Reset sample free use",
  // Sample order history and receipts (data/sample-orders.ts, QA-07): references and receipt numbers.
  "SMPL-",
  // The Parent / Guardian prototype's synthetic family and reviewer scenarios (data/parent/sample-family.ts,
  // components/parent/reviewer-controls.tsx); a default build drops the whole portal.
  "Synthetic guardian fixture: names, links and study records are made up.",
  "Guardian scenarios (dev only)",
  // Its sample link codes and the reviewer-only simulation of the student's side (1D.3,
  // components/parent/student-sim.tsx).
  "K7QM4TRX",
  "Simulate the student’s side",
  // Sample invitations and the reviewer-only sample sign-in codes (1D.3B, components/parent/code-step.tsx).
  "iv-4f9c2a7e1b",
  "Sample code",
  // The sample guardian's Student Plan purchase for a linked child (1D.3C, data/parent/sample-family.ts).
  "DEMO-GD4-81KC",
  // The sample earlier weeks and the children added for Progress and Activity (1D.4, data/parent/sample-weeks.ts
  // and data/parent/sample-family.ts).
  "Sample weeks: earlier study days and finished activities are made up.",
  "lk-3d6f1b94",
  // The sample mock and test results, their earlier attempts and the reviewer's direct links to
  // Results and Reports (1D.5, data/parent/sample-family.ts and components/parent/reviewer-controls.tsx).
  "rs-29f",
  "as-6e1d",
  "A result with marks still to self-mark: Aisha",
  // The sample notification sources (result updates, an expired invitation to the sample guardian) and the
  // reviewer's Children link (1D.6, data/parent/sample-family.ts and components/parent/reviewer-controls.tsx).
  "nt-7a41c2",
  "iv-5c0e93a8f2",
  "Children, with an invitation to you and an expired one",
  // The demo flashcard decks for twelve subjects and the reviewer's sample flashcard progress (owner brief,
  // 17 Dec 2026; data/learning/demo, lib/learning/flashcard-samples.ts): a default build keeps only the 1B.4 decks.
  "demo-flashcards/",
  "Load sample flashcard progress",
  // The student side's sample parents and guardians and the reviewer-only "Simulate the guardian's side"
  // (1B.12B, data/guardian-links/student-sample.ts and components/account/guardians/guardian-sim.tsx).
  "Synthetic student-side guardian fixture: names, addresses, codes and links are made up.",
  "Rosa Calder",
  "rq-a41c7e",
  "iv-s6e1a40c2d",
  "H4RT8NVE",
  "Simulate the guardian’s side",
];

/** Reported only: fixture data that still ships as labelled sample content. */
const REPORT_ONLY = ["Sample Student", "student@example.com", "07700 900123", "Sample reply", "2026-12-08"];

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      if (name !== "cache") yield* files(path);
    } else if (/\.(js|mjs|cjs|html|rsc|json|body|txt)$/.test(name) && !name.endsWith(".map")) {
      yield path;
    }
  }
}

const scanned = [];
for (const dir of ["static", "server"]) {
  try {
    scanned.push(...files(join(root, dir)));
  } catch {
    console.error(`No build output at ${join(root, dir)}. Run a production build first.`);
    process.exit(2);
  }
}

const hits = new Map();
const counts = new Map(REPORT_ONLY.map((marker) => [marker, 0]));
for (const path of scanned) {
  const text = readFileSync(path, "utf8");
  for (const marker of MUST_NOT_SHIP) {
    if (text.includes(marker)) hits.set(marker, [...(hits.get(marker) ?? []), relative(root, path)]);
  }
  for (const marker of REPORT_ONLY) {
    if (text.includes(marker)) counts.set(marker, counts.get(marker) + 1);
  }
}

console.log(`Scanned ${scanned.length} build files in ${root}.`);
console.log("Sample data still shipped (reported, not failing):");
for (const [marker, count] of counts) console.log(`  ${JSON.stringify(marker)}: ${count} file(s)`);

if (hits.size) {
  console.error("Reviewer controls found in the build (build without PC_FIXTURES, or guard them):");
  for (const [marker, paths] of hits) {
    console.error(`  ${JSON.stringify(marker)}: ${paths.slice(0, 5).join(", ")}${paths.length > 5 ? ` and ${paths.length - 5} more` : ""}`);
  }
  process.exit(1);
}
console.log(`No reviewer controls found (${MUST_NOT_SHIP.length} markers checked).`);
