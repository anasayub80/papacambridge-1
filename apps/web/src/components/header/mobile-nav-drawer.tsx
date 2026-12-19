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
import { NAV_ORDER, navMenus } from "./nav-data";
import { PlansIcon } from "./plans-icon";
import { WithPremiumMark } from "./premium-mark";
import { PROFILE_GROUPS, WISHLIST_LINK } from "./profile-menu";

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

  // The same menus and groups as the header, Plans (the board's levels) last with its sparkle. A menu
  // with columns (Past Papers, More) lays them side by side from 720px, as the header drawer does, and
  // stacks them on phones; premium headings and links carry the same crown (owner brief, 18 Dec 2026).
  // Names only, at the menus' own type size (owner brief, 19 Dec 2026): no description lines and no
  // icons (the Features menu's icons are the header drawer's); weight, spacing and indentation set the
  // levels apart (site.css). A menu's own "All …" links (Features) follow its columns, as one more group.
  const column = (group: (typeof menus)[number]["groups"][number]) => (
    <div className="mnav__group" key={group.label ?? group.items[0]?.label}>
      {group.label ? (
        group.href ? (
          <Link className="mnav__group-h" href={group.href} onClick={close}>
            {group.premium ? <WithPremiumMark label={group.label} /> : group.label}
          </Link>
        ) : (
          <p className="mnav__group-h">
            {group.premium ? <WithPremiumMark label={group.label} /> : group.label}
          </p>
        )
      ) : null}
      <div className="mnav__links">
        {group.items.map((link) => (
          <Link key={link.label} href={link.href} onClick={close}>
            <MenuLinkText link={link} namesOnly />
          </Link>
        ))}
      </div>
      {group.more ? (
        <Link className="mnav__more" href={group.more.href} onClick={close}>
          {group.more.label}
        </Link>
      ) : null}
    </div>
  );
  const details = (menu: (typeof menus)[number]) => (
    <details key={menu.id} className={`mnav__menu mnav__menu--${menu.id}`}>
      <summary>
        {menu.id === "plans" ? (
          <span className="mnav__plans">
            <PlansIcon size={22} />
            {menu.label}
          </span>
        ) : (
          menu.label
        )}
        <ChevronDown width={20} height={20} strokeWidth={2} aria-hidden="true" />
      </summary>
      {menu.groups.length > 1 ? (
        <div className="mnav__cols" style={{ ["--cols" as string]: menu.groups.length }}>
          {menu.groups.map(column)}
        </div>
      ) : (
        menu.groups.map(column)
      )}
      {menu.footer ? (
        <div className="mnav__group mnav__group--all">
          {menu.footer.map((link) => (
            <Link key={link.label} className="mnav__more" href={link.href} onClick={close}>
              <MenuLinkText link={link} namesOnly />
            </Link>
          ))}
        </div>
      ) : null}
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
                  {[...PROFILE_GROUPS.flat(), WISHLIST_LINK].map((link) => (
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
                <Link href={WISHLIST_LINK.href} onClick={close}>
                  {WISHLIST_LINK.label}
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
