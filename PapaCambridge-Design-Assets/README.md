# PapaCambridge — homepage concept asset pack

## What is included
- `brand/`: the exact owner-supplied 180×180 logo (original WebP, lossless PNG conversion, resized PNGs and favicon). It has an opaque white interior; it is not an official transparent master or wordmark. Do not recreate or substitute a generated logo. Obtain the original vector artwork for production.
- `concepts/`: all six generated desktop/mobile homepage mockups, plus the initial screenshot.
- `illustrations/`: extracted hero student, books/video/paper composition, brand-emblem artwork, Pro laptop, plus a new editable SVG pixel motif based on the palette (decoration only, not the official logo).
- `course-thumbnails/`: raster extracts of course imagery from flattened mockups. Resolution is limited and some controls are baked in; these are concept art, not clean original source images.
- `sections/`: section-by-section screenshot references from every concept. These are NOT production components.
- `icons/`: original editable outline SVGs using currentColor, based on visual roles in the concepts; not exact copies of the raster icons. For consistent product UI, prefer a single approved icon library (e.g. Lucide).
- `tokens/`: suggested CSS/JSON brand palette and theme values. Test final contrast and states in context; font files are not included.
- `ASSET-MANIFEST.json`: source concept, pixel crop bounds, size and limitations of each extracted asset.

## Implementation guidance
Use the actual logo and shared tokens. The concept screenshots are flattened AI-generated images: individual layers, alpha channels and artwork hidden behind overlays are not recoverable. Cropped assets retain their original backgrounds. Use them for design review and temporary prototypes; commission or generate clean, higher-resolution standalone illustrations and course covers before launch. Treat course names, lesson counts, benefits, social links and other example text in mockups as placeholders, not verified product data. Do not render screenshot sections as the website: rebuild responsive HTML/CSS and accessible controls. Keep the home page concise and make the exam-board and resource discovery flow the priority. Use pure black/neutral gray in dark mode and white/neutral gray in light mode; ignore any unintended gradients, decorative boxes or copied brand marks in the concepts. No third-party font files are distributed; install a licensed Plus Jakarta Sans package through the project dependency manager.

## Provenance
Logo provided by the owner. Other raster artwork extracted from generated design concepts supplied in this conversation; no external stock assets were downloaded. SVG icons and pixel motif are newly authored. Confirm asset approvals, course artwork and rights before public use. No GitHub files changed.
