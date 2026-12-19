"use client";

import { Checkbox } from "@papacambridge/ui/checkbox";
import type { GuardianParty, Relationship } from "@/lib/guardian-links/contract";
import { activeCode, guardianKeyFor, studentSees, type RelationshipAction } from "@/lib/guardian-links/lifecycle";
import { saveBook, savePreview, type GuardianLinksPreview } from "@/lib/guardian-links/student-store";
import { useState } from "react";
import type { GuardianLinks } from "./use-guardian-links";

/*
 * Reviewer only (Phase 1B.12B, T21, SG21 option A): stands in for the parent's or guardian's own
 * account, which this page never is. Development builds with fixtures only: every importer repeats
 * the literal `NODE_ENV !== "production" && PC_FIXTURES === "1"` check, so no production build has
 * it, not even one built with the Parent / Guardian prototype. Each action runs through the same
 * lifecycle as the student's, as the guardian or as time passing, in this tab only. Nothing is sent.
 */

const SECTIONS: readonly { id: GuardianLinksPreview["sections"]; label: string }[] = [
  { id: "ready", label: "Loaded" },
  { id: "loading", label: "Still loading" },
  { id: "error", label: "Failed" },
];

/** "p.sample@example.com" → "P Sample": a name for an address nobody named (a real checkout invitation). */
function nameFromAddress(address: string): string {
  const local = address.split("@")[0] ?? address;
  return local
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part[0]!.toUpperCase() + part.slice(1))
    .join(" ");
}

export function GuardianSim({ links, focus }: { links: GuardianLinks; focus?: string }) {
  const { sample, book, today, now, owner, student, preview } = links;
  const [said, setSaid] = useState("");
  if (!sample) return null;

  const states = book.relationships.map((rel) => ({ rel, state: studentSees(rel, today) }));
  const waiting = states.filter((item) => item.state === "waiting").map((item) => item.rel);
  const open = states.filter((item) => item.state === "open").map((item) => item.rel);
  const linked = states.filter((item) => item.state === "linked").map((item) => item.rel);
  const code = activeCode(book, now);
  const busyKeys = new Set([...waiting, ...linked].map((rel) => rel.guardian.key));
  const free = sample.guardians.filter((guardian) => !busyKeys.has(guardian.key));
  const next = free[0] ?? null;

  const run = (action: RelationshipAction, actor: "guardian" | "system", text: string) => {
    const result = links.act(action, actor);
    setSaid(result.ok ? `Simulated: ${text}` : result.outcome.kind === "code-failed" ? "Simulated: that code doesn’t work (the guardian sees one neutral answer)." : "Not allowed from this state: nothing changed.");
  };

  /** The invited address's holder, once they have proved it: a sample name, or one made from the address. */
  const asGuardian = (rel: Relationship): GuardianParty => {
    const address = rel.guardian.address;
    const known = sample.guardians.find((guardian) => guardian.address === address);
    return { key: guardianKeyFor(address), name: known?.name ?? nameFromAddress(address), address };
  };

  const ordered = focus && focus !== "code" ? [...linked].sort((a, b) => Number(b.id === focus) - Number(a.id === focus)) : linked;

  return (
    <aside className="gl-sim" aria-labelledby="gl-sim-title">
      <p className="gl-sim__tag">Reviewer only · not part of the portal</p>
      <h2 id="gl-sim-title" className="gl-sim__title">
        Simulate the guardian&rsquo;s side
      </h2>
      <p className="gl-sim__note">
        Stands in for the parent&rsquo;s or guardian&rsquo;s own account. Changes last in this tab, for this demo account only. Nothing is sent.
      </p>
      <p className="sr-only" role="status" aria-live="polite">
        {said}
      </p>
      {said ? <p className="gl-sim__said">{said}</p> : null}

      <div className="gl-sim__set" role="group" aria-labelledby="gl-sim-scenario">
        <p className="gl-sim__k" id="gl-sim-scenario">
          Scenario (sample, made up)
        </p>
        <div className="gl-sim__opts">
          {sample.scenarios.map((scenario) => (
            <button
              key={scenario.id}
              type="button"
              className="gl-sim__opt"
              aria-pressed={preview.scenario === scenario.id}
              onClick={() => {
                saveBook(owner, sample.build(scenario.id, student));
                savePreview({ scenario: scenario.id });
                setSaid(`Scenario: ${scenario.label}.`);
              }}
            >
              {scenario.label}
            </button>
          ))}
        </div>
      </div>

      <div className="gl-sim__set" role="group" aria-labelledby="gl-sim-sections">
        <p className="gl-sim__k" id="gl-sim-sections">
          Sections on the Parents and guardians page
        </p>
        <div className="gl-sim__opts">
          {SECTIONS.map((option) => (
            <button key={option.id} type="button" className="gl-sim__opt" aria-pressed={preview.sections === option.id} onClick={() => savePreview({ sections: option.id })}>
              {option.label}
            </button>
          ))}
        </div>
        <div className="gl-sim__check">
          <Checkbox id="gl-sim-fail" checked={preview.failNext} onCheckedChange={(on) => savePreview({ failNext: on })} />
          <label htmlFor="gl-sim-fail">Make the student&rsquo;s next action fail once</label>
        </div>
      </div>

      <div className="gl-sim__set">
        <p className="gl-sim__k">As a parent or guardian</p>
        <ul className="gl-sim__list">
          <li>
            <span className="gl-sim__what">A new request</span>
            {next ? (
              <button
                type="button"
                className="gl-sim__opt"
                onClick={() =>
                  run(
                    { type: "request", id: `rq-${guardianKeyFor(`${next.address}|${book.relationships.length}`).slice(3, 9)}`, guardian: next, label: next.label },
                    "guardian",
                    `${next.name} sent a request.`,
                  )
                }
              >
                Send a request as {next.name}
              </button>
            ) : (
              <span>Every sample guardian is linked or waiting.</span>
            )}
          </li>
          {waiting.map((rel) => (
            <li key={rel.id}>
              <span className="gl-sim__what">{rel.guardian.name}&rsquo;s request</span>
              <button type="button" className="gl-sim__opt" onClick={() => run({ type: "cancel-request", id: rel.id }, "guardian", `${rel.guardian.name} cancelled their request.`)}>
                Cancel it as {rel.guardian.name}
              </button>
              <button type="button" className="gl-sim__opt" onClick={() => run({ type: "expire", id: rel.id }, "system", "the request expired.")}>
                Let it expire
              </button>
            </li>
          ))}
          <li>
            <span className="gl-sim__what">Your code</span>
            {code ? (
              <>
                {next ? (
                  <button
                    type="button"
                    className="gl-sim__opt"
                    onClick={() => run({ type: "enter-code", code: code.code, guardian: next, label: next.label }, "guardian", `${next.name} entered your code.`)}
                  >
                    Enter it as {next.name}
                  </button>
                ) : null}
                {linked[0] ? (
                  <button
                    type="button"
                    className="gl-sim__opt"
                    onClick={() =>
                      run(
                        { type: "enter-code", code: code.code, guardian: linked[0]!.guardian, label: linked[0]!.label },
                        "guardian",
                        `${linked[0]!.guardian.name}, already linked, entered it: nothing new, and the code is spent.`,
                      )
                    }
                  >
                    Enter it as {linked[0].guardian.name} (already linked)
                  </button>
                ) : null}
                <button type="button" className="gl-sim__opt" onClick={() => run({ type: "expire-code" }, "system", "your code expired.")}>
                  Let it expire
                </button>
              </>
            ) : (
              <span>No code works now. Make one on Link with a code.</span>
            )}
          </li>
          {open.map((rel) => {
            const guardian = asGuardian(rel);
            return (
              <li key={rel.id}>
                <span className="gl-sim__what">Invitation to {rel.guardian.address}</span>
                <button
                  type="button"
                  className="gl-sim__opt"
                  onClick={() => run({ type: "accept-invitation", id: rel.id, guardian, label: "Parent" }, "guardian", `${guardian.name} confirmed the address and accepted.`)}
                >
                  Accept as {guardian.name}
                </button>
                <button type="button" className="gl-sim__opt" onClick={() => run({ type: "decline-invitation", id: rel.id }, "guardian", "the invitation was declined.")}>
                  Decline
                </button>
                <button type="button" className="gl-sim__opt" onClick={() => run({ type: "expire", id: rel.id }, "system", "the invitation expired.")}>
                  Let it expire
                </button>
              </li>
            );
          })}
          {ordered.map((rel) => (
            <li key={rel.id}>
              <span className="gl-sim__what">{rel.guardian.name}</span>
              <button type="button" className="gl-sim__opt" onClick={() => run({ type: "end", id: rel.id }, "guardian", `${rel.guardian.name} ended the link.`)}>
                End the link as {rel.guardian.name}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
