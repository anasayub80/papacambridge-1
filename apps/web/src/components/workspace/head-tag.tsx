import type { ReactNode } from "react";

/**
 * The small tag after a workspace title or detail line ("Practice", "Answer online", "Synthetic
 * sample"). Screen readers get a hidden ", " before it so the two don't run together (QA-20). The
 * separator sits inside the tag, so wherever a layout hides the tag (narrow desktops, phones) it
 * hides the separator too and the name never ends in a stray comma (QA-36).
 */
export function HeadTag({ children }: { readonly children: ReactNode }) {
  return (
    <span className="ws-head__tag">
      <span className="sr-only">, </span>
      {children}
    </span>
  );
}
