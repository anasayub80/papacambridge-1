/**
 * Concept artwork from `PapaCambridge-Design-Assets/` (AI-generated design concepts).
 * Prototype only: replace with commissioned, higher-resolution art before launch (docs/STATUS.md).
 * Files in `public/concept-art/` are re-encoded copies at native size, each with an AVIF twin
 * of matching fidelity; the books and laptop copies were retouched to remove redrawn logo
 * marks. Never display them above native size.
 */
export interface ConceptArtAsset {
  readonly src: string;
  readonly avif: string;
  readonly width: number;
  readonly height: number;
}

const art = (name: string, width: number, height: number): ConceptArtAsset => ({
  src: `/concept-art/${name}.webp`,
  avif: `/concept-art/${name}.avif`,
  width,
  height,
});

export const CONCEPT_ART = {
  heroBooks: art("hero-books-past-paper-video", 374, 334),
  proLaptop: art("pro-laptop-study-workspace", 389, 192),
  course: {
    math: { light: art("course-math-light", 297, 70), dark: art("course-math-dark", 289, 74) },
    physics: {
      light: art("course-physics-light", 296, 71),
      dark: art("course-physics-dark", 186, 107),
    },
    biology: {
      light: art("course-biology-light", 296, 71),
      dark: art("course-biology-dark", 291, 74),
    },
  },
} as const;

/**
 * Decorative `<picture>`: AVIF with a WebP fallback, explicit size, always lazy so art hidden
 * by a breakpoint or theme is never fetched. `images.unoptimized` makes `next/image` add
 * runtime JS without optimizing anything, so plain markup is used. The picture defaults to
 * `display: contents`, so `className` lays out the image as if it were unwrapped.
 */
export function ConceptImage({
  asset,
  className,
  pictureClassName = "contents",
  fetchPriority,
}: {
  asset: ConceptArtAsset;
  className?: string;
  pictureClassName?: string;
  fetchPriority?: "high" | "low" | "auto";
}) {
  return (
    <picture className={pictureClassName}>
      <source type="image/avif" srcSet={asset.avif} />
      <img
        src={asset.src}
        width={asset.width}
        height={asset.height}
        alt=""
        loading="lazy"
        decoding="async"
        fetchPriority={fetchPriority}
        className={className}
      />
    </picture>
  );
}

/** Renders the light or dark variant for the active `data-theme`; the hidden one is not fetched. */
export function ThemeArt({
  light,
  dark,
  className,
}: {
  light: ConceptArtAsset;
  dark: ConceptArtAsset;
  className?: string;
}) {
  return (
    <>
      <ConceptImage asset={light} pictureClassName="contents dark:hidden" className={className} />
      <ConceptImage asset={dark} pictureClassName="hidden dark:contents" className={className} />
    </>
  );
}

/** Decorative pixel motif from the asset pack, filled with theme tokens. Not the logo. */
export function PixelMotif({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 240" fill="none" aria-hidden="true" focusable="false" className={className}>
      <rect x="28" y="22" width="38" height="38" rx="4" fill="var(--accent)" />
      <rect x="76" y="62" width="29" height="29" rx="4" fill="var(--accent)" />
      <rect x="132" y="43" width="35" height="35" rx="4" fill="var(--secondary)" />
      <rect x="175" y="86" width="43" height="43" rx="4" fill="var(--secondary)" />
      <rect x="102" y="120" width="37" height="37" rx="4" fill="var(--brand-green)" />
      <rect x="151" y="169" width="34" height="34" rx="4" fill="var(--brand-green)" />
      <rect x="65" y="178" width="25" height="25" rx="3" fill="var(--secondary)" />
    </svg>
  );
}
