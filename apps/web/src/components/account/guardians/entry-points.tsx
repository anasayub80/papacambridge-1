"use client";

import { routes } from "@/lib/routes";
import { studentSees } from "@/lib/guardian-links/lifecycle";
import { UserRoundCheck, UsersRound } from "lucide-react";
import Link from "next/link";
import { Row } from "../rows";
import { asYour } from "./copy";
import { useGuardianLinks } from "./use-guardian-links";

/*
 * Where a student finds Parents and guardians (Phase 1B.12B, SG1, SG3), loaded only in builds with
 * the Parent / Guardian prototype (each importer repeats the literal check): the Settings overview's
 * row with a live value, and one line on the Dashboard while a request waits for an answer.
 */

function useCounts() {
  const links = useGuardianLinks();
  const states = links.book.relationships.map((rel) => ({ rel, state: studentSees(rel, links.today) }));
  const waiting = states.filter((item) => item.state === "waiting").sort((a, b) => (a.rel.sent < b.rel.sent ? -1 : 1));
  const linked = states.filter((item) => item.state === "linked").length;
  return { links, waiting, linked };
}

/** The Settings overview's row: "No one linked", "2 linked" or "2 linked · 1 request waiting". */
export function GuardiansRow() {
  const { links, waiting, linked } = useCounts();
  const value =
    links.status === "loading"
      ? "Who can see how your studies are going"
      : [linked ? `${linked} linked` : "No one linked", waiting.length ? `${waiting.length} ${waiting.length === 1 ? "request" : "requests"} waiting` : null].filter(Boolean).join(" · ");
  return <Row icon={UsersRound} label="Parents and guardians" value={value} note="Who can see how your studies are going, and what each one sees" href={routes.learnGuardians()} />;
}

/** One line on the Dashboard while a request waits (SG3); nothing otherwise. */
export function GuardianRequestNotice() {
  const { links, waiting } = useCounts();
  if (links.status !== "ready" || !waiting.length) return null;
  const first = waiting[0]!.rel;
  const name = first.guardian.name ?? first.guardian.address;
  return (
    <p className="lnotice">
      <UserRoundCheck width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
      <span>
        {waiting.length === 1 ? (
          <>
            <b>{name}</b> asked to link {asYour(first.label)}.
          </>
        ) : (
          <>
            <b>{waiting.length} parents or guardians</b> asked to link with you.
          </>
        )}
      </span>
      <Link
        className="lnotice__go"
        href={waiting.length === 1 ? routes.learnGuardianRequest(first.id) : routes.learnGuardians()}
        aria-label={waiting.length === 1 ? `Review ${name}’s request` : "Review the requests"}
      >
        Review
      </Link>
    </p>
  );
}
