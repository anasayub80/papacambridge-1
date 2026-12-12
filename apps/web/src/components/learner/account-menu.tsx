"use client";

import { routes } from "@/lib/routes";
import { Menu, MenuItem, MenuLabel, MenuSeparator } from "@papacambridge/ui/menu";
import { ChevronsUpDown, CircleHelp, Globe, LogOut, Receipt, ShieldCheck, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useLearnerUi, useMaybeLearner } from "./learner-context";
import { proSummary } from "./sidebar";

/**
 * The account menu: who is signed in (demo), personal details, security, orders and receipts, help,
 * the public site and sign out. Settings and Pro are in the sidebar (and the phone More sheet) only,
 * so no destination appears twice in the shell (1B.11B).
 *
 * `placement="bar"`: the avatar in the phone top bar. `placement="side"`: the sidebar footer (the
 * reference dashboard's account block: avatar, name and the Pro line, opening upwards; the icon
 * rail shows the avatar alone). Only one of them shows at a time, so the shell has one account menu.
 */
export function AccountMenu({ placement = "bar" }: { placement?: "bar" | "side" }) {
  const router = useRouter();
  const session = useMaybeLearner();
  const { signOut } = useLearnerUi();
  const name = session?.account.name ?? "";
  const initial = name.trim().charAt(0).toUpperCase() || "·";
  const line = proSummary(session);
  const label = session ? `Account menu, ${name}` : "Account menu";

  const trigger =
    placement === "side" ? (
      <button type="button" className="lsb__acct" aria-label={session ? `${label}, ${line}` : label} data-tip={name || "Account"}>
        <span className="lsb__avatar" aria-hidden="true">
          {session ? initial : ""}
        </span>
        <span className="lsb__who" aria-hidden="true">
          <span className="lsb__name">{session ? name : <span className="lsb__skel" />}</span>
          <span className="lsb__detail">
            <span className="lsb__dot" data-state={session?.accessState ?? "free"} />
            <span className="lsb__detail-text">{line}</span>
          </span>
        </span>
        <ChevronsUpDown className="lsb__selector" width={16} height={16} strokeWidth={2} aria-hidden="true" />
      </button>
    ) : (
      <button type="button" className="ltb__me" aria-label={label}>
        <span className="ltb__avatar" aria-hidden="true">
          {session ? initial : ""}
        </span>
      </button>
    );

  return (
    <Menu align={placement === "side" ? "start" : "end"} side={placement === "side" ? "top" : "bottom"} trigger={trigger}>
      {session ? (
        <MenuLabel>
          <span className="ltb__who">
            <b>{session.account.name}</b>
            <span>{session.account.email}</span>
            <span>
              {proSummary(session)} · <span className="ltb__demo">Demo account</span>
            </span>
          </span>
        </MenuLabel>
      ) : null}
      <MenuSeparator />
      <MenuItem onClick={() => router.push(routes.learnSettings("account"))}>
        <UserRound width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
        Personal details
      </MenuItem>
      <MenuItem onClick={() => router.push(routes.learnSettings("security"))}>
        <ShieldCheck width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
        Security
      </MenuItem>
      <MenuItem onClick={() => router.push(routes.learnOrders())}>
        <Receipt width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
        Orders and receipts
      </MenuItem>
      <MenuItem onClick={() => router.push(routes.help())}>
        <CircleHelp width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
        Help centre
      </MenuItem>
      <MenuItem onClick={() => router.push("/")}>
        <Globe width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
        PapaCambridge website
      </MenuItem>
      <MenuSeparator />
      <MenuItem onClick={signOut}>
        <LogOut width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
        Sign out of demo
      </MenuItem>
    </Menu>
  );
}
