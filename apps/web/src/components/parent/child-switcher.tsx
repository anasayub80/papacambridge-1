"use client";

import { Menu, MenuItem, MenuLabel, MenuSeparator } from "@papacambridge/ui/menu";
import { Check, ChevronsUpDown, UsersRound } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { getAccountDestination, locationLinkId, parentLocation, switchChildHref } from "./nav-config";
import { useParentUi } from "./parent-context";

/**
 * The child switcher (1D.1 §6): the primary context, in the top bar. It lists every linked child
 * with board and level, then "All children" (two or more) and Manage children. Switching keeps the
 * current section; the shell announces the new child. Pending and ended links never appear here.
 */
export function ChildSwitcher() {
  const { view } = useParentUi();
  const pathname = usePathname();
  const router = useRouter();
  if (view.status === "loading") return <span className="gd-switch gd-switch--wait pc-shimmer" aria-hidden="true" />;
  if (view.status !== "signed-in") return null;

  const linkId = locationLinkId(parentLocation(pathname));
  const current = linkId ? (view.linked.find((child) => child.id === linkId) ?? null) : null;
  const several = view.linked.length > 1;
  const triggerText = current ? current.name : view.linked.length === 0 ? "No children linked" : several ? "All children" : view.linked[0]!.name;
  const context = current ? `${current.board} · ${current.level}` : null;
  const manage = getAccountDestination("children");

  return (
    <Menu
      align="start"
      trigger={
        <button
          type="button"
          className="gd-switch"
          // Starts with the words it shows (WCAG 2.5.3 Label in Name, 1D.7 PQA-015), so "Aisha" said aloud finds it.
          aria-label={current ? `${current.name}, ${current.board} ${current.level}, switch child` : `${triggerText}, choose a child`}
        >
          <span className="gd-switch__name">{triggerText}</span>
          {/* A space between the name and the board, as the page reads it (a flex container doesn't draw it). */}
          {context ? <> <span className="gd-switch__ctx">{context}</span></> : null}
          <ChevronsUpDown width={16} height={16} strokeWidth={2} aria-hidden="true" />
        </button>
      }
    >
      <MenuLabel>
        Your children <span className="tag tag--amber gd-menu-tag">Sample</span>
      </MenuLabel>
      {view.linked.length === 0 ? (
        <MenuItem disabled>No linked children yet</MenuItem>
      ) : (
        view.linked.map((child) => (
          <MenuItem key={child.id} onClick={() => router.push(switchChildHref(pathname, child.id))}>
            <span className="gd-mi">
              <span className="gd-mi__name">{child.name}</span>
              <span className="gd-mi__sub">
                {child.board} · {child.level}
              </span>
            </span>
            {current?.id === child.id ? <Check width={18} height={18} strokeWidth={2.2} aria-label="Current" className="gd-mi__check" /> : null}
          </MenuItem>
        ))
      )}
      {several ? (
        <MenuItem onClick={() => router.push("/parent")}>
          <UsersRound width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
          All children
        </MenuItem>
      ) : null}
      <MenuSeparator />
      <MenuItem onClick={() => router.push(manage.href)}>Manage children</MenuItem>
    </Menu>
  );
}
