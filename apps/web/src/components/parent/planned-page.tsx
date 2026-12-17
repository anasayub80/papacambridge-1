"use client";

import Link from "next/link";
import { getAccountDestination, portalTitle, PORTAL_NAME, type AccountDestinationId, type PlannedDestination } from "./nav-config";
import { PageHead, PlannedTag, usePortalTitle } from "./parts";

function PlannedBody({ planned, back }: { planned: PlannedDestination; back: { href: string; label: string } }) {
  return (
    <>
      <section className="gd-sec" aria-labelledby="gd-planned-title">
        <h2 id="gd-planned-title" className="gd-sec__title">
          What this page will hold
        </h2>
        <ul className="gd-planned">
          {planned.holds.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
      <p className="gd-planned__back">
        <Link className="btn btn--outline btn--sm" href={back.href}>
          {back.label}
        </Link>
      </p>
    </>
  );
}

/** Notifications and Settings: account-level destinations planned for 1D.6. */
export function PlannedAccountPage({ id }: { id: AccountDestinationId }) {
  const destination = getAccountDestination(id);
  const planned = destination.planned!;
  usePortalTitle(portalTitle(destination.label));
  return (
    <div className="gd-plannedpage">
      <PageHead
        eyebrow={PORTAL_NAME}
        title={destination.label}
        tags={<PlannedTag phase={planned.phase} />}
        lede={`Not built yet: ${destination.label} comes in Phase ${planned.phase}. Nothing on this page works yet.`}
      />
      <PlannedBody planned={planned} back={{ href: "/parent", label: "Portal home" }} />
    </div>
  );
}
