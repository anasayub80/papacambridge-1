/*
 * Synthetic sample order history (Phase 1B.10C). EVERYTHING HERE IS A SAMPLE: no order was placed,
 * nothing was paid, and no record here grants, extends or removes anything. Each order is the
 * history behind a purchase the app already shows, never a new one:
 *
 * - study packs and courses: the sample student's My Library purchases (OWNED_PRODUCTS and
 *   OWNED_COURSES, by `owned` id and the same purchase day), shown only where My Library shows them;
 * - Pro: the sample exam-session passes (SAMPLE_PASSES and SAMPLE_PASS_HISTORY, by package and day),
 *   shown for whichever sample Pro state the tab is in.
 *
 * Each line keeps what was ordered as it was then (title, variation, quantity and the sample amount
 * in minor units), so a receipt never recalculates from today's sample amounts. Amounts are sample
 * amounts in US dollars (data/commerce.ts; recorded in the XTS test currency before Batch 5, same
 * amounts). The oldest order has no amount on purpose: it stands for a record kept before amounts were, and screens must say so rather than
 * invent one. The Biology 0610 order's amount differs from today's sample amount on purpose, so
 * the snapshot is visible. No tax, discount, payment method, seller or refund exists.
 *
 * Fixture environment only (PC_FIXTURES=1, QA-07): an ordinary build has no sample orders, no order
 * or receipt pages and none of these references in its bundle.
 */

import { courseCategoryName } from "./course-model";

export type OrderLineKind = "product" | "course" | "pro";

/** Statuses the samples use. Only "completed": no pending, failed, refunded or cancelled order exists. */
export type SampleOrderStatus = "completed";

export interface SampleOrderLine {
  readonly kind: OrderLineKind;
  /** My Library fixture id (packs and courses). */
  readonly owned?: string;
  /** Pro session package id. */
  readonly packageId?: string;
  /** As ordered. */
  readonly title: string;
  readonly category: string;
  /** The chosen papers or components, as ordered ("Paper 2, Paper 4"). */
  readonly variation: string | null;
  /** The subject it was for ("caie/igcse/physics-0625"); null for Pro. */
  readonly subjectKey: string | null;
  /** The exam session or years it covers, as ordered. */
  readonly session: string | null;
  readonly quantity: number;
  /** The sample amount for one, in minor units, when ordered; null when it was not recorded. */
  readonly unitAmount: number | null;
}

export interface SampleOrder {
  /** Stable id, used in links: never reused. */
  readonly id: string;
  /** The reference people read. */
  readonly reference: string;
  /** The sample receipt's own reference. */
  readonly receipt: string;
  /** ISO day the sample order was placed. */
  readonly placedOn: string;
  readonly status: SampleOrderStatus;
  /** The currency the amounts were recorded in; null when no amount was recorded. */
  readonly currency: string | null;
  readonly lines: readonly SampleOrderLine[];
}

const product = (line: Omit<SampleOrderLine, "kind" | "quantity">): SampleOrderLine => ({ kind: "product", quantity: 1, ...line });
const course = (line: Omit<SampleOrderLine, "kind" | "quantity" | "variation">): SampleOrderLine => ({
  kind: "course",
  quantity: 1,
  variation: null,
  ...line,
});
const pro = (packageId: string, title: string, session: string): SampleOrderLine => ({
  kind: "pro",
  packageId,
  title,
  category: "Pro exam-session pass",
  variation: null,
  subjectKey: null,
  session,
  quantity: 1,
  unitAmount: 1500,
});

/** Packs and courses: the sample student's purchases, oldest first. */
export const SAMPLE_PURCHASE_ORDERS: readonly SampleOrder[] = process.env.PC_FIXTURES === "1" ? [
  {
    id: "so-1012",
    reference: "SMPL-1012",
    receipt: "SMPL-R-1012",
    placedOn: "2025-11-02",
    status: "completed",
    currency: null,
    lines: [
      product({
        owned: "owned-withdrawn",
        title: "Chemistry 0620 Revision Cards",
        category: "Revision cards",
        variation: null,
        subjectKey: "caie/igcse/chemistry-0620",
        session: "2025 edition",
        unitAmount: null,
      }),
    ],
  },
  {
    id: "so-1019",
    reference: "SMPL-1019",
    receipt: "SMPL-R-1019",
    placedOn: "2026-03-05",
    status: "completed",
    currency: "USD",
    lines: [
      product({
        owned: "owned-predicted",
        title: "Biology 0610 Predicted Papers",
        category: "Predicted Papers",
        variation: "Paper 2, Paper 4",
        subjectKey: "caie/igcse/biology-0610",
        session: "May/June 2026 session",
        unitAmount: 800,
      }),
    ],
  },
  {
    id: "so-1024",
    reference: "SMPL-1024",
    receipt: "SMPL-R-1024",
    placedOn: "2026-04-18",
    status: "completed",
    currency: "USD",
    lines: [
      course({
        owned: "owned-crash-edexcel",
        title: "Biology 4BI1",
        category: courseCategoryName(null),
        subjectKey: "edexcel/international-gcse/biology-4bi1",
        session: null,
        unitAmount: 2500,
      }),
    ],
  },
  {
    id: "so-1031",
    reference: "SMPL-1031",
    receipt: "SMPL-R-1031",
    placedOn: "2026-08-21",
    status: "completed",
    currency: "USD",
    lines: [
      product({
        owned: "owned-compiled-al",
        title: "Physics 9702 Compiled Past Papers",
        category: "Compiled Past Papers",
        variation: "Paper 1, Paper 2, Paper 4",
        subjectKey: "caie/as-a-level/physics-9702",
        session: "2022–2026 papers",
        unitAmount: 1000,
      }),
    ],
  },
  {
    id: "so-1034",
    reference: "SMPL-1034",
    receipt: "SMPL-R-1034",
    placedOn: "2026-09-12",
    status: "completed",
    currency: "USD",
    lines: [
      product({
        owned: "owned-notes-ib",
        title: "Biology Revision Notes",
        category: "Revision Notes",
        variation: null,
        subjectKey: "ib/dp/biology",
        session: "Current syllabus",
        unitAmount: 1000,
      }),
    ],
  },
  {
    id: "so-1036",
    reference: "SMPL-1036",
    receipt: "SMPL-R-1036",
    placedOn: "2026-09-30",
    status: "completed",
    currency: "USD",
    lines: [
      product({
        owned: "owned-practice",
        title: "Physics 0625 Practice/Mock Papers",
        category: "Practice/Mock Papers",
        // The whole subject: Practice/Mock Papers are not sold by paper (owner brief, 18 Dec 2026).
        variation: null,
        subjectKey: "caie/igcse/physics-0625",
        session: "Exam-style mocks",
        unitAmount: 1000,
      }),
    ],
  },
  {
    id: "so-1040",
    reference: "SMPL-1040",
    receipt: "SMPL-R-1040",
    placedOn: "2026-10-14",
    status: "completed",
    currency: "USD",
    lines: [
      product({
        owned: "owned-solved",
        title: "Mathematics 0580 Yearly Solved Past Papers",
        category: "Yearly Solved Past Papers",
        variation: "Paper 2, Paper 4",
        subjectKey: "caie/igcse/mathematics-0580",
        session: "2022–2026 papers",
        unitAmount: 1000,
      }),
    ],
  },
  {
    id: "so-1043",
    reference: "SMPL-1043",
    receipt: "SMPL-R-1043",
    placedOn: "2026-11-02",
    status: "completed",
    currency: "USD",
    lines: [
      course({
        owned: "owned-course",
        title: "Mathematics 0580",
        category: courseCategoryName("yearly-solved-past-papers"),
        subjectKey: "caie/igcse/mathematics-0580",
        session: null,
        unitAmount: 2500,
      }),
    ],
  },
  {
    id: "so-1045",
    reference: "SMPL-1045",
    receipt: "SMPL-R-1045",
    placedOn: "2026-11-20",
    status: "completed",
    currency: "USD",
    lines: [
      product({
        owned: "owned-pack",
        title: "Physics 0625 Topical Past Papers",
        category: "Topical Past Papers",
        variation: "Paper 2, Paper 4",
        subjectKey: "caie/igcse/physics-0625",
        session: "2022–2026 papers",
        unitAmount: 1000,
      }),
    ],
  },
  {
    id: "so-1048",
    reference: "SMPL-1048",
    receipt: "SMPL-R-1048",
    placedOn: "2026-12-01",
    status: "completed",
    currency: "USD",
    lines: [
      course({
        owned: "owned-crash",
        title: "Physics 0625",
        category: courseCategoryName(null),
        subjectKey: "caie/igcse/physics-0625",
        session: null,
        unitAmount: 2500,
      }),
    ],
  },
] : [];

/** Pro passes: one order per sample pass (package and purchase day, as in SAMPLE_PASSES). */
export const SAMPLE_PASS_ORDERS: readonly SampleOrder[] = process.env.PC_FIXTURES === "1" ? [
  {
    id: "so-1015",
    reference: "SMPL-1015",
    receipt: "SMPL-R-1015",
    placedOn: "2026-02-10",
    status: "completed",
    currency: "USD",
    lines: [pro("pro-2026-06", "PapaCambridge Pro, June 2026 session", "May/June 2026")],
  },
  {
    id: "so-1039",
    reference: "SMPL-1039",
    receipt: "SMPL-R-1039",
    placedOn: "2026-10-01",
    status: "completed",
    currency: "USD",
    lines: [pro("pro-2026-11", "PapaCambridge Pro, November 2026 session", "October/November 2026")],
  },
  {
    id: "so-1046",
    reference: "SMPL-1046",
    receipt: "SMPL-R-1046",
    placedOn: "2026-11-20",
    status: "completed",
    currency: "USD",
    lines: [pro("pro-2027-06", "PapaCambridge Pro, June 2027 session", "May/June 2027")],
  },
] : [];

export const ALL_SAMPLE_ORDERS: readonly SampleOrder[] = [...SAMPLE_PURCHASE_ORDERS, ...SAMPLE_PASS_ORDERS];
