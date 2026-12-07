import { BRAND_MANIFEST } from "@papacambridge/theme";
import { cn } from "./cn";

export interface BrandMarkProps {
  showWordmark?: boolean;
  size?: "sm" | "md" | "lg" | "responsive";
  className?: string;
}

/**
 * Renders the untouched official supplied PapaCambridge logo mark paired
 * with the Plus Jakarta Sans wordmark. Preserves exact mark geometry and colors
 * cleanly across light (#FFFFFF) and pure-black dark (#000000) modes.
 */
export function BrandMark({
  showWordmark = true,
  size = "md",
  className,
}: BrandMarkProps) {
  const boxClass =
    size === "sm"
      ? "h-[26px] w-[26px]"
      : size === "lg"
        ? "h-[38px] w-[38px]"
        : size === "responsive"
          ? "h-[26px] w-[26px] lg:h-[30px] lg:w-[30px]"
          : "h-[30px] w-[30px]";

  const textClass =
    size === "sm"
      ? "text-[14.5px]"
      : size === "lg"
        ? "text-[19px]"
        : size === "responsive"
          ? "text-[13px] min-[375px]:text-[14.5px] lg:text-[16px]"
          : "text-[16px]";

  return (
    <span className={cn("inline-flex items-center gap-1.5 min-[375px]:gap-2 sm:gap-2.5 select-none", className)}>
      <span
        className={cn(
          "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[7px] border border-[var(--border-subtle)] bg-[var(--logo-plate-bg)]",
          boxClass,
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={BRAND_MANIFEST.logo.src}
          alt={showWordmark ? "" : BRAND_MANIFEST.logo.alt}
          width={38}
          height={38}
          className="h-full w-full object-contain"
          decoding="async"
        />
      </span>
      {showWordmark ? (
        <span
          className={cn(
            "font-semibold tracking-[-0.02em] text-text leading-none whitespace-nowrap",
            textClass,
          )}
        >
          {BRAND_MANIFEST.name}
        </span>
      ) : null}
    </span>
  );
}
