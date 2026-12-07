# PapaCambridge — Phase 0: Product Discovery & Application Plan

**Date:** 7 December 2026  
**Repository:** `bullbillion-dev/papacambridge` (`main` branch, documentation-only, clean working tree)  
**Scope:** Discovery and planning only — no application code, database, auth, payment, AI integration, or external service provisioned.

> [!IMPORTANT]
> **Requirement Hygiene:** Throughout this plan, **Confirmed** reflects explicit owner direction recorded in `docs/PRODUCT.md` and `docs/UI_GUIDELINES.md`; **Proposed** indicates recommendations requiring owner review; **Unverified / Open** flags gated reference capabilities, legal/rights audits, or business rules that must not be assumed before approval.

---

## 1. Executive Summary & Strategic Opportunity

Live inspection across all five reference platforms (desktop + `375×812` mobile) reveals a clear strategic gap that the new PapaCambridge can own decisively:

1. **Legacy PapaCambridge has massive SEO & catalog equity—and severe fragmentation.** It currently spans a WordPress/WooCommerce store (~1,060–1,080 SKUs across 54 pages), six cloned custom PHP/Metronic free-resource subdomains, a separate `premium.papacambridge.com` fulfillment portal, standalone `support.papacambridge.com`, and external sister domains (`papafy.com`, `papaibo.com`, `papaocr.com`). Both Save My Exams and PaperStack actively serve/proxy PapaCambridge's own CAIE PDFs. Yet on mobile (`375×812`), `pastpapers.papacambridge.com` shows **zero past paper files above the fold** due to stacked ads and banners.
2. **Papafy validates the multi-board + fixed-duration Pro functional baseline—but suffers major navigation and mobile viewer friction.** Opening a past paper on mobile auto-launches a full-screen `Papafy AI` modal blocking the PDF; dismissing it still leaves **63% of viewport height (~510px of 812px)** consumed by stacked chrome. It lacks QP+MS split-view, subject-level document/variant filters, and global board-hub search.
3. **PaperStack proves focused paper-study ergonomics—but is CAIE-only and crippled on the web by Flutter CanvasKit + native browser PDF iframes.** Its parsed Grade Thresholds table, paired Split View, MCQ bubble sheet + auto-grading, and Theory "Finish → Compare with Mark Scheme" loop are standout workflows, but URLs never change (zero deep links/SEO), accessibility/keyboard navigation fails, and Chrome's default PDF thumbnail sidebar eats ~45% of Split View panes.
4. **Save My Exams sets the bar for multi-board academic hierarchy and mobile sheet navigation** (3-pane collapsible workspace, syllabus-code search `0610`/`0580`, inline cross-board/tier switching, context-sensitive 3-tab mobile bottom bar), while illustrating what to avoid (surprise paywalls without lock badges, mobile above-the-fold bloat, crammed 4-column tables).
5. **Udemy validates public course detail & curriculum ergonomics** (unified Preview modal + sample playlist, expandable section/lesson list with content-type icons, sticky scroll-aware CTAs), while illustrating dark patterns to ban completely (manufactured countdown timers, inflated strikethrough anchor pricing, competing subscription/bundle clutter).

**Core Product Opportunity:** Unify all PapaCambridge free resources, paid products, multi-board study tools, fixed-duration Pro, and video courses under **one fast, calm, Tickring-disciplined, single-domain Next.js platform** with a custom `pdfjs-dist` reading/split-view/annotation engine and mobile-first ergonomics that outperform every reference site on speed, clarity, and accessibility.

---

## 2. Reference Website Feature Comparison (Live Audit — Desktop & `375×812` Mobile)

All five sites were inspected unauthenticated in live Chrome DevTools on 7 December 2026. No logins, signups, or paywall/CAPTCHA bypasses were attempted.

| Dimension | `papacambridge.com` *(Legacy Baseline)* | `papafy.com` *(Primary Functional Ref)* | `paperstack.cc` / `app.paperstack.cc` *(Workspace UX Ref)* | `savemyexams.com` *(Content IA Ref)* | `udemy.com` *(Course UX Ref)* |
|---|---|---|---|---|---|
| **Exam Boards Observed** | CAIE hosted (4 levels on free subdomains; 3 in store); links out to `papafy.com` (AQA, CCEA, Edexcel, SQA, WJEC), `papaibo.com` (IB), `papaocr.com` (OCR) | 8 boards: AQA, CAIE, CCEA, Edexcel, IB, OCR, SQA, WJEC (feature parity varies; e.g., MCQ Solver on CAIE, absent on AQA) | CAIE only (O Level, IGCSE, AS & A Level) | GCSE, IGCSE, AS, A Level, IB DP, O Level, AP, SQA, IELTS across CIE, Edexcel, AQA, OCR, Oxford AQA, WJEC, IB | General course marketplace (13 categories → subcategories → topics) |
| **Stack / Architecture** | WordPress + WooCommerce + Elementor + 6 custom PHP/Metronic subdomains + separate `premium.` portal | Next.js-style web app + `/pdf-viewer/v1/viewer.html` + `pastpapers.co` PDF origin | Static marketing + Flutter Web 4.0.1 CanvasKit SPA + Firebase + Cloudflare Worker proxying PapaCambridge PDFs | Modern SSR web app + syllabus-versioned canonical URLs | SSR/hybrid web app with deep-linked preview modal |
| **Board Selection & Persistence** | None on CAIE; `Other Exams` exits to sister domains | Top-right switcher (`BOARD CAIE`), homepage modal, `/dashboard` grid; **resets to CAIE on `/`**; `Escape` doesn't close | 3-step guest onboarding (up to 2 CAIE levels + subjects + session/country) | Qualification-first IA + dual Past Papers hub (by Level or Board) + inline cross-board topic switcher | 3-column `Explore` cascading menu + persistent subcategory bar |
| **Search & Filtering** | Separate store product search vs subdomain subject-code search; flat file lists | No global search on `/<board>`; level/subject search exists; **no QP/MS/Paper/Variant filters** inside sessions | Instant name/syllabus-code search; rich Yearly filter drawer (Paper, Type, Year slider `2002–2026`, Season, Variant) + Question keyword search | Syllabus-code global search (`0610` → `[CAIE] [0610 & 0970]`), in-course topic search, Paper 1–6 URL filters | Multi-entity autocomplete (queries, courses, instructors) + 9-facet sticky filter sidebar |
| **Paper Viewer & Split View** | Native `<iframe src="...pdf#view=FitH">`; single pane; broken mobile multipage PDF | Custom PDF iframe with dark-paper toggle & Find; **no split view** (`Mark Scheme` navigates away) | Native PDF `<iframe>` + **2-pane Split View** (desktop side-by-side; mobile top/bottom) + **parsed Grade Thresholds** highlighting current component; Chrome thumbnail sidebar clips Split View | Direct PDF redirect/new-tab links (hotlinks `pastpapers.papacambridge.com` on CIE Bio); no built-in split viewer | N/A |
| **PDF Writing / Annotations** | None | None | Mobile-only `Draw` floating canvas overlay (screen-pinned over `<iframe>`, not page-anchored; absent on desktop) | None | N/A |
| **Study Tools (Publicly Verified)** | Free archive: Past Papers, limited Topical folders, Notes, Ebooks, Syllabuses, Timetables, Other Resources | Free: Past Papers, MCQ Solver (35 CAIE subjects, instant check, no timer/history), Flashcards (48 static cards/subject, no SRS), Sales/Order chat | Guest: Yearly papers, MCQ 40-Q bubble sheet + auto-grading + Cambridge grade calc, Theory Finish→Split MS, Timer, Calculator, Formula Sheet, Dark Paper, 3 Topical topics/paper, Self-mark (`Mark it myself`), 3 free Ask AI prompts | Free/metered: Revision Notes (metered after ~3–5 views), Exam Questions (Q1 + answer per difficulty), Flashcards (`Still learning`/`Know`), Past Papers, Target Test step 1 | Public course preview modal + Free Sample Videos playlist, expandable curriculum, outcomes, requirements |
| **Courses / Video Learning** | `/category/courses/` shows ~25–40 `"Coming Soon"` 1-Week Crash Courses (`$75` on thumbnail; unpurchasable) | None publicly visible | None | Short embedded walkthrough videos inside Revision Notes | Full reference: hero demo preview, unified preview modal + sample playlist, expandable sections with video/article/quiz icons, Preview vs static locked rows |
| **Commerce / Pro Model** | One-time WooCommerce store products (`$15–$660+`), Wallet plugin, separate `premium.` login | 5 paid product lines (`$20–$40+`, zero previews) + **Papafy Pro fixed-duration one-time (`$19`/1 mo, `$99`/yr, no auto-renewal)**; paid store products **excluded** from Pro (`15% off` perk); metered AI credits | Recurring subscriptions (`$3.99/mo` global; localized PK weekly/monthly/6-mo) + Schools 30% off | Recurring annual/monthly (`Essential £5/mo`, `Premium £10/mo`, 7-day trial) | One-time course purchase + competing Personal Plan subscription + heavy countdown/discount theater |
| **Desktop & Mobile (`375×812`) Verdict** | Storefront stacks OK; free subdomains **broken on mobile** (0 papers above fold, horizontal ad overflow, Vignette interstitials, console/404 errors) | **Mobile viewer severely impaired**: AI modal blocks PDF on open; **63% height lost to chrome**; MCQ hides PDF; mobile header drops active board | Strong mobile-first shell, bottom-sheet MCQ & vertical Split View; **no deep-link URLs**, wasted desktop margins, broken a11y/Tab navigation, iframe double-chrome | Clean 3-pane desktop workspace & 3-tab mobile bottom bar; **mobile above-the-fold bloat** (0 note words visible), surprise paywalls, floating pill z-index overlaps | Strong mobile full-bleed preview video, sticky bottom CTA, compact curriculum; cluttered upsells & fake urgency |
| **Gated / Unverified Features (Not Inspected Without Auth)** | `premium.papacambridge.com` library/DRM; WooCommerce account/orders/wallet/checkout; external Drive samples | Papafy AI `Ask` & `Check My Answer` (0 free prompts), voice/TTS, Audio Learning, Smart AI Notes, Plagiarism/AI Detection, Progress dashboard, AI credit quotas/top-ups, Pro checkout, Google AI Pro promo, Priority Tutors, product delivery | Topics 4+ (`Locked. Free with an account`), Progress dashboard, Multiplayer live matches, Exam mode, full AI Examiner photo grading, Print worksheet gating, native Offline Downloads | Full Notes/Questions past meter, PDF downloads, Smart Mark AI feedback, Target Test generation, Strengths & Weaknesses, Mock Exams, Past Paper Model Answers | Enrolled full video player, collapsible in-player curriculum, progress/resume, interactive transcripts, timestamped notes, quiz runner, downloadable resources, Q&A, certificates |

---

## 3. Existing PapaCambridge Products & Resources Inventory

### A. Free Ad-Supported Repositories (Currently 6 Fragmented PHP/Metronic Subdomains — CAIE Only)

| Resource Type | Current Subdomain & Scope | Document Types / Structure Observed | Migration & Rights Flag |
|---|---|---|---|
| **Yearly Past Papers** | `pastpapers.papacambridge.com` — CAIE IGCSE (~150+ subjects), AS & A Level, O Level, Pre-U (`2002–2026`, updated through May/Jun 2026) | Question Papers (`qp`), Mark Schemes (`ms`), Grade Thresholds (`gt`), Examiner Reports (`er`); direct raw PDFs at `/directories/CAIE/CAIE-pastpapers/upload/<file>.pdf` | **Critical SEO asset** (externally linked/hotlinked across the web). Verify CAIE & multi-board document distribution/licensing rights and hotlink/bandwidth policy before cutover. |
| **Free Topical Past Papers** | Inline folder on selected subjects (e.g., `igcse-mathematics-0580-topical-past-papers`) | Legacy PDF topic folders (e.g., 2020/2021) | Clarify overlap/boundary with paid Topical Unsolved & Solved products. |
| **Free Notes** | `notes.papacambridge.com` — CAIE 4 levels | AJAX-loaded file lists | Audit actual file ownership/licensing and quality vs Paid Premium Notes. |
| **Free Ebooks** | `ebooks.papacambridge.com` — CAIE 4 levels | AJAX-loaded (`"Data Loading...."`) file lists | **High copyright risk**: verify legal distribution rights for every third-party textbook/ebook before migrating. |
| **Syllabuses** | `syllabus.papacambridge.com` — CAIE 4 levels | Official syllabus PDFs | Attach directly to each canonical Subject/Spec-Year page in the new platform. |
| **Exam Timetables** | `timetable.papacambridge.com` — CAIE `UK` & `Zone 1`–`Zone 6` | Zone-indexed timetable PDFs | Model as board-specific exam schedule resources (do not hardcode CAIE zones across UK domestic boards). |
| **Other Resources** | `other-resources.papacambridge.com` — CAIE 4 levels | Specimen papers, formula sheets, miscellaneous files | Classify cleanly into canonical document types (`specimen`, `formula_sheet`, `data_booklet`, `other`). |

### B. Paid Storefront Products (`papacambridge.com/shop/` — ~1,060–1,080 WooCommerce SKUs, CAIE 3 Levels)

| # | Product Category | Observed Legacy Pricing (USD) | Observed Variations / Attributes | Current Fulfillment Reality | Open Verification Needed |
|---|---|---|---|---|---|
| 1 | **Predicted / Guess Papers** *(Flagship)* | `$25.00 – $120.00` *(surge note up to `$60` basic near exams)* | Session (`F/M 2027`, `M/J 2027`), Variant (`V1–V3`, `All`), Plan (`Basic`, `Pro`, `Premium`) | **Digital Pre-order** — released 1–2 weeks before exams via email + `premium.papacambridge.com` | Export active 2027 pre-orders & confirm exact delivery SLA / entitlement migration |
| 2 | **Solved Past Papers (Yearly & Topical)** | `$20.00 – $110.00` base *(multiplies up to `$660+` via All Papers × All Variants)* | Years (`3/5/7/10`), Plan (`Basic/Pro/Premium`), Type (`Yearly`, `Topical`, `Both`), Papers, Variants | **Delayed manual digital delivery (5–7 days)**; external Google Drive demo samples | Confirm instant vs manual fulfillment model & replace external Drive links with first-party previews |
| 3 | **Topical Unsolved Past Papers** | Variable (paper × variant multipliers) | Years (`3/5/7/10`), Papers, Variants | Digital compiled PDFs (no worked solutions) | Confirm SKU simplification & overlap with interactive Topical tool |
| 4 | **Yearly Compiled Past Papers** | `$15.00 – $30.00` base | Years (`3–10`), Papers, Variants | Digital convenience PDF packs of yearly papers | Verify customer demand & whether included/discounted with Pro |
| 5 | **Practice Papers** | `$20.00` observed | `(2 Mocks + Extra Q/A's)` per subject | Digital (delivery timing unspecified on legacy PDP) | Audit content inventory & authoring rights |
| 6 | **Premium Notes** | `$40.00` observed | Simple SKU (`Notes – Latest Syllabus`) | Digital (delivery format unspecified) | Verify rights, revision coverage, and PDF vs web-reader format |
| 7 | **Coursebook & Recommended Books** | `$35.00` observed | Book Name & Author variations | **Unclear (Digital vs Physical)**: says `"delivered in 3-5 days"`; footer has leftover `"Free shipping over $200"` | **Must confirm** whether digital ebooks or physical shipped books, plus publisher resale rights |
| 8 | **Courses / Quick Revision Classes** | `$75.00` on thumbnails (`1 Week Crash Course`) | ~25–40 CAIE subjects, **all currently `"Coming Soon"`** | Unpurchasable placeholder listings | Confirmed core new pillar — replace with full Video Courses engine |
| 9 | **Online Tutors / Teachers** | N/A | Footer `/online-teachers/` is empty; Header `Teachers` redirects to `papafy.com` | Broken/retired on `papacambridge.com` | **Discovery candidate only** — excluded from MVP unless owner explicitly approves |
| 10 | **Other Resources (Store)** | N/A | `/category/uncategorized/` returns empty | Broken dead-end | Remove dead category; merge legitimate resources into unified catalog |

### C. Legacy Account, Commerce & Operational Surfaces Observed
- **Split Authentication Systems:** WooCommerce login at **two duplicate URLs** (`/my-account-2/` in header, `/my-account/` in footer — both login-only with no public registration form despite `"Sign in/Sign up"` label) **plus** an entirely separate `premium.papacambridge.com/auth/login` portal for digital fulfillment.
- **Additional Store Features:** Slide-out Cart + `/cart/`, YITH Wishlist (`/wishlist/` — misspelled `"Whishlist"` on subdomains), `wallet-system-for-woocommerce` (store credit plugin), PayPal/Stripe/Apple Pay/Google Pay badges, standalone `support.papacambridge.com` + WhatsApp link (`8:00–20:00`), broken `#` links for **Terms of Use** and **Privacy Policy**, and live iOS (`id1672242852`) & Android (`com.MaskyS.papaCambridge`) legacy apps.

---

## 4. Proposed Sitemap & Navigation Hierarchy

Consolidate all six legacy free subdomains, the storefront, and the premium portal into **one canonical domain (`papacambridge.com`)** with deep-linkable, SEO-friendly routes and persistent board context.

```mermaid
flowchart TD
    Home["/ (Public Landing & Board Picker)"]
    Search["Global Search Modal (Cmd+K / Name & Syllabus Code)"]
    BoardHub["/boards/[board] (Board Hub & Quick Jump)"]
    QualHub["/boards/[board]/[qualification] (Subject Directory)"]
    SubjHub["/boards/[board]/[qualification]/[subject] (Subject Hub)"]

    SubjHub --> Yearly["/past-papers (Grouped QP/MS/ER/GT)"]
    SubjHub --> Topical["/topical (Topic Tree & Filters)"]
    SubjHub --> Resources["/resources (Notes, Syllabuses, Timetables, Books)"]
    SubjHub --> Products["/products (Subject Paid Packs)"]

    Yearly --> PaperWS["/papers/[paperSlug] (PDF Reader + Split View + Annotations + Chat)"]
    Products --> PDP["/products/[slug] (Resource/Product Detail)"]

    Courses["/courses (Catalog + Extensible Categories)"] --> CoursePDP["/courses/[slug] (Public Detail + Demo Modal + Curriculum)"]
    CoursePDP --> Player["/learn/courses/[slug]/[lessonSlug] (Entitled Video Player)"]

    Pro["/pro (Fixed-Duration Pro Plans — No Auto-Renew)"]
    Learn["/learn (Authenticated Learner Home)"]
    Learn --> Library["/learn/library (Owned Products, Courses & Saved)"]
    Learn --> Orders["/account/orders (Orders, Receipts & Pro Expiry)"]
    Learn --> Settings["/settings (Profile, Board Default, Appearance, Security)"]
```

### Navigation Ergonomics (Desktop vs. Mobile)

| Surface | Desktop Navigation (`>=1024px`) | Mobile Navigation (`320–767px`) | Key Usability Win Over References |
|---|---|---|---|
| **Public Site Shell** | Single 64px top bar: Brand (left) · Persistent **Board Switcher pill** (`CAIE ▾`) · `Past Papers` · `Resources` · `Courses` · `Pro` · Global Search (`⌘K`) · Cart · Theme · `Sign in` | Slim sticky top bar: Brand mark · **Active Board Pill (`CAIE ▾`)** · Search icon · Cart · Hamburger Drawer (full-height, clear `×`, keyboard-trapped) | Board context never vanishes on mobile (unlike Papafy); no 120px stacked promo bars; no hover-only mega-menus. |
| **Authenticated Learner Shell** | Tickring-style **264px left sidebar** (collapsible to **72px icon rail** with tooltips): separate `Home` (`/learn`), uppercase group headers (`STUDY`: Past Papers, Courses, Study Tools; `LIBRARY`: My Products, Saved & Bookmarks; `ACCOUNT`: Pro Status, Orders), bare 18–20px icons, sliding active highlight, viewport-clamped Avatar menu (Identity, Settings, Help, Appearance, Sign out) | Clean **4-tab bottom navigation bar** (`Home`, `Browse`, `Courses`, `Library`) + compact top bar with Active Board Pill, Search, and Avatar menu | Eliminates desktop-shrunk clutter; never duplicates sidebar links in the profile menu (`UI_GUIDELINES.md` §4). |
| **Subject & Study Workspace** | Optional inner collapsible **Topic / Year Rail** (adapted from Save My Exams) alongside main reading pane; right-hand collapsible **Contextual Chat** panel | Context-sensitive bottom sheet triggers (`Topics / Years`, `Tools`, `Chat`) — **never auto-opening modals on page load** | Preserves **80%+ vertical viewport** for reading on `375×812` phones (vs. Papafy's 37%). |
| **Paper Reader Workspace** | Compact 48px toolbar: Back/Breadcrumb · `QP | MS | ER | GT` switcher · **Split View toggle** (resizable 2-pane) · Zoom/Page · Annotation tools · Thresholds · Chat panel toggle | Slim single-row top bar (`<` · `0610/11` · `QP/MS` segmented toggle · `⋯` overflow) + compact collapsible bottom tool rail; Split View uses clean tabbed switch or optional vertical split | Zero native Chrome iframe thumbnail takeover; instant QP↔MS comparison on mobile and desktop. |

---

## 5. Multi-Board Educational Content Structure

To support all **8 reference boards** (`CAIE`, `AQA`, `CCEA`, `Pearson Edexcel`, `IB`, `OCR`, `SQA`, `WJEC`)—while confirming exact launch boards with the owner—the schema must be **strictly board-agnostic** (zero CAIE-only assumptions baked into core tables):

```text
ExamBoard (id, slug, name, shortName, region, status)
 └── Qualification (id, boardId, slug, name, levelGroup)
      e.g. CAIE: IGCSE, O Level, AS & A Level, Pre-U
           Edexcel: GCSE, International GCSE, International A Level, A Level
           IB: Diploma Programme (DP) | SQA: National 5, Higher, Advanced Higher
      └── Syllabus / Subject (id, qualificationId, slug, name, primaryCode, aliasCodes[], specPeriod, versionStatus)
           e.g. Biology | primaryCode: "0610" | aliasCodes: ["0970"] (9-1 equivalent!)
           ├── Tier / Pathway (optional, board-driven): Core / Extended | Foundation / Higher | SL / HL | Modular Unit 1..N
           ├── SyllabusTopic (hierarchical tree: section -> topic -> subtopic, mapped to specVersion + optional tier tag)
           ├── ExamSeries / Session (board-driven calendar: e.g., May/Jun, Oct/Nov, Feb/Mar, Jan, Summer, Winter — never hardcoded!)
           │    └── ExamPaperSet (year, seriesId, paperNumber, variantCode?, tier?, durationMinutes?, maxMarks?)
           │         └── DocumentAsset (kind: qp | ms | er | gt | insert | audio_transcript | specimen | formula_sheet,
           │                            storageKey, pageCount, rightsStatus, version, linkedAssetIds[])
           ├── StudyResource (kind: syllabus_pdf | timetable | free_note | paid_note | ebook | practice_pack | predicted_pack | solved_pack | topical_pack,
           │                  zoneScope?, rightsStatus, accessPolicy: free | owned | pro | hybrid)
           └── CourseMapping (links subjects/boards to Video Courses)
```

### Extensible Course Category Taxonomy
Confirmed initial categories plus extensible admin-managed taxonomy:
- `CourseCategory (id, slug, name, parentCategoryId?, sortOrder, isActive)`
  - Initial confirmed categories: **Past-Paper Solving & Practice Courses**, **Crash Courses**
  - Future extensible examples (config-driven, no schema migration): *Topic Mastery*, *Practical / ATP Prep*, *Exam Technique & Marking Clinics*, *Mock Walkthroughs*
- `Course -> CourseVersion (draft/published/archived) -> CourseSection (ordered) -> CourseLesson (kind: video | reading | paper_walkthrough | quiz, durationSeconds, isFreePreview, demoAsset?, privateMediaKey?)`
  - Optional linking to `boardId`, `qualificationId`, `subjectId`, and specific `ExamPaperSet` IDs so learners browsing `IGCSE Physics 0625` see relevant solving/crash courses automatically.

---

## 6. Public Website & Authenticated Learner Journeys

### Journey 1: Board Discovery → Subject → Paper Workspace (Split View + Annotations)
1. **Entry:** Visitor lands on `/` or a deep-linked SEO URL (`/boards/caie/igcse/mathematics-0580`).
2. **Board Persistence:** Selecting a board sets a clean preference cookie/local storage (and syncs to learner profile if signed in) without ever acting as an authorization control. Switching boards via the top pill preserves equivalent level/tool context where possible and warns clearly if a tool isn't yet available for that board.
3. **Subject Discovery:** Above-the-fold search (`"0580"`, `"Biology"`, `"0610/11/M/J/26"`) + qualification filter pills + subject rows displaying official codes (`0610 / 0970`).
4. **Grouped Past Papers List:** Filter chips for `Year`, `Series`, `Paper (P1–P6)`, `Variant (v1–v3)`, and `Document Type`. Papers are **grouped per paper/variant row** with 1-click actions: `Open QP`, `MS`, `Split (QP+MS)`, `ER`, `GT`—cutting vertical scrolling in half compared to legacy PapaCambridge, Papafy, and PaperStack.
5. **Paper Reader Workspace (`/papers/[slug]`):**
   - Renders via custom `pdfjs-dist` worker (lazy-loaded, virtualized pages, HTTP range requests, zero browser iframe chrome).
   - **Desktop:** Resizable 2-pane **Split View** (any pair: QP + MS, QP + ER, QP + Formula Sheet) with independent zoom/scroll + optional linked-page mode; collapsible right-side **Contextual Chat** panel.
   - **Mobile (`375×812`):** Single full-height reading pane with instant `QP | MS` segmented toggle (plus optional vertical split toggle), compact floating tool trigger, and touch-safe pen/highlighter/eraser mode that requires explicit toggle so **finger scrolling is never hijacked**.
   - **Annotations (Prototype → Phase 4):** Pen, highlighter, text note, eraser, undo/redo stored as normalized page-relative vector coordinates tied to `(userId, assetId, assetVersion, pageIndex)` with optimistic local draft + explicit `Saved / Unsaved / Error` indicator; never mutates master PDFs. Export policy subject to content-rights approval.

### Journey 2: Paid Resource / Product Discovery → Purchase → Owned Library
1. Learner browses subject resources or `/products` (filtering by Board, Level, Subject, Resource Type: Predicted, Solved, Topical, Practice, Notes, Books).
2. **Product Detail Page (`/products/[slug]`):** Clearly displays Board, Qualification, Syllabus Code, Format (PDF / Interactive / Physical if any), Session/Variant/Years selector, truthful **first-party sample preview** (no external Google Drive links), fulfillment expectation (instant digital vs scheduled pre-order release date for Predicted Papers), and transparent access badge (`Free`, `One-time purchase`, `Included/Discounted with Pro` per approved matrix).
3. Signed-in buyer completes checkout → server verifies webhook idempotently → grants entitlement atomically → product immediately appears in **My Library (`/learn/library`)** under the unified account (eliminating the legacy `premium.papacambridge.com` second login!).

### Journey 3: Public Course Discovery → Demo Video → Locked/Preview Curriculum → Entitled Player
1. Visitor browses `/courses` by extensible category (`Past-Paper Solving`, `Crash Courses`), board, level, and subject.
2. **Public Course Detail (`/courses/[slug]`):**
   - Hero with board/subject breadcrumbs, clear outcomes ("What you'll learn"), prerequisites, and an inline/modal **Demo Video Player** (public preview asset only).
   - **Expandable Curriculum:** Summary rollup (`N sections · M lessons · total duration`) + `Expand all / Collapse all` toggle; Section 1 expanded by default. Every row displays an explicit accessible type badge (`Video`, `Notes`, `Paper`, `Quiz`), duration, and clear state: **`Free preview`** button (opens unified preview modal with playlist of all preview lessons) vs. subtle **locked indicator** (non-previewable; server DTO **never** emits private video URLs for locked lessons).
   - Zero fake star counts, fabricated student totals, or countdown discount timers.
3. **Entitled Video Player (`/learn/courses/[slug]/[lessonSlug]`):**
   - Server checks course entitlement (or approved Pro inclusion) before issuing short-lived signed playback URLs.
   - Desktop theater player + collapsible curriculum sidebar + captions/transcript + playback speed + keyboard shortcuts + Next/Previous + versioned progress/timestamp resume. Mobile: readable 16:9 top player with lesson list & notes/resources in clean tabs below.

### Journey 4: PapaCambridge Pro (Fixed-Duration Access) & Contextual Chat
1. **Pro Page (`/pro`):** Plainly communicates **one-time payment, fixed duration** (e.g., 1 month, 3 months, 1 year — exact durations & prices TBD), **zero automatic renewal / no recurring billing**, clear included benefits, and board/course scope.
2. **Active Pro Experience:** Learner Home (`/learn`) and Account (`/account/orders`) display exact UTC-backed localized **expiry date & days remaining** (e.g., `Pro active until 14 Mar 2027 · Does not auto-renew`) with an explicit manual **`Extend / Repurchase Pro`** CTA. At server-clock expiry, Pro entitlements downgrade cleanly without losing saved free bookmarks or individually purchased products/courses.
3. **Contextual Chat Panel:** Right-side collapsible panel on desktop inside Paper Reader / Study Tools; full-screen or draggable sheet on mobile with preserved study scroll position and clear close/return. **Phase 1C uses clearly labeled synthetic mock responses only**; real backend (AI vs human vs hybrid, model, cost caps, minor safeguards) remains strictly gated behind Phase 7 approval.

### Journey 5: Authenticated Learner Home (`/learn`)
- Calm, uncluttered action-first overview (no streak-shaming or vanity bloat):
  1. **Continue Studying** (resume last opened paper, video lesson, or practice set).
  2. **Pinned / Recent Subjects** scoped to active board (quick jump to Yearly Papers, Topical, Courses, Owned Packs).
  3. **My Library & Pro Status Strip** (owned products/courses + clear fixed-duration Pro status/expiry).

---

## 7. Free, Paid & Pro Access Matrix + Unresolved Decisions

| Capability / Resource | Anonymous (Signed Out) | Free Signed-In Learner | Individual Purchase Owner | PapaCambridge Pro *(Fixed-Duration, No Auto-Renew)* | Status |
|---|---|---|---|---|---|
| **Public Catalog, Board Switching & Search** | Full access | Full access (board saved to profile) | Full access | Full access | **Confirmed** |
| **Yearly Past Papers (QP, MS, ER, GT), Syllabuses, Timetables** | Free web viewing & reading (pending rights review) | Free + bookmarks & recent history | Free + bookmarks | Free + ad-free (if ads exist on free tier) | **Confirmed** *(rights/ads TBD)* |
| **Paper Split View (QP + MS) & Thresholds Table** | Proposed: Free | Proposed: Free | Free | Free | **Proposed** *(confirm free vs Pro)* |
| **PDF Writing / Annotations & Cloud Sync** | Local session-only preview or sign-in prompt | Proposed: Basic local/limited cloud saves? | Full on owned docs? | Proposed: Unlimited cloud-synced annotations + export? | **Open decision** |
| **Paid Resource Packs (Predicted, Solved, Topical, Practice, Notes, Books)** | Public PDP + first-party sample preview only | Public PDP + Wishlist/Cart | **Full authorized access to purchased SKU** | **TBD:** Excluded with `%` discount (like Papafy's `15% off`), partial bundle, or included? | **Open decision** |
| **Courses (Public Detail, Demo Video, Preview Lessons)** | Full access to public metadata & preview videos only | Same + Wishlist/Cart | **Full authorized playback + progress + resources for purchased course** | **TBD:** Are courses included in Pro, discounted, or sold strictly separately? | **Open decision** |
| **Study Tools (MCQ Solver, Flashcards)** | Proposed: Free basic access (mirrors Papafy) | Free + progress/mistake persistence | Same | Proposed: Enhanced analytics/filtering/unlimited practice? | **Open decision** *(needs authorized Papafy audit)* |
| **Contextual Pro Chat Panel** | Visible collapsed preview/info only (no auto-blocking modal!) | Locked with clear Pro badge | Locked unless Pro active | **Active during fixed-duration Pro window** (exact AI vs human purpose, usage quotas, and minor safeguards TBD) | **Confirmed UI / Open backend** |
| **Pro Billing & Expiry Mechanics** | N/A | Can purchase one-time fixed-duration pass | Independent of individual lifetime/fixed SKU ownership | **One-time fixed duration; NO auto-renewal; manual repurchase/extension only** | **Confirmed** *(durations, prices, currencies, overlap/extension & refund rules TBD)* |
| **Staff / Admin Operations** | Denied (401/403) | Denied (403) | Denied (403) | Denied (403) | Separate explicitly granted RBAC roles + MFA + audit trail (**Proposed**) |

### Unresolved Owner Decisions Required Before Production Phases
1. **Launch Exam Boards & Coverage:** Which subset of the 8 boards (`CAIE`, `AQA`, `CCEA`, `Edexcel`, `IB`, `OCR`, `SQA`, `WJEC`) launch in MVP v1, and do we own/license actual content for non-CAIE boards?
2. **Content Rights & Licensing Audit:** Legal right to host, annotate, and allow export of exam-board past papers/mark schemes (CAIE & UK/IB boards) and third-party ebooks/coursebooks (`ebooks.papacambridge.com` + `Coursebook & Recommended Books`).
3. **Legacy Store & Fulfillment Clarity:** Are legacy `Coursebook & Recommended Books` digital or physical shipped goods? How should existing `premium.papacambridge.com` users, active WooCommerce orders, 2027 Predicted Paper pre-orders, and `wallet-system-for-woocommerce` balances migrate?
4. **Monetization & Entitlement Rules:**
   - Free tier monetization: 100% ad-free vs light non-intrusive ads (definitely eliminating legacy AdSense overload/Vignette interstitials)?
   - Pro scope: exact durations (e.g., 1m/3m/12m), pricing/currencies, whether Pro includes courses/packs or grants a discount perk, early-renewal stacking policy (extend from current `endsAt` vs start-of-purchase), refund/revocation rules.
   - Course pricing: standalone purchase vs Pro inclusion vs hybrid.
5. **Contextual Chat Scope & Safeguarding:** AI tutoring vs human support vs hybrid; approved model/provider, cost caps/credit limits, target learner ages/jurisdictions (UK/Pakistan/UAE/international minors), parental consent/GDPR/COPPA obligations, and assessment-integrity boundaries.
6. **Authorized Reference Walkthrough:** Owner-provided credentials (if desired) to inspect gated Papafy Pro tools (`Ask`, `Check My Answer`, Audio Learning, Smart Notes, Progress) and `premium.papacambridge.com` fulfillment portal — without scraping or bypassing access controls.
7. **Independent Brand Identity:** Approved PapaCambridge wordmark/symbol (light & dark), primary accent color token (replacing the example blue in `UI_GUIDELINES.md`), legal entity details, Terms of Use, Privacy Policy, and support contact email.

---

## 8. Complete Proposed Screen Inventory

| ID | Screen / Surface | Proposed Route | Phase | Primary States & Mobile Notes |
|---|---|---|---|---|
| **S01** | Public Landing & Board Selector | `/` | **1A** | Hero + instant Board Picker + global Search + featured capabilities + clean footer; no fake stats |
| **S02** | Board Hub | `/boards/[board]` | **1A** | Board-scoped search, qualification switcher, quick jump to Past Papers, Courses, Resources, Pro |
| **S03** | Learner Home (Synthetic → Live) | `/learn` | **1A** | Continue studying, pinned subjects, owned library preview, Pro status/expiry strip; 4-tab mobile bottom nav |
| **S04** | Global Search & Command Modal | Overlay (`⌘K`) | **1A** | Instant search by subject name, syllabus code (`0610`), paper code (`0580/42/M/J/26`), or course; empty/error states |
| **S05** | Design System & States Showcase | `/dev/design-system` *(non-prod only)* | **1A** | Interactive verification gallery of all `packages/ui` primitives, themes, typography, focus & loading states |
| **S06** | Qualification Subject Directory | `/boards/[board]/[qual]` | **1B** | Compact filterable subject list with syllabus codes & tier badges; no SEO wall above fold |
| **S07** | Subject Hub & Yearly Papers | `/boards/[board]/[qual]/[subject]` | **1B** | Tabs (`Past Papers`, `Topical`, `Resources`, `Packs`, `Courses`); grouped QP/MS/ER/GT rows + compact mobile paper cards |
| **S08** | Paper Reader Workspace | `/papers/[slug]` | **1B** | `pdfjs-dist` canvas viewer, desktop Split View (QP+MS), mobile `QP/MS` toggle, Thresholds table, annotation toolbar prototype, collapsible Chat trigger |
| **S09** | Resource & Product Catalog | `/products` | **1B** | Multi-board faceted store catalog (Predicted, Solved, Topical, Practice, Notes, Books) |
| **S10** | Product / Resource Detail (PDP) | `/products/[slug]` | **1B / 1C** | Format/board/syllabus badges, variation selectors, first-party sample preview, truthful access/fulfillment states |
| **S11** | Cart & Checkout UI (Synthetic → Live) | `/cart`, `/checkout` | **1C** | Cart drawer/page, currency clarity, order summary, non-renewing Pro disclosure; live payments only in Phase 5 |
| **S12** | Course Catalog | `/courses` | **1C** | Category pills (Solving, Crash, extensible), board/level filters, clean course cards (no fake ratings/timers) |
| **S13** | Public Course Detail & Demo Modal | `/courses/[slug]` | **1C** | Demo video modal + free sample playlist, outcomes, expandable curriculum with explicit `Free preview` vs locked rows, mobile sticky bottom bar |
| **S14** | Entitled Course Video Player | `/learn/courses/[slug]/[lesson]` | **1C** | Theater player, collapsible curriculum drawer, captions/speed/keyboard controls, progress & resume; mobile stacked tabs |
| **S15** | PapaCambridge Pro & Expiry Page | `/pro` | **1C** | Fixed-duration one-time plan cards, transparent feature table, active expiry banner & manual extend CTA |
| **S16** | Contextual Chat Panel (Mock → Approved) | Docked Right Panel / Mobile Sheet | **1C** | Collapsible desktop side panel + mobile full-screen sheet; clearly labeled synthetic messages until Phase 7 approval |
| **S17** | Sign In / Sign Up / Password Reset | `/sign-in`, `/sign-up`, `/reset-password` | **1C / 3** | Accessible form states, Turnstile/abuse protection, unified account (replaces split WooCommerce + Premium logins) |
| **S18** | Learner Library, Orders & Settings | `/learn/library`, `/account/orders`, `/settings` | **1C / 3** | Purchased packs/courses, receipts, Pro expiry, default board, System/Light/Dark preference, password/sessions |
| **S19** | MCQ Solver & Flashcards Workspace | `/boards/[board]/.../mcq`, `/flashcards` | **7** | Paper 1 PDF + draggable mobile MCQ strip + auto-grading + threshold grade; active-recall flashcards (`Still learning`/`Know`) |
| **S20** | Staff / Admin Content & Orders Console | `/admin/*` *(strictly gated)* | **3–6** | Board taxonomy, asset rights/versioning, course publishing, order/entitlement support & audit logs (only after approval) |

---

## 9. Recommended MVP vs. Later-Phase Roadmap

### Phase 1 (UI-Only Prototypes — Synthetic Data, Zero Production Services)
- **Phase 1A (Next — Proposed for Approval):** Design system (`packages/theme`, `packages/ui`), light/dark/system zero-flash theme, self-hosted Plus Jakarta Sans, Public Shell, Authenticated AppShell, Board Picker/Switcher, Global Search UI, Board Hub, Learner Home, and Component States Showcase.
- **Phase 1B:** Subject directory, grouped Past Papers list, filters, PDP, `pdfjs-dist` Paper Viewer + Split View + touch-safe Annotation prototype.
- **Phase 1C:** Cart/Account/Orders UI, Course Catalog + Public Detail/Demo Modal + Locked/Preview Curriculum + Entitled Player UI, Fixed-Duration Pro/Expiry UI, and Responsive Contextual Chat Mock.

### Recommended Web MVP (Phases 2–6 — First Production Release Candidates)
- **MVP Core (Phases 2–4):** Production Next.js modular monolith, PostgreSQL + private object storage/CDN, unified authentication & sessions, board-aware catalog for **owner-approved launch boards** (starting cleanly with CAIE + approved multi-board expansion), fast grouped free Past Papers + Syllabuses + Timetables, custom `pdfjs-dist` reader with desktop Split View / mobile QP-MS toggle, and persisted user bookmarks/history (plus annotations if rights approved).
- **MVP Commerce, Pro & Courses (Phases 5–6):** Verified payment integration (Stripe/PayPal/regional wallets as approved), fixed-duration non-renewing Pro entitlements + server-clock expiry + manual extension, digital product fulfillment replacing `premium.papacambridge.com`, legacy account/order/pre-order migration, and full Video Courses with signed playback + progress resume.

### Later Phases & Explicit Non-Goals
- **Phase 7 (Post-MVP Study Tools & Approved Chat):** Interactive MCQ Solver (auto-graded with thresholds), active-recall Flashcards, Topical question builder, and **Contextual Pro Chat backend** (strictly after AI/human scope, safety, minor privacy, and cost controls are approved).
- **Phase 8 (Migration & Web Launch Gate):** Full SEO 301 redirect matrix, legacy entitlement reconciliation dry-runs, WCAG 2.2 AA audit, Core Web Vitals verification (`LCP <= 2.5s`, `INP <= 200ms`, `CLS <= 0.1`), backups/rollback rehearsal.
- **Phase 9 (Native Apps — No Flutter):** iOS & Android via **React Native / Expo**; macOS & Windows via **Tauri v2 or Electron** (following Phase 9 spike), consuming shared `packages/contracts`, `packages/domain`, and `packages/theme` plus native offline PDF/video storage.
- **Explicit Non-Goals (Do Not Build Without Separate Approval):** Flutter apps; automatic recurring Pro subscriptions; unreviewed AI autonomous grading; public learner profiles/leaderboards/streak-shaming; multiplayer battles; live tutor marketplace; unverified third-party textbook piracy; fake reviews/urgency timers.

---

## 10. Legacy Content, Customer Access & SEO Migration Considerations

Live inspection of `papacambridge.com` exposed **high-severity migration traps** that must be handled systematically before Phase 8 cutover:

1. **Multi-Subdomain & Inconsistent Slug 301 Redirect Map:**
   - Must map all **6 free subdomains** (`pastpapers.`, `notes.`, `ebooks.`, `syllabus.`, `timetable.`, `other-resources.`) AND WooCommerce store URLs (`/category/...`, `/product/...`) cleanly to canonical routes.
   - Must normalize **4 conflicting CAIE qualification slugs** (`as-and-a-level`, `cambridge-international-as-and-a-level-subjects`, `cambridge-as-and-a-level`, `cambridge-asa-level`), missing hyphens in subject slugs (`igcse-ict0417`), varying session slug formats (`2026-may-june`, `may-june-2020`, `2017-jun`), legacy viewer slug concatenation bugs (`...-s24-er-pdf-0580-s24-gt-pdf`), and 6-level WooCommerce category slugs.
   - Maintain a canonical redirect lookup table tested against an exported crawl/sitemap of all indexed URLs before DNS cutover.
2. **External Hotlinking & Bandwidth Governance:**
   - Live audits confirmed both **Save My Exams** and **PaperStack** (via Cloudflare Worker) actively hotlink/proxy `/directories/CAIE/CAIE-pastpapers/upload/*.pdf`.
   - Decide pre-cutover whether legacy direct PDF URLs redirect to canonical viewer pages, enforce referer/signed-URL controls, or remain selectively served during transition so legitimate student bookmarks don't break abruptly while preventing unauthorized third-party bandwidth leeching.
3. **Unified Customer Account & Entitlement Reconciliation:**
   - Reconcile **two separate legacy identity stores**: WordPress/WooCommerce users (`/my-account-2/`, order history, YITH wishlist, `wallet-system-for-woocommerce` balances) **and** `premium.papacambridge.com` accounts.
   - Plan secure password-reset / claim-account onboarding (never migrate weak/plaintext credentials unsafely), preserve every active paid digital download and **F/M & M/J 2027 Predicted Paper pre-order**, and run a staged dry-run reconciliation with rollback checkpoints.
4. **Content Hygiene & Legal Remediation:**
   - Strip all legacy junk during import: unmodified Loobek fashion demo text on `/shop/`, broken Accounting-into-Maths & Physics-into-Accounting copy-paste SEO blocks, `"No Content Available"` dead links, broken `#` Terms/Privacy links, `.copm` domain typos, and `"Coming Soon"` course stubs.
   - Complete an explicit **copyright & rights ledger** per asset (`owned_original`, `licensed`, `board_public_archive_pending_review`, `hold_do_not_migrate`)—especially for `ebooks.papacambridge.com` and `Coursebook & Recommended Books`.
5. **Sister Domains & Legacy Mobile Apps:**
   - Decide canonical strategy for `papaibo.com`, `papaocr.com`, `papafy.com` cross-links, and existing iOS (`id1672242852`) & Android (`com.MaskyS.papaCambridge`) apps so legacy app API calls/PDF paths are not broken prematurely.

---

## 11. Technology Stack Validation (Verified 7 December 2026)

All package versions, `engines`, and `peerDependencies` below were verified directly against the npm registry and official release schedules on **7 December 2026**. Zero canary/prerelease packages are recommended for production.

| Layer | Verified Latest Stable (Dec 2026) | Compatibility & Rationale |
|---|---|---|
| **Runtime** | **Node.js `26.13.0`** *(Active LTS — Lithium)* | Promoted Active LTS Oct 2026 (EOL Apr 2029); already installed locally (`v26.13.0`). Next.js 16.5 requires `>=20.9.0`; Vitest 5.1 supports `>=26.0.0`. |
| **Package Manager** | **pnpm `12.26.0`** *(or `11.29.0`)* | `pnpm 12` (native Rust rewrite, Aug 2026) preserves v11 workspace/lockfile semantics with full Node 26 support; local machine has `11.25.0` (upgrade cleanly via `pnpm self-update latest-12` or pin via `packageManager`). |
| **Web Framework** | **Next.js `16.5.0`** *(App Router + Turbopack)* | Full React 19 support, Server Components by default, fast Turbopack builds, `next build --analyze`, `'use cache: remote'`, modular route handlers. |
| **UI Library** | **React `19.3.1`** + **`react-dom@19.3.1`** | Official recommended pairing for Next.js 16.5 (`peerDependencies: ^19.0.0`); React 18 is deprecated in Next 16. |
| **TypeScript & Linting** *(Verified Compatibility Catch!)* | **TypeScript `6.0.3`** + **ESLint `9.39.5`/`10.16.0`** + **`eslint-config-next@16.5.0`** *(Recommended)*<br>**Alternative:** **TypeScript `7.0.2`** *(native Go compiler)* + **Biome `2.6.10`** | **Critical peer-dependency finding:** Although Next.js `16.3+` / `16.5.0` natively runs `typescript@7.0.2`, both `eslint-config-next@16.5.0` and `@typescript-eslint/parser@8.74.0` currently pin `peerDependencies.typescript: '>=4.8.4 <6.1.0'`. Pinning **`typescript@6.0.3`** guarantees zero peer conflicts with `eslint-config-next@16.5.0` today (with a clean 1-line upgrade to TS 7 once `eslint-config-next` widens its bound); alternatively, adopting **`typescript@7.0.2` + `Biome 2.6.10`** unlocks native Go type-checking immediately without `@typescript-eslint`. |
| **Styling** | **Tailwind CSS `4.3.5`** + **`@tailwindcss/postcss@4.3.5`** | CSS-first `@theme` maps 1:1 onto `packages/theme` CSS custom properties (`--bg`, `--surface`, `--border`, `--accent`, etc.) with automatic content scanning and zero `tailwind.config.js` bloat. |
| **Accessible UI Primitives** | **`@base-ui/react@1.9.0`** *(Recommended)*<br>*(Alt: `react-aria-components@1.23.0`)* | Native React 19 + Tailwind v4 `data-*` styling, WAI-ARIA compliant, actively maintained (unlike slower-moving `radix-ui@1.8.3`). Wrap every primitive inside `packages/ui` so app code never couples to vendor internals. Consider `react-aria-components` specifically if complex i18n/RTL data grids are prioritized later. |
| **Icons & Typography** | **`lucide-react@1.88.0`** + **`@fontsource-variable/plus-jakarta-sans@5.3.1`** *(or vendored WOFF2 via `next/font/local`)* | Bare outline glyphs (18–20px UI / 24px prominent) + self-hosted licensed Plus Jakarta Sans WOFF2 with zero runtime third-party font requests (`UI_GUIDELINES.md` §3). |
| **Contracts & Validation** | **`zod@4.6.7`** | Shared request/response schemas and DTOs in `packages/contracts` usable identically across Next.js web, API modules, and future native clients. |
| **PDF & Math (Phase 1B / 4)** | **`pdfjs-dist@6.5.438`** (`node >=22.13`) + **`katex@0.19.1`** | Custom lazy-loaded canvas/text-layer PDF engine eliminates Chrome iframe thumbnail clipping & iOS multipage failure, enabling true Split View, Dark Paper without inverted chrome, HTTP range loading, and normalized page-anchored annotations. |
| **Testing & QA** | **`vitest@5.1.2`** + **`@playwright/test@1.65.2`** (+ `@axe-core/playwright`) | Unit/domain/contract tests + cross-viewport (`320–1440px`), dual-theme screenshot & WCAG 2.2 AA accessibility automation. |

### Cross-Platform Future Architecture (macOS, Windows, iOS, Android — Zero Flutter)
- **Single Modular Backend & Contracts:** Next.js modular monolith (evolving to a dedicated Hono `4.13.x` / Node API service *only* if measured load demands it) exposes versioned `/api/v1/*` JSON contracts validated by shared `packages/contracts` (`zod@4.6.7`) and pure business logic in `packages/domain`.
- **Single Design Token Source (`packages/theme`):** Canonical token definitions emit CSS variables for web (`apps/web`) and typed JS/JSON tokens for native clients so light/dark pure-black neutral palettes, spacing, radii, and typography stay unified.
- **Later Native Clients (Phase 9 Spike — No Flutter):**
  - **iOS & Android:** **React Native `0.88.1` + Expo `58.1.1`** — shares TypeScript, React, `packages/contracts`, `packages/domain`, and `packages/theme` while using native PDF rendering (`PDFKit` / `PdfRenderer`), native HLS video playback, OS secure credential storage, and true offline downloads.
  - **macOS & Windows:** Evaluate **Tauri `2.13.0`** (tiny native Rust shell + OS WebView + local offline cache) vs. **Electron `45.6.1`** (consistent Chromium/PDF.js rendering at larger binary size) during Phase 9 before committing.

---

## 12. Proposed Phase 1A Implementation Plan (Ready for Owner Approval)

Phase 1A is a **narrow, UI-only, synthetic Next.js prototype** scoped strictly to design system, theme architecture, responsive shell, board selection/switching, and learner home — **zero production database, zero real auth, zero payments, zero AI integrations, zero external services**.

### A. Minimal Workspace Structure Created in Phase 1A
Only directories required by Phase 1A (`BLUEPRINT.md` §2):
```text
papacambridge/
├── package.json                 # pnpm workspace root + real lint/typecheck/test/build scripts
├── pnpm-workspace.yaml
├── packages/
│   ├── config/                  # shared TypeScript & ESLint/Biome config + import boundary rules
│   ├── theme/                   # CSS primitive & semantic tokens (light/dark), brand manifest, zero-flash theme boot script
│   └── ui/                      # accessible primitives wrapping @base-ui/react + lucide-react + Plus Jakarta Sans
└── apps/
    └── web/                     # Next.js 16.5 App Router synthetic prototype + local apps/web/AGENTS.md
```

### B. Phase 1A Deliverables & Components
1. **Design Tokens & Theme Boot (`packages/theme`):**
   - Exact neutral Light (`#ffffff` / `#f7f7f7` / `#171717`) and Pure Black Dark (`#000000` / `#0d0d0d` / `#171717` / `#ececec`) token layers from `UI_GUIDELINES.md` §2, plus centralized configurable Brand Manifest (explicitly marked configurable placeholder accent until owner selects final brand mark/accent).
   - Blocking inline pre-paint script for `System | Light | Dark` preference persistence with zero white flash or hydration mismatch.
   - Self-hosted Plus Jakarta Sans variable WOFF2 (no external font CDN calls).
2. **Core Accessible UI Primitives (`packages/ui`):**
   - `Button`, `IconButton`, `Link`, `Input`, `Select/Combobox`, `Tabs`, `Badge`, `Avatar`, `Tooltip`, `Dialog`, `Drawer`, `Menu`, `Toast`, `Skeleton`, `Breadcrumb`, `EmptyState`, `ErrorState`, `ThemeSwitch`, `AppShell`, `PublicShell`, and a single subtle `TopProgressBar` + symbol loader (no spinning decorative rings or fake startup delays).
   - Every primitive ships all required interactive states (`default`, `hover`, `focus-visible`, `active`, `selected`, `disabled`, `pending`, `error`) with verified `>=4.5:1` / `>=3:1` contrast, bare 18–20px icons, solid surfaces, hairline borders, and zero glassmorphism/arbitrary gradients.
3. **Phase 1A Synthetic Routes (`apps/web`, explicitly labeled synthetic demo fixtures):**
   - `/` — Public Landing + Instant Board Picker + Global Search bar + restrained flat-section layout (zero invented ratings/claims).
   - `/boards/[board]` — Board Hub (e.g., `/boards/caie`, `/boards/edexcel`, `/boards/aqa`) with persistent board switcher pill, qualification tabs, and quick entry cards.
   - `/learn` — Authenticated Learner Home prototype (collapsible 264px→72px desktop sidebar, 4-tab mobile bottom nav, viewport-clamped Avatar menu, Continue Studying, Pinned Subjects, Fixed-Duration Pro expiry preview strip, independent per-widget loading/empty/error state switcher for QA).
   - Global Search Modal (`⌘K`) — keyboard-navigable synthetic search by subject name & syllabus code (`0610`, `0580`, `9709`, `4BI1`).
   - `/dev/design-system` *(dev-only route)* — visual & state verification matrix for every primitive.

### C. Phase 1A Acceptance & QA Gate
- Real repo commands passing cleanly: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`.
- Visual & responsive verification screenshots captured in **both Light and Pure-Black Dark themes** across `375px` and `1440px` (and tested `320 / 375 / 390 / 768 / 1024 / 1280 / 1440px`) with zero horizontal overflow.
- Full keyboard navigation (`Tab`, `Shift+Tab`, `Enter`, `Escape`, arrow keys in menus/tabs/comboboxes), `prefers-reduced-motion`, 200% zoom, screen-reader landmarks/labels, and zero reference-brand leakage.
- Owner visual review & sign-off before proceeding to **Phase 1B** (Subject directory, grouped Past Papers, Paper Reader + Split View + Annotation prototype).
