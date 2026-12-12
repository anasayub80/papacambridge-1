"use client";

import { BrandMark } from "@papacambridge/ui";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { useAdminUi } from "./admin-context";
import { ADMIN_NAV, activeAdminNavId, previewShows } from "./nav-config";
import { StaffMenu } from "./staff-menu";

/**
 * One raised row that slides to the current page (after the reference admin's indicator). It is
 * placed without motion on first paint and on resize, and slides only when the page changes. Until
 * it has measured, the current row keeps its own fill (CSS), so nothing depends on JavaScript.
 */
function NavIndicator({ watch }: { watch: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const bar = ref.current;
    const nav = bar?.parentElement;
    if (!bar || !nav) return;
    const place = (animate: boolean) => {
      const item = nav.querySelector<HTMLElement>(".asb__item[aria-current='page']");
      if (!item) {
        bar.style.opacity = "0";
        return;
      }
      const n = nav.getBoundingClientRect();
      const r = item.getBoundingClientRect();
      if (!animate) bar.style.transition = "none";
      bar.style.transform = `translate(${r.left - n.left}px, ${r.top - n.top + nav.scrollTop}px)`;
      bar.style.width = `${r.width}px`;
      bar.style.height = `${r.height}px`;
      bar.style.opacity = "1";
      if (!animate) {
        void bar.offsetWidth;
        bar.style.transition = "";
      }
      if (!nav.hasAttribute("data-indicator")) nav.setAttribute("data-indicator", "");
    };
    place(nav.hasAttribute("data-indicator"));
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => place(false));
    observer.observe(nav);
    return () => observer.disconnect();
  }, [watch]);
  return <span className="asb__ind" aria-hidden="true" ref={ref} />;
}

/** Names beside the icon rail on hover or focus: one fixed label, so the sidebar's clipping never cuts it. */
function RailTips({ root }: { root: RefObject<HTMLElement | null> }) {
  const [tip, setTip] = useState<{ text: string; top: number; left: number } | null>(null);
  useEffect(() => {
    const node = root.current;
    if (!node) return;
    const show = (event: Event) => {
      const el = (event.target as HTMLElement | null)?.closest<HTMLElement>("[data-tip]");
      if (!el || node.getBoundingClientRect().width >= 120) {
        setTip(null);
        return;
      }
      const r = el.getBoundingClientRect();
      setTip({ text: el.dataset.tip ?? "", top: r.top + r.height / 2, left: r.right + 10 });
    };
    const hide = () => setTip(null);
    node.addEventListener("pointerover", show);
    node.addEventListener("focusin", show);
    node.addEventListener("pointerleave", hide);
    node.addEventListener("focusout", hide);
    window.addEventListener("scroll", hide, true);
    return () => {
      node.removeEventListener("pointerover", show);
      node.removeEventListener("focusin", show);
      node.removeEventListener("pointerleave", hide);
      node.removeEventListener("focusout", hide);
      window.removeEventListener("scroll", hide, true);
    };
  }, [root]);
  if (!tip) return null;
  return (
    <div className="asb__tip" aria-hidden="true" style={{ top: tip.top, left: tip.left }}>
      {tip.text}
    </div>
  );
}

/**
 * The admin sidebar (also the drawer's content): logo and "Admin", the grouped destinations from
 * `ADMIN_NAV` that the role preview shows, and the staff account menu in the footer. The rail is
 * the same markup in a narrow column (CSS container query).
 */
export function AdminSidebar({ placement, onNavigate }: { placement: "side" | "drawer"; onNavigate?: () => void }) {
  const pathname = usePathname();
  const active = activeAdminNavId(pathname);
  const { role, items } = useAdminUi();
  const root = useRef<HTMLDivElement>(null);
  const waiting = items.filter((item) => item.state === "in-review").length;
  return (
    <div className="asb" ref={root}>
      <div className="asb__head">
        <Link href="/admin" className="asb__brand" aria-label="PapaCambridge admin dashboard" data-tip="Dashboard" onClick={onNavigate}>
          <span className="asb__logo">
            <BrandMark size="sm" />
          </span>
          <span className="asb__mark">
            <BrandMark showWordmark={false} size="sm" />
          </span>
        </Link>
        <span className="asb__tag">Admin</span>
      </div>
      <nav className="asb__nav" aria-label={placement === "drawer" ? "Admin, drawer" : "Admin"}>
        {ADMIN_NAV.map((group) => {
          const shown = group.items.filter((item) => previewShows(item, role));
          if (!shown.length) return null;
          return (
            <div className="asb__group" key={group.id}>
              {group.title ? (
                <p className="asb__title" id={`asb-${placement}-${group.id}`}>
                  {group.title}
                </p>
              ) : null}
              <ul className="asb__list" aria-labelledby={group.title ? `asb-${placement}-${group.id}` : undefined}>
                {shown.map((item) => {
                  const Icon = item.icon;
                  const count = item.count === "review" ? waiting : null;
                  return (
                    <li key={item.id}>
                      <Link
                        href={item.href}
                        className="asb__item"
                        aria-current={item.id === active ? "page" : undefined}
                        data-tip={count ? `${item.label} (${count} waiting)` : item.label}
                        data-count={count ? "" : undefined}
                        onClick={onNavigate}
                      >
                        <Icon width={20} height={20} strokeWidth={1.9} aria-hidden="true" />
                        <span className="asb__label">{item.label}</span>
                        {count ? (
                          <span className="asb__count">
                            <span className="sr-only">, </span>
                            {count}
                            <span className="sr-only"> waiting</span>
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
        <NavIndicator watch={`${pathname}|${role}`} />
      </nav>
      <div className="asb__foot">
        <StaffMenu placement="side" />
      </div>
      {placement === "side" ? <RailTips root={root} /> : null}
    </div>
  );
}
