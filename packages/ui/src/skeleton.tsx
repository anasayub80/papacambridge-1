import { BRAND_MANIFEST } from "@papacambridge/theme";
import { cn } from "./cn";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("pc-shimmer rounded-[var(--radius-sm)]", className)}
    />
  );
}

/**
 * Product-symbol loader per UI_GUIDELINES.md §6 (no decorative spinning rings,
 * no brand text beside loader, honest accessible loading label).
 */
export function BrandLoader({
  size = 32,
  label = "Loading content",
  className,
}: {
  size?: 20 | 32 | 40 | 56;
  label?: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn("inline-flex items-center justify-center", className)}
    >
      <span
        className="inline-flex overflow-hidden rounded-[7px] border border-[var(--border)] bg-[var(--logo-plate-bg)] animate-pulse"
        style={{ width: size, height: size }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={BRAND_MANIFEST.logo.src}
          alt=""
          width={size}
          height={size}
          className="h-full w-full object-contain"
        />
      </span>
      <span className="sr-only">{label}</span>
    </div>
  );
}
