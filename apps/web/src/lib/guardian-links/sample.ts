import type { GuardianBook, GuardianParty, Relationship, RelationshipLabel, StudentParty } from "./contract";

/*
 * The student side's synthetic parents and guardians (Phase 1B.12B, PD3), loaded only in the
 * fixture environment: the literal check below is folded at build time, so an ordinary build never
 * contains the sample. Without fixtures a demo account starts with no links (the real empty state).
 * The sample is named apart from the guardian portal's sample family, so no sync between the two
 * portals is implied.
 */

export interface SampleGuardian extends GuardianParty {
  readonly name: string;
  readonly label: RelationshipLabel;
}

export interface SampleScenario {
  readonly id: string;
  /** What the reviewer picks, in plain words. */
  readonly label: string;
}

export interface StudentSample {
  /** Shown wherever the sample appears. */
  readonly note: string;
  readonly guardians: readonly SampleGuardian[];
  readonly scenarios: readonly SampleScenario[];
  /** The sample student's starting scenario. */
  readonly defaultScenario: string;
  /** One scenario's book for this student, built by the same lifecycle the section uses. */
  build(scenario: string, student: StudentParty): GuardianBook;
  /** Whether a record comes from the sample (its guardian or its invitation is made up). */
  isSample(rel: Relationship): boolean;
}

let sample: Promise<StudentSample> | null = null;

/** The sample, in the fixture environment only; null everywhere else. */
export function loadStudentSample(): Promise<StudentSample> | null {
  if (process.env.PC_FIXTURES === "1") {
    sample ??= import("@/data/guardian-links/student-sample").then((module) => module.STUDENT_SAMPLE);
    return sample;
  }
  return null;
}
