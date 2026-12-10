"use client";

import { initials } from "@/lib/demo-auth";
import { AlertCircle, ChevronRight, CircleCheck, Info, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

/*
 * Settings rows (Phase 1B.10), adapted from the reference account app's `Card` and `Row`
 * (presentation only): a section is a plain title and an optional line under it, then hairline
 * rows. A row is a label, its value and either a chevron (the whole row opens something: a link or
 * a dialog) or one control at the end. On narrow content the label sits above the value.
 */

export function SettingsGroup({
  id,
  title,
  lede,
  action,
  tag,
  children,
}: {
  id: string;
  title: string;
  lede?: ReactNode;
  action?: ReactNode;
  tag?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="acc-group" aria-labelledby={id}>
      <div className="acc-group__head">
        <div className="acc-group__text">
          <h2 className="acc-group__title" id={id}>
            {title}
            {tag}
          </h2>
          {lede ? <p className="acc-group__lede">{lede}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Rows({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <div className="acc-rows" role={label ? "group" : undefined} aria-label={label}>
      {children}
    </div>
  );
}

interface RowProps {
  label: string;
  value?: ReactNode;
  note?: ReactNode;
  icon?: LucideIcon;
  /** The whole row is a link. */
  href?: string;
  /** The whole row opens a dialog. */
  onOpen?: () => void;
  /** One control at the end (a switch, a button); the row itself is not interactive. */
  end?: ReactNode;
  /** Shown as unavailable: quieter value, never a working-looking control. */
  off?: boolean;
  mono?: boolean;
}

/** One settings row: label, value (with an optional note under it), then a chevron or a control. */
export function Row({ label, value, note, icon: Icon, href, onOpen, end, off, mono }: RowProps) {
  const inner = (
    <>
      {Icon ? <Icon className="acc-row__icon" width={20} height={20} strokeWidth={1.8} aria-hidden="true" /> : null}
      <span className="acc-row__body">
        <span className="acc-row__k">{label}</span>
        <span className="acc-row__v">
          {value !== undefined ? <span className={`acc-row__line${mono ? " acc-row__mono" : ""}`}>{value}</span> : null}
          {note ? <span className="acc-row__note">{note}</span> : null}
        </span>
      </span>
      {href || onOpen ? <ChevronRight className="acc-row__chev" width={18} height={18} strokeWidth={2} aria-hidden="true" /> : null}
    </>
  );
  const className = `acc-row${href || onOpen ? " acc-row--go" : ""}${off ? " acc-row--off" : ""}`;
  if (href) {
    return (
      <Link className={className} href={href}>
        {inner}
      </Link>
    );
  }
  if (onOpen) {
    return (
      <button type="button" className={className} aria-haspopup="dialog" onClick={onOpen}>
        {inner}
      </button>
    );
  }
  return (
    <div className={className}>
      {inner}
      {end ? <span className="acc-row__end">{end}</span> : null}
    </div>
  );
}

/** Initials, name, address and tags: who this account page is for. */
export function AccountWho({ name, email, tags }: { name: string; email: string; tags?: ReactNode }) {
  return (
    <div className="acc-who">
      <span className="acc-avatar" aria-hidden="true">
        {initials(name, email)}
      </span>
      <div className="acc-who__text">
        <p className="acc-who__name">{name}</p>
        <p className="acc-who__email">{email}</p>
        {tags ? <p className="acc-who__tags">{tags}</p> : null}
      </div>
    </div>
  );
}

const MSG_ICONS = { ok: CircleCheck, info: Info, warn: AlertCircle, danger: AlertCircle } as const;

/**
 * A message at the top of a page or dialog: success and information are read politely, problems
 * at once. `onClose` adds a dismiss button.
 */
export function AccountMessage({ tone = "info", children, onClose }: { tone?: keyof typeof MSG_ICONS; children: ReactNode; onClose?: () => void }) {
  const Icon = MSG_ICONS[tone];
  return (
    <div className={`acc-msg acc-msg--${tone}`} role={tone === "danger" ? "alert" : "status"}>
      <Icon width={18} height={18} strokeWidth={2} aria-hidden="true" />
      <div className="acc-msg__body">{children}</div>
      {onClose ? (
        <button type="button" className="ltb__btn acc-msg__close" aria-label="Dismiss message" onClick={onClose}>
          <X width={16} height={16} strokeWidth={2} aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

/** A quiet line under a section: what the prototype does and doesn't do there. */
export function AccountNote({ children, icon: Icon = Info }: { children: ReactNode; icon?: LucideIcon }) {
  return (
    <p className="acc-note">
      <Icon width={16} height={16} strokeWidth={1.9} aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

/** A small pending marker inside a button ("Sending…"). */
export function Pending({ label }: { label: string }) {
  return (
    <span className="acc-pending">
      <span className="acc-spin" aria-hidden="true" />
      {label}
    </span>
  );
}
