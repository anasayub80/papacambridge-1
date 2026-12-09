"use client";

import { useBoard, useBoardHomeHref } from "@/context/board-provider";
import { useCart } from "@/context/cart-provider";
import { useSearch } from "@/context/search-provider";
import { isSignedIn, useDemoAccount } from "@/lib/demo-state";
import { routes } from "@/lib/routes";
import { BrandMark } from "@papacambridge/ui";
import { ChevronDown, Menu, Search, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";
import { GlobalSearchModal } from "../search/global-search";
import { BoardSelector } from "./board-selector";
import { CartDrawer } from "./cart-drawer";
import { MobileNavDrawer } from "./mobile-nav-drawer";
import { PRO_HREF, navMenus } from "./nav-data";
import { ThemeToggle } from "./theme-toggle";

type NavItem = { menu: string } | { label: string; href: string; current?: boolean };

const canHover = () => window.matchMedia?.("(hover: hover)").matches ?? false;

/**
 * 74px bar that scrolls away with the page. Menus open on click (and on hover where the
 * device can hover) into a full-width drawer that lists their links under the trigger.
 */
export function PublicHeader() {
  const { board, boardSlug, isBoardRoute } = useBoard();
  const boardHomeHref = useBoardHomeHref();
  const { count, openCart } = useCart();
  const account = useDemoAccount();
  const pathname = usePathname();
  const { isOpen: searchOpen, initialQuery, openSearch, setSearchOpen } = useSearch();

  const [open, setOpen] = useState<string | null>(null);
  // The menu whose links are in the drawer; it stays set while the drawer closes.
  const [shown, setShown] = useState<string | null>(null);
  const [indent, setIndent] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const triggers = useRef<Record<string, HTMLButtonElement | null>>({});

  const menus = navMenus(boardSlug, board.code);
  const order: NavItem[] = [
    { menu: "boards" },
    { label: "Past Papers", href: boardHomeHref, current: isBoardRoute },
    { menu: "resources" },
    { menu: "courses" },
    { label: "Pro", href: PRO_HREF },
  ];

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen((current) => {
        if (current) triggers.current[current]?.focus();
        return null;
      });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const show = (id: string | null) => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setOpen(id);
    if (!id) return;
    setShown(id);
    const trigger = triggers.current[id];
    if (trigger) setIndent(trigger.getBoundingClientRect().left);
  };
  const hoverOpen = (id: string | null) => {
    if (canHover()) show(id);
  };
  const hoverClose = () => {
    if (!canHover()) return;
    closeTimer.current = setTimeout(() => setOpen(null), 150);
  };

  const drawer = menus.find((menu) => menu.id === shown);
  const cartLabel = `Open cart (${count} ${count === 1 ? "item" : "items"})`;

  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <header className={`gh${open ? " is-open" : ""}`} onMouseLeave={hoverClose}>
        <div className="gh__bar">
          <Link className="gh__brand" href="/" aria-label="PapaCambridge home">
            <BrandMark />
          </Link>

          <nav className="gh__nav" aria-label="Primary navigation">
            <ul>
              {order.map((item) => {
                if ("href" in item) {
                  return (
                    <li key={item.label}>
                      <Link
                        className={`gh__link${item.current ? " is-current" : ""}`}
                        href={item.href}
                        aria-current={item.current ? "page" : undefined}
                        onMouseEnter={() => hoverOpen(null)}
                        onClick={() => setOpen(null)}
                      >
                        {item.label}
                      </Link>
                    </li>
                  );
                }
                const menu = menus.find((m) => m.id === item.menu);
                if (!menu) return null;
                const isOpen = open === menu.id;
                return (
                  <li key={menu.id}>
                    <button
                      type="button"
                      ref={(el) => {
                        triggers.current[menu.id] = el;
                      }}
                      className={`gh__link${isOpen ? " is-open" : ""}`}
                      aria-expanded={isOpen}
                      aria-controls="gh-menu"
                      onClick={() => show(isOpen ? null : menu.id)}
                      onMouseEnter={() => hoverOpen(menu.id)}
                    >
                      {menu.label}
                      <ChevronDown width={20} height={20} strokeWidth={2} aria-hidden="true" />
                    </button>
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
            {/* Demo accounts only (Phase 1A.7): signed in, it opens the learner portal prototype (1B.1). */}
            <Link className="gh__cta gh__desk" href={isSignedIn(account) ? routes.learn() : routes.signIn(pathname)}>
              {isSignedIn(account) ? "My learning" : "Sign in"}
            </Link>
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

        <div
          id="gh-menu"
          className={`gh__menu${open ? " is-open" : ""}`}
          onMouseEnter={() => open && hoverOpen(open)}
          onTransitionEnd={(event) => {
            if (event.target === event.currentTarget && !open) setShown(null);
          }}
          inert={!open}
        >
          <div className="gh__menu-clip">
            {drawer ? (
              <ul className="gh__menu-list" style={{ paddingLeft: indent }} key={drawer.id} aria-label={drawer.label}>
                {drawer.groups.map((group, g) => (
                  <Fragment key={group.label ?? g}>
                    {group.label ? (
                      <li className="gh__menu-group" style={{ ["--i" as string]: 0 }}>
                        {group.label}
                      </li>
                    ) : null}
                    {group.items.map((link, i) => (
                      <li key={link.href} style={{ ["--i" as string]: i + 1 }}>
                        <Link href={link.href} onClick={() => setOpen(null)}>
                          {link.label}
                          {link.sub ? <small>{link.sub}</small> : null}
                        </Link>
                      </li>
                    ))}
                  </Fragment>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
      </header>
      {open ? <div className="gh__scrim" aria-hidden="true" onClick={() => setOpen(null)} /> : null}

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
