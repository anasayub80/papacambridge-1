import {
  BookMarked,
  CirclePlay,
  ClipboardCheck,
  FileCheck,
  Files,
  FileText,
  Layers,
  ListChecks,
  ListTree,
  ListVideo,
  MonitorPlay,
  PenLine,
  type LucideIcon,
} from "lucide-react";
import type { MenuIconId, NavLink } from "./nav-data";
import { WithPremiumMark } from "./premium-mark";

/**
 * The Features menu's icons (owner, 19 Dec 2026): bare lucide icons, no tile, fill or colour of their
 * own; they take the link's colour. The site's own icon for each feature: Past Papers, MCQ Practice and
 * Flashcards as on the Free Features page and the learner menu; the shop's category glyphs
 * (`PACK_ICONS`) for the papers products and Revision Notes; the plans page's video icons for the
 * courses. Where two would match in one menu, one differs: Compiled Past Papers (the shop's Layers is
 * Flashcards' icon) is Files, Yearly Solved Past Papers (Topical Solved's PenLine) is FileCheck, and the
 * topical video course (the yearly one's CirclePlay) is ListVideo.
 */
const MENU_ICONS: Readonly<Record<MenuIconId, LucideIcon>> = {
  "file-text": FileText,
  files: Files,
  "file-check": FileCheck,
  "pen-line": PenLine,
  "list-tree": ListTree,
  "clipboard-check": ClipboardCheck,
  "monitor-play": MonitorPlay,
  "circle-play": CirclePlay,
  "list-video": ListVideo,
  "list-checks": ListChecks,
  layers: Layers,
  "book-marked": BookMarked,
};

/**
 * A menu link's text: an optional bare icon, the label, the crown when it is premium, and an optional
 * muted line under it. The phone and tablet sheet shows names only (`namesOnly`, owner brief, 19 Dec
 * 2026): no description line and no icon; the header drawer keeps both.
 *
 * The crown is decorative where the label already says Premium ("All premium features"); elsewhere
 * (the Features menu's rows) screen readers hear "premium" after the name, as sighted users see it.
 */
export function MenuLinkText({ link, namesOnly = false }: { link: NavLink; namesOnly?: boolean }) {
  const Icon = !namesOnly && link.icon ? MENU_ICONS[link.icon] : null;
  const label = link.premium ? <WithPremiumMark label={link.label} /> : link.label;
  return (
    <>
      {Icon ? <Icon className="menu-ic" width={20} height={20} strokeWidth={1.75} aria-hidden="true" /> : null}
      {Icon ? <span>{label}</span> : label}
      {link.premium && !/premium/i.test(link.label) ? <span className="sr-only"> (premium)</span> : null}
      {!namesOnly && link.sub ? <small>{link.sub}</small> : null}
    </>
  );
}
