"use client";

import { useRadioGroup } from "@papacambridge/ui";
import { ClipboardCheck, Eye, Mail, ReceiptText, Unlink, UserRoundCheck, UserRoundX, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useId, useRef, useState } from "react";
import { portalTitle, PORTAL_NAME, settingsHref } from "./nav-config";
import {
  applyNotificationFilter,
  byDay,
  NOTIFICATION_GROUPS,
  notificationFilterFrom,
  type GuardianNotification,
  type NotificationFilter,
  type NotificationKind,
  type NotificationShow,
} from "./notifications";
import type { FilterOption } from "./overview-model";
import { useParentUi } from "./parent-context";
import { DataSection, FilterPill, longDay, PageHead, SampleTag, SectionSkeleton, usePortalTitle } from "./parts";

/*
 * The notification centre (S16, Phase 1D.6): every notification this guardian may see now, newest
 * day first, with All or Unread, a child filter when two or more children have notifications, Mark
 * as read and Mark all as read. Rows, not cards. Each opens a page the guardian may open now and is
 * marked read when opened. In-app only; the kinds are proposed prototype examples (G26 open).
 */

const KIND_ICONS: Readonly<Record<NotificationKind, LucideIcon>> = {
  invitation: Mail,
  "request-accepted": UserRoundCheck,
  "request-not-accepted": UserRoundX,
  "sharing-changed": Eye,
  "access-ended": Unlink,
  "plan-purchase": ReceiptText,
  "new-result": ClipboardCheck,
};

const GROUP_LABELS = Object.fromEntries(NOTIFICATION_GROUPS.map((group) => [group.id, group.label])) as Record<GuardianNotification["group"], string>;

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** Keeps the filters in the address without a navigation, so a reload, Back or a shared link keeps them. */
function writeFilter(filter: NotificationFilter) {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (filter.show === "all") url.searchParams.delete("show");
  else url.searchParams.set("show", filter.show);
  if (filter.child === "all") url.searchParams.delete("child");
  else url.searchParams.set("child", filter.child);
  if (url.href === window.location.href) return;
  try {
    window.history.replaceState(null, "", url);
  } catch {
    /* throttled by the browser: the page's own state is still right */
  }
}

function ShowFilter({ show, all, unread, onChange }: { show: NotificationShow; all: number; unread: number; onChange: (next: NotificationShow) => void }) {
  const values: NotificationShow[] = ["all", "unread"];
  const radio = useRadioGroup({ values, value: show, onChange });
  return (
    <div className="gd-filter" role="radiogroup" aria-label="Show notifications">
      {values.map((value) => {
        const label = value === "all" ? "All" : "Unread";
        const count = value === "all" ? all : unread;
        return (
          <button key={value} type="button" className="gd-chip" {...radio(value)} aria-label={`${label}, ${count}`} onClick={() => onChange(value)}>
            {label}
            <span className="gd-chip__n" aria-hidden="true">
              {count}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function NotificationRow({ item, onOpen, onRead, linkRef }: { item: GuardianNotification; onOpen: () => void; onRead: () => void; linkRef: (node: HTMLAnchorElement | null) => void }) {
  const Icon = KIND_ICONS[item.kind];
  return (
    <li className="gd-nt" data-unread={item.read ? undefined : ""}>
      <span className="gd-nt__dot" aria-hidden="true" />
      <Icon className="gd-nt__icon" width={20} height={20} strokeWidth={1.8} aria-hidden="true" />
      <div className="gd-nt__main">
        <p className="gd-nt__title">
          <Link href={item.href} onClick={onOpen} ref={linkRef}>
            {/* The space sits outside the hidden word, so the link's name reads "Unread: …" everywhere. */}
            {item.read ? null : (
              <>
                <span className="sr-only">Unread:</span>{" "}
              </>
            )}
            {item.title}
          </Link>
        </p>
        <p className="gd-nt__body">
          {item.body}
          {item.reference ? (
            <>
              {" "}
              · Reference <span className="gd-ref pc-tabular">{item.reference}</span>
            </>
          ) : null}
        </p>
        <p className="gd-nt__meta">
          {item.child ? (
            <span>
              {item.child.name} · {item.child.board} {item.child.level}
            </span>
          ) : null}
          <span>{GROUP_LABELS[item.group]}</span>
        </p>
      </div>
      {item.read ? null : (
        <span className="gd-nt__end">
          <button type="button" className="gd-linkbtn" onClick={onRead} aria-label={`Mark as read: ${item.title}`}>
            Mark as read
          </button>
        </span>
      )}
    </li>
  );
}

function NotificationList({ items, headingId }: { items: readonly GuardianNotification[]; headingId: string }) {
  const { view, markRead, announce, preferences } = useParentUi();
  const params = useSearchParams();
  const id = useId();
  // Only children still linked can be chosen; an ended or unknown child in the address reads as all.
  const children = view.linked.filter((child) => items.some((item) => item.child?.id === child.id));
  const [filter, setFilter] = useState<NotificationFilter>(() => notificationFilterFrom(params, children));
  const child = children.find((item) => item.id === filter.child) ?? null;
  const current: NotificationFilter = child ? filter : { ...filter, child: "all" };
  const forChild = applyNotificationFilter(items, { show: "all", child: current.child });
  const shown = applyNotificationFilter(items, current);
  const links = useRef(new Map<string, HTMLAnchorElement>());

  const change = (next: NotificationFilter) => {
    setFilter(next);
    writeFilter(next);
    const count = applyNotificationFilter(items, next).length;
    announce(count ? `Showing ${plural(count, next.show === "unread" ? "unread notification" : "notification", next.show === "unread" ? "unread notifications" : "notifications")}.` : "No notifications match.");
  };
  const focusHeading = () => requestAnimationFrame(() => document.getElementById(headingId)?.focus());
  const readOne = (item: GuardianNotification) => {
    markRead(item.covers);
    announce("Marked as read.");
    // In Unread the row leaves the list: focus its section; otherwise the row stays, so its link keeps focus.
    if (current.show === "unread") focusHeading();
    else requestAnimationFrame(() => links.current.get(item.id)?.focus());
  };

  const options: FilterOption<string>[] = children.map((item) => ({ value: item.id, label: item.name, count: items.filter((note) => note.child?.id === item.id).length }));
  const off = NOTIFICATION_GROUPS.filter((group) => !preferences[group.id]);

  if (!items.length) {
    return off.length === NOTIFICATION_GROUPS.length ? (
      <p className="gd-empty">
        You’ve turned off every kind of notification. <Link href={settingsHref("notifications")}>Turn them back on in Notification settings</Link>
      </p>
    ) : (
      <p className="gd-empty">No notifications yet. Updates about your links, Student Plans you buy and what your children share with you will appear here.</p>
    );
  }

  return (
    <>
      <div className="gd-filters">
        <ShowFilter show={current.show} all={forChild.length} unread={forChild.filter((item) => !item.read).length} onChange={(show) => change({ ...current, show })} />
        {children.length > 1 ? (
          <FilterPill id={`${id}-child`} label="Child" allLabel="All children" value={current.child} options={options} onChange={(value) => change({ ...current, child: value })} />
        ) : null}
      </div>
      {shown.length ? (
        byDay(shown).map((group) => {
          const dayId = `${id}-${group.day}`;
          return (
            <div key={group.day} className="gd-ntday">
              <h3 className="gd-ntday__title" id={dayId}>
                {longDay(group.day)}
              </h3>
              <ul className="gd-nts" aria-labelledby={dayId}>
                {group.items.map((item) => (
                  <NotificationRow
                    key={item.id}
                    item={item}
                    onOpen={() => markRead(item.covers)}
                    onRead={() => readOne(item)}
                    linkRef={(node) => {
                      if (node) links.current.set(item.id, node);
                      else links.current.delete(item.id);
                    }}
                  />
                ))}
              </ul>
            </div>
          );
        })
      ) : (
        <div className="gd-empty gd-empty--act">
          <p>{current.show === "unread" ? `No unread notifications${child ? ` about ${child.name}` : ""}. You’re up to date.` : `No notifications${child ? ` about ${child.name}` : ""}.`}</p>
          {current.show === "unread" ? (
            <button type="button" className="btn btn--outline btn--sm" onClick={() => change({ ...current, show: "all" })}>
              Show all
            </button>
          ) : null}
        </div>
      )}
      {off.length ? (
        <p className="gd-caption">
          Not shown: {off.map((group) => group.label).join(", ")}. <Link href={settingsHref("notifications")}>Change in Notification settings</Link>
        </p>
      ) : null}
    </>
  );
}

/** S16, the notification centre (1D.6). */
export function NotificationsPage() {
  const { view, notifications, markRead, announce } = useParentUi();
  usePortalTitle(portalTitle("Notifications"));
  const items = notifications.status === "ready" ? notifications.items : [];
  const unread = items.filter((item) => !item.read);
  const headingId = "gd-nt-title";

  const markAll = () => {
    markRead(unread.flatMap((item) => item.covers));
    announce(`${plural(unread.length, "notification", "notifications")} marked as read.`);
    // The button goes once nothing is unread: focus the section it belonged to.
    requestAnimationFrame(() => document.getElementById(headingId)?.focus());
  };

  return (
    <div className="gd-notes">
      <PageHead
        eyebrow={PORTAL_NAME}
        title="Notifications"
        tags={view.status === "signed-in" ? <SampleTag>Sample data</SampleTag> : undefined}
        lede="Updates about your links, Student Plans you buy and what your children share with you. Only here in the portal: nothing is sent to your email or phone."
      >
        <p className="gd-head__links">
          <Link href={settingsHref("notifications")}>Choose what you’re told about</Link>
        </p>
      </PageHead>

      <DataSection
        id="gd-nt"
        title="Your notifications"
        failsInPreview
        skeletonRows={4}
        action={
          unread.length ? (
            <button type="button" className="btn btn--outline btn--sm" onClick={markAll}>
              Mark all as read
            </button>
          ) : null
        }
      >
        {() => (
          <Suspense fallback={<SectionSkeleton rows={4} label="your notifications" />}>
            <NotificationList items={items} headingId={headingId} />
          </Suspense>
        )}
      </DataSection>

      {/* Only once the guardian has loaded: nothing waits under the list's skeleton, so the list moves nothing when it arrives. */}
      {view.status === "loading" ? null : (
        <p className="gd-note">
          Prototype examples, not decided yet: which events notify you, how often, how long they’re kept and whether they ever reach you outside the portal. In the portal only;
          nothing is sent.
          {view.note ? <span className="gd-note__sample">{view.note}</span> : null}
        </p>
      )}
    </div>
  );
}
