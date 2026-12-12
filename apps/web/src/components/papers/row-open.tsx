import Link from "next/link";

/**
 * Makes a whole paper row open its question paper (owner, 12 Dec 2026: most students want the
 * question paper, so a click anywhere on the row opens it). A pointer-only link laid over the row,
 * under its action buttons (`.pp-row__open` in site.css). Keyboard and screen reader users have the
 * row's Question paper button first, so this link takes no Tab stop and is not read twice.
 */
export function RowOpen({ href }: { href: string }) {
  return <Link href={href} className="pp-row__open" tabIndex={-1} aria-hidden="true" />;
}
