import { useId } from "react";

/**
 * The Plans icon (owner brief, 14 Dec 2026): a bare sparkle filled with Tickring's brand gradient,
 * drawn as Tickring draws its one gradient icon (reference `34c241e`, `CallMark`: a 24px path filled and
 * stroked with a diagonal linear gradient, no tile or circle behind it). The stops are theme tokens
 * (`--plans-grad-1…4`), the same in both themes. The sparkle is the plans page's own mark (its cards
 * list each plan's groups with filled sparkles). Decorative: the link's text names it.
 * The gradient id is unique per icon, so the header and the phone menu can both show it.
 */
const SPARKLE =
  "M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z";
const STOPS = [
  [0, "var(--plans-grad-1)"],
  [0.35, "var(--plans-grad-2)"],
  [0.7, "var(--plans-grad-3)"],
  [1, "var(--plans-grad-4)"],
] as const;

export function PlansIcon({ size = 20, className }: { size?: number; className?: string }) {
  const id = `plans-grad-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={`plans-ic${className ? ` ${className}` : ""}`} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id} x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          {STOPS.map(([offset, color]) => (
            <stop key={offset} offset={offset} style={{ stopColor: color }} />
          ))}
        </linearGradient>
      </defs>
      <path d={SPARKLE} fill={`url(#${id})`} stroke={`url(#${id})`} strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}
