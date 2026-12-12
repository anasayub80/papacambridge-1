"use client";

import { STAFF_ROLES } from "@/data/admin/roles";
import { ADMIN_NAV, getNavItem, previewShows, type AdminNavId } from "./nav-config";
import { PageHeader } from "./page-parts";

/**
 * A module that is not built yet (Phase 1C.1): which phase adds it, what it will hold and which
 * models it builds on, and which proposed roles would use it. No data, no controls that pretend
 * to work.
 */
export function PlannedModule({ id }: { id: AdminNavId }) {
  const item = getNavItem(id);
  const planned = item.planned;
  if (!planned) return null;
  const group = ADMIN_NAV.find((entry) => entry.items.some((entry) => entry.id === id))?.title ?? "Account";
  const roles = STAFF_ROLES.filter((role) => previewShows(item, role.id)).map((role) => role.label);
  return (
    <div className="aplanned">
      <PageHeader
        eyebrow={group}
        title={item.label}
        lede={`Planned for Phase ${planned.phase}. Not built yet: nothing on this page works and no data is shown.`}
        actions={<span className="tag">Planned · {planned.phase}</span>}
      />
      <h2>What it will hold</h2>
      <ul>
        {planned.holds.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <h2>Built on today’s models</h2>
      <p>{planned.models}</p>
      <h2>Proposed roles</h2>
      <p>{roles.join(", ")}. In production the server decides who can open it; this preview only hides it from other roles.</p>
    </div>
  );
}
