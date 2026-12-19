"use client";

import "@/app/features/demos/parent-guardian-dashboard.css";
import type { ParentDemoScreen, ParentGuardianDashboardDemoSetup } from "@/data/features/parent-guardian-dashboard-demo";
import { Tabs } from "@papacambridge/ui/tabs";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/*
 * The Parent / Guardian Dashboard page's demonstration (owner brief, 19 Dec 2026, Phase 5: "the
 * approved guardian experience"). The parent portal is a prototype that public code may not load
 * (`parent-boundary.test.ts`), so this is a viewer of screens RECORDED from it with its synthetic
 * sample family: the site's shared Tabs (one Tab stop; arrows, Home and End choose a screen), the
 * chosen screen's recording in the active theme only (`.art--light` / `.art--dark`; the phone
 * recording on phones), a caption and Previous / Next. It reads and writes no storage, and nothing
 * in it is the portal itself.
 */

/** The site's phone layout (UI_GUIDELINES §3 breakpoints), where the phone recordings show. */
const PHONE = "(max-width: 720px)";

/** Fetches the recording the screen would show here, so a neighbour is ready before it is chosen. */
function preload(item: ParentDemoScreen) {
  const dark = document.documentElement.dataset.theme === "dark";
  const shot = typeof window.matchMedia === "function" && window.matchMedia(PHONE).matches ? item.phone : item.desktop;
  const image = new Image();
  image.decoding = "async";
  image.src = dark ? shot.dark : shot.light;
}

export default function ParentGuardianDashboardDemo({ setup }: { setup: ParentGuardianDashboardDemoSetup }) {
  const { screens } = setup;
  const [active, setActive] = useState(screens[0]?.id ?? "");
  const rootRef = useRef<HTMLDivElement>(null);
  const index = Math.max(0, screens.findIndex((item) => item.id === active));
  const current = screens[index];

  useEffect(() => {
    // Once a screen shows, fetch the screens either side of it.
    for (const near of [screens[index - 1], screens[index + 1]]) if (near) preload(near);
    // On a narrow window the tabs scroll sideways: keep the chosen one in view (Previous and Next
    // choose tabs that may be out of it), moving the list only, never the page.
    const list = rootRef.current?.querySelector<HTMLElement>('[role="tablist"]');
    const tab = list?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
    if (!list || !tab) return;
    const outer = list.getBoundingClientRect();
    const inner = tab.getBoundingClientRect();
    if (inner.left < outer.left) list.scrollLeft -= outer.left - inner.left + 16;
    else if (inner.right > outer.right) list.scrollLeft += inner.right - outer.right + 16;
  }, [index, screens]);

  if (!current) return null;
  const total = screens.length;
  const go = (next: number) => setActive(screens[Math.min(total - 1, Math.max(0, next))]!.id);

  return (
    <div className="fl-pg" ref={rootRef}>
      <div className="fl-pg__bar">
        <p className="fl-pg__title">
          <span>{setup.title}</span>
          <small>{setup.detail}</small>
        </p>
        <span className="tag tag--amber">Synthetic sample</span>
      </div>
      <Tabs
        label="Dashboard screens"
        value={current.id}
        onValueChange={setActive}
        items={screens.map((item) => ({ value: item.id, label: item.label }))}
        className="fl-pg__tabs"
        listClassName="fl-pg__list"
      >
        <figure className="fl-pg__stage">
          <div className="fl-pg__shot">
            {(["light", "dark"] as const).map((theme) => (
              <picture key={`${current.id}-${theme}`} className={`art art--${theme}`}>
                <source media={PHONE} srcSet={current.phone[theme]} width={current.phone.width} height={current.phone.height} />
                {/* Plain markup: images.unoptimized, so next/image would only add runtime JS. */}
                <img src={current.desktop[theme]} width={current.desktop.width} height={current.desktop.height} alt={current.alt} loading="lazy" decoding="async" />
              </picture>
            ))}
          </div>
          <figcaption className="fl-pg__cap">
            <span className="fl-pg__place" aria-live="polite">
              Screen {index + 1} of {total}
            </span>
            <span className="fl-pg__text">{current.caption}</span>
            <span className="fl-pg__pager">
              <button type="button" className="btn btn--sm btn--neutral" disabled={index === 0} onClick={() => go(index - 1)}>
                <ChevronLeft width={16} height={16} strokeWidth={2} aria-hidden="true" />
                Previous
              </button>
              <button type="button" className="btn btn--sm btn--neutral" disabled={index === total - 1} onClick={() => go(index + 1)}>
                Next
                <ChevronRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
              </button>
            </span>
          </figcaption>
        </figure>
      </Tabs>
    </div>
  );
}
