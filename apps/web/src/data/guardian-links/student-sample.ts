import { isoDate } from "@/lib/calendar-date";
import { EMPTY_GUARDIAN_BOOK, type Actor, type GuardianBook, type RelationshipLabel, type ShareCategory, type StudentParty } from "@/lib/guardian-links/contract";
import { guardianKeyFor, relationshipAction, type RelationshipAction } from "@/lib/guardian-links/lifecycle";
import type { SampleGuardian, StudentSample } from "@/lib/guardian-links/sample";

/*
 * SYNTHETIC FIXTURE (Phase 1B.12B, PD3): the parents and guardians a sample student sees in their
 * Account settings. Every name, address, code, order reference and date is made up, and only the
 * fixture environment loads this file (lib/guardian-links/sample.ts). Each scenario is built by
 * running the same lifecycle the section uses, step by step, from an empty book, so a sample can
 * never be in a state the real rules couldn't reach. The sample day is 8 Dec 2026 (the learner's).
 */

const NOTE = "Synthetic student-side guardian fixture: names, addresses, codes and links are made up.";

function guardian(name: string, address: string, label: RelationshipLabel): SampleGuardian {
  return { key: guardianKeyFor(address), name, address, label };
}

const ROSA = guardian("Rosa Calder", "rosa.calder@example.com", "Parent");
const DANIEL = guardian("Daniel Osei", "daniel.osei@example.com", "Guardian");
const PRIYA = guardian("Priya Nair", "priya.nair@example.com", "Parent");
const TOM = guardian("Tom Reyes", "tom.reyes@example.com", "Guardian");
const INES = guardian("Ines Laurent", "ines.laurent@example.com", "Parent");
const MARCO = guardian("Marco Bell", "marco.bell@example.com", "Guardian");
const OLA = guardian("Ola Mensah", "ola.mensah@example.com", "Parent");

/** Sample checkout invitations: made-up tokens and demo order references, never in the checkout's own list. */
const INVITE_OPEN = { id: "iv-s6e1a40c2d", address: "lena.calder@example.com", orderRef: "DEMO-GL-7Q2K" } as const;
const INVITE_LAPSED = { id: "iv-s3b9d17e5a", address: "j.reyes@example.com", orderRef: "DEMO-GL-2M8P" } as const;
const INVITE_CANCELLED = { id: "iv-s8c2f06b41", address: "k.nair@example.com", orderRef: "DEMO-GL-5R4T" } as const;

const ALL: readonly ShareCategory[] = ["practice", "results", "completion", "days", "finished"];

type Step = readonly [action: RelationshipAction, actor: Actor, day: string, time?: string];

const request = (id: string, who: SampleGuardian, day: string): Step => [{ type: "request", id, guardian: who, label: who.label }, "guardian", day];

const STEPS = {
  rosa: [request("rq-a41c7e", ROSA, "2026-12-01"), [{ type: "accept", id: "rq-a41c7e", sharing: ALL }, "student", "2026-12-02"]],
  daniel: [
    [{ type: "make-code", code: "D9KP3WQX", made: "2026-12-04T18:10", sharing: ["practice", "completion"] }, "student", "2026-12-04", "18:10"],
    [{ type: "enter-code", code: "D9KP3WQX", guardian: DANIEL, label: DANIEL.label }, "guardian", "2026-12-04", "19:02"],
  ],
  priya: [request("rq-b72e19", PRIYA, "2026-12-06")],
  tom: [request("rq-c90d4f", TOM, "2026-12-07")],
  code: [[{ type: "make-code", code: "H4RT8NVE", made: "2026-12-08T09:15", sharing: ALL }, "student", "2026-12-08", "09:15"]],
  invitation: [[{ type: "checkout-invite", ...INVITE_OPEN, sent: isoDate("2026-12-08") }, "system", "2026-12-08"]],
  history: [
    [{ type: "make-code", code: "M3XQ7KFA", made: "2026-11-01T17:00", sharing: ALL }, "student", "2026-11-01", "17:00"],
    [{ type: "enter-code", code: "M3XQ7KFA", guardian: OLA, label: OLA.label }, "guardian", "2026-11-01", "17:40"],
    // Lapses on its own: open until 24 Nov.
    request("rq-d15a83", INES, "2026-11-10"),
    // Lapses on its own: open until 2 Dec, then "not accepted" (SG9).
    [{ type: "checkout-invite", ...INVITE_LAPSED, sent: isoDate("2026-11-18") }, "system", "2026-11-18"],
    [{ type: "end", id: "" }, "guardian", "2026-11-30"],
    [{ type: "checkout-invite", ...INVITE_CANCELLED, sent: isoDate("2026-12-01") }, "system", "2026-12-01"],
    request("rq-e63b20", MARCO, "2026-12-02"),
    [{ type: "cancel-invitation", id: INVITE_CANCELLED.id }, "student", "2026-12-02"],
    [{ type: "decline", id: "rq-e63b20" }, "student", "2026-12-03"],
    // Lapses on its own: works until 6 Dec, 10:00.
    [{ type: "make-code", code: "Q7WC2ZHU", made: "2026-12-05T10:00", sharing: ALL }, "student", "2026-12-05", "10:00"],
  ],
} satisfies Record<string, readonly Step[]>;

const SCENARIOS: Readonly<Record<string, { label: string; steps: readonly Step[] }>> = {
  none: { label: "No parents or guardians", steps: [] },
  one: { label: "One parent linked", steps: STEPS.rosa },
  several: { label: "Two linked, each seeing different things", steps: [...STEPS.rosa, ...STEPS.daniel] },
  request: { label: "A request waiting, with one parent linked", steps: [...STEPS.rosa, ...STEPS.priya] },
  code: { label: "A code made, not used yet", steps: STEPS.code },
  invitation: { label: "A checkout invitation open", steps: STEPS.invitation },
  history: { label: "Ended and not accepted", steps: STEPS.history },
  all: {
    label: "Every state at once",
    steps: [...STEPS.history, ...STEPS.rosa, ...STEPS.daniel, ...STEPS.priya, ...STEPS.tom, ...STEPS.code, ...STEPS.invitation],
  },
};

/** Runs the steps through the lifecycle. A refused step is a broken sample, never silently skipped. */
function build(scenario: string, student: StudentParty): GuardianBook {
  // In time order (a stable sort keeps same-moment steps as written), so a later code never stops an earlier one's history.
  const at = ([, , day, time = "09:00"]: Step) => `${day}T${time}`;
  const steps = [...(SCENARIOS[scenario] ?? SCENARIOS.none!).steps].sort((a, b) => at(a).localeCompare(at(b)));
  return steps.reduce<GuardianBook>((book, [action, actor, day, time = "09:00"]) => {
    // Ola's link is the one the history ends; its id is only known once the code made it.
    const resolved: RelationshipAction =
      action.type === "end" && !action.id ? { type: "end", id: book.relationships.find((item) => item.kind === "link" && item.guardian.key === OLA.key)?.id ?? "" } : action;
    const result = relationshipAction(book, resolved, { actor, today: isoDate(day), now: `${day}T${time}`, student });
    if (result.outcome.kind === "refused" || result.outcome.kind === "code-failed") throw new Error(`Sample step refused: ${resolved.type} on ${day}`);
    return result.book;
  }, EMPTY_GUARDIAN_BOOK);
}

const GUARDIANS: readonly SampleGuardian[] = [ROSA, DANIEL, PRIYA, TOM, INES, MARCO, OLA];
const SAMPLE_KEYS = new Set(GUARDIANS.map((item) => item.key));
const SAMPLE_INVITES = new Set<string>([INVITE_OPEN.id, INVITE_LAPSED.id, INVITE_CANCELLED.id]);

export const STUDENT_SAMPLE: StudentSample = {
  note: NOTE,
  guardians: GUARDIANS,
  scenarios: Object.entries(SCENARIOS).map(([id, { label }]) => ({ id, label })),
  // Two linked guardians and nothing waiting, so the sample Home stays as approved; a reviewer picks
  // "A request waiting" in the simulation to see the Home notice and the review screen.
  defaultScenario: "several",
  build,
  isSample: (rel) => SAMPLE_KEYS.has(rel.guardian.key) || SAMPLE_INVITES.has(rel.id),
};
