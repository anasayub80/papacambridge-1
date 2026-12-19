import {
  BotMessageSquare,
  ChartColumn,
  CheckCheck,
  Highlighter,
  Keyboard,
  Layers,
  ListChecks,
  PenLine,
  PhoneCall,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { MenuIconId, NavLink } from "./nav-data";

/**
 * The Features menu's icons (owner, 19 Dec 2026): bare lucide icons, no tile, fill or colour of their
 * own; they take the link's colour. The site's own icon for each tool: Flashcards and MCQ Solver as on
 * the Free Features page, the plans page's benefit icons for the premium tools, and the reader's
 * annotation pen for Basic Annotation (Full Featured Annotation has the plans' Highlighter); the plans'
 * icons too for the benefits with a landing page only (AI Instructor, Parent / Guardian Dashboard, Ad-Free).
 */
const MENU_ICONS: Readonly<Record<MenuIconId, LucideIcon>> = {
  layers: Layers,
  "list-checks": ListChecks,
  "pen-line": PenLine,
  keyboard: Keyboard,
  "check-check": CheckCheck,
  highlighter: Highlighter,
  "chart-column": ChartColumn,
  "bot-message-square": BotMessageSquare,
  "phone-call": PhoneCall,
  users: Users,
  "shield-check": ShieldCheck,
};

/**
 * A menu link's text: an optional bare icon, the label and an optional muted line under it. The phone
 * and tablet sheet shows names only (`namesOnly`, owner brief, 19 Dec 2026): no description line and no
 * icon; the header drawer keeps both. Premium is marked on a column's heading, never on its links.
 */
export function MenuLinkText({ link, namesOnly = false }: { link: NavLink; namesOnly?: boolean }) {
  const Icon = !namesOnly && link.icon ? MENU_ICONS[link.icon] : null;
  return (
    <>
      {Icon ? <Icon className="menu-ic" width={20} height={20} strokeWidth={1.75} aria-hidden="true" /> : null}
      {Icon ? <span>{link.label}</span> : link.label}
      {!namesOnly && link.sub ? <small>{link.sub}</small> : null}
    </>
  );
}
