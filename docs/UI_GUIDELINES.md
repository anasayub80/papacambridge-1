# UI / UX, brand and design system

**Canonical UI specification · v0.3 · Approved PapaCambridge brand identity (7 Dec 2026)**

This document defines PapaCambridge's visual discipline and approved brand identity across every site, portal, app, email and reusable component. It retains the neutral architectural restraint of Tickring while establishing PapaCambridge's own brand identity anchored to the official supplied PapaCambridge logo (`papacambridge-logo.png`). All dimensions and timings are centralized in `packages/theme`.

## 1. Visual direction

Minimal, precise, modern, premium and calm. The educational content is the focal point. Use strong typography, generous breathing room, clean editorial grids, crisp icons and deliberate micro-interactions. Reference the neutral structure of the existing project, not a cloned identity or another brand's assets. Avoid generic SaaS dashboards, oversized rounded cards, card-inside-card layouts, decorative illustrations in every section, excessively large headings, visual noise, glassmorphism, frosted backgrounds, backdrop-filter, glow blobs, colored shadows, decorative sparkles and gradient text/buttons/surfaces. Solid white, black and gray surfaces with hairline borders are the default. Brand logo, honest progress fills and subtle loading shimmers may use an approved accent gradient; no other exception without review. Dialog scrims are functional, not glass effects.

## 2. Brand and theme architecture

Use one theme package as the single source of truth (`packages/theme`). Separate primitive palette, semantic tokens and component layers; apps consume semantic tokens, never raw hex values. Ship a pure-white light mode (`#FFFFFF`), a pure-black neutral dark mode (`#000000`), `System / Light / Dark` preferences, persistence across routes and a pre-paint theme boot script with zero white flash or hydration mismatch. Do not derive permission or application state from theme state.

### Approved PapaCambridge brand identity

- **Official logo:** Retain the supplied official PapaCambridge logo (`papacambridge-logo.png`) without redesigning or altering its mark. Present it crisply in light mode directly on `#FFFFFF` and in dark mode preserving its clean rounded white plate with a hairline dark-mode border so red (`#C41419`), navy (`#14114D`), forest green (`#005728`) and silhouette detail remain 100% legible on `#000000`.
- **Approved brand palette:** Primary brand red `#C41419` (primary CTAs, key active indicators, selected highlights), secondary brand navy `#14114D` (secondary badges, editorial/academic anchors where appropriate), supporting forest green `#005728` (used sparingly for verified/free/active positive accents), light background `#FFFFFF`, dark background `#000000`.
- **Restraint rule:** Keep neutral white/black/gray surfaces strictly neutral (zero blue or red cast). Do not flood pages with brand colors; place red, navy and green deliberately so content remains calm and readable.

### Base tokens (mirror `packages/theme/src/tokens.css`; text pairs WCAG 2.2 AA verified)

```css
:root {
  color-scheme: light;
  --bg: #ffffff; --sidebar: #f7f7f7; --surface: #ffffff;
  --raised: #f5f5f5; --hover: #eeeeee; --selected: #eaeaea;
  --border: #e5e5e5; --border-strong: #a3a3a3;
  --text: #171717; --text-secondary: #454545; --muted: #595959; --display-ink: #14114d;
  --accent: #c41419; --accent-ink: #ffffff;
  --accent-hover: #a61015; --accent-active: #8b0d11;
  --accent-text: #c41419; --accent-soft: #fdf2f2; --accent-soft-ink: #9e1014; --accent-border: #f5c6c8;
  --secondary: #14114d; --secondary-ink: #ffffff;
  --secondary-hover: #1e1a6b; --secondary-active: #0e0c38;
  --secondary-text: #14114d; --secondary-soft: #efeff8; --secondary-soft-ink: #14114d; --secondary-border: #d4d3eb;
  --brand-green: #005728; --brand-green-ink: #ffffff;
  --brand-green-hover: #004520; --brand-green-soft: #ecf7f0; --brand-green-soft-ink: #005728; --brand-green-border: #bfe3cc;
  --primary: #171717; --primary-ink: #ffffff;
  --focus: #c41419; --focus-neutral: #525252;
  --disabled-bg: #f0f0f0; --disabled-text: #737373; --disabled-border: #e0e0e0;
  --success: #005728; --success-bg: #ecf7f0;
  --warning: #92400e; --warning-bg: #fef3c7;
  --danger: #b91c1c; --danger-bg: #fee2e2;
  --info: #14114d; --info-bg: #efeff8;
  --typeface-sans: 'Plus Jakarta Sans Variable', 'Plus Jakarta Sans', system-ui, sans-serif;
  --radius-sm: 6px; --radius-md: 10px; --radius-lg: 14px; --radius-pill: 999px;
  --space-1: 4px; --space-2: 8px; --space-3: 12px; --space-4: 16px;
  --space-5: 20px; --space-6: 24px; --space-8: 32px; --space-12: 48px;
  --header-height: 64px; --sidebar-width: 264px; --sidebar-rail: 72px;
  --motion-fast: 120ms; --motion-normal: 180ms; --motion-panel: 240ms;
  --ease: cubic-bezier(.2,.8,.2,1);
}
[data-theme='dark'] {
  color-scheme: dark;
  --bg: #000000; --sidebar: #0d0d0d; --surface: #121212;
  --raised: #1a1a1a; --hover: #212121; --selected: #262626;
  --border: #262626; --border-strong: #6e6e6e;
  --text: #ececec; --text-secondary: #cdcdcd; --muted: #a3a3a3; --display-ink: #ececec;
  --accent: #d41c22; --accent-ink: #ffffff;
  --accent-hover: #e02d33; --accent-active: #b8141a;
  --accent-text: #f87175; --accent-soft: #2a1214; --accent-soft-ink: #ffb3b6; --accent-border: #5c2225;
  --secondary: #252275; --secondary-ink: #ffffff;
  --secondary-hover: #302c8f; --secondary-active: #1c195c;
  --secondary-text: #a6aeff; --secondary-soft: #151438; --secondary-soft-ink: #c7cbff; --secondary-border: #2f2d6b;
  --brand-green: #0c6e39; --brand-green-ink: #ffffff;
  --brand-green-hover: #108446; --brand-green-soft: #0b2618; --brand-green-soft-ink: #a7f3c4; --brand-green-border: #1b4d33;
  --primary: #ececec; --primary-ink: #171717;
  --focus: #f87175; --focus-neutral: #d4d4d4;
  --disabled-bg: #1c1c1c; --disabled-text: #737373; --disabled-border: #2a2a2a;
  --success: #4ade80; --success-bg: #0b2618;
  --warning: #fcd34d; --warning-bg: #352714;
  --danger: #fca5a5; --danger-bg: #351c1c;
  --info: #a6aeff; --info-bg: #151438;
}
```

`--display-ink` is for display headings only: the hero's first line is navy in light and neutral ink in dark, and its second line uses `--accent`. On black, `--accent` is 3.97:1, so use it only for large text (24px and up, or 18.66px bold and up).

Neutral surfaces stay strictly neutral (zero color cast). Dark mode body text, standard links and outline controls remain white/gray; links use underlines or other non-color cues. All text token pairs meet WCAG 2.2 AA (`>=4.5:1` normal text): light `#FFFFFF` on `#C41419` is `6.07:1`, dark `#FFFFFF` on `#D41C22` is `5.26:1`, dark `#F87175` on `#121212` is `6.79:1`, dark `#C7CBFF` on `#151438` is `11.28:1`, dark `#A7F3C4` on `#0B2618` is `12.46:1`. Border tokens are hairline dividers and fall below the `3:1` non-text minimum (`--border` `1.26:1` light / `1.39:1` dark; light `--border-strong` `2.52:1`), so an input or control whose edge is its only identifying cue needs a `>=3:1` boundary or another visible cue. Implementation-only tokens (`--border-subtle`, `--scrim`, `--primary-hover`, `--brand-green-active`/`-text`, `--typeface-mono`, `--motion-reveal`, `--shadow-elevated`, `--art-filter`, logo plate and dark-paper preview) live in `tokens.css`. Typeface tokens stay outside Tailwind's `--font-*` namespace; `globals.css` maps `--font-sans`/`--font-mono` to them. Always pair status color with text/icon labels. No hardcoded colors outside `packages/theme`.

## 3. Typography, spacing and layout

- Plus Jakarta Sans, self-hosted licensed WOFF2 variable font on web, bundled licensed fonts on native; no runtime third-party font requests. System fallback. Use the same font for account pages, public site, dashboard and emails (fallback where email clients cannot load it). For code/math, preserve alignment, syntax and notation: tabular digits and accessible math typesetting; use monospace only where instructional code requires it.
- UI scale: 12px metadata (never critical instructions), 14px labels/table cells, 16px body, 18px lead, 20–24px section, 28–36px dashboard title, responsive 40–64px marketing hero. Weights 400/500/600/700; body line height 1.5–1.65. Avoid letterspacing on reading text. Course reading column around 65–80 characters; allow 200% zoom and user text scaling.
- 4px spacing base; 8/12/16 inside controls, 16/24 between related groups, 32/48 between sections. Marketing sections may use 64–96px desktop, 40–56px mobile. Desktop content gutters 24–32px, mobile 16–20px. Public max width around 1200px, settings 1024px, readable content 720–800px. Avoid horizontal scrolling except deliberate accessible table/code containers.
- Use fluid grid rather than rigid fixed canvas. Suggested breakpoints 640/768/1024/1280px; design at 375 and 1440, test 320/375/390/768/1024/1280/1440. Respect safe areas and virtual keyboards. Native controls adapt platform accessibility.

## 4. Navigation and page composition

Public marketing: brand at left links home, simple navigation and one primary CTA, clear hero, meaningful product demonstration, alternating flat neutral sections, restrained footer. Prefer a full-width pre-footer band with text/CTA and divided feature rows over a large floating card. No invented social proof. Keep internal links in the same tab; disclose intentional external/new-tab behavior.

Authenticated shell: desktop 264px sidebar, optional 72px collapsed rail with tooltips; mobile drawer or approved bottom navigation. Home/overview separate, small uppercase group labels, bare icons and a sliding active highlight. Current page is obvious and accessible (`aria-current`). Use consistent top-level routes, breadcrumbs for deep content, back behavior and shareable deep links. Don't duplicate sidebar links in the profile menu. Avatar opens viewport-clamped menu with identity, account/settings, Help, Appearance and Sign out, never clipped by sidebar. Show auth CTAs only when signed out; keep user and organization context responsive for long names.

Page hierarchy: title, short contextual subtitle, one primary action, then content. Settings use section title/explanation left (~256px) and compact right-hand form, stacked on small screens. Align action rows on side-by-side cards. Use divider-separated rows instead of a card for each item. Sticky areas must not obscure keyboard focus or content.

## 5. Components and interaction states

Build shared primitives first: Button, IconButton, Link, Input, Textarea, Select/Combobox, Checkbox, Radio, Switch, Tabs, Badge, Avatar, Tooltip, Dialog, Drawer, Menu, Toast, Progress, Skeleton, Table, Pagination, Breadcrumb, EmptyState, ErrorState, AppShell, ThemeSwitch, AccessibleChart, MathContent. Add domain components only when product scope is approved: CourseCard, LessonNav, AssessmentQuestion, AnswerFeedback, ProgressSummary.

| Pattern | Rule |
|---|---|
| Buttons | 36–44px regular height; 44px target for touch; one primary, secondary solid/outline, tertiary text. Destructive action clearly named and confirmed when irreversible. |
| Icons | Consistent outline set, typically 18–20px UI / 24px prominent. Bare glyphs, no decorative rounded-square backgrounds. Exceptions: interactive controls, authentic third-party marks, avatar/status/step indicators. Icon-only controls have accessible names and tooltips where useful. |
| Cards | Solid surface, thin neutral edge, 10–14px radius, 16–24px padding; shadow only for elevation. Course artwork is allowed when meaningful. |
| Forms | Real labels, hints, inline errors, correct input/autocomplete, accessible error summary. Preserve data on recoverable errors; never rely on placeholder labels. |
| Menus/dialogs | Solid surfaces; viewport collision handling, Escape, focus management and return; modal focus trap; no hidden destructive action. |
| Single choice | Board, theme and filter pickers are a named `radiogroup` using `useRadioGroup` from `packages/ui`: one Tab stop, Arrow/Home/End move and select. No `tab`/`listbox` roles without their full keyboard pattern. Show the selected option without relying on colour: the homepage board picker uses a red edge, a red bar and a check, with neutral bars on the other boards. Don't give boards their own brand colours. |
| Tables | Clear headers, tabular numbers, compact rows, keyboard-accessible sorting/filtering; responsive alternative or explicit horizontal region. |
| Feedback | Toast for nonblocking outcome; persistent inline message for actionable failure. Status label plus icon, no color-only meaning. |

Every interactive component must define default, hover, focus-visible, active, selected, disabled, pending, success/error as applicable; every data view must define loading, populated, empty, stale/offline, error/retry and unauthorized states. Never display fake success or blank screens. Preserve scroll and draft on safe navigation; warn about genuinely unsaved edits.

## 6. Motion, loading and perceived performance

120ms button feedback, 180ms menu/selection, 240ms panel/drawer, 300–450ms subtle page/hero reveal; use opacity/transform and restrained ease-out. No infinite decorative animation, sound or motion that interferes with studying. Respect `prefers-reduced-motion`; native haptics only subtle, optional, meaningful and never required. Hover is an enhancement, not a dependency.

Thin top progress bar for genuine route transition; use localized skeleton or a single approved product-symbol loader (56px full page, 40 panel, 32 list, 20 button). No spinning decorative ring, brand text beside loader or fixed startup hold. Accessible loading label and honest progress if measurable; no fabricated percentages. Keep static content and available shell visible; a slow chart or API must not block entire page. Disable only the action in flight; show immediate feedback, guard duplicates, allow safe retry. Never confuse network errors with unauthenticated state. Reduce request waterfalls and use cancellation on navigation.

## 7. Education-specific UI patterns

### PapaCambridge experience priorities

- Papafy is the functional reference, not the navigation or visual template. PaperStack informs focused paper workflows; Save My Exams informs resource hierarchy; Udemy informs course details. Use original Tickring-style neutral design language and independent brand tokens. Do not reproduce reference assets or confusing nested navigation.
- Design board picker and switching, board/level/subject breadcrumbs, compact filters (year/session/paper/type where relevant), search, clear reset and empty/error states. Preserve selection across deep links and back navigation; expose current board without forcing it to be selected repeatedly. Avoid mixing unrelated boards in default results.
- Paper workspace: prioritize reading area; collapsible document navigation and a compact tool bar. Prototype PDF writing and split view of paper/mark scheme with independent zoom/scroll and optional linked navigation. At mobile widths, switch documents via labeled tabs or full-screen views rather than force two narrow columns. Touch pen/text controls must not hijack scroll; show unsaved/saved/error state, offer undo and accessible alternative. These enhancements need product/rights validation before production.
- Resource/product details: show format, board, syllabus, clear description, preview and access state; distinguish free, individually owned, Pro-eligible and locked content without implying unapproved pricing or coverage. No card-heavy UI for document lists.
- Course detail: meaningful demo video, description, objectives, expandable curriculum with section/lesson titles, preview and lock indicators; full videos only in authorized player. Desktop player with collapsible curriculum; mobile readable player and lesson list below or in sheet. Captions and keyboard controls, resume and visible progress states. No fake ratings, hours or testimonials.
- Pro access: clearly state one-time payment and duration, expiry, included features and manual renewal/extension. No subscription toggle, dark patterns or automatic renewal. Contextual chat as right panel on desktop; collapsible so it never shrinks the document unnecessarily; mobile sheet/full-screen with obvious return to study and preserved context. Prototype with synthetic messages; no actual AI or student data until approved.
- Use responsive native-feeling touch targets and safe areas on mobile/tablet; test desktop keyboard and pointer. Do not merely scale desktop down. Approve critical resource, course and Pro flows in both themes before production.

### Shared learning patterns (conditional on scope)

- Learner home: prioritize next useful action (resume lesson, upcoming assignment); don't overload with metrics or streak pressure. Course pages use clear objectives, prerequisites, module list and truthful completion states. Lesson screen favors readable content with collapsible outline, keyboard controls, captions/transcripts and clear next/previous actions. Progress labels explain how calculated; distinguish not started, in progress, completed and mastered.
- Practice/assessment: stable question navigation, saved-answer status, review flags, labeled timer only when required, explicit submission confirmation and receipt. Accessible radio/checkbox/number/math inputs; feedback explains concepts, not just red/green. Graded and practice modes are visibly different. Respect accommodations and reviewed feedback/release rules; don't expose answers before authorized release.
- Educator tools: compact roster and assignment views; drafts, preview/publish and version indicators; show whom an action affects. Admin: role-scoped data, audit and confirmation for impactful changes. Parent/guardian view only after approved linkage and permissions. No public leaderboard, shaming, persuasive streak mechanics or age-inappropriate targeting by default.
- If AI tutoring is approved: clearly identify AI, provide accessible math/code and source references where possible; show uncertainty, reporting and escalation. Never invent grades, sources or progress; respect assessment integrity; avoid claiming human educator status. Conversation state tied to correct user/session; preserve content on retry.

## 8. Brand assets, public copy and quality gate

Central brand registry (`packages/theme`) supplies the official PapaCambridge logo (`papacambridge-logo.png`), light/dark wordmark lockups, favicon/app icons derived from the supplied mark, and approved links across apps and emails. Never recreate or redesign the official mark. Use descriptive alt text; decorative images use empty alt. Artwork (`ConceptImage` in `apps/web`): `<picture>` with an AVIF source and a sized, lazy WebP `<img>`, never above native width and never containing a logo. Prefer real light/dark variants, switched with the `dark:` variant (which follows `data-theme`, not the OS); otherwise show baked-background art as a rounded plate (`.pc-concept-art`, dimmed in dark by `--art-filter`). Small strips may fade into their surface with `.pc-art-fade`. No reference-project name, logo, internal providers, private routes, unapproved pricing or planned features in public bundles, metadata, emails, legal pages or AI responses. Legal entity, contact, policies and education claims require actual approval. Write concise friendly copy, plain language, nonjudgmental learner feedback and localized dates/numbers; plan RTL support if target languages require it.

Before approving any screen: check light/dark, 320–1440px, keyboard, screen reader landmarks/labels, 200% zoom, contrast, reduced motion, touch, slow/offline and realistic long content. Confirm correct permissions, no overflow, consistent components, no reference-brand leakage, no unapproved mock claims and no blocking slow widget. Capture both themes at 375 and 1440 plus relevant state screenshots. Use WCAG 2.2 AA as target; do not claim conformance without audit.
