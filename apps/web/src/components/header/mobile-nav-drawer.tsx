"use client";

import { useBoard, useBoardPastPapersHref, useBoardPicker } from "@/context/board-provider";
import { useCart } from "@/context/cart-provider";
import { useTheme } from "@/context/theme-provider";
import { BOARD_SLUGS, EXAM_BOARDS } from "@/data/boards";
import { demoAccountStore, isSignedIn, useDemoAccount } from "@/lib/demo-state";
import { routes } from "@/lib/routes";
import { BrandMark, ModalDialog, ThemeSwitch, useRadioGroup } from "@papacambridge/ui";
import { ChevronDown, Search, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BoardCheck } from "./board-check";
import { MenuLinkText } from "./menu-link-text";
import { NAV_ORDER, STUDENT_PLANS_LINK, navMenus, publicSection } from "./nav-data";
import { PlansIcon } from "./plans-icon";
import { PROFILE_GROUPS } from "./profile-menu";

export interface MobileNavDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenSearch: () => void;
}

/**
 * Phone and tablet menu: a full-screen sheet from the right with the same destinations as the
 * header, the exam board switch and the theme. A modal dialog, so focus stays inside, Escape
 * closes it and focus returns to the menu button.
 */
export function MobileNavDrawer({ open, onOpenChange, onOpenSearch }: MobileNavDrawerProps) {
  const { selectedBoard } = useBoard();
  const pastPapersHref = useBoardPastPapersHref();
  const { preference, setPreference } = useTheme();
  const { count, openCart } = useCart();
  const pathname = usePathname();
  const router = useRouter();
  const account = useDemoAccount();
  const signedIn = isSignedIn(account);
  // A board change can navigate (board pages, board-scoped listings), so close the menu once a
  // choice is committed; elsewhere the menu's links update in place.
  const picker = useBoardPicker(() => {
    if (/^\/(boards|products|courses|search|pricing)(\/|$)/.test(window.location.pathname)) onOpenChange(false);
  });
  const radioProps = useRadioGroup({
    values: BOARD_SLUGS,
    value: picker.selected,
    onChange: picker.preview,
  });

  const close = () => onOpenChange(false);
  const menus = navMenus(selectedBoard, pastPapersHref);

  const plansCurrent = publicSection(pathname) === "plans";

  // The same menus and groups as the header; Student Plans is a plain link, as in the header.
  const details = (menu: (typeof menus)[number]) => (
    <details key={menu.id} className={`mnav__menu mnav__menu--${menu.id}`}>
      <summary>
        {menu.label}
        <ChevronDown width={20} height={20} strokeWidth={2} aria-hidden="true" />
      </summary>
      {menu.groups.map((group) => (
        <div className="mnav__group" key={group.label ?? group.items[0]?.label}>
          {group.label ? (
            group.href ? (
              <Link className="mnav__group-h" href={group.href} onClick={close}>
                {group.label}
              </Link>
            ) : (
              <p className="mnav__group-h">{group.label}</p>
            )
          ) : null}
          <div className="mnav__links">
            {group.items.map((link) => (
              <Link key={link.label} href={link.href} onClick={close}>
                <MenuLinkText link={link} />
              </Link>
            ))}
          </div>
          {group.more ? (
            <Link className="mnav__more" href={group.more.href} onClick={close}>
              {group.more.label}
            </Link>
          ) : null}
        </div>
      ))}
    </details>
  );

  return (
    <ModalDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Navigation"
      description={selectedBoard ? `Exam board: ${selectedBoard.code}` : "No exam board chosen yet"}
      placement="sheet"
      hideHeader
      className="mnav"
    >
      <div className="mnav__head">
        <Link className="gh__brand" href="/" aria-label="PapaCambridge home" onClick={close}>
          <BrandMark />
        </Link>
        <div className="mnav__end">
          <button
            type="button"
            className="icon-btn"
            aria-label="Open search"
            onClick={() => {
              close();
              onOpenSearch();
            }}
          >
            <Search width={20} height={20} strokeWidth={2} aria-hidden="true" />
          </button>
          <button type="button" className="gh__burger" aria-label="Close navigation menu" onClick={close}>
            <X width={24} height={24} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      </div>

      <nav className="mnav__body" aria-label="Mobile primary navigation">
        {NAV_ORDER.map((id) => {
          if (id === "plans") {
            return (
              <Link
                key={id}
                className="mnav__top mnav__plans"
                href={STUDENT_PLANS_LINK.href}
                aria-current={plansCurrent ? "page" : undefined}
                onClick={close}
              >
                <PlansIcon size={22} />
                {STUDENT_PLANS_LINK.label}
              </Link>
            );
          }
          const menu = menus.find((m) => m.id === id);
          return menu ? details(menu) : null;
        })}

        {/* The profile icon's menu, for phones, where the bar has no room for the icon (owner
            brief, 14 Dec 2026: account, dashboard and purchases open from the profile area). */}
        <details className="mnav__menu mnav__menu--account">
          <summary>
            {signedIn ? "Your account" : "Sign in"}
            <ChevronDown width={20} height={20} strokeWidth={2} aria-hidden="true" />
          </summary>
          {signedIn ? (
            <>
              <div className="mnav__group">
                <p className="mnav__group-h">{`Signed in as ${account!.name} · demo account`}</p>
                <div className="mnav__links">
                  {PROFILE_GROUPS.flat().map((link) => (
                    <Link key={link.id} href={link.href} onClick={close}>
                      {link.label}
                    </Link>
                  ))}
                </div>
              </div>
              <button
                type="button"
                className="mnav__more"
                onClick={() => {
                  close();
                  router.push("/");
                  demoAccountStore.write(null);
                }}
              >
                Sign out of demo
              </button>
            </>
          ) : (
            <div className="mnav__group">
              <div className="mnav__links">
                <Link href={routes.signIn(pathname)} onClick={close}>
                  Sign in
                </Link>
                <Link href={routes.signUp()} onClick={close}>
                  Create an account
                </Link>
              </div>
            </div>
          )}
        </details>

        <div className="mnav__boards">
          <p className="mnav__boards-label">
            <span>Your exam board</span>
            <span>{selectedBoard ? selectedBoard.code : "Not chosen"}</span>
          </p>
          <div role="radiogroup" aria-label="Exam board">
            {EXAM_BOARDS.map((item) => {
              const selected = item.slug === picker.selected;
              return (
                <button
                  key={item.slug}
                  type="button"
                  {...radioProps(item.slug)}
                  onClick={() => picker.commit(item.slug)}
                  className="bchip"
                >
                  {item.code}
                  {selected ? <BoardCheck /> : null}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mnav__boards">
          <p className="mnav__boards-label">
            <span>Appearance</span>
          </p>
          <ThemeSwitch preference={preference} onChange={setPreference} label="Menu color theme" />
        </div>
      </nav>

      {/* The profile icon in the bar holds the whole account menu; the sheet covers the bar, so it
          keeps one way to the dashboard (signed in) or to sign in. */}
      <div className="mnav__foot">
        <button
          type="button"
          className="btn btn--outline"
          onClick={() => {
            close();
            openCart();
          }}
        >
          Cart{count > 0 ? ` (${count})` : ""}
        </button>
        <Link className="btn btn--primary" href={signedIn ? routes.learn() : routes.signIn(pathname)} onClick={close}>
          {signedIn ? "Dashboard" : "Sign in"}
        </Link>
      </div>
    </ModalDialog>
  );
}
