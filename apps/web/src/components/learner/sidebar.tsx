"use client";

import { contextLabel, learnerSubjectHref, resolveSubject, subjectLabel, type LearnerSubject } from "@/data/learner";
import { describeAccess, plural } from "@/data/pro-sessions";
import { formatShortDay } from "@/lib/calendar-date";
import { BrandMark } from "@papacambridge/ui";
import { ChevronDown, ChevronsUpDown, Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { AccountMenu } from "./account-menu";
import { useLearnerUi, useMaybeLearner } from "./learner-context";
import { activeNavId, LEARNER_NAV, subjectKeyIn, type LearnerNavItem } from "./nav-config";

/** The one-line plan context under "Student Plan" and in the sidebar footer (Student Plan wording, 12 Dec 2026). */
export function proSummary(session: ReturnType<typeof useMaybeLearner>): string {
  if (!session) return "";
  const { access, accessState } = session;
  if (!access || accessState === "free") return "Free account";
  const info = describeAccess(access);
  if (!info.lastDay) return "Free account";
  if (info.state === "expired") return `Plan ended ${formatShortDay(info.lastDay)}`;
  if (info.state === "expiring") return `Plan ends ${formatShortDay(info.lastDay)} · ${plural(info.daysLeft, "day")} left`;
  return `Plan until ${formatShortDay(info.lastDay)}`;
}

/** The second line under "Student Plan" in the sidebar: the pass and its last day (sample dates). */
export function proLine(session: ReturnType<typeof useMaybeLearner>): string {
  if (!session) return "";
  const { access, accessState } = session;
  if (!access || accessState === "free") return "Free account";
  const info = describeAccess(access);
  if (!info.lastDay) return "Free account";
  if (info.state === "expired") return `Sample pass ended ${formatShortDay(info.lastDay)}`;
  if (info.state === "expiring") return `Sample pass · ends ${formatShortDay(info.lastDay)}`;
  return `Sample pass · until ${formatShortDay(info.lastDay)}`;
}

/** The student's subjects: the current board and qualification first, the rest apart. */
export function splitSubjects(session: ReturnType<typeof useMaybeLearner>): { current: LearnerSubject[]; others: LearnerSubject[] } {
  const profile = session?.profile;
  const all = (profile?.subjects ?? []).map(resolveSubject).filter((s): s is LearnerSubject => s !== null);
  const inContext = (s: LearnerSubject) => s.board === profile?.board && s.qualification.slug === profile?.qualification;
  return { current: all.filter(inContext), others: all.filter((s) => !inContext(s)) };
}

/**
 * One highlight that slides to the active item (adapted from the reference dashboard's sidebar).
 * Items keep their own fill until it has measured, so nothing is lost without JavaScript. It slides
 * only when the student moves to another page; on first paint, on resize and while a list opens it
 * is placed without motion, so it never shows between two items.
 */
function NavIndicator({ watch }: { watch: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const bar = ref.current;
    const nav = bar?.parentElement;
    if (!bar || !nav) return;
    const place = (animate: boolean) => {
      const item = nav.querySelector<HTMLElement>(".lsb__item[aria-current='page']");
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
      if (!nav.hasAttribute("data-indicator")) requestAnimationFrame(() => nav.setAttribute("data-indicator", ""));
    };
    place(nav.hasAttribute("data-indicator"));
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => place(false));
    observer.observe(nav);
    for (const group of nav.querySelectorAll(".lsb__group")) observer.observe(group);
    return () => observer.disconnect();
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

/** The board and qualification switch at the top of the sidebar and drawer: the one place it shows. */
export function ContextButton() {
  const { setContextOpen, setDrawerOpen } = useLearnerUi();
  const session = useMaybeLearner();
  const profile = session?.profile;
  const label = profile?.board ? contextLabel(profile.board, profile.qualification ?? "") : session ? "Choose a board" : "";
  const short = profile?.board ? label.split(" · ")[0] : "Board";
  return (
    <button
      type="button"
      className="lsb__context"
      aria-haspopup="dialog"
      data-tip={`Exam board and qualification: ${label || "loading"}`}
      onClick={() => {
        setDrawerOpen(false);
        setContextOpen(true);
      }}
    >
      <span className="sr-only">Exam board and qualification: </span>
      <span className="lsb__context-v">{label || <span className="lsb__skel" />}</span>
      <span className="lsb__context-code" aria-hidden="true">
        {short}
      </span>
      <ChevronsUpDown className="lsb__context-icon" width={16} height={16} strokeWidth={2} aria-hidden="true" />
    </button>
  );
}

/**
 * "My subjects" with the student's subjects beneath it: closed by default, open while the student
 * is inside one of them, so a subject is one click away without a huge list. Subjects from another
 * board or qualification are listed apart, under their own label. The icon rail shows only the link.
 */
function SubjectsItem({ item, current, onNavigate }: { item: LearnerNavItem; current: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const session = useMaybeLearner();
  const here = subjectKeyIn(pathname);
  // Open inside a subject; the student's own toggle holds until they move to another subject.
  const [toggle, setToggle] = useState<{ at: string | null; open: boolean } | null>(null);
  const open = toggle && toggle.at === here ? toggle.open : here !== null;
  const listId = useId();
  const { current: mine, others } = splitSubjects(session);
  const Icon = item.icon;
  const row = (subject: LearnerSubject) => (
    <li key={subject.key}>
      <Link
        href={learnerSubjectHref(subject.key)}
        className="lsb__sub"
        aria-current={here === subject.key ? "location" : undefined}
        onClick={onNavigate}
      >
        {subjectLabel(subject.subject)}
      </Link>
    </li>
  );
  return (
    <li className="lsb__branch" data-open={open ? "" : undefined}>
      <div className="lsb__split">
        <Link href={item.href} className="lsb__item" aria-current={current ? "page" : undefined} data-tip={item.label} onClick={onNavigate}>
          <Icon className="lsb__icon" width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
          <span className="lsb__text">
            <span className="lsb__label">{item.label}</span>
            <span className="lsb__line" aria-hidden="true">
              {item.sub}
            </span>
          </span>
        </Link>
        <button
          type="button"
          className="lsb__toggle"
          aria-expanded={open}
          aria-controls={listId}
          aria-label={open ? "Hide your subjects" : "Show your subjects"}
          onClick={() => setToggle({ at: here, open: !open })}
        >
          <ChevronDown width={16} height={16} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
      <div className="lsb__subs" id={listId} inert={!open}>
        <div className="lsb__subs-in">
          <ul aria-label="Your subjects">
            {mine.map(row)}
            {others.length ? (
              <li className="lsb__subs-k" aria-hidden="true">
                Other boards
              </li>
            ) : null}
            {others.map(row)}
            <li>
              <Link href={item.href} className="lsb__sub lsb__sub--add" onClick={onNavigate}>
                <Plus width={14} height={14} strokeWidth={2} aria-hidden="true" />
                Add or manage
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </li>
  );
}

/**
 * The learner sidebar, after the reference dashboard's sidebar: logo, study context, the grouped
 * navigation with a second line under every item (Pro shows its pass there), and the account block
 * in the footer. Rendered as the desktop sidebar (expanded or icon rail) and, unchanged, inside the
 * tablet drawer.
 */
export function SidebarContent({ placement, onNavigate }: { placement: "side" | "drawer"; onNavigate?: () => void }) {
  const pathname = usePathname();
  const active = activeNavId(pathname);
  const session = useMaybeLearner();
  const root = useRef<HTMLDivElement>(null);
  const subjectsOpen = subjectKeyIn(pathname) ?? "";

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
      <ContextButton />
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
                if (item.id === "subjects") return <SubjectsItem key={item.id} item={item} current={current} onNavigate={onNavigate} />;
                const Icon = item.icon;
                // Pro's second line is the student's pass (read out); the others describe the page.
                const pass = item.id === "pro" ? proLine(session) : null;
                return (
                  <li key={item.id}>
                    <Link
                      href={item.href}
                      className="lsb__item"
                      data-state={item.id === "pro" ? (session?.accessState ?? "free") : undefined}
                      aria-current={current ? "page" : undefined}
                      data-tip={pass ? `${item.label} · ${pass}` : item.label}
                      onClick={onNavigate}
                    >
                      <Icon className="lsb__icon" width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
                      <span className="lsb__text">
                        <span className="lsb__label">{item.label}</span>
                        {item.id === "pro" ? (
                          <span className="lsb__line">{pass ? <><span className="sr-only">,</span> {pass}</> : <span className="lsb__skel" />}</span>
                        ) : (
                          <span className="lsb__line" aria-hidden="true">
                            {item.sub}
                          </span>
                        )}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
        <NavIndicator watch={`${pathname}|${placement}|${subjectsOpen}`} />
      </nav>
      <div className="lsb__foot">
        <AccountMenu placement="side" />
      </div>
      {placement === "side" ? <RailTips root={root} /> : null}
    </div>
  );
}
