# UI / UX, brand and design system

**Canonical UI specification · v1.2 · Owner decision 8 Dec 2026: the reference landing page is the visual template; refinements 8 Dec 2026; past papers and reader 8 Dec 2026 (pending approval)**

The owner rejected UI v0.3 on 8 Dec 2026 (archived outside the repository, see STATUS). The Tickring landing page (commit `34c241e`, read-only) is the authoritative visual and interaction reference: its layout, spacing, components, motion and responsive behaviour are reproduced closely, with PapaCambridge's own brand, copy, data and functionality. Its presentation-layer code may be reused and adapted. Its backend, business logic, infrastructure, authentication, billing, integrations, branding, copy, legal text, links, storage keys and identifiers may not. Imagery comes from the PapaCambridge Design Assets pack. Tokens live in `packages/theme/src/tokens.css`; page-level classes in `apps/web/src/app/site.css`; shared primitives in `packages/ui`.

## 1. Visual direction

Calm, precise and spacious, like the reference: centred display headline, white (light) or black (dark) page, neutral grays, hairline lines, large pill buttons and generous section padding. Colour appears on buttons, icons, sample previews and meaningful tags, never as large surfaces. Not allowed: glassmorphism, backdrop blur, glow blobs, coloured shadows, gradient text, buttons or surfaces, decorative icon containers. Gradients are limited to honest progress fills (`--accent-grad`) and the skeleton shimmer. Dialog scrims are functional.

## 2. Brand and tokens

- **Logo:** the official text logo (`/brand/papacambridge-wordmark.png`, from the owner's "New Logo.png") wherever the brand is named as a mark: header, phone menu, footer and the sample previews. Never type the name as a wordmark, redraw or recolour it. Dark mode uses the owner's white version on a transparent background (`/brand/papacambridge-wordmark-dark.png`, `BRAND_MANIFEST.wordmarkDark`); both are in the page and CSS shows the active theme's copy (`.logo--light`/`.logo--dark`). No plate in either theme. Heights: 34px desktop, 30px phones, 26px at 374px (sizes in `site.css`). The square mark (`/brand/papacambridge-logo.png`) is for icon uses only.
- **Palette:** the reference's blue is the accent (owner, 8 Dec 2026): `#0070f3` light (hover `#005bc5`, deep `#004ca8`), `#38a3ff` dark, on primary buttons, Search, active pills and links in light mode. The official logo keeps its red `#C41419`. Navy `#14114D` is the deep accent (`--accent-deep-text`, navy tags). Green `#005728` marks positive states (mark-scheme pills, checks). Light: `#FFFFFF` plus the reference's neutral grays (`--gray-50 #f8f9fa`, `--gray-100 #f1f3f4`, `--line #dadce0`, `--text #202124`, `--muted #5f6368`). Dark: `#000000` plus neutral grays (`--card #171717`, `--line #3a3a3a`, `--text #ececec`, `--muted #b4b4b4`).
- **Dark mode accent text is neutral** (`--accent-text: #ececec`): headline accent words, links and selected pills read white or gray on black; blue stays only on filled controls (`--accent #38a3ff`, with dark text `--on-accent #041529`) and icons. A zero-cast light neutral set is a one-token swap if the owner prefers it.
- **Contrast (WCAG 2.2 AA, measured):** white on `#0070f3` 4.55:1 and on `#005bc5` 6.36:1, `#041529` on `#38a3ff` 6.86:1, deep blue `#004ca8` on the tint `#eaf4ff` 7.26:1 (text on the tint, selected or hovered, is always the deep blue: `#0070f3` there is 4.09:1), `--muted` on white 6.0:1, `--control-line #80868b` on white 3.68:1 (input and control boundaries ≥ 3:1). `--line`/`--line-2` are dividers only.
- **Names:** apps use the semantic tokens; `tokens.css` keeps the older names (`--surface`, `--border`, `--raised`, `--accent-soft`, …) as aliases for `packages/ui` and Tailwind utilities. No hex values outside `packages/theme`. Fixed-colour tokens live there too: `--pv-video*` (sample video frame), `--vp-*` (video player) and `--pdf-*` / `--annot-*` (reader pages and ink) and their dark-page versions `--pdf-dark-*` / `--annot-dark-*`.
- **Route stylesheets** (e.g. `workspace.css`) start with `@layer theme, base, components, utilities;` and keep their rules in `@layer components`: after client-side navigation they can load before the global sheet, and without the order statement the base reset would win (a test checks this).
- **Theme:** System / Light / Dark (`pc_theme_preference`), applied before paint. The header toggle flips light/dark with a circular View Transitions reveal (skipped for reduced motion or when unsupported); the footer and phone menu hold the three-way switch.

## 3. Typography, spacing and layout

- Plus Jakarta Sans Variable, self-hosted, for everything, including form controls, `code` and `kbd` (no monospace). Body 16/24, letter-spacing .1px. Hero title `clamp(48px, 7.2vw, 128px)`, weight 500, line height 1, −0.03em, two lines (one per sentence). Section titles (`.h-section`) 40/50 weight 500, 30/38 on phones; sub-heads (`.h-sub`) 18/28 muted. Internal page titles 48/56 weight 600; eyebrows 14px uppercase muted.
- Layout: content width `--wrap: 1376px`, footer `--wide: 1880px`; gutters 32 / 24 (≤1060px) / 16 (≤720px). Header 74px, 64px ≤1060px. Sections (`.band`) 88px vertical, 64px on phones.
- Breakpoints follow the reference: 1439, 1240, 1060, 720 (phone layout), 400 and 374. The header alone collapses to the menu button at 1180px (its five actions need more room than the reference's) and keeps compact link sizes up to 1279px. Test at 320, 375, 390, 768, 1024, 1280 and 1440 in both themes. No horizontal page scroll at any width.

## 4. Page composition

**Header (`.gh`)**: brand left; Exam Boards, Past Papers, Resources and Courses menus plus Pro; right side board picker (`.bpick`), search, theme toggle, cart and Sign in. Menus open a full-width drawer under the bar on hover or click (`grid-template-rows` 0fr→1fr), `inert` while closed, Escape closes and returns focus. At 1180px and below a full-screen sheet (`.mnav`) replaces the nav; at 720px and below the cart and theme switch move into it (the sheet shows the cart count) and the board pill shows only the board code; at 374px and below the search button moves too (the sheet opens with search at the top). The bar never widens the page; the sheet locks scroll, restores the position and pads for safe areas.

**Homepage order**:
1. Hero `.gx`: headline, subtitle, search combobox, Popular chips, then the board picker and level links.
2. Five floating tiles around the copy, all sample product previews (no artwork; the owner removed the book illustration). They are behind the copy, come after it in the tab order, and open a lightbox.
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
| Buttons | Pills. `.btn` 48px (`--md` 44, `--sm` 36); primary is the accent with white text (dark text in dark mode), outline is card with accent text and tint hover, neutral is card with text colour. Icon buttons are 40px circles (`.icon-btn`). One primary per group. Disabled buttons use the `--disabled-*` tokens. |
| Pills and chips | `.pill-link` and `.bchip`: 36–40px pills; selected state is tint + edge + weight, never colour alone. A selected board looks the same in all three pickers: tint, accent edge, weight 600 and the shared `BoardCheck` badge. Chip hover stays neutral. |
| Carousels | Native scroll rows with snap, filled with whole cards (2, 3, 4 from 721, 900, 1212px; phones one card plus a 32px peek). Previous/next (44px) and a progress bar under the row only when it overflows, `aria-disabled` at the ends. A focused card is brought fully into view; the track is `position: relative`. No carousel may widen the document. |
| Course cards | `.cc`: one link per card (named by the title), a 16:9 cover, then category ("Past Paper Course" or "Crash Course"), a two-line title (min height 2 lines; hyphenated words kept whole) and one row: board · qualification · code. No description, per-card badge, rating, price or count. No shadow; hover zooms the art 5% and shows a play glyph. |
| Cards | `.card-link`: 20px radius, 1px line, card background; hover lifts 3px with `--shadow-2` and the arrow moves. No card inside a card. |
| Rows | `.rows`/`.row-link`: hairline dividers, 64px min height, accent icon, muted arrow that moves on hover. |
| Tags | `.tag` 12px pills: neutral, `--accent`, `--navy`, `--green`, `--amber` (used for "Sample"). |
| Single choice | Board, theme, filter and result-type pickers are a named `radiogroup` using `useRadioGroup`: one Tab stop, Arrow/Home/End move and select. Don't give boards their own colours. |
| Menus and dialogs | Solid surfaces (`.float-surface`, 20px radius, `--float-shadow`), collision handling, Escape, focus trap and return. The search dialog keeps the field in its header, pills for result type, and option rows driven by `aria-activedescendant`. |
| Forms | Visible labels, real inputs; placeholders are examples, never labels. |

Every data view defines loading (skeleton), populated, empty (`.state`), error with retry, and keeps the shell and other content visible. No fake success, fake progress or blank screens.

## 6. Motion

- Easing `--ease: cubic-bezier(.2, 0, 0, 1)`. Buttons and colours 200ms. Menus 300ms.
- Hero: title words and subtitle animate in with CSS keyframes (nothing waits for JavaScript). Previews enter after 300ms and drift slowly, the one allowed continuous decorative animation; it pauses on hover or focus, is off for reduced motion, and previews move at their own depth on scroll.
- Hovering a preview dims the rest and shows the expand icon; the lightbox grows it into the stage and back (600ms, with a timer fallback).
- Reveals never hide content: a `.reveal` block is visible by default and fades up (24px, 0.7s) only when it enters from below; no rule may hide it beforehand (tested).
- The pinned study-packs carousel always reserves its sideways travel, so the page height never changes and focus and jumps past it land on target; QA full-page captures flatten it. It never pins at 720px and below.
- `prefers-reduced-motion` turns off float, scroll drift, word animation and reveals.

## 7. Sample previews, artwork and honesty

With no product yet, `ProductPreview` draws synthetic screens in HTML: paper finder, paper beside mark scheme, study resources, video course and Pro workspace. They use container-query units, so they stay sharp at any size and follow the theme. Every preview carries a visible "Sample" tag and is `aria-hidden`. Its control or caption says what it shows, and the lightbox caption says "Sample preview, not a live feature." Previews show sample subjects and codes only, never prices. Copy avoids unapproved claims ("official", "every past paper", "every supported board", "high-yield"). Pro copy states only the approved rules (one-time payment, fixed period, visible expiry, no auto-renewal).

Artwork comes from the Design Assets pack as theme pairs in `apps/web/public/art/` (`{name}-{light|dark}.{avif|webp}`). `ThemeArt` renders them lazily, at no more than native size, and fetches only the active theme's copy. Course covers are composed: code and subject in type, plus the subject's strip along the bottom edge (no illustrations); covers sharing a strip never sit side by side. Never embed:
- concept boards or mock-ups;
- logo-redrawing emblems;
- `brand/papacambridge-original.png`;
- the rejected student illustration.

Label artwork "Illustration, not a product screen"; synthetic previews stay "Sample". Replace the low-resolution pack art with licensed art before launch.

## 8. Reference mapping (reference `34c241e` → PapaCambridge)

Full table: `git show 34cc73e:docs/UI_GUIDELINES.md` §8.

| Reference | PapaCambridge |
|---|---|
| `Header`, `ThemeToggle` | `header/*` |
| `Hero`, `Shot` | `home/hero-section.tsx`, `product-preview.tsx` |
| `Included` | `resources-overview.tsx` |
| `FeatureCarousel` | `study-packs-carousel.tsx`, `course-showcase.tsx` |
| `FeatureSections`, `Closing` | `home-bands.tsx` |
| `Footer` | `footer/public-footer.tsx` |
| `RevealObserver` | `reveal-observer.tsx` |
| `not-found` | `app/not-found.tsx` |

Not used: pricing, plans, trials, FAQ, setup, platform, account, call, support and legal components.

## 9. Education patterns, past papers and the reader

- Papafy is the functional reference; PaperStack and Save My Exams inform paper flows. Keep breadcrumbs, URL-held search and filters, clear empty and error states, and the board and qualification across deep links, back and refresh.
- **Past paper listing** (`components/papers/`, `.pp*` in `site.css`):
  - **Controls:** search (Enter on an exact identifier opens it), filter pills (`.fsel`, a native select; set ones get tint, edge and weight), More filters, Clear filters. Only filters with more than one value render.
  - **Series sections** (`.pp-group`) have a sticky heading with that series' documents, each labelled with what it covers ("All Mathematics papers").
  - **Paper rows** (`.pp-row`): each paper is one divided row with title, identifier and detail, then Question paper, Mark scheme, Insert and Split view. A missing document is a dashed, struck-through non-link that is announced as "not available"; it is never silently hidden (owner, 8 Dec 2026: the listing keeps this, while the reader offers only what exists).
  - **Phones:** rows stack, and actions use short labels (QP, MS) at 44px.
  - **Board terms** (session, component, variant, document names) always come from `getPaperRules`.
- **Reader workspace** (`components/workspace/`, route stylesheet `workspace.css`):
  - **Window:** full window (`.ws`), no site header, footer or marketing, safe-area padding, `interactive-widget=resizes-content`; nothing opens on its own.
  - **Header:** Back (to the remembered filtered listing), the index toggle, title, identifier and detail, the "Synthetic sample" tag, the QP/MS switch (radiogroup), Split view, Annotate, Full screen and More options.
  - **Series index** (`paper-index.tsx`, `.ws-ix*`):
    - **Placement:** a 280px left column, open by default from 1061px. Below that it opens over the document with a scrim; the rest is inert and Escape closes it.
    - **Contents:** board · qualification, subject and code, the series picker (the board's term, e.g. "Diet"), and "All papers in {series}".
    - **Documents:** the series' documents grouped by type, using board terms and a two-letter marker (QP navy, MS green, others neutral). Only documents that exist are listed, and the open one has `aria-current`.
    - **Behaviour:** entries of the open paper switch in place. Other papers replace the history entry, so Back still reaches the listing, and split view keeps each pane's type.
  - **Pane bar:** document name, Find, page field "n / N", and zoom −/select/+. The name is shown in full while it fits beside the controls, otherwise in short (QP, MS, MI). Zoom modes are Fit width (the default: the page fills the pane with an 8px desk margin), Fit page and presets.
  - **Phones (≤720px):** a short title, with the document switch and split button in a bottom dock above the safe area.
  - **Split view:** side by side on desktop with a 20–80% separator (arrows, Home/End, Enter resets), and top/bottom on phones. Each pane picks its own document. Never pair page numbers across panes. Offer the switch and split only for two documents that exist; a lone document (a series document, a paper without a mark scheme, later notes) gets neither.
  - **Colour:** pages follow the theme by default (dark theme, dark pages). More options → Pages offers Match theme, Light and Dark (`pc_reader_pages`, kept in this browser; Match theme clears it). Dark pages draw the PDF inverted with its hues kept (`invert(.88) hue-rotate(180deg)`, white to `--pdf-dark-paper`). Ink is lightened inside the pages only (`--annot-dark-*`, highlighter in screen blend), so toolbar swatches and stored annotations keep their true colours. Dim pages only lowers brightness.
  - **Annotate toolbar:**
    - **Controls:** tool radiogroup (Scroll and select text, Pen, Highlighter, Eraser, Text note), colour and width radiogroups, Undo/Redo, Clear with a confirmation dialog, and a text save status. Touch scrolls unless a drawing tool is active.
    - **Overflow:** when the tools overflow, 44px previous/next buttons show, disabled at the ends.
    - **Keyboard:** with the note tool, Add note replaces the widths and places a note in view. Notes move with the arrow keys (Shift for further) and Delete removes them. While annotating, find offers Highlight this match.
    - **Notes:** text is at least 13px.
  - **States per pane:** loading with progress (`role=status`), error with retry, unavailable (opened from a link) with a way to the question paper; one failing pane never blocks the other.
  - **Overflow menu** (`@papacambridge/ui/menu`) holds rare actions: download (local samples only), series documents, Dim pages, Full screen, Pages and theme. New tools go here when they exist; never add placeholder controls.
- **Study library (1A.4, `components/library/`):** every list reuses the listing's parts.
  - **Topics:** numbered divided rows (`.tlist`) with a previous/next pager (`.tpager`).
  - **Topical questions:** grouped by series in `.pp-group`/`.pp-row`, with Subtopic, Year and Paper filters in the URL. The reader's Back returns to the topic page.
  - **Notes:** a sticky "On this page" list beside the sections (`.ndoc`). An unwritten section says "Not written yet"; never use filler text.
  - **Syllabus:** facts, a `<details>` outline, and the sample papers' components.
  - **Timetables:** search plus Qualification and Zone filters, rows grouped by date, and a warning that the dates are made up.
  - **Board pages:** qualification jump pills over compact cards.
- **Study packs, cart, Pro and sign-in (1A.4):**
  - **Unknowns:** unknown values read "Not set" or "Not decided", never a price or length.
  - **Pack pages:** a composed cover (board, code, subject, type), not a product screen. Paper options are labelled "Sample options".
  - **Unavailable actions** (checkout, Get Pro) are disabled `.btn`s that use the `--disabled-*` tokens like `Button`, with the reason in visible text beside them.
  - **Cart:** the cart keeps lines in this tab only (`pc_cart_v1`).
  - **Sign in:** no fields at all, only what works without an account.
- **Courses (1A.5, `components/courses/`, `.ccat`/`.cgrid`/`.cdp`/`.ccur`/`.cpv` in `site.css`):**
  - **Catalog** (`/courses`): search, category radiogroup with counts, then Board → Qualification → Subject → code selects (the last three only with more than one option), all in the URL. Results are grouped by category in `.cgrid` (1/2/3/4 columns from 560/900/1212px). Cards never load video. The student's board is offered ("Show only CAIE courses"), never applied unasked.
  - **Course page:** context row, cover with a visible "Preview this course", objectives, requirements, facts marked "sample", curriculum, then related courses. The access panel is sticky from 1061px wide and 760px tall; below that it follows the intro, so its button is never covered.
  - **Curriculum** (`.ccur`): sections expand (`aria-expanded`, height animation, inert when closed). Free previews are buttons; locked lessons are plain rows with a lock icon and no link or control.
  - **Preview dialog** (`.cpv`): lazy; plays only after a click; lists the free sample videos; focus returns to the opener.
  - **Video player** (`components/video/`, `.vp*`): custom controls over native `<video>` on the `--vp-*` tokens (the same in both themes). Keys are Space/K, J/L, arrows, Home/End, M, C and F. Captions are drawn above the bar. Speed and preferences are kept per tab (`pc_player_prefs`). It has loading, error and ended states and never autoplays. It takes focus only when it replaces the control that had it.
  - **Lesson workspace** (`/prototype/course-player/[course]`, `player.css`): full window with its own header (Back, title, "Prototype" tag, progress, Course content, More options). The player sits on top (sticky on phones and tablets), above the lesson bar (Lesson complete, Previous/Next, `aria-disabled` at the ends) and the tabs Overview, Notes, Resources and Transcript. The course content sidebar shows from 1024px; below that it is a tab. Progress stays in the tab (`pc_course_proto_v1:<slug>`).
- Pro checkout follows PRODUCT and is not built yet; it must reuse these components.

## 10. Brand assets, copy and quality gate

Brand registry in `packages/theme` (`BRAND_MANIFEST`). Decorative images use empty alt; the logo's alt is "PapaCambridge". Native controls, focus rings, selection and the phone tap flash use the theme accent (`accent-color`), not the browser default. No reference-project names, logos, routes, providers, storage keys or legal text in source, bundles or metadata (checked by grep on `.next` and by the homepage test). Legal entity, contact details, prices and coverage claims need owner approval.

Before approving a screen: both themes at 320–1440px, keyboard (Tab order, Escape, arrows), screen-reader names, reduced motion, 200% zoom, contrast, no horizontal overflow, no external network requests, and side-by-side comparison with the reference at the same widths (`qa/ui-replacement/compare`). WCAG 2.2 AA is the target; do not claim conformance without an audit.
