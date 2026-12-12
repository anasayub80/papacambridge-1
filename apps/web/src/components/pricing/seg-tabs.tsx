"use client";

import type { KeyboardEvent } from "react";

/*
 * The reference pricing page's segmented tabs (a pill of options, the chosen one filled): one Tab
 * stop, Left and Right arrows wrap, Home and End jump. The caller owns the chosen index and the
 * panel, which is labelled by `${idBase}-tab-${id}` and has the id `${idBase}-panel`.
 */
export function SegTabs({
  tabs,
  index,
  onChange,
  label,
  idBase,
  small = false,
}: {
  tabs: readonly { readonly id: string; readonly label: string }[];
  index: number;
  onChange: (next: number) => void;
  label: string;
  idBase: string;
  small?: boolean;
}) {
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, at: number) => {
    let next: number;
    if (event.key === "ArrowRight") next = (at + 1) % tabs.length;
    else if (event.key === "ArrowLeft") next = (at - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabs.length - 1;
    else return;
    event.preventDefault();
    onChange(next);
    (event.currentTarget.parentElement?.children[next] as HTMLElement | undefined)?.focus();
  };

  return (
    <div className={`prc-seg${small ? " prc-seg--sm" : ""}`} role="tablist" aria-label={label}>
      {tabs.map((tab, at) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          id={`${idBase}-tab-${tab.id}`}
          aria-selected={at === index}
          aria-controls={`${idBase}-panel`}
          tabIndex={at === index ? 0 : -1}
          className="prc-seg__btn"
          onClick={() => onChange(at)}
          onKeyDown={(event) => onKeyDown(event, at)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
