"use client";

import { useTheme } from "@/context/theme-provider";
import { Menu, MenuItem, MenuLabel, MenuRadioGroup, MenuSeparator } from "@papacambridge/ui/menu";
import type { ThemePreference } from "@papacambridge/theme";
import { Globe, LogOut, Settings, UsersRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { getAccountDestination } from "./nav-config";
import { useParentUi } from "./parent-context";
import { PlannedTag } from "./parts";

const THEMES: ReadonlyArray<{ value: ThemePreference; label: string }> = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

/**
 * The guardian's account menu (1D.1 §6): the sample guardian, Children and Settings (both planned),
 * the colour theme with System, the public website, and Sign out, unavailable because guardian
 * sign-in does not exist yet. The name is a labelled sample, never a sign-in.
 */
export function AccountMenu() {
  const { view } = useParentUi();
  const { preference, setPreference } = useTheme();
  const router = useRouter();
  if (view.status !== "signed-in" || !view.guardian) return null;
  const { guardian } = view;
  const children = getAccountDestination("children");
  const settings = getAccountDestination("settings");
  return (
    <Menu
      align="end"
      trigger={
        <button type="button" className="gd-ib gd-me" aria-label={`Account menu, ${guardian.name}, sample guardian`}>
          <span className="gd-avatar" aria-hidden="true">
            {guardian.initials}
          </span>
        </button>
      }
    >
      <MenuLabel>
        <span className="gd-who">
          <b>{guardian.name}</b>
          <span>Sample guardian, not a sign-in</span>
        </span>
      </MenuLabel>
      <MenuSeparator />
      <MenuItem onClick={() => router.push(children.href)}>
        <UsersRound width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
        <span className="gd-mi gd-mi--row">
          {children.label}
          <PlannedTag phase={children.planned.phase} />
        </span>
      </MenuItem>
      <MenuItem onClick={() => router.push(settings.href)}>
        <Settings width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
        <span className="gd-mi gd-mi--row">
          {settings.label}
          <PlannedTag phase={settings.planned.phase} />
        </span>
      </MenuItem>
      <MenuSeparator />
      <MenuRadioGroup label="Theme" value={preference} onValueChange={(next) => setPreference(next)} options={THEMES} />
      <MenuSeparator />
      <MenuItem onClick={() => router.push("/")}>
        <Globe width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
        PapaCambridge website
      </MenuItem>
      <MenuItem disabled>
        <LogOut width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
        Sign out (no guardian sign-in yet)
      </MenuItem>
    </Menu>
  );
}
