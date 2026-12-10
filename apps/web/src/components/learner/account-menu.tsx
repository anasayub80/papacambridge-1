"use client";

import { routes } from "@/lib/routes";
import { Menu, MenuItem, MenuLabel, MenuSeparator } from "@papacambridge/ui/menu";
import { CircleHelp, Globe, LogOut, Receipt, ShieldCheck, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useLearnerUi, useMaybeLearner } from "./learner-context";
import { proSummary } from "./sidebar";

/**
 * The account menu in the top bar: who is signed in (demo), personal details, security, orders and
 * receipts, help, the public site and sign out. Settings and Pro are in the sidebar (and the phone
 * More sheet) only, so no destination appears twice in the shell (1B.11B).
 */
export function AccountMenu() {
  const router = useRouter();
  const session = useMaybeLearner();
  const { signOut } = useLearnerUi();
  const name = session?.account.name ?? "";
  const initial = name.trim().charAt(0).toUpperCase() || "·";

  return (
    <Menu
      align="end"
      trigger={
        <button type="button" className="ltb__me" aria-label={session ? `Account menu, ${name}` : "Account menu"}>
          <span className="ltb__avatar" aria-hidden="true">
            {session ? initial : ""}
          </span>
        </button>
      }
    >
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
