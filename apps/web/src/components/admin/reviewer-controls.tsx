"use client";

import { STAFF_ROLES, type StaffRoleId } from "@/data/admin/roles";
import { NavPopover, useRadioGroup } from "@papacambridge/ui";
import { useAdminUi, type AdminDataFixture } from "./admin-context";

const DATA: readonly AdminDataFixture[] = ["ready", "loading", "error", "empty"];
const DATA_LABELS: Record<AdminDataFixture, string> = { ready: "Loaded", loading: "Loading", error: "Lists fail", empty: "Empty" };
const ROLE_IDS = STAFF_ROLES.map((role) => role.id);
const ROLE_LABELS = Object.fromEntries(STAFF_ROLES.map((role) => [role.id, role.label])) as Record<StaffRoleId, string>;

function Choice<T extends string>({ label, values, value, labels, onChange }: { label: string; values: readonly T[]; value: T; labels: Record<T, string>; onChange: (next: T) => void }) {
  const radio = useRadioGroup({ values, value, onChange });
  return (
    <div className="arev__set">
      <p className="arev__k">{label}</p>
      <div className="arev__opts" role="radiogroup" aria-label={label}>
        {values.map((item) => (
          <button key={item} type="button" className="arev__opt" {...radio(item)} onClick={() => onChange(item)}>
            {labels[item]}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Reviewer-only controls behind the top bar's "Prototype" label (development builds only): preview
 * what each proposed role would see, and simulate loading, failed and empty sections. They change
 * this tab's preview, never an account, and the role preview is never authorization.
 */
export function ReviewerControls() {
  const { role, data, setPreview } = useAdminUi();
  return (
    <NavPopover
      align="end"
      trigger={
        <button type="button" className="aproto" aria-label="Prototype: reviewer controls">
          <span className="adot" aria-hidden="true" />
          Prototype
        </button>
      }
    >
      <div className="arev">
        <p className="arev__title">Reviewer controls</p>
        <p className="arev__note">Development builds only. Sample data; nothing is saved or sent. The role preview hides what a role would not use; it is not a permission.</p>
        <Choice label="Role preview" values={ROLE_IDS} value={role} labels={ROLE_LABELS} onChange={(next) => setPreview({ role: next })} />
        <Choice label="Sections" values={DATA} value={data} labels={DATA_LABELS} onChange={(next) => setPreview({ data: next })} />
      </div>
    </NavPopover>
  );
}
