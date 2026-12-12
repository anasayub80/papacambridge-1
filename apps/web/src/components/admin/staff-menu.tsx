"use client";

import { getRole, SAMPLE_STAFF } from "@/data/admin/roles";
import { Menu, MenuItem, MenuLabel, MenuSeparator } from "@papacambridge/ui/menu";
import { ChevronsUpDown, Globe, LogOut, Settings } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAdminUi } from "./admin-context";
import { ADMIN_SETTINGS } from "./nav-config";

/**
 * The staff account menu: the sample staff member and the previewed role, Settings (kept out of
 * the sidebar), the public website, and sign-out, which is unavailable because no staff sign-in
 * exists. `side`: the sidebar footer block (avatar alone in the rail). `bar`: the avatar in the
 * top bar below 960px, where the sidebar is hidden. Only one shows at a time.
 */
export function StaffMenu({ placement }: { placement: "side" | "bar" }) {
  const router = useRouter();
  const { role } = useAdminUi();
  const roleLabel = getRole(role).label;
  const label = `Staff account menu, ${SAMPLE_STAFF.name}, ${roleLabel} preview`;
  const trigger =
    placement === "side" ? (
      <button type="button" className="asb__acct" aria-label={label} data-tip={SAMPLE_STAFF.name}>
        <span className="aavatar" aria-hidden="true">
          {SAMPLE_STAFF.initials}
        </span>
        <span className="asb__who" aria-hidden="true">
          <span className="asb__name">{SAMPLE_STAFF.name}</span>
          <span className="asb__role">{roleLabel} · preview</span>
        </span>
        <ChevronsUpDown width={16} height={16} strokeWidth={2} aria-hidden="true" />
      </button>
    ) : (
      <button type="button" className="aib atb__me" aria-label={label}>
        <span className="aavatar" aria-hidden="true" style={{ width: 32, height: 32 }}>
          {SAMPLE_STAFF.initials}
        </span>
      </button>
    );
  return (
    <Menu align={placement === "side" ? "start" : "end"} side={placement === "side" ? "top" : "bottom"} trigger={trigger}>
      <MenuLabel>
        <span className="ame__who">
          <b>{SAMPLE_STAFF.name}</b>
          <span>{roleLabel} (preview, not a sign-in)</span>
        </span>
      </MenuLabel>
      <MenuSeparator />
      <MenuItem onClick={() => router.push(ADMIN_SETTINGS.href)}>
        <Settings width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
        Settings
      </MenuItem>
      <MenuItem onClick={() => router.push("/")}>
        <Globe width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
        PapaCambridge website
      </MenuItem>
      <MenuSeparator />
      <MenuItem disabled>
        <LogOut width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
        Sign out (no staff sign-in yet)
      </MenuItem>
    </Menu>
  );
}
