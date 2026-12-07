"use client";

import { useBoard, useBoardHomeHref, useBoardPicker } from "@/context/board-provider";
import { useCart } from "@/context/cart-provider";
import { useTheme } from "@/context/theme-provider";
import { BOARD_SLUGS, EXAM_BOARDS } from "@/data/boards";
import {
  Badge,
  ModalDialog,
  ThemeSwitch,
  buttonClasses,
  cn,
  useRadioGroup,
} from "@papacambridge/ui";
import {
  ArrowRight,
  BookOpen,
  Check,
  FileText,
  GraduationCap,
  Layers,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import Link from "next/link";

export interface MobileNavDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenSearch: () => void;
}

export function MobileNavDrawer({
  open,
  onOpenChange,
  onOpenSearch,
}: MobileNavDrawerProps) {
  const { board, boardSlug, isBoardRoute } = useBoard();
  const boardHomeHref = useBoardHomeHref();
  const { preference, setPreference } = useTheme();
  const { items, openCart } = useCart();
  // On board pages a switch navigates, so close the drawer once the choice is committed.
  const picker = useBoardPicker(() => {
    if (isBoardRoute) onOpenChange(false);
  });
  const radioProps = useRadioGroup({
    values: BOARD_SLUGS,
    value: picker.selected,
    onChange: picker.preview,
  });

  const close = () => onOpenChange(false);

  return (
    <ModalDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Navigation"
      description={`Active exam board: ${board.code}`}
      placement="drawer-right"
    >
      <div className="flex flex-col divide-y divide-border px-5 py-4">
        {/* Quick actions */}
        <div className="pb-4 space-y-2.5">
          <button
            type="button"
            onClick={() => {
              close();
              onOpenSearch();
            }}
            className="w-full flex items-center justify-between h-11 rounded-[var(--radius-sm)] border border-border bg-raised px-3.5 text-[14px] text-muted hover:bg-hover cursor-pointer"
          >
            <span>Search papers, codes, courses...</span>
            <span className="text-[12px] text-muted">⌘K</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <Link
              href="/preview/sign-in"
              onClick={close}
              className={buttonClasses({ variant: "accent", size: "md", className: "w-full" })}
            >
              Sign in
            </Link>
            <button
              type="button"
              onClick={() => {
                close();
                openCart();
              }}
              className={buttonClasses({ variant: "outline", size: "md", className: "w-full" })}
            >
              <ShoppingBag className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
              <span>Cart{items.length > 0 ? ` (${items.length})` : ""}</span>
            </button>
          </div>
        </div>

        {/* Primary Navigation */}
        <nav aria-label="Mobile primary navigation" className="py-4 space-y-1">
          <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
            Explore ({board.code})
          </p>
          {[
            {
              href: boardHomeHref,
              label: "Past Papers",
              sub: "Yearly QP, MS, ER & Thresholds",
              Icon: FileText,
            },
            {
              href: `/preview/boards/${boardSlug}/resources`,
              label: "Educational Resources",
              sub: "Syllabuses, timetables, notes & packs",
              Icon: BookOpen,
            },
            {
              href: "/preview/courses",
              label: "Courses",
              sub: "Past-paper solving & crash courses",
              Icon: GraduationCap,
            },
            {
              href: "/preview/pro",
              label: "PapaCambridge Pro",
              sub: "Fixed-duration access · No auto-renew",
              Icon: Sparkles,
            },
          ].map(({ href, label, sub, Icon }) => (
            <Link
              key={href}
              href={href}
              onClick={close}
              className="flex items-center justify-between gap-3 rounded-[var(--radius-sm)] px-2 py-2.5 hover:bg-hover transition-colors"
            >
              <div className="flex items-start gap-3 min-w-0">
                <Icon className="mt-0.5 h-[18px] w-[18px] shrink-0 text-muted" strokeWidth={1.75} aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-[14px] font-medium text-text">{label}</p>
                  <p className="text-[12px] text-muted truncate">{sub}</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          ))}
        </nav>

        {/* Inline Exam Board Switcher */}
        <div className="py-4">
          <div className="flex items-center justify-between mb-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Exam board</span>
            </p>
            <Badge tone="accent">{board.code}</Badge>
          </div>
          <div role="radiogroup" aria-label="Exam board" className="grid grid-cols-2 gap-1.5">
            {EXAM_BOARDS.map((item) => {
              const selected = item.slug === picker.selected;
              return (
                <button
                  key={item.slug}
                  type="button"
                  {...radioProps(item.slug)}
                  onClick={() => picker.commit(item.slug)}
                  className={cn(
                    "flex items-center justify-between rounded-[var(--radius-sm)] border px-2.5 py-2 text-[13px] font-medium cursor-pointer transition-colors",
                    selected
                      ? "border-accent-border bg-accent-soft text-accent-soft-ink"
                      : "border-border bg-surface text-text hover:bg-hover",
                  )}
                >
                  <span>{item.code}</span>
                  {selected ? (
                    <Check className="h-3.5 w-3.5 text-accent-text" strokeWidth={2.2} aria-hidden="true" />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        {/* Appearance */}
        <div className="pt-4">
          <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
            Appearance
          </p>
          <ThemeSwitch preference={preference} onChange={setPreference} className="w-full justify-between" />
        </div>
      </div>
    </ModalDialog>
  );
}
