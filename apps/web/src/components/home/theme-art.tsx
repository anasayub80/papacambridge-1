/**
 * Artwork from the PapaCambridge design-asset pack (`PapaCambridge-Design-Assets/`), prototype
 * only: commissioned, higher-resolution art should replace it before launch.
 *
 * Files in `public/art/` are AVIF with a WebP fallback, at the extract's native size (never shown
 * larger). Light files have a pure white background; dark files are tone-mapped from them (neutral
 * lightness inverted, colours kept) onto the dark card colour, so a plate of `--card` frames both.
 * Course thumbnails use only the extracts without baked-in play controls; the books and laptop
 * are the retouched copies without redrawn logo marks.
 */
export const ART = {
  studyBooks: { file: "study-books", width: 374, height: 334 },
  proLaptop: { file: "pro-laptop", width: 389, height: 192 },
  courseMaths: { file: "course-maths", width: 297, height: 70 },
  courseBiology: { file: "course-biology", width: 296, height: 71 },
  coursePhysics: { file: "course-physics", width: 296, height: 71 },
} as const;

export type ArtName = keyof typeof ART;

const THEMES = ["light", "dark"] as const;

/**
 * Decorative artwork for the active theme. Both variants are in the markup, but the one for the
 * other theme is `display: none` and lazy, so the browser only fetches the visible one (and the
 * other once the theme changes). `data-theme` is set before paint, so nothing swaps after load.
 */
export function ThemeArt({ name, className }: { name: ArtName; className?: string }) {
  const art = ART[name];
  return (
    <>
      {THEMES.map((theme) => (
        <picture key={theme} className={`art art--${theme}`}>
          <source type="image/avif" srcSet={`/art/${art.file}-${theme}.avif`} />
          {/* Plain markup: images.unoptimized, so next/image would only add runtime JS. */}
          <img
            src={`/art/${art.file}-${theme}.webp`}
            width={art.width}
            height={art.height}
            alt=""
            loading="lazy"
            decoding="async"
            className={className}
            style={{ maxWidth: `min(100%, ${art.width}px)` }}
          />
        </picture>
      ))}
    </>
  );
}
