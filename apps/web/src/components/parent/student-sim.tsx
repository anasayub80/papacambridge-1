"use client";

import type { SampleFamily, ShareCategory } from "@/data/parent/model";
import { Checkbox } from "@papacambridge/ui/checkbox";
import { useEffect, useState } from "react";
import { loadSampleFamily } from "./family";
import { formatCode, sampleStudentFor } from "./links";
import { useParentUi } from "./parent-context";
import { SHARE_CATEGORIES, sharedFor } from "./sharing";

const CODE_STATES: Record<SampleFamily["codes"][number]["state"], string> = {
  valid: "works",
  expired: "expired",
  used: "already used",
};

/**
 * Reviewer-only: what the student does in their own account, which the Student Portal will hold and
 * this phase does not build (G28). Development builds with fixtures only (each page repeats both
 * literal checks at its import). It answers requests, lists the sample link codes, narrows what one
 * student shares with this guardian (G21) and ends a link from the student's side (G16). In this tab
 * only; nothing is sent, saved or authorised.
 */
export function StudentSim({ linkId }: { linkId?: string }) {
  const { view, act, announce } = useParentUi();
  const [family, setFamily] = useState<SampleFamily | null>(null);
  useEffect(() => {
    let live = true;
    loadSampleFamily().then((value) => live && setFamily(value));
    return () => {
      live = false;
    };
  }, []);
  if (!family || view.status !== "signed-in") return null;
  const child = linkId ? view.linked.find((item) => item.id === linkId) : undefined;
  const shared = child ? sharedFor(view.sharing, child.id) : [];

  const toggle = (category: ShareCategory, on: boolean) => {
    if (!child) return;
    const next = on ? [...shared, category] : shared.filter((item) => item !== category);
    act({ type: "student-share", linkId: child.id, shared: next });
  };

  return (
    <aside className="gd-sim" aria-labelledby="gd-sim-title">
      <p className="gd-sim__tag">Reviewer only · not part of the portal</p>
      <h2 id="gd-sim-title" className="gd-sim__title">
        Simulate the student’s side
      </h2>
      <p className="gd-sim__note">
        Stands in for the student’s own account, which this phase doesn’t build. Changes last in this tab until you reload or pick another scenario. Nothing is sent.
      </p>

      {child ? (
        <>
          <fieldset className="gd-sim__set">
            <legend className="gd-sim__k">What {child.name} shares with you</legend>
            {SHARE_CATEGORIES.map((category) => {
              const id = `gd-sim-${category.id}`;
              return (
                <div key={category.id} className="gd-sim__check">
                  <Checkbox id={id} checked={shared.includes(category.id)} onCheckedChange={(on) => toggle(category.id, on)} />
                  <label htmlFor={id}>{category.label}</label>
                </div>
              );
            })}
          </fieldset>
          <div className="gd-sim__set">
            <p className="gd-sim__k">{child.name} removes you</p>
            <button
              type="button"
              className="gd-rev__opt"
              onClick={() => {
                act({ type: "student-end", linkId: child.id });
                announce(`Simulated: ${child.name} ended the link.`);
              }}
            >
              End the link as {child.name}
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="gd-sim__set">
            <p className="gd-sim__k">Requests waiting</p>
            {view.pending.length ? (
              <ul className="gd-sim__list">
                {view.pending.map((request) => {
                  const student = sampleStudentFor(view, family, request.id);
                  return (
                    <li key={request.id}>
                      <span className="gd-sim__what">{request.address}</span>
                      <span className="gd-rev__opts">
                        <button
                          type="button"
                          className="gd-rev__opt"
                          disabled={!student}
                          onClick={() => {
                            act({ type: "student-accept", id: request.id });
                            announce(`Simulated: ${student?.name ?? "the student"} accepted.`);
                          }}
                        >
                          {student ? `Accept as ${student.name}` : "No sample student left"}
                        </button>
                        <button type="button" className="gd-rev__opt" onClick={() => act({ type: "student-decline", id: request.id })}>
                          Decline
                        </button>
                        <button type="button" className="gd-rev__opt" onClick={() => act({ type: "expire", id: request.id })}>
                          Let it expire
                        </button>
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="gd-sim__note">None. Send one from Link a child.</p>
            )}
          </div>
          <div className="gd-sim__set">
            <p className="gd-sim__k">Link codes students made (sample)</p>
            <ul className="gd-sim__list">
              {family.codes.map((code) => {
                const student = family.children.find((item) => item.id === code.linkId);
                return (
                  <li key={code.code}>
                    <span className="gd-sim__what gd-sim__code">{formatCode(code.code)}</span>
                    <span>
                      {CODE_STATES[code.state]}
                      {code.state === "valid" && student ? `, links ${student.name}` : ""}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </>
      )}
    </aside>
  );
}

/** Reviewer-only: the sample one-time codes for guardian sign-in and invitations (no email is sent). */
export function SampleSignInCodes() {
  const [family, setFamily] = useState<SampleFamily | null>(null);
  useEffect(() => {
    let live = true;
    loadSampleFamily().then((value) => live && setFamily(value));
    return () => {
      live = false;
    };
  }, []);
  if (!family) return null;
  return (
    <aside className="gd-sim" aria-label="Sample codes (reviewer only)">
      <p className="gd-sim__tag">Reviewer only · not part of the portal</p>
      <p className="gd-sim__note">
        No email is sent. Sample code <b className="gd-sim__code">{family.signInCodes.works}</b> works; <b className="gd-sim__code">{family.signInCodes.expired}</b> has expired; any other code is wrong.
      </p>
    </aside>
  );
}
