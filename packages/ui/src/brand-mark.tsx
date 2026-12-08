import { BRAND_MANIFEST } from "@papacambridge/theme";
import { cn } from "./cn";

export interface BrandMarkProps {
  /** false: the square mark alone. */
  showWordmark?: boolean;
  size?: "sm" | "md" | "lg" | "responsive";
  className?: string;
}

/**
 * The official PapaCambridge text logo, as supplied (never retyped or redrawn): the colour logo in
 * the light theme and the owner's white, transparent version in the dark theme. Both are in the
 * page and CSS shows the active theme's copy (`.logo--light` / `.logo--dark`), so switching theme
 * never blinks; the hidden one is out of the accessibility tree.
 */
export function BrandMark({ showWordmark = true, size = "md", className }: BrandMarkProps) {
  if (!showWordmark) {
    return (
      <span className={cn("brand", size === "sm" && "brand--sm", className)}>
        <span className="brand__plate">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={BRAND_MANIFEST.logo.src}
            alt={BRAND_MANIFEST.logo.alt}
            width={34}
            height={34}
            decoding="async"
          />
        </span>
      </span>
    );
  }
  return (
    <span className={cn("brand", size === "sm" && "brand--sm", className)}>
      {(["light", "dark"] as const).map((theme) => {
        const { src, alt, width, height } = theme === "dark" ? BRAND_MANIFEST.wordmarkDark : BRAND_MANIFEST.wordmark;
        return (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={theme}
            className={`brand__logo logo--${theme}`}
            src={src}
            alt={alt}
            width={width}
            height={height}
            decoding="async"
          />
        );
      })}
    </span>
  );
}
