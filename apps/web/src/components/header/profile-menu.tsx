"use client";

import { demoAccountStore, isSignedIn, useDemoAccount } from "@/lib/demo-state";
import { routes } from "@/lib/routes";
import { Menu, MenuItem, MenuLabel, MenuSeparator } from "@papacambridge/ui/menu";
import {
  BookOpen,
  CalendarDays,
  ChartLine,
  CircleHelp,
  Gem,
  Heart,
  House,
  Layers,
  Library,
  LogIn,
  LogOut,
  Receipt,
  Settings,
  UserPlus,
  UserRound,
} from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { Fragment } from "react";
import type { LucideIcon } from "lucide-react";

interface ProfileLink {
  readonly id: string;
  readonly label: string;
  readonly href: string;
  readonly icon: LucideIcon;
}

/**
 * Where the profile menu leads a signed-in student (owner brief, 14 Dec 2026: the profile icon replaces
 * "My learning" and the learner sidebar; dashboard, purchases and account all open from here). Groups
 * are divided by a separator: study, planning, account. Every destination is an existing page.
 */
export const PROFILE_GROUPS: readonly (readonly ProfileLink[])[] = [
  [
    { id: "home", label: "Dashboard", href: routes.learn(), icon: House },
    { id: "subjects", label: "My subjects", href: routes.learnSubjects(), icon: BookOpen },
    // Owner brief, 17 Dec 2026: Flashcards reachable from the student's dashboard navigation.
    { id: "flashcards", label: "Flashcards", href: routes.learnFlashcardDecks(), icon: Layers },
    { id: "library", label: "My Library and purchases", href: routes.learnLibrary(), icon: Library },
  ],
  [
    { id: "planner", label: "Study planner", href: routes.learnPlanner(), icon: CalendarDays },
    { id: "progress", label: "My progress", href: routes.learnProgress(), icon: ChartLine },
  ],
  [
    { id: "plan", label: "My Student Plan", href: routes.learnPro(), icon: Gem },
    { id: "orders", label: "Orders and receipts", href: routes.learnOrders(), icon: Receipt },
    { id: "settings", label: "Account settings", href: routes.learnSettings(), icon: Settings },
  ],
];

/**
 * The wishlist, signed in or not (it is kept on this device): in the profile menu and the phone
 * menu as well as the footer (Batch 4B, owner decision D7, 15 Dec 2026).
 */
export const WISHLIST_LINK: ProfileLink = { id: "wishlist", label: "Your wishlist", href: routes.wishlist(), icon: Heart };

/**
 * The header's profile icon (owner brief, 14 Dec 2026), the same on every regular page and at every
 * width. Signed in (demo account): who is signed in, the dashboard, purchases, planning and account
 * pages, help and sign out. Signed out: sign in and create an account. A bare icon in the header's
 * 40px icon button, like search and the cart; the shared menu handles focus, arrows and Escape.
 */
export function ProfileMenu() {
  const router = useRouter();
  const pathname = usePathname();
  const account = useDemoAccount();
  const signedIn = isSignedIn(account);
  const go = (href: string) => router.push(href);

  const signOut = () => {
    // Leave the account pages first, so they never flash their signed-out gate.
    router.push("/");
    demoAccountStore.write(null);
  };

  return (
    <Menu
      align="end"
      trigger={
        <button
          type="button"
          className="icon-btn gh__me"
          aria-label={signedIn ? `Account menu, ${account!.name}` : "Account menu: sign in or create an account"}
          title={signedIn ? "Account" : "Sign in"}
          data-signed-in={signedIn ? "" : undefined}
        >
          <UserRound width={20} height={20} strokeWidth={2} aria-hidden="true" />
        </button>
      }
    >
      {signedIn ? (
        <>
          <MenuLabel>
            <span className="ghm__who">
              <b>{account!.name}</b>
              <span>{account!.email}</span>
              <span className="ghm__demo">Demo account</span>
            </span>
          </MenuLabel>
          {PROFILE_GROUPS.map((group, index) => (
            <Fragment key={group[0]!.id}>
              <MenuSeparator />
              {group.map((link) => {
                const Icon = link.icon;
                return (
                  <MenuItem key={link.id} onClick={() => go(link.href)}>
                    <Icon width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
                    {link.label}
                    {index === 0 && link.id === "home" && pathname === routes.learn() ? <span className="sr-only"> (current page)</span> : null}
                  </MenuItem>
                );
              })}
            </Fragment>
          ))}
          <MenuSeparator />
          <MenuItem onClick={() => go(WISHLIST_LINK.href)}>
            <Heart width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
            {WISHLIST_LINK.label}
          </MenuItem>
          <MenuItem onClick={() => go(routes.help())}>
            <CircleHelp width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
            Help centre
          </MenuItem>
          <MenuItem onClick={signOut}>
            <LogOut width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
            Sign out of demo
          </MenuItem>
        </>
      ) : (
        <>
          <MenuLabel>
            <span className="ghm__who">
              <b>Not signed in</b>
              <span>Sign in to see your dashboard and purchases.</span>
            </span>
          </MenuLabel>
          <MenuSeparator />
          <MenuItem onClick={() => go(routes.signIn(pathname))}>
            <LogIn width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
            Sign in
          </MenuItem>
          <MenuItem onClick={() => go(routes.signUp())}>
            <UserPlus width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
            Create an account
          </MenuItem>
          <MenuSeparator />
          <MenuItem onClick={() => go(WISHLIST_LINK.href)}>
            <Heart width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
            {WISHLIST_LINK.label}
          </MenuItem>
          <MenuItem onClick={() => go(routes.help())}>
            <CircleHelp width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
            Help centre
          </MenuItem>
        </>
      )}
    </Menu>
  );
}
