"use client";

import { useBoard, useBoardHomeHref } from "@/context/board-provider";
import { useCart } from "@/context/cart-provider";
import { useSearch } from "@/context/search-provider";
import { isSignedIn, useDemoAccount } from "@/lib/demo-state";
import { routes } from "@/lib/routes";
import { BrandMark } from "@papacambridge/ui";
import { ArrowRight, ChevronDown, Menu, Search, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { GlobalSearchModal } from "../search/global-search";
import { BoardSelector } from "./board-selector";
import { CartDrawer } from "./cart-drawer";
import { MobileNavDrawer } from "./mobile-nav-drawer";
import { PRO_HREF, navMenus, publicSection, type NavMenu, type PublicSection } from "./nav-data";
import { ThemeToggle } from "./theme-toggle";

type NavItem = { menu: NavMenu["id"] } | { label: string; href: string; section: PublicSection };

const canHover = () => window.matchMedia?.("(hover: hover)").matches ?? false;

/**
 * 74px bar that scrolls away with the page. Menus open on click (and on hover where the
 * device can hover) into a compact panel under their trigger (1B.11E): Exam Boards in four
 * columns, Resources in two. The item for the current section is underlined.
 */
export function PublicHeader() {
  const { board, boardSlug } = useBoard();
  const boardHomeHref = useBoardHomeHref();
  const { count, openCart } = useCart();
  const account = useDemoAccount();
  const pathname = usePathname();
  const { isOpen: searchOpen, initialQuery, openSearch, setSearchOpen } = useSearch();

  const [open, setOpen] = useState<string | null>(null);
  // The menu whose links are in the panel; it stays set while the panel closes.
  const [shown, setShown] = useState<string | null>(null);
  const [left, setLeft] = useState(20);
  const panel = useRef<HTMLDivElement | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const triggers = useRef<Record<string, HTMLButtonElement | null>>({});

  const menus = navMenus(boardSlug, board.code);
  const section = publicSection(pathname);
  const order: NavItem[] = [
    { menu: "boards" },
    { label: "Past Papers", href: boardHomeHref, section: "papers" },
    { menu: "resources" },
    { label: "Pro", href: PRO_HREF, section: "pro" },
  ];

  // Start the panel under its trigger, but keep it 20px inside the window.
  useLayoutEffect(() => {
    if (!shown || !panel.current) return;
    const trigger = triggers.current[shown];
    if (!trigger) return;
    const width = panel.current.offsetWidth;
    const start = trigger.getBoundingClientRect().left;
    setLeft(Math.max(20, Math.min(start, window.innerWidth - width - 20)));
  }, [shown]);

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
  };
  const hoverOpen = (id: string | null) => {
    if (canHover()) show(id);
  };
  const hoverClose = () => {
    if (!canHover()) return;
    closeTimer.current = setTimeout(() => setOpen(null), 150);
  };

  const drawer = menus.find((menu) => menu.id === shown);
  const close = () => setOpen(null);
  // The open menu's panel follows its trigger in the DOM (a disclosure), so Tab moves from
  // the trigger straight into its links; it closes once focus leaves the trigger and panel.
  const menuPanel = (
    <div
      id="gh-menu"
      className={`gh__menu${open ? " is-open" : ""}`}
      onMouseEnter={() => open && hoverOpen(open)}
      onTransitionEnd={(event) => {
        if (event.target === event.currentTarget && !open) setShown(null);
      }}
      inert={!open}
    >
      {drawer ? (
        <div ref={panel} className={`gh__panel gh__panel--${drawer.id}`} style={{ left }} role="group" aria-label={drawer.label} key={drawer.id}>
          <div className="gh__cols">
            {drawer.groups.map((group) => (
              <div className="gh__col" key={group.label ?? group.items[0]?.href}>
                {group.label ? (
                  group.href ? (
                    <Link className="gh__col-h gh__col-h--link" href={group.href} onClick={close}>
                      {group.label}
                    </Link>
                  ) : (
                    <p className="gh__col-h">{group.label}</p>
                  )
                ) : null}
                <ul>
                  {group.items.map((link) => (
                    <li key={link.href}>
                      <Link href={link.href} onClick={close}>
                        {link.label}
                        {link.sub ? <small>{link.sub}</small> : null}
                      </Link>
                    </li>
                  ))}
                </ul>
                {group.more ? (
                  <Link className="gh__more" href={group.more.href} onClick={close}>
                    {group.more.label}
                  </Link>
                ) : null}
              </div>
            ))}
          </div>
          {drawer.more ? (
            <Link className="gh__more gh__more--foot" href={drawer.more.href} onClick={close}>
              {drawer.more.label}
              <ArrowRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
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
                  const current = item.section === section;
                  return (
                    <li key={item.label}>
                      <Link
                        className={`gh__link${current ? " is-current" : ""}`}
                        href={item.href}
                        aria-current={current ? "page" : undefined}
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
                      aria-controls={shown === menu.id ? "gh-menu" : undefined}
                      onClick={() => show(isOpen ? null : menu.id)}
                      onMouseEnter={() => hoverOpen(menu.id)}
                    >
                      {menu.label}
                      <ChevronDown width={20} height={20} strokeWidth={2} aria-hidden="true" />
                    </button>
                    {shown === menu.id ? menuPanel : null}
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
