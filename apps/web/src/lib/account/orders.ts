import { OWNED_COURSES, OWNED_PRODUCTS } from "@/data/library-fixtures";
import { contextLabel, resolveSubject, subjectLabel } from "@/data/learner";
import { describeAccess, samplePassesFor, SAMPLE_TODAY, type AccessStateId, type SessionPass } from "@/data/pro-sessions";
import { SAMPLE_PASS_ORDERS, SAMPLE_PURCHASE_ORDERS, type OrderLineKind, type SampleOrder, type SampleOrderLine } from "@/data/sample-orders";
import { formatDay } from "@/lib/calendar-date";
import { routes } from "@/lib/routes";

/*
 * Order history as the account pages show it (Phase 1B.10C–D). Presentation only: it reads the
 * sample order snapshots (data/sample-orders.ts) and says what each line gives today from the
 * records that already decide that (My Library's sample purchases, the sample Pro pass). An order
 * never grants, extends or removes access; the demo checkout's order is a different thing and is
 * never listed here. Real orders, payments and entitlements live on the server (BLUEPRINT §3).
 */

/** Where a line's access stands today, from its library item or pass. */
export type LineAccess = "available" | "ended" | "withdrawn";

export const LINE_ACCESS_LABELS: Readonly<Record<LineAccess, string>> = {
  available: "Access available",
  ended: "Access ended",
  withdrawn: "No longer offered",
};

/** The tag each access state is shown with. */
export const LINE_ACCESS_TAGS: Readonly<Record<LineAccess, string>> = {
  available: "tag tag--green",
  ended: "tag",
  withdrawn: "tag tag--amber",
};

export const KIND_LABELS: Readonly<Record<OrderLineKind, string>> = {
  product: "Study pack",
  course: "Course",
  pro: "Pro pass",
};

export interface OrderLineView extends SampleOrderLine {
  /** "Physics 0625 · CAIE · IGCSE", or null for Pro. */
  readonly context: string | null;
  readonly access: LineAccess;
  /** What the access line says, in words. */
  readonly accessText: string;
  /** The line's amount (unit × quantity) as recorded, or null. */
  readonly amount: number | null;
  /** Where the item is in My Library (packs, courses) or the Pro page (passes). */
  readonly related: { readonly label: string; readonly href: string } | null;
  /** The page the item opens with today, when it opens. */
  readonly open: { readonly label: string; readonly href: string } | null;
}

export interface OrderView extends Omit<SampleOrder, "lines"> {
  /** The synthetic owner the order belongs to (never an address). */
  readonly owner: string;
  readonly lines: readonly OrderLineView[];
  readonly kinds: readonly OrderLineKind[];
  /** False when the sample record has no amount: screens say so and show no total. */
  readonly amountsRecorded: boolean;
  /** Sum of the recorded line amounts (no tax or discount: none is decided), or null. */
  readonly subtotal: number | null;
  readonly total: number | null;
  /** One summary of access for the whole order (the most limited line's). */
  readonly access: LineAccess;
  readonly year: string;
  /** "Physics 0625 Topical Past Papers" or "… and 1 more". */
  readonly summary: string;
}

function contextOf(subjectKey: string | null): string | null {
  if (!subjectKey) return null;
  const subject = resolveSubject(subjectKey);
  return subject ? `${subjectLabel(subject.subject)} · ${contextLabel(subject.board, subject.qualification.slug)}` : null;
}

function lineView(line: SampleOrderLine, passes: readonly SessionPass[], today: string): OrderLineView {
  const amount = line.unitAmount === null ? null : line.unitAmount * line.quantity;
  const base = { ...line, context: contextOf(line.subjectKey), amount };
  if (line.kind === "pro") {
    const pass = passes.find((item) => item.packageId === line.packageId) ?? null;
    const info = describeAccess(pass, today);
    const ended = info.state === "expired" || !info.lastDay;
    return {
      ...base,
      access: ended ? "ended" : "available",
      accessText: !info.lastDay
        ? "Pass not found"
        : ended
          ? `Pass ended ${formatDay(info.lastDay)} · nothing renews`
          : `Pass runs until ${formatDay(info.lastDay)}, that day included · never renews automatically`,
      related: { label: "Your Pro pass", href: routes.learnPro() },
      open: null,
    };
  }
  if (line.kind === "course") {
    const owned = OWNED_COURSES.find((item) => item.id === line.owned);
    return {
      ...base,
      access: "available",
      accessText: owned?.terms ?? "Sample terms · course access length not decided",
      related: { label: "In My Library", href: routes.learnLibrary("courses", { q: line.title }) },
      open: owned ? { label: "Open course", href: routes.coursePlayer(owned.courseSlug, owned.sampleProgress?.last ?? undefined) } : null,
    };
  }
  const owned = OWNED_PRODUCTS.find((item) => item.id === line.owned);
  const access: LineAccess = owned?.status === "expired" ? "ended" : owned?.status === "withdrawn" || !owned ? "withdrawn" : "available";
  return {
    ...base,
    access,
    accessText: owned?.terms ?? "No longer offered · what happens to access is not decided",
    related: { label: "In My Library", href: routes.learnLibrary("products", { q: line.title }) },
    open: owned?.status === "available" && owned.open ? owned.open : null,
  };
}

const ACCESS_RANK: Readonly<Record<LineAccess, number>> = { available: 0, ended: 1, withdrawn: 2 };

function orderView(order: SampleOrder, owner: string, passes: readonly SessionPass[], today: string): OrderView {
  const lines = order.lines.map((line) => lineView(line, passes, today));
  const amountsRecorded = order.currency !== null && lines.every((line) => line.amount !== null);
  const subtotal = amountsRecorded ? lines.reduce((sum, line) => sum + (line.amount ?? 0), 0) : null;
  const first = lines[0]!;
  return {
    ...order,
    owner,
    lines,
    kinds: [...new Set(lines.map((line) => line.kind))],
    amountsRecorded,
    subtotal,
    total: subtotal,
    access: lines.reduce<LineAccess>((worst, line) => (ACCESS_RANK[line.access] > ACCESS_RANK[worst] ? line.access : worst), "available"),
    year: order.placedOn.slice(0, 4),
    summary: lines.length > 1 ? `${first.title} and ${lines.length - 1} more` : first.title,
  };
}

export interface OrderHistoryInput {
  /** The account's stable owner id. */
  readonly owner: string;
  /** Whether the sample purchases show (My Library's rule: the sample student's activity). */
  readonly samplePurchases: boolean;
  /** The tab's sample Pro state: its passes have their orders. */
  readonly accessState: AccessStateId;
  readonly today?: string;
}

/** The account's sample orders, newest first. Packs and courses only where My Library has them. */
export function sampleOrderHistory({ owner, samplePurchases, accessState, today = SAMPLE_TODAY }: OrderHistoryInput): OrderView[] {
  const passes = samplePassesFor(accessState);
  const passOrders = SAMPLE_PASS_ORDERS.filter((order) =>
    order.lines.every((line) => passes.some((pass) => pass.packageId === line.packageId && pass.purchasedOn === order.placedOn)),
  );
  const orders = [...(samplePurchases ? SAMPLE_PURCHASE_ORDERS : []), ...passOrders];
  return orders
    .map((order) => orderView(order, owner, passes, today))
    .sort((a, b) => (a.placedOn === b.placedOn ? b.id.localeCompare(a.id) : b.placedOn.localeCompare(a.placedOn)));
}

/** The order that bought a pass (the Pro page links to it), if the tab has one. */
export function orderForPass(orders: readonly OrderView[], pass: SessionPass | null): OrderView | null {
  if (!pass) return null;
  return orders.find((order) => order.placedOn === pass.purchasedOn && order.lines.some((line) => line.packageId === pass.packageId)) ?? null;
}

/* ---------- Search and filters (kept in the URL) ---------- */

export interface OrderFilters {
  readonly q: string;
  readonly type: OrderLineKind | null;
  readonly year: string | null;
  readonly status: LineAccess | null;
}

export const NO_FILTERS: OrderFilters = { q: "", type: null, year: null, status: null };

const KINDS: readonly OrderLineKind[] = ["product", "course", "pro"];
const STATUSES: readonly LineAccess[] = ["available", "ended", "withdrawn"];

/** Filters from the address bar; anything unknown is ignored. */
export function parseOrderFilters(params: { get(name: string): string | null }): OrderFilters {
  const type = params.get("type");
  const year = params.get("year");
  const status = params.get("status");
  return {
    q: (params.get("q") ?? "").slice(0, 80),
    type: KINDS.includes(type as OrderLineKind) ? (type as OrderLineKind) : null,
    year: year && /^\d{4}$/.test(year) ? year : null,
    status: STATUSES.includes(status as LineAccess) ? (status as LineAccess) : null,
  };
}

const fold = (value: string) => value.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Orders matching the search (reference, receipt or item) and every chosen filter. */
export function filterOrders(orders: readonly OrderView[], filters: OrderFilters): OrderView[] {
  const words = fold(filters.q).split(/\s+/).filter(Boolean);
  return orders.filter((order) => {
    if (filters.type && !order.kinds.includes(filters.type)) return false;
    if (filters.year && order.year !== filters.year) return false;
    if (filters.status && order.access !== filters.status) return false;
    if (!words.length) return true;
    const text = fold([order.reference, order.receipt, ...order.lines.flatMap((line) => [line.title, line.category, line.context ?? ""])].join(" "));
    return words.every((word) => text.includes(word));
  });
}

/** The filter choices worth offering: only values the orders actually have. */
export function filterChoices(orders: readonly OrderView[]) {
  return {
    types: KINDS.filter((kind) => orders.some((order) => order.kinds.includes(kind))),
    years: [...new Set(orders.map((order) => order.year))].sort().reverse(),
    statuses: STATUSES.filter((status) => orders.some((order) => order.access === status)),
  };
}
