"use client";

import { useBoard, useBoardPastPapersHref } from "@/context/board-provider";
import { useCart } from "@/context/cart-provider";
import { useSearch } from "@/context/search-provider";
import { BrandMark } from "@papacambridge/ui";
import { ChevronDown, Menu, Search, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { GlobalSearchModal } from "../search/global-search";
import { BoardSelector } from "./board-selector";
import { CartDrawer } from "./cart-drawer";
import { MobileNavDrawer } from "./mobile-nav-drawer";
import { MenuLinkText } from "./menu-link-text";
import { NAV_ORDER, STUDENT_PLANS_LINK, navMenus, publicSection, type NavMenu, type NavMenuId } from "./nav-data";
import { PlansIcon } from "./plans-icon";
import { ProfileMenu } from "./profile-menu";
import { ThemeToggle } from "./theme-toggle";

const canHover = () => window.matchMedia?.("(hover: hover)").matches ?? false;

/**
 * 74px bar that scrolls away with the page (the Tickring header, restored 12 Dec 2026). Four menus
 * and the Plans link last, in the owner's order (14 Dec 2026). A menu opens on click (and on hover
 * where the device can hover) into a full-width drawer flush under the bar, its links starting under
 * the trigger, as on Tickring. Each drawer follows its trigger in the DOM (a disclosure), so Tab goes
 * from the trigger into its links; it closes once focus leaves both. The current section is
 * underlined. The one header for every regular page, the learner and account pages included (owner
 * brief, 14 Dec 2026); only full-window workspaces (the paper reader and the like) and the focused
 * sign-in and checkout screens have their own bars.
 */
export function PublicHeader() {
  const { selectedBoard } = useBoard();
  const pastPapersHref = useBoardPastPapersHref();
  const { count, openCart } = useCart();
  const pathname = usePathname();
  const { isOpen: searchOpen, initialQuery, openSearch, setSearchOpen } = useSearch();

  const [open, setOpen] = useState<NavMenuId | null>(null);
  // Moving from one open menu to another swaps the drawer's links at full height, as on Tickring,
  // instead of closing one drawer and opening the next.
  const [switching, setSwitching] = useState(false);
  const [indent, setIndent] = useState(20);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const triggers = useRef<Partial<Record<NavMenuId, HTMLButtonElement | null>>>({});
  const contents = useRef<Partial<Record<NavMenuId, HTMLDivElement | null>>>({});

  const menus = navMenus(selectedBoard, pastPapersHref);
  const section = publicSection(pathname);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen((current) => {
        if (current) triggers.current[current]?.focus();
        return null;
      });
      setSwitching(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const show = (id: NavMenuId | null) => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setSwitching(Boolean(id && open && open !== id));
    setOpen(id);
    if (!id) return;
    // A one-column menu starts under its trigger (Tickring). A menu with columns (Past Papers,
    // More) starts under the first menu, so its columns sit under the navigation
    // instead of running to the window's right edge. Either way it stays 20px inside the window.
    const multi = (menus.find((menu) => menu.id === id)?.groups.length ?? 1) > 1;
    const anchor = (multi ? triggers.current.papers : null) ?? triggers.current[id];
    const content = contents.current[id];
    if (!anchor) return;
    const width = content?.offsetWidth ?? 0;
    setIndent(Math.max(20, Math.min(anchor.getBoundingClientRect().left, document.documentElement.clientWidth - width - 20)));
  };
  const hoverOpen = (id: NavMenuId | null) => {
    if (canHover()) show(id);
  };
  const hoverClose = () => {
    if (!canHover()) return;
    closeTimer.current = setTimeout(() => show(null), 150);
  };
  const close = () => show(null);

  const drawer = (menu: NavMenu) => (
    <div
      id={`gh-menu-${menu.id}`}
      className={`gh__menu${open === menu.id ? " is-open" : ""}`}
      onMouseEnter={() => open === menu.id && hoverOpen(menu.id)}
      inert={open !== menu.id}
    >
      <div className="gh__menu-clip">
        <div className="gh__menu-list" style={{ paddingLeft: indent }} role="group" aria-label={menu.label}>
          <div
            className="gh__menu-cols"
            ref={(el) => {
              contents.current[menu.id] = el;
            }}
          >
            {menu.groups.map((group) => (
              <ul className="gh__menu-col" key={group.label ?? group.items[0]?.label}>
                {group.label ? (
                  <li className="gh__menu-group" style={{ ["--i" as string]: 0 }}>
                    {group.label}
                  </li>
                ) : null}
                {group.items.map((link, i) => (
                  <li key={link.label} style={{ ["--i" as string]: i + 1 }}>
                    <Link href={link.href} onClick={close}>
                      <MenuLinkText link={link} />
                    </Link>
                  </li>
                ))}
                {group.more ? (
                  <li className="gh__menu-more" style={{ ["--i" as string]: group.items.length + 1 }}>
                    <Link href={group.more.href} onClick={close}>
                      {group.more.label}
                    </Link>
                  </li>
                ) : null}
              </ul>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
  const cartLabel = `Open cart (${count} ${count === 1 ? "item" : "items"})`;
  const plansCurrent = section === "plans";

  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <header className={`gh${open ? " is-open" : ""}${switching ? " is-switching" : ""}`} onMouseLeave={hoverClose}>
        <div className="gh__bar">
          <Link className="gh__brand" href="/" aria-label="PapaCambridge home">
            <BrandMark />
          </Link>

          <nav className="gh__nav" aria-label="Primary navigation">
            <ul>
              {NAV_ORDER.map((id) => {
                if (id === "plans") {
                  // Student Plans is a plain link to the plans page: no menu, no chevron.
                  return (
                    <li key={id}>
                      <Link
                        className={`gh__link gh__plans${plansCurrent ? " is-current" : ""}`}
                        href={STUDENT_PLANS_LINK.href}
                        aria-current={plansCurrent ? (pathname === STUDENT_PLANS_LINK.href ? "page" : "true") : undefined}
                        onMouseEnter={() => hoverOpen(null)}
                        onClick={close}
                      >
                        <PlansIcon />
                        {STUDENT_PLANS_LINK.label}
                      </Link>
                    </li>
                  );
                }
                const menu = menus.find((m) => m.id === id);
                if (!menu) return null;
                const isOpen = open === menu.id;
                const current = menu.id === section;
                return (
                  <li
                    key={menu.id}
                    onBlur={(event) => {
                      if (isOpen && !event.currentTarget.contains(event.relatedTarget as Node | null)) close();
                    }}
                  >
                    <button
                      type="button"
                      ref={(el) => {
                        triggers.current[menu.id] = el;
                      }}
                      className={`gh__link${isOpen ? " is-open" : ""}${current ? " is-current" : ""}`}
                      aria-current={current ? "true" : undefined}
                      aria-expanded={isOpen}
                      aria-controls={`gh-menu-${menu.id}`}
                      onClick={() => show(isOpen ? null : menu.id)}
                      onMouseEnter={() => hoverOpen(menu.id)}
                    >
                      {menu.label}
                      <ChevronDown width={20} height={20} strokeWidth={2} aria-hidden="true" />
                    </button>
                    {drawer(menu)}
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="gh__actions">
            <BoardSelector align="end" />
            <button
              type="button"
              className="icon-btn gh__search"
              aria-label="Open search"
              title="Search (⌘K)"
              onClick={() => openSearch()}
            >
              <Search width={20} height={20} strokeWidth={2} aria-hidden="true" />
            </button>
            <span className="gh__theme">
              <ThemeToggle />
            </span>
            <button type="button" className="icon-btn gh__cart" aria-label={cartLabel} title="Cart" onClick={openCart}>
              <ShoppingBag width={20} height={20} strokeWidth={2} aria-hidden="true" />
              {count > 0 ? (
                <span className="icon-btn__count" aria-hidden="true">
                  {count}
                </span>
              ) : null}
            </button>
            {/* The profile icon replaces "My learning" (owner brief, 14 Dec 2026): dashboard, purchases
                and account when signed in (demo accounts only), sign in otherwise. At every width. */}
            <ProfileMenu />
            <button
              type="button"
              className="gh__burger"
              aria-label="Open navigation menu"
              aria-haspopup="dialog"
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen(true)}
            >
              <Menu width={24} height={24} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>
      {open ? <div className="gh__scrim" aria-hidden="true" onClick={close} /> : null}

      <GlobalSearchModal open={searchOpen} onOpenChange={setSearchOpen} initialQuery={initialQuery} />
      <MobileNavDrawer
        open={mobileMenuOpen}
        onOpenChange={setMobileMenuOpen}
        onOpenSearch={() => openSearch()}
      />
      <CartDrawer />
    </>
  );
}
