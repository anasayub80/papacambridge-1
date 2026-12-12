"use client";

import { CONTENT_KINDS } from "@/data/admin/review-items";
import { queueHref } from "@/data/admin/review-queue";
import { getRole } from "@/data/admin/roles";
import { ModalDialog } from "@papacambridge/ui";
import { FileCheck, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useMemo, useState, type KeyboardEvent } from "react";
import { useAdminUi } from "./admin-context";
import { ADMIN_NAV_ITEMS, previewShows } from "./nav-config";

interface Option {
  readonly id: string;
  readonly group: "Go to" | "Sample content";
  readonly title: string;
  readonly detail: string;
  readonly href: string;
  readonly icon: typeof Search;
}

/**
 * Admin search (presentation, Phase 1C.1B): opens from the top bar and ⌘K. It finds admin
 * destinations the role preview shows and, for content roles, the sample review items by title or
 * id. Searching students and orders arrives with those modules (1C.9); nothing here reaches a server.
 * A combobox: arrows move through the results, Enter opens one, Escape closes.
 */
export function AdminSearch({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <ModalDialog open={open} onOpenChange={onOpenChange} title="Search the admin" hideHeader className="asrch-dialog">
      {open ? <SearchBody onDone={() => onOpenChange(false)} /> : null}
    </ModalDialog>
  );
}

function SearchBody({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  const { role, items } = useAdminUi();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();
  const content = getRole(role).content;

  const options = useMemo<Option[]>(() => {
    const q = query.trim().toLowerCase();
    const places: Option[] = ADMIN_NAV_ITEMS.filter((item) => previewShows(item, role))
      .filter((item) => !q || item.label.toLowerCase().includes(q))
      .map((item) => ({
        id: `nav-${item.id}`,
        group: "Go to",
        title: item.label,
        detail: item.planned ? `Planned · ${item.planned.phase}` : "Admin page",
        href: item.href,
        icon: item.icon,
      }));
    const found: Option[] =
      content && q.length >= 2
        ? items
            .filter((item) => `${item.title} ${item.id}`.toLowerCase().includes(q))
            .slice(0, 8)
            .map((item) => ({
              id: `item-${item.id}`,
              group: "Sample content",
              title: item.title,
              detail: `${item.id} · ${CONTENT_KINDS[item.kind].label} · ${item.subject}`,
              href: queueHref({ tab: "all" }, item.id),
              icon: FileCheck,
            }))
        : [];
    return [...places, ...found];
  }, [query, role, items, content]);

  const current = Math.min(active, Math.max(0, options.length - 1));
  const choose = (option: Option | undefined) => {
    if (!option) return;
    onDone();
    router.push(option.href);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!options.length) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((current + step + options.length) % options.length);
    } else if (event.key === "Home" && options.length) {
      setActive(0);
    } else if (event.key === "End" && options.length) {
      setActive(options.length - 1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      choose(options[current]);
    }
  };

  let lastGroup = "";
  return (
    <div className="asrch">
      <label className="asrch__field">
        <Search width={20} height={20} strokeWidth={2} aria-hidden="true" />
        <span className="sr-only">Search the admin</span>
        <input
          type="text"
          role="combobox"
          aria-expanded={options.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={options[current] ? `${listId}-${options[current].id}` : undefined}
          placeholder={content ? "Pages, or sample content by title or ID" : "Admin pages"}
          value={query}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
        />
        <kbd className="akbd" aria-hidden="true">
          Esc
        </kbd>
      </label>
      <div className="asrch__list" id={listId} role="listbox" aria-label="Results">
        {options.length ? (
          options.map((option, index) => {
            const Icon = option.icon;
            const heading = option.group !== lastGroup ? option.group : null;
            lastGroup = option.group;
            return (
              <div key={option.id} role="presentation">
                {heading ? (
                  <p className="asrch__k" role="presentation">
                    {heading}
                  </p>
                ) : null}
                <div
                  id={`${listId}-${option.id}`}
                  role="option"
                  aria-selected={index === current}
                  className="asrch__opt"
                  onPointerMove={() => setActive(index)}
                  onClick={() => choose(option)}
                >
                  <Icon width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
                  <span className="asrch__opt-text">
                    <b>{option.title}</b>
                    <span>{option.detail}</span>
                  </span>
                </div>
              </div>
            );
          })
        ) : (
          <p className="asrch__none" role="status">
            Nothing matches “{query.trim()}”.
          </p>
        )}
      </div>
      <p className="asrch__foot">
        {content ? "Sample content only. " : ""}Searching students and orders comes with those modules (Phase 1C.9).
      </p>
    </div>
  );
}
