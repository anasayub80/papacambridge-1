"use client";

import { contextLabel } from "@/data/learner";
import { describeAccess, plural } from "@/data/pro-sessions";
import { formatShortDay } from "@/lib/calendar-date";
import { BrandMark } from "@papacambridge/ui";
import { ChevronsUpDown, Gem } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { useLearnerUi, useMaybeLearner } from "./learner-context";
import { activeNavId, LEARNER_NAV } from "./nav-config";

/** The one-line Pro context under "PapaCambridge Pro" and in the sidebar footer. */
export function proSummary(session: ReturnType<typeof useMaybeLearner>): string {
  if (!session) return "";
  const { access, accessState } = session;
  if (!access || accessState === "free") return "Free account";
  const info = describeAccess(access);
  if (!info.lastDay) return "Free account";
  if (info.state === "expired") return `Pro ended ${formatShortDay(info.lastDay)}`;
  if (info.state === "expiring") return `Pro ends ${formatShortDay(info.lastDay)} · ${plural(info.daysLeft, "day")} left`;
  return `Pro until ${formatShortDay(info.lastDay)}`;
}

/**
 * One highlight that slides to the active item (adapted from the reference dashboard's sidebar).
 * Items keep their own fill until it has measured, so nothing is lost without JavaScript.
 */
function NavIndicator({ watch }: { watch: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const bar = ref.current;
    const nav = bar?.parentElement;
    if (!bar || !nav) return;
    const place = () => {
      const item = nav.querySelector<HTMLElement>(".lsb__item[aria-current='page']");
      if (!item) {
        bar.style.opacity = "0";
        return;
      }
      const n = nav.getBoundingClientRect();
      const r = item.getBoundingClientRect();
      bar.style.transform = `translate(${r.left - n.left}px, ${r.top - n.top + nav.scrollTop}px)`;
      bar.style.width = `${r.width}px`;
      bar.style.height = `${r.height}px`;
      bar.style.opacity = "1";
      if (!nav.hasAttribute("data-indicator")) requestAnimationFrame(() => nav.setAttribute("data-indicator", ""));
    };
    place();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(place);
    observer.observe(nav);
    nav.addEventListener("transitionend", place);
    return () => {
      observer.disconnect();
      nav.removeEventListener("transitionend", place);
    };
  }, [watch]);
  return <span className="lsb__indicator" aria-hidden="true" ref={ref} />;
}

/**
 * Tooltips for the icon rail: one fixed-position label beside the hovered or focused item, so the
 * sidebar's scroll clipping never cuts it off. Only while the rail is showing.
 */
function RailTips({ root }: { root: RefObject<HTMLElement | null> }) {
  const [tip, setTip] = useState<{ text: string; top: number; left: number } | null>(null);
  useEffect(() => {
    const node = root.current;
    if (!node) return;
    const isRail = () => getComputedStyle(node).getPropertyValue("--lsb-rail").trim() === "1";
    const show = (event: Event) => {
      const el = (event.target as HTMLElement | null)?.closest<HTMLElement>("[data-tip]");
      if (!el || !isRail()) {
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
    <div className="lsb__tip" aria-hidden="true" style={{ top: tip.top, left: tip.left }}>
      {tip.text}
    </div>
  );
}

/** The board and qualification switch at the top of the sidebar and drawer. */
export function ContextButton({ variant }: { variant: "sidebar" | "bar" }) {
  const { setContextOpen, setDrawerOpen } = useLearnerUi();
  const session = useMaybeLearner();
  const profile = session?.profile;
  const label = profile?.board ? contextLabel(profile.board, profile.qualification ?? "") : session ? "Choose a board" : "";
  const short = profile?.board ? label.split(" · ")[0] : "Board";
  return (
    <button
      type="button"
      className={variant === "sidebar" ? "lsb__context" : "ltb__context"}
      aria-haspopup="dialog"
      data-tip={variant === "sidebar" ? `Exam board and qualification: ${label || "loading"}` : undefined}
      onClick={() => {
        setDrawerOpen(false);
        setContextOpen(true);
      }}
    >
      <span className="sr-only">Exam board and qualification: </span>
      {variant === "sidebar" ? (
        <>
          <span className="lsb__context-text">
            <span className="lsb__context-k" aria-hidden="true">
              Studying
            </span>
            <span className="lsb__context-v">{label || <span className="lsb__skel" />}</span>
          </span>
          <span className="lsb__context-code" aria-hidden="true">
            {short}
          </span>
          <ChevronsUpDown className="lsb__context-icon" width={16} height={16} strokeWidth={2} aria-hidden="true" />
        </>
      ) : (
        <>
          <span>{short}</span>
          <ChevronsUpDown width={14} height={14} strokeWidth={2} aria-hidden="true" />
        </>
      )}
    </button>
  );
}

/**
 * The learner sidebar: logo, study context, grouped navigation and the Pro line. Rendered as the
 * desktop sidebar (expanded or icon rail) and, unchanged, inside the tablet and phone drawer.
 */
export function SidebarContent({ placement, onNavigate }: { placement: "side" | "drawer"; onNavigate?: () => void }) {
  const pathname = usePathname();
  const active = activeNavId(pathname);
  const session = useMaybeLearner();
  const root = useRef<HTMLDivElement>(null);

  return (
    <div className="lsb" ref={root} data-placement={placement}>
      <div className="lsb__head">
        <Link href="/learn" className="lsb__brand" aria-label="PapaCambridge learner home" data-tip="Home" onClick={onNavigate}>
          <span className="lsb__logo">
            <BrandMark size="sm" />
          </span>
          <span className="lsb__mark">
            <BrandMark showWordmark={false} size="sm" />
          </span>
        </Link>
      </div>
      <ContextButton variant="sidebar" />
      <nav className="lsb__nav" aria-label="Learner navigation">
        {LEARNER_NAV.map((group) => (
          <div className="lsb__group" key={group.id}>
            {group.title ? (
              <p className="lsb__title" id={`lsb-${placement}-${group.id}`}>
                {group.title}
              </p>
            ) : null}
            <ul aria-labelledby={group.title ? `lsb-${placement}-${group.id}` : undefined}>
              {group.items.map((item) => {
                const current = item.id === active;
                const Icon = item.icon;
                return (
                  <li key={item.id}>
                    <Link
                      href={item.href}
                      className="lsb__item"
                      aria-current={current ? "page" : undefined}
                      data-tip={item.planned ? `${item.label} · planned` : item.label}
                      onClick={onNavigate}
                    >
                      <Icon className="lsb__icon" width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
                      <span className="lsb__text">
                        <span className="lsb__label">{item.label}</span>
                        {item.planned ? (
                          <span className="lsb__badge" aria-hidden="true">
                            Planned
                          </span>
                        ) : null}
                      </span>
                      {item.planned ? <span className="sr-only">, planned for a later phase</span> : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
        <NavIndicator watch={`${pathname}|${placement}`} />
      </nav>
      <div className="lsb__foot">
        <Link
          href="/learn/pro"
          className="lsb__pro"
          data-state={session?.accessState ?? "free"}
          data-tip={proSummary(session) || "PapaCambridge Pro"}
          onClick={onNavigate}
        >
          <Gem width={16} height={16} strokeWidth={1.9} aria-hidden="true" />
          <span className="lsb__pro-text">{session ? proSummary(session) : <span className="lsb__skel" />}</span>
          {session && session.accessState !== "free" ? <span className="lsb__pro-tag tag tag--amber">Sample</span> : null}
        </Link>
      </div>
      {placement === "side" ? <RailTips root={root} /> : null}
    </div>
  );
}
