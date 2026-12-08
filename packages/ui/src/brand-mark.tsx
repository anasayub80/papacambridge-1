import { BRAND_MANIFEST } from "@papacambridge/theme";
import { cn } from "./cn";

export interface BrandMarkProps {
  showWordmark?: boolean;
  size?: "sm" | "md" | "lg" | "responsive";
  className?: string;
}

/**
 * The untouched official PapaCambridge mark (on its own white plate, with a hairline edge in
 * dark mode) beside the PapaCambridge wordmark set in Plus Jakarta Sans.
 */
export function BrandMark({ showWordmark = true, size = "md", className }: BrandMarkProps) {
  return (
    <span className={cn("brand", size === "sm" && "brand--sm", className)}>
      <span className="brand__plate">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={BRAND_MANIFEST.logo.src}
          alt={showWordmark ? "" : BRAND_MANIFEST.logo.alt}
          width={34}
          height={34}
          decoding="async"
        />
      </span>
      {showWordmark ? <span className="brand__word">{BRAND_MANIFEST.name}</span> : null}
    </span>
  );
}
