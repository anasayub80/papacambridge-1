"use client";

import Link from "next/link";
import { ChildHeadSkeleton, NotAvailable } from "./child-overview";
import { childHref, getAccountDestination, getChildSection, portalTitle, PORTAL_NAME, type AccountDestinationId, type ChildSectionId, type PlannedDestination } from "./nav-config";
import { useParentUi } from "./parent-context";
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

/** A child's section that a later subphase builds: honest, nothing pretends to work. */
export function PlannedChildSection({ linkId, section }: { linkId: string; section: ChildSectionId }) {
  const { childAccess } = useParentUi();
  const access = childAccess(linkId);
  const item = getChildSection(section);
  const name = access.status === "ready" ? access.link.name : null;
  usePortalTitle(name ? portalTitle(item.label, name) : null);
  if (access.status === "unavailable") return <NotAvailable />;
  if (access.status === "loading") return <ChildHeadSkeleton />;
  const planned = item.planned!;
  return (
    <div className="gd-plannedpage">
      <PageHead
        eyebrow={`${access.link.name} · ${access.link.board} · ${access.link.level}`}
        title={item.label}
        tags={<PlannedTag phase={planned.phase} />}
        lede={`Not built yet: ${item.label} for each child comes in Phase ${planned.phase}. Nothing on this page works yet.`}
      />
      <PlannedBody planned={planned} back={{ href: childHref(linkId), label: `${access.link.name}’s overview` }} />
    </div>
  );
}

/** Children, Notifications and Settings: account-level destinations planned for 1D.3 and 1D.6. */
export function PlannedAccountPage({ id }: { id: AccountDestinationId }) {
  const destination = getAccountDestination(id);
  usePortalTitle(portalTitle(destination.label));
  return (
    <div className="gd-plannedpage">
      <PageHead
        eyebrow={PORTAL_NAME}
        title={destination.label}
        tags={<PlannedTag phase={destination.planned.phase} />}
        lede={`Not built yet: ${destination.label} comes in Phase ${destination.planned.phase}. Nothing on this page works yet.`}
      />
      <PlannedBody planned={destination.planned} back={{ href: "/parent", label: "Portal home" }} />
    </div>
  );
}
