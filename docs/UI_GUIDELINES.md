# UI / UX, brand and design system

**Canonical UI specification · v1.1 · Owner decision 8 Dec 2026: the reference landing page is the visual template; refinements 8 Dec 2026**

The previous PapaCambridge UI (v0.3) was rejected by the owner on 8 Dec 2026 and archived outside the repository (see STATUS). The Tickring landing page (reference commit `34c241e`, read-only) is now the authoritative visual and interaction reference for the public website: its layout, spacing, components, motion and responsive behaviour are reproduced as closely as possible, with PapaCambridge's own brand, copy, data and functionality. Selective reuse and adaptation of its presentation-layer source code, styling, layouts, components, animations and interactions is permitted. Not reused: its backend, business logic, infrastructure, authentication, billing, product integrations, branding, copy, legal text, links, storage keys or identifiers. PapaCambridge imagery comes from the PapaCambridge Design Assets pack. Tokens live in `packages/theme/src/tokens.css`; page-level classes in `apps/web/src/app/site.css`; shared primitives in `packages/ui`.

## 1. Visual direction

Calm, precise and spacious, like the reference: centred display headline, white (light) or black (dark) page, neutral grays, hairline lines, large pill buttons and generous section padding. Colour appears on buttons, icons, sample previews and meaningful tags, never as large surfaces. Not allowed: glassmorphism, backdrop blur, glow blobs, coloured shadows, gradient text, buttons or surfaces, decorative icon containers. Gradients are limited to honest progress fills (`--accent-grad`) and the skeleton shimmer. Dialog scrims are functional.

## 2. Brand and tokens

- **Logo:** the official supplied PapaCambridge mark (`/brand/papacambridge-logo.png`), never redrawn. It sits on a white plate (`--logo-plate-bg`); in dark mode the plate gets a hairline edge.
- **Palette:** red `#C41419` is the accent (the reference's blue role): primary buttons, Search, active pills, links in light mode. Navy `#14114D` is the deep accent (`--accent-deep-text`, navy tags). Green `#005728` marks positive states (mark-scheme pills, checks). Light: `#FFFFFF` plus the reference's neutral grays (`--gray-50 #f8f9fa`, `--gray-100 #f1f3f4`, `--line #dadce0`, `--text #202124`, `--muted #5f6368`). Dark: `#000000` plus neutral grays (`--card #171717`, `--line #3a3a3a`, `--text #ececec`, `--muted #b4b4b4`).
- **Dark mode accent text is neutral** (`--accent-text: #ececec`): headline accent words, links and selected pills read white or gray on black; red stays only on filled controls (`--accent #d41c22`) and icons. A zero-cast light neutral set is a one-token swap if the owner prefers it.
- **Contrast (WCAG 2.2 AA, measured):** white on `#C41419` 6.07:1, white on `#D41C22` 5.26:1, white on `#B8141A` 6.66:1, `--muted` on white 6.0:1, `--control-line #80868b` on white 3.68:1 (input and control boundaries ≥ 3:1). `--line`/`--line-2` are dividers only.
- **Names:** apps use the semantic tokens; `tokens.css` keeps the older names (`--surface`, `--border`, `--raised`, `--accent-soft`, …) as aliases for `packages/ui` and Tailwind utilities. No hex values outside `packages/theme`, except the fixed dark frame of the sample video preview (`--pv-video*`, also tokens).
- **Theme:** System / Light / Dark, stored under `pc_theme_preference`, applied before paint by the boot script. The header toggle flips light/dark with a circular View Transitions reveal from the button (skipped for reduced motion, hidden tabs or when unsupported); the footer and phone menu hold the three-way switch.

## 3. Typography, spacing and layout

- Plus Jakarta Sans Variable, self-hosted. Body 16/24, letter-spacing .1px. Hero title `clamp(48px, 7.2vw, 128px)`, weight 500, line height 1, −0.03em, two lines (one per sentence). Section titles (`.h-section`) 40/50 weight 500, 30/38 on phones; sub-heads (`.h-sub`) 18/28 muted. Internal page titles 48/56 weight 600; eyebrows 14px uppercase muted.
- Layout: content width `--wrap: 1376px`, footer `--wide: 1880px`; gutters 32 / 24 (≤1060px) / 16 (≤720px). Header 74px, 64px ≤1060px. Sections (`.band`) 88px vertical, 64px on phones.
- Breakpoints follow the reference: 1439, 1240, 1060, 720 (phone layout), 400 and 374. The header alone collapses to the menu button at 1180px (its five actions need more room than the reference's) and keeps compact link sizes up to 1279px. Test at 320, 375, 390, 768, 1024, 1280 and 1440 in both themes. No horizontal page scroll at any width.

## 4. Page composition

**Header (`.gh`)**: brand left; Exam Boards, Past Papers, Resources and Courses menus plus Pro; right side board picker (`.bpick`), search, theme toggle, cart and Sign in. Menus open a full-width drawer under the bar on hover or click (`grid-template-rows` 0fr→1fr), `inert` while closed, Escape closes and returns focus. At 1180px and below a full-screen sheet (`.mnav`) replaces the nav; at 720px and below the cart and theme switch move into it (the sheet shows the cart count) and the board pill shows only the board code; at 374px and below the search button moves too (the sheet opens with search at the top). The bar never widens the page: with the longest board code it keeps at least 8px free from 320px up. The sheet locks page scroll, restores the position on close and pads for safe-area insets.

**Homepage order**:
1. Hero `.gx`: headline, subtitle, search combobox, Popular chips, then the board picker and level links.
2. Five floating tiles around the copy: four sample product previews and one asset-pack illustration. They are behind the copy, come after it in the tab order, and open a lightbox.
3. Resources overview `.included`: three pillars and the study-library tiles, each with a hover/focus card.
4. Study-packs carousel `.features`: pinned on desktop, so vertical scroll moves the cards sideways; a native snap row on phones.
5. Jump row `.fx-jump`.
6. Courses band `#courses`: a left-aligned header ("Explore our courses", one sentence, the single "Sample" disclosure for the whole section) with "View all courses" at its right, then the course row (`CourseShowcase`). Nothing sits under the row except its controls.
7. Pro band: fixed-period access, no price.
8. Closing `.runs__grid`: copy and CTAs left, the eight boards as divided rows right.
9. Footer `.foot`: five link columns, the prototype notice and a bar with policies and the theme switch.

**Phones**: the hero shows no previews above the headline; search and board picker are first, and two previews follow them. Previews never cover controls, and the copy is never delayed.

**Internal pages** (`.pg`): breadcrumbs, eyebrow, title, lede, then the page's search field (`.field`, the hero field's shape) and content. Boards and qualifications are `.card-link` cards; subjects are compact cards; resource categories are cards with an accent icon; search results are divided rows (`.rows`/`.row-link`). Facts use `.facts`. Every discovery page ends with the sample-data note (`.note`). Placeholders and 404 use the centred page header (`.ph--center`).

## 5. Components and states

| Pattern | Rule |
|---|---|
| Buttons | Pills. `.btn` 48px (`--md` 44, `--sm` 36); primary is red with white text, outline is card with accent text and tint hover, neutral is card with text colour. Icon buttons are 40px circles (`.icon-btn`). One primary per group. |
| Pills and chips | `.pill-link` and `.bchip`: 36–40px pills; selected state is tint + edge + weight, never colour alone. A selected board looks the same in all three pickers (homepage, header, phone menu): tint, accent edge, weight 600 and the shared check badge (`BoardCheck`; on chips it sits on the top-right edge so a narrow chip can't squeeze it). Chip hover stays neutral. |
| Carousels | Course rows are native scroll rows with snap. From 721px the row is the content container (8px extra for focus rings), filled edge to edge with whole cards: 2, 3 and 4 from 721, 900 and 1212px (desktop cards 272–340px, 329px at full width). Phones run the row full width: one card plus a 32px peek. Previous/next buttons (44px, round) and a progress bar sit under the row at the right, appear only when it overflows and are `aria-disabled` at the ends; phones show the bar only. A focused card is brought fully into view. The track is `position: relative` so nothing absolute inside a card escapes its clipping. No carousel may widen the document. |
| Course cards | `.cc`: one link per card (named by the title), a 16:9 cover, then category ("Past Paper Course" or "Crash Course"), a two-line title (min height 2 lines; hyphenated words kept whole) and one row: board · qualification · code. No description, per-card badge, rating, price or count. Minimal border (1px inset on the cover only), no shadow. Hover zooms the art 5%, shows a play glyph and tints the title; focus shows the ring and play glyph. |
| Cards | `.card-link`: 20px radius, 1px line, card background; hover lifts 3px with `--shadow-2` and the arrow moves. No card inside a card. |
| Rows | `.rows`/`.row-link`: hairline dividers, 64px min height, accent icon, muted arrow that moves on hover. |
| Tags | `.tag` 12px pills: neutral, `--accent`, `--navy`, `--green`, `--amber` (used for "Sample"). |
| Single choice | Board, theme, filter and result-type pickers are a named `radiogroup` using `useRadioGroup`: one Tab stop, Arrow/Home/End move and select. Don't give boards their own colours. |
| Menus and dialogs | Solid surfaces (`.float-surface`, 20px radius, `--float-shadow`), collision handling, Escape, focus trap and return. The search dialog keeps the field in its header, pills for result type, and option rows driven by `aria-activedescendant`. |
| Forms | Visible labels, real inputs; placeholders are examples, never labels. |

Every data view defines loading (skeleton), populated, empty (`.state`), error with retry, and keeps the shell and other content visible. No fake success, fake progress or blank screens.

## 6. Motion

- Easing `--ease: cubic-bezier(.2, 0, 0, 1)`. Buttons and colours 200ms. Menus 300ms.
- Hero:
  - The title words and subtitle animate in with CSS keyframes (blur and rise), so nothing waits for JavaScript and the search works at once.
  - Previews enter after 300ms, then drift slowly. The drift is the one allowed continuous decorative animation: it pauses while a preview is hovered or focused, and is off for reduced motion.
  - Previews also move at their own depth while the page scrolls.
- Hovering a preview dims the others and the copy, and shows the expand icon.
- The lightbox grows the preview into the stage and shrinks it back (600ms); a timer guarantees it opens and closes even if the browser pauses animations.
- Reveals never hide content while they wait. A `.reveal` block is visible by default and fades up (24px rise, 0.7s) only when it enters from below the window. Blocks already in view, reduced motion and no-JS show at once, and no stylesheet rule may hide `.reveal` before it is revealed (guarded by a test). The carousels' progress bars use the accent gradient.
- The pinned study-packs carousel reserves its sideways travel as soon as it can pin and keeps it, so the page never changes height while scrolling and focus, smooth scrolls and in-page jumps past it land on their targets. While scrolling, that height is spent moving the cards, so it never shows as empty space. Only a full-page capture, which does not scroll, shows it as a gap. QA full-page captures flatten it (capture only). It never pins at 720px and below.
- `prefers-reduced-motion` turns off float, scroll drift, word animation and reveals.

## 7. Sample previews, artwork and honesty

The reference shows product screenshots; PapaCambridge has no product yet, so `ProductPreview` draws synthetic screens in HTML (container-query units, so they stay sharp from a 180px tile to full screen and follow the theme). The screens are the paper finder, paper beside mark scheme, study resources, video course and Pro workspace. Every preview carries a visible "Sample" tag and is `aria-hidden`. Its control or caption says what it shows, and the lightbox caption says "Sample preview, not a live feature." Previews show sample subjects and codes only, never prices. Copy avoids unapproved claims ("official", "every past paper", "every supported board", "high-yield"). Pro copy states only the approved rules (one-time payment, fixed period, visible expiry, no auto-renewal).

Artwork comes from the PapaCambridge Design Assets pack as theme pairs in `apps/web/public/art/` (`{name}-{light|dark}.{avif|webp}`), rendered by `ThemeArt`. Each is one lazy `<picture>` per theme, with explicit native width and height and never wider than its native size, and only the active theme's copy is fetched. Light copies sit on white; dark copies are tone-mapped onto the dark card colour. Crop baked-in controls. Course covers are composed, since the pack has no 16:9 course art: the code and subject in type, and the art at no more than native size, either a strip along the bottom edge (top and left edges feathered) or the books illustration as a spot on the right. Covers that share art are ordered at least four cards apart. Never embed concept boards, section mock-ups, the logo-redrawing emblems, `brand/papacambridge-original.png` or the rejected student illustration. Artwork is labelled "Illustration, not a product screen"; synthetic product previews stay labelled "Sample". The pack's art is low-resolution prototype artwork: replace it with clean, licensed art before launch.

## 8. Reference mapping (reference `34c241e` → PapaCambridge)

| Reference component | PapaCambridge | Notes |
|---|---|---|
| `Header`, `ThemeToggle` | `header/public-header.tsx`, `nav-data.ts`, `theme-toggle.tsx`, `mobile-nav-drawer.tsx` | Board picker, search, cart and Sign in replace account and download actions |
| `Hero`, `Shot` | `home/hero-section.tsx`, `product-preview.tsx` | Search combobox and board picker replace the CTAs; synthetic screens replace screenshots |
| `Included` | `home/resources-overview.tsx` | Study library tiles replace the app grid |
| `FeatureCarousel`, `ShotCrop` | `home/study-packs-carousel.tsx` | Study-pack categories |
| `FeatureCarousel` (styling) | `home/course-showcase.tsx`, `theme-art.tsx` | Course row with asset-pack thumbnails |
| `FeatureSections` (`JumpNav`, splits) | `home/home-bands.tsx` (`JumpNav`, `CoursesBand`, `ProBand`) | Courses and Pro replace the feature sections |
| `Closing` | `home/home-bands.tsx` (`ClosingSection`) | Board rows replace the trial and run lists |
| `Footer` | `footer/public-footer.tsx` | PapaCambridge links and prototype notice only |
| `RevealObserver` | `reveal-observer.tsx` | Same behaviour |
| `not-found` | `app/not-found.tsx` | |
| Not used | Pricing, plan, trial, FAQ, setup, platform, mobile showcase, account, call, support and legal components | Out of scope or product-specific |

## 9. Education patterns (carried forward)

- Papafy is the functional reference; PaperStack and Save My Exams inform paper and resource flows. Keep the board picker, board/level/subject breadcrumbs, URL-held search and filters, and clear empty and error states. Preserve the board and qualification across deep links, back and refresh.
- Paper workspace, resource details, course detail and Pro flows follow PRODUCT and are not built in Phase 1A; they must reuse these components when approved.

## 10. Brand assets, copy and quality gate

Brand registry in `packages/theme` (`BRAND_MANIFEST`). Decorative images use empty alt; the only raster image on the homepage is the logo. No reference-project names, logos, routes, providers, storage keys or legal text in source, bundles or metadata (checked by grep on `.next` and by the homepage test). Legal entity, contact details, prices and coverage claims need owner approval.

Before approving a screen: both themes at 320–1440px, keyboard (Tab order, Escape, arrows), screen-reader names, reduced motion, 200% zoom, contrast, no horizontal overflow, no external network requests, and side-by-side comparison with the reference at the same widths (`qa/ui-replacement/compare`). WCAG 2.2 AA is the target; do not claim conformance without an audit.
