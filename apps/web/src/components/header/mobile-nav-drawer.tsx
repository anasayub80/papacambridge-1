"use client";

import { useBoard, useBoardHomeHref, useBoardPicker } from "@/context/board-provider";
import { useCart } from "@/context/cart-provider";
import { useTheme } from "@/context/theme-provider";
import { BOARD_SLUGS, EXAM_BOARDS } from "@/data/boards";
import { BrandMark, ModalDialog, ThemeSwitch, useRadioGroup } from "@papacambridge/ui";
import { ArrowRight, Check, ChevronDown, Search, X } from "lucide-react";
import Link from "next/link";
import { PRO_HREF, SIGN_IN_HREF, navMenus } from "./nav-data";

export interface MobileNavDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenSearch: () => void;
}

/**
 * Phone and tablet menu: a full-screen sheet from the right with the same destinations as the
 * header, the exam board switch and the theme. A modal dialog, so focus stays inside, Escape
 * closes it and focus returns to the menu button.
 */
export function MobileNavDrawer({ open, onOpenChange, onOpenSearch }: MobileNavDrawerProps) {
  const { board, boardSlug, isBoardRoute } = useBoard();
  const boardHomeHref = useBoardHomeHref();
  const { preference, setPreference } = useTheme();
  const { items, openCart } = useCart();
  // On board pages a switch navigates, so close the menu once the choice is committed.
  const picker = useBoardPicker(() => {
    if (isBoardRoute) onOpenChange(false);
  });
  const radioProps = useRadioGroup({
    values: BOARD_SLUGS,
    value: picker.selected,
    onChange: picker.preview,
  });

  const close = () => onOpenChange(false);
  const menus = navMenus(boardSlug, board.code);
  const [boardsMenu, resourcesMenu, coursesMenu] = menus;

  const details = (menu: (typeof menus)[number] | undefined) =>
    menu ? (
      <details key={menu.id}>
        <summary>
          {menu.label}
          <ChevronDown width={20} height={20} strokeWidth={2} aria-hidden="true" />
        </summary>
        {menu.groups.flatMap((group) => group.items).map((link) => (
          <Link key={link.href} href={link.href} onClick={close}>
            {link.label}
          </Link>
        ))}
      </details>
    ) : null;

  return (
    <ModalDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Navigation"
      description={`Active exam board: ${board.code}`}
      placement="sheet"
      hideHeader
      className="mnav"
    >
      <div className="mnav__head">
        <Link className="gh__brand" href="/" aria-label="PapaCambridge home" onClick={close}>
          <BrandMark />
        </Link>
        <div className="mnav__end">
          <button
            type="button"
            className="icon-btn"
            aria-label="Open search"
            onClick={() => {
              close();
              onOpenSearch();
            }}
          >
            <Search width={20} height={20} strokeWidth={2} aria-hidden="true" />
          </button>
          <button type="button" className="gh__burger" aria-label="Close navigation menu" onClick={close}>
            <X width={24} height={24} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      </div>

      <nav className="mnav__body" aria-label="Mobile primary navigation">
        {details(boardsMenu)}
        <Link className="mnav__top" href={boardHomeHref} onClick={close}>
          Past Papers
          <ArrowRight width={20} height={20} strokeWidth={2} aria-hidden="true" />
        </Link>
        {details(resourcesMenu)}
        {details(coursesMenu)}
        <Link className="mnav__top" href={PRO_HREF} onClick={close}>
          PapaCambridge Pro
          <ArrowRight width={20} height={20} strokeWidth={2} aria-hidden="true" />
        </Link>

        <div className="mnav__boards">
          <p className="mnav__boards-label">
            <span>Your exam board</span>
            <span>{board.code}</span>
          </p>
          <div role="radiogroup" aria-label="Exam board">
            {EXAM_BOARDS.map((item) => {
              const selected = item.slug === picker.selected;
              return (
                <button
                  key={item.slug}
                  type="button"
                  {...radioProps(item.slug)}
                  onClick={() => picker.commit(item.slug)}
                  className="bchip"
                >
                  {item.code}
                  {selected ? <Check width={14} height={14} strokeWidth={2.6} aria-hidden="true" /> : null}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mnav__boards">
          <p className="mnav__boards-label">
            <span>Appearance</span>
          </p>
          <ThemeSwitch preference={preference} onChange={setPreference} label="Menu color theme" />
        </div>
      </nav>

      <div className="mnav__foot">
        <button
          type="button"
          className="btn btn--outline"
          onClick={() => {
            close();
            openCart();
          }}
        >
          Cart{items.length > 0 ? ` (${items.length})` : ""}
        </button>
        <Link className="btn btn--primary" href={SIGN_IN_HREF} onClick={close}>
          Sign in
        </Link>
      </div>
    </ModalDialog>
  );
}
