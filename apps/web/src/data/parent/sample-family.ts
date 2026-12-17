import { isoDate as d } from "@/lib/calendar-date";
import type { ChildRecord, SampleFamily } from "./model";
import { AISHA_EARLIER, LEO_EARLIER, NOOR_EARLIER, SAMPLE_WEEKS_NOTE } from "./sample-weeks";

/*
 * Synthetic guardian fixture for the Parent / Guardian Portal prototype (Phases 1D.2 and 1D.3). The
 * guardian, the children, their links, link codes and every study record are made up; no real
 * student, account or record is read or modelled. Loaded only in the fixture environment (`process.env.PC_FIXTURES === "1"`,
 * see components/parent/family.ts), so a default build and a prototype build without fixtures leave
 * it out (`pnpm check:fixtures-bundle`). Labelled "Sample" wherever it shows.
 *
 * Link ids are opaque and made up, never a student id, email or name. The sample week is Monday
 * 7 to Sunday 13 December 2026; nothing is relative to today. Earlier weeks (1D.4) are in
 * `sample-weeks.ts`.
 *
 * The figures agree with each other (checked in test/parent-progress.test.tsx): this week's questions
 * marked are the questions in this week's MCQ and written practice, never more in a subject than the
 * subject's topics hold; this week's mocks and tests are the sample results; every activity falls on
 * a day with study; and finished videos and notes never exceed the completion counts. Practice marked
 * counts MCQ and written practice only: mocks and tests are results (1D.1 §5).
 */

const AISHA: ChildRecord = {
  week: { start: d("2026-12-07"), studied: [d("2026-12-07"), d("2026-12-08"), d("2026-12-10")] },
  marked: { answerKey: 30, selfMarked: 16 },
  subjects: [
    {
      name: "Mathematics",
      code: "0580",
      course: { done: 14, total: 40 },
      resources: { videosWatched: 5, notesCompleted: 2 },
      topics: [
        { name: "Number", answerKey: { earned: 18, available: 20, questions: 8 }, selfMarked: { earned: 9, available: 10, questions: 3 } },
        { name: "Algebra and graphs", answerKey: { earned: 11, available: 16, questions: 6 }, selfMarked: { earned: 5, available: 8, questions: 2 } },
        { name: "Geometry", answerKey: { earned: 13, available: 15, questions: 5 }, selfMarked: { earned: 7, available: 8, questions: 2 } },
        { name: "Probability", answerKey: { earned: 2, available: 4, questions: 2 } },
        { name: "Statistics" },
      ],
    },
    {
      name: "Physics",
      code: "0625",
      course: { done: 9, total: 32 },
      resources: { videosWatched: 3, notesCompleted: 1 },
      topics: [
        { name: "Motion, forces and energy", answerKey: { earned: 15, available: 20, questions: 7 }, selfMarked: { earned: 6, available: 8, questions: 2 } },
        { name: "Thermal physics", selfMarked: { earned: 9, available: 14, questions: 4 } },
        { name: "Waves", answerKey: { earned: 4, available: 9, questions: 3 } },
        { name: "Electricity and magnetism", answerKey: { earned: 5, available: 14, questions: 6 }, selfMarked: { earned: 3, available: 8, questions: 2 } },
        { name: "Nuclear physics" },
        { name: "Space physics", answerKey: { earned: 1, available: 2, questions: 1 } },
      ],
    },
    {
      name: "Chemistry",
      code: "0620",
      course: null,
      resources: { videosWatched: 0, notesCompleted: 2 },
      topics: [
        { name: "States of matter", answerKey: { earned: 9, available: 10, questions: 4 } },
        { name: "Stoichiometry", answerKey: { earned: 7, available: 15, questions: 5 } },
        { name: "Electrochemistry", selfMarked: { earned: 6, available: 10, questions: 3 } },
        { name: "Acids, bases and salts" },
      ],
    },
  ],
  // Newest first. Each attempt is its own result (1D.5); the earlier ones fall in the sample weeks
  // that finished a mock or a test, on a day with study (tested).
  results: [
    {
      id: "rs-41a",
      kind: "mock",
      assessment: "as-6e1d",
      version: "v3",
      title: "Paper 2 mock",
      subject: "Physics",
      code: "0625",
      day: d("2026-12-10"),
      timed: true,
      answerKey: { earned: 31, available: 40 },
      topics: [
        { name: "Motion, forces and energy", questions: 12, answerKey: { earned: 9, available: 12 } },
        { name: "Thermal physics", questions: 8, answerKey: { earned: 6, available: 8 } },
        { name: "Waves", questions: 8, answerKey: { earned: 6, available: 8 } },
        { name: "Electricity and magnetism", questions: 10, answerKey: { earned: 8, available: 10 } },
        { name: "Space physics", questions: 2, answerKey: { earned: 2, available: 2 } },
      ],
    },
    {
      id: "rs-38c",
      kind: "mock",
      assessment: "as-91c4",
      version: "v2",
      title: "Paper 4 mock",
      subject: "Mathematics",
      code: "0580",
      day: d("2026-12-08"),
      timed: true,
      selfMarked: { earned: 78, available: 130 },
      topics: [
        { name: "Number", questions: 5, selfMarked: { earned: 19, available: 24 } },
        { name: "Algebra and graphs", questions: 6, selfMarked: { earned: 21, available: 38 } },
        { name: "Geometry", questions: 5, selfMarked: { earned: 22, available: 30 } },
        { name: "Probability", questions: 2, selfMarked: { earned: 6, available: 12 } },
        { name: "Statistics", questions: 3, selfMarked: { earned: 10, available: 26 } },
      ],
    },
    {
      id: "rs-35e",
      kind: "test",
      assessment: "as-2b7f",
      version: "v2",
      title: "Custom test: Stoichiometry",
      subject: "Chemistry",
      code: "0620",
      day: d("2026-12-07"),
      timed: false,
      answerKey: { earned: 7, available: 15 },
      selfMarked: { earned: 6, available: 10 },
      topics: [{ name: "Stoichiometry", questions: 18, answerKey: { earned: 7, available: 15 }, selfMarked: { earned: 6, available: 10 } }],
    },
    {
      // Written answers still to self-mark: the self-marked marks are "so far", with no percentage.
      id: "rs-29f",
      kind: "test",
      assessment: "as-7d03",
      version: "v1",
      title: "Custom test: Electricity and magnetism",
      subject: "Physics",
      code: "0625",
      day: d("2026-12-03"),
      timed: false,
      answerKey: { earned: 6, available: 10 },
      selfMarked: { earned: 4, available: 8, awaiting: 6 },
      topics: [{ name: "Electricity and magnetism", questions: 14, answerKey: { earned: 6, available: 10 }, selfMarked: { earned: 4, available: 8, awaiting: 6 } }],
    },
    {
      // The earlier attempt of the Paper 2 mock: same version, compared by answer key.
      id: "rs-27d",
      kind: "mock",
      assessment: "as-6e1d",
      version: "v3",
      title: "Paper 2 mock",
      subject: "Physics",
      code: "0625",
      day: d("2026-11-26"),
      timed: true,
      answerKey: { earned: 26, available: 40 },
      topics: [
        { name: "Motion, forces and energy", questions: 12, answerKey: { earned: 7, available: 12 } },
        { name: "Thermal physics", questions: 8, answerKey: { earned: 5, available: 8 } },
        { name: "Waves", questions: 8, answerKey: { earned: 5, available: 8 } },
        { name: "Electricity and magnetism", questions: 10, answerKey: { earned: 7, available: 10 } },
        { name: "Space physics", questions: 2, answerKey: { earned: 2, available: 2 } },
      ],
    },
    {
      // The earlier attempt of the Stoichiometry test, on an earlier version: never compared.
      id: "rs-22b",
      kind: "test",
      assessment: "as-2b7f",
      version: "v1",
      title: "Custom test: Stoichiometry",
      subject: "Chemistry",
      code: "0620",
      day: d("2026-11-04"),
      timed: false,
      answerKey: { earned: 5, available: 12 },
      topics: [{ name: "Stoichiometry", questions: 12, answerKey: { earned: 5, available: 12 } }],
    },
  ],
  activity: [
    { day: d("2026-12-10"), kind: "mock", text: "Finished a mock: Physics 0625 Paper 2" },
    { day: d("2026-12-10"), kind: "video", text: "Watched a video lesson: Electricity and magnetism · Physics 0625" },
    { day: d("2026-12-08"), kind: "mock", text: "Finished a mock: Mathematics 0580 Paper 4" },
    { day: d("2026-12-08"), kind: "note", text: "Completed a topic note: Algebra and graphs · Mathematics 0580" },
    { day: d("2026-12-07"), kind: "test", text: "Finished a custom test: Stoichiometry · Chemistry 0620" },
    { day: d("2026-12-07"), kind: "mcq", text: "Answered 12 multiple-choice questions · Mathematics 0580" },
    { day: d("2026-12-07"), kind: "questions", text: "Marked 7 written questions · Mathematics 0580" },
    { day: d("2026-12-07"), kind: "mcq", text: "Answered 10 multiple-choice questions · Physics 0625" },
    { day: d("2026-12-07"), kind: "questions", text: "Marked 6 written questions · Physics 0625" },
    { day: d("2026-12-07"), kind: "mcq", text: "Answered 8 multiple-choice questions · Chemistry 0620" },
    { day: d("2026-12-07"), kind: "questions", text: "Marked 3 written questions: Electrochemistry · Chemistry 0620" },
  ],
  earlier: AISHA_EARLIER,
};

const LEO: ChildRecord = {
  week: { start: d("2026-12-07"), studied: [d("2026-12-09"), d("2026-12-12")] },
  marked: { answerKey: 12, selfMarked: 9 },
  subjects: [
    {
      name: "Mathematics",
      code: "9709",
      course: { done: 6, total: 48 },
      resources: { videosWatched: 2, notesCompleted: 0 },
      topics: [
        { name: "Quadratics", answerKey: { earned: 20, available: 24, questions: 6 } },
        { name: "Functions", answerKey: { earned: 9, available: 14, questions: 4 } },
        { name: "Differentiation", selfMarked: { earned: 10, available: 18, questions: 3 } },
        { name: "Integration", answerKey: { earned: 3, available: 6, questions: 2 } },
      ],
    },
    {
      name: "Physics",
      code: "9702",
      // The course's number of lessons isn't known here: only the lessons watched show (1D.4).
      course: { done: 8, total: null },
      resources: { videosWatched: 1, notesCompleted: 1 },
      topics: [
        { name: "Kinematics", answerKey: { earned: 11, available: 15, questions: 5 } },
        { name: "Dynamics", answerKey: { earned: 8, available: 9, questions: 3 } },
        { name: "Waves" },
      ],
    },
    {
      name: "Economics",
      code: "9708",
      course: null,
      resources: { videosWatched: 0, notesCompleted: 1 },
      topics: [
        { name: "Basic economic ideas", selfMarked: { earned: 14, available: 20, questions: 4 } },
        { name: "The price system", selfMarked: { earned: 5, available: 8, questions: 2 } },
      ],
    },
  ],
  results: [
    {
      id: "rs-52b",
      kind: "mock",
      assessment: "as-c58a",
      version: "v1",
      title: "Paper 1 mock",
      subject: "Mathematics",
      code: "9709",
      day: d("2026-12-12"),
      timed: true,
      selfMarked: { earned: 52, available: 75 },
      topics: [
        { name: "Quadratics", questions: 3, selfMarked: { earned: 14, available: 16 } },
        { name: "Functions", questions: 3, selfMarked: { earned: 12, available: 18 } },
        { name: "Differentiation", questions: 3, selfMarked: { earned: 15, available: 22 } },
        { name: "Integration", questions: 2, selfMarked: { earned: 11, available: 19 } },
      ],
    },
    {
      id: "rs-49d",
      kind: "mock",
      assessment: "as-4a18",
      version: "v1",
      title: "Paper 1 mock",
      subject: "Physics",
      code: "9702",
      day: d("2026-12-09"),
      timed: true,
      answerKey: { earned: 27, available: 40 },
      topics: [
        { name: "Kinematics", questions: 14, answerKey: { earned: 11, available: 14 } },
        { name: "Dynamics", questions: 12, answerKey: { earned: 9, available: 12 } },
        { name: "Waves", questions: 14, answerKey: { earned: 7, available: 14 } },
      ],
    },
    {
      // The earlier attempt of the Mathematics Paper 1 mock: same version, compared by self-marked marks.
      id: "rs-44e",
      kind: "mock",
      assessment: "as-c58a",
      version: "v1",
      title: "Paper 1 mock",
      subject: "Mathematics",
      code: "9709",
      day: d("2026-11-21"),
      timed: true,
      selfMarked: { earned: 47, available: 75 },
      topics: [
        { name: "Quadratics", questions: 3, selfMarked: { earned: 13, available: 16 } },
        { name: "Functions", questions: 3, selfMarked: { earned: 10, available: 18 } },
        { name: "Differentiation", questions: 3, selfMarked: { earned: 14, available: 22 } },
        { name: "Integration", questions: 2, selfMarked: { earned: 10, available: 19 } },
      ],
    },
  ],
  activity: [
    { day: d("2026-12-12"), kind: "mock", text: "Finished a mock: Mathematics 9709 Paper 1" },
    { day: d("2026-12-12"), kind: "questions", text: "Marked 3 written questions: Differentiation · Mathematics 9709" },
    { day: d("2026-12-12"), kind: "questions", text: "Marked 6 written questions · Economics 9708" },
    { day: d("2026-12-09"), kind: "mock", text: "Finished a mock: Physics 9702 Paper 1" },
    { day: d("2026-12-09"), kind: "mcq", text: "Answered 8 multiple-choice questions · Physics 9702" },
    { day: d("2026-12-09"), kind: "mcq", text: "Answered 4 multiple-choice questions: Functions · Mathematics 9709" },
  ],
  earlier: LEO_EARLIER,
};

/*
 * One subject, little practice so far and no course (1D.4): study recorded from 25 November, nothing
 * this week, a little in the two weeks before.
 */
const NOOR: ChildRecord = {
  week: { start: d("2026-12-07"), studied: [] },
  marked: { answerKey: 0, selfMarked: 0 },
  subjects: [
    {
      name: "Biology",
      code: "0610",
      course: null,
      resources: { videosWatched: 1, notesCompleted: 1 },
      topics: [
        { name: "Cell structure", answerKey: { earned: 3, available: 4, questions: 2 } },
        { name: "Biological molecules", answerKey: { earned: 4, available: 6, questions: 3 } },
        { name: "Enzymes", selfMarked: { earned: 1, available: 3, questions: 1 } },
        { name: "Plant nutrition" },
        { name: "Human nutrition" },
      ],
    },
  ],
  results: [],
  activity: [],
  since: d("2026-11-25"),
  earlier: NOOR_EARLIER,
};

export const SAMPLE_FAMILY: SampleFamily = {
  note: "Synthetic guardian fixture: names, links and study records are made up.",
  weeksNote: SAMPLE_WEEKS_NOTE,
  guardian: { name: "Sam Morgan", initials: "SM", address: "sam.morgan@example.com" },
  children: [
    {
      id: "lk-7f3a9c2e",
      name: "Aisha",
      board: "CAIE",
      level: "IGCSE",
      subjects: [
        { name: "Mathematics", code: "0580" },
        { name: "Physics", code: "0625" },
        { name: "Chemistry", code: "0620" },
      ],
      label: "Parent",
      linkedSince: d("2026-09-14"),
    },
    {
      id: "lk-b41d06f8",
      name: "Leo",
      board: "CAIE",
      level: "A Level",
      subjects: [
        { name: "Mathematics", code: "9709" },
        { name: "Physics", code: "9702" },
        { name: "Economics", code: "9708" },
      ],
      label: "Guardian",
      linkedSince: d("2026-10-02"),
    },
    {
      id: "lk-2c9e5a71",
      name: "Maya",
      board: "CAIE",
      level: "IGCSE",
      subjects: [
        { name: "Mathematics", code: "0580" },
        { name: "Biology", code: "0610" },
      ],
      label: "Parent",
      linkedSince: d("2026-12-11"),
    },
    {
      // Linked only when the reviewer simulates this student accepting the waiting request.
      id: "lk-e81d4f30",
      name: "Jonah",
      board: "CAIE",
      level: "IGCSE",
      subjects: [
        { name: "Mathematics", code: "0580" },
        { name: "Computer Science", code: "0478" },
      ],
      label: "Parent",
      linkedSince: d("2026-12-13"),
    },
    // Added in 1D.4, after the earlier children so their order stays the same.
    {
      // One subject and little practice yet (1D.4, the "One subject" scenario).
      id: "lk-3d6f1b94",
      name: "Noor",
      board: "CAIE",
      level: "IGCSE",
      subjects: [{ name: "Biology", code: "0610" }],
      label: "Parent",
      linkedSince: d("2026-11-25"),
    },
    {
      // Linked, with no subjects chosen yet (1D.4, the "No subjects" scenario).
      id: "lk-90a4c7e2",
      name: "Kofi",
      board: "CAIE",
      level: "IGCSE",
      subjects: [],
      label: "Guardian",
      linkedSince: d("2026-12-09"),
    },
  ],
  pending: { id: "rq-5d20e7", address: "j.sample@example.com", sent: d("2026-12-12"), label: "Parent" },
  pendingStudent: "lk-e81d4f30",
  notAccepted: { id: "rq-a93c1b", address: "r.sample@example.com", sent: d("2026-11-20"), label: "Guardian", closed: d("2026-12-04") },
  history: {
    "lk-7f3a9c2e": [
      { day: d("2026-09-12"), kind: "requested" },
      { day: d("2026-09-14"), kind: "accepted" },
    ],
    "lk-b41d06f8": [{ day: d("2026-10-02"), kind: "code" }],
    "lk-2c9e5a71": [
      { day: d("2026-12-10"), kind: "checkout" },
      { day: d("2026-12-11"), kind: "verified" },
    ],
    "lk-3d6f1b94": [
      { day: d("2026-11-24"), kind: "requested" },
      { day: d("2026-11-25"), kind: "accepted" },
    ],
    "lk-90a4c7e2": [{ day: d("2026-12-09"), kind: "code" }],
    "lk-e81d4f30": [],
  },
  sharesLess: { linkId: "lk-7f3a9c2e", shared: ["practice", "days"] },
  // Made-up one-time link codes (letters and digits that can't be misread). Expired and used codes
  // answer exactly like a wrong one.
  codes: [
    { code: "K7QM4TRX", linkId: "lk-2c9e5a71", state: "valid" },
    { code: "P4XD7HNA", linkId: "lk-7f3a9c2e", state: "valid" },
    { code: "T3WN8RFA", linkId: "lk-b41d06f8", state: "expired" },
    { code: "B9PH6CJE", linkId: "lk-e81d4f30", state: "used" },
  ],
  // Invitations made after a student's Student Plan purchase (1D.3B): opaque tokens, made up.
  invitations: [
    // A first-time parent: no account at this address yet.
    { token: "iv-4f9c2a7e1b", linkId: "lk-2c9e5a71", address: "p.sample@example.com", sent: d("2026-12-12"), label: "Parent", state: "open" },
    // The sample guardian's own address: the account is reused, never duplicated.
    { token: "iv-8d31b6c05e", linkId: "lk-2c9e5a71", address: "sam.morgan@example.com", sent: d("2026-12-12"), label: "Parent", state: "open" },
    { token: "iv-1a7e5d9c33", linkId: "lk-e81d4f30", address: "p.sample@example.com", sent: d("2026-11-20"), label: "Guardian", state: "expired" },
    { token: "iv-6b2f80c4d9", linkId: "lk-2c9e5a71", address: "p.sample@example.com", sent: d("2026-12-01"), label: "Parent", state: "used" },
    // 1D.6: an invitation to the sample guardian's own address that ran out of time (shown under Children).
    { token: "iv-5c0e93a8f2", linkId: "lk-e81d4f30", address: "sam.morgan@example.com", sent: d("2026-11-16"), label: "Parent", state: "expired" },
  ],
  signInCodes: { works: "123456", expired: "111111" },
  records: { "lk-7f3a9c2e": AISHA, "lk-b41d06f8": LEO, "lk-2c9e5a71": null, "lk-3d6f1b94": NOOR, "lk-90a4c7e2": null, "lk-e81d4f30": null },
  // Student Plans the sample children hold (1D.3C). Aisha holds two, one subject each: the one this
  // guardian bought, and one someone else bought (who, and the price, are never shown). Leo's ended
  // plan is from an earlier session. Maya and Jonah hold none. 30 June 2027 is the confirmed access
  // end of every current plan (`PLAN_ACCESS_UNTIL`); the ended plan's date is made up.
  plans: {
    "lk-7f3a9c2e": [
      { id: "sp-3c81a0", planId: "plus", subject: "Mathematics 0580", subjectId: "mathematics-0580", status: "active", accessUntil: d("2027-06-30"), purchaseRef: "DEMO-GD4-81KC" },
      { id: "sp-9e27d4", planId: "pro", subject: "Physics 0625", subjectId: "physics-0625", status: "active", accessUntil: d("2027-06-30") },
    ],
    "lk-b41d06f8": [{ id: "sp-51f6b2", planId: "plus", subject: "Mathematics 9709", subjectId: "mathematics-9709", status: "ended", accessUntil: d("2026-06-30") }],
  },
  // What the sample guardian bought: the plan checkout's own keys, so the lines and total come from
  // `planQuote` (made-up reference and day; no payment ever happened).
  guardianPurchases: [
    {
      ref: "DEMO-GD4-81KC",
      purchaser: "sam.morgan@example.com",
      linkId: "lk-7f3a9c2e",
      day: d("2026-12-02"),
      receiptEmail: "sam.morgan@example.com",
      choice: {
        board: "caie",
        level: "igcse",
        plan: "plus",
        subject: "mathematics-0580",
        variants: "+caie-igcse-mathematics-0580-predicted-papers~0580-pred-2027-feb-mar-v2-pkg-basic",
        includes:
          "caie-igcse-mathematics-0580-compiled-past-papers~0580-yr-y5-p1-v1,caie-igcse-mathematics-0580-topical-papers~0580-top-y3-p1-v1,caie-igcse-mathematics-0580-notes-and-books",
      },
    },
  ],
  // Sample academic updates (1D.6, proposed examples): new results, by id only. Their words are written
  // when the guardian reads them, from what the student shares then (components/parent/notifications.ts).
  resultUpdates: [
    { id: "nt-7a41c2", linkId: "lk-7f3a9c2e", resultId: "rs-41a" },
    { id: "nt-3c88e0", linkId: "lk-7f3a9c2e", resultId: "rs-38c" },
    { id: "nt-b52d17", linkId: "lk-b41d06f8", resultId: "rs-52b" },
    { id: "nt-49f6a3", linkId: "lk-b41d06f8", resultId: "rs-49d" },
  ],
  // The sample guardian last read their notifications on 9 December 2026: later ones are unread.
  notificationsReadUpTo: d("2026-12-09"),
  asOf: d("2026-12-13"),
};
