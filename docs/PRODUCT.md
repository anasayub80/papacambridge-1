# Product scope and decision register

Status: owner direction confirmed 7 December 2026; detailed catalog, launch scope and business rules still require approval. Rebuild PapaCambridge from scratch as an independent multi-board exam preparation, resource commerce and video learning platform. Papafy is the primary functional benchmark, not a product to redevelop or a UI to copy.

## 1. Confirmed direction and reference boundaries

- Existing PapaCambridge (https://papacambridge.com/) is the legacy catalog and migration baseline. Preserve existing legitimate products, free resources and customer access; inventory actual data, URLs, rights and orders before deciding migration mechanics. Do not silently remove legacy capabilities.
- Papafy (https://papafy.com/) is the functional baseline: board selection, board-specific learner area, resource products, study tools and Pro experience. Public pages reviewed 7 Dec 2026; authenticated/paid functionality still needs authorized review. Do not copy branding, protected content, code, assets or unverified claims.
- PaperStack (https://paperstack.cc/) informs paper discovery, reading/practice UX, compact interface and mobile usability; Save My Exams (https://www.savemyexams.com/) informs board/qualification/subject/topic navigation and resource organization. They are UX references, not mandates to implement every feature. Udemy is the course detail and video curriculum pattern reference.
- Tickring's landing page is the authoritative visual template for PapaCambridge. Selective reuse and adaptation of its presentation-layer source code, styling, layouts, components, animations and interactions is permitted. PapaCambridge must retain its independent branding, educational content, product functionality, architecture, backend, infrastructure, credentials and customer data. Copying Tickring's backend, business logic, infrastructure, authentication, billing and product-specific integrations remains prohibited (owner decision 8 Dec 2026; see UI_GUIDELINES).
- Web first, exceptionally responsive and fast; later macOS, Windows desktop and iOS/Android mobile applications. No Flutter. Native distribution approach requires technical review.
- Target students preparing for exams across multiple boards, not CAIE alone. Exact age groups, regions, languages and safeguarding obligations remain open.

## 2. Functional scope and priority

| Area | Direction |
|---|---|
| Board-aware catalog/workspace | Confirmed: board, qualification/level, subject/syllabus, topic (where applicable), resource type. Remember selected board and allow easy switching. Board selection is context, not authorization. Reference coverage: CAIE, AQA, CCEA, Pearson Edexcel, IB, OCR, SQA and WJEC; exact launch boards and content coverage require inventory and approval. |
| Existing products/resources | Preserve and modernize verified yearly past papers (free and compiled), predicted/guess papers, solved, topical and practice papers, notes, books/ebooks, syllabuses, timetables and other legacy resources, plus account/order/cart/wishlist and support paths where applicable. Validate actual inventory, product types and fulfillment rather than assume all are digital or free. |
| Papafy-style study tools | Functional parity target: MCQ solver, flashcards, resource discovery and premium study tools; define precise behavior, free/paid boundaries and feasibility after authorized audit. Additional tools (AI answer review/grading, audio, tutors, services, institutions, multiplayer, etc.) are discovery candidates, not committed launch scope. |
| Paper reader/workspace | Evaluate and prototype user-requested PDF writing/annotation and multi-view (e.g. paper + mark scheme); candidate capabilities include pen/highlight/eraser, zoom, page navigation, persistence and safe export, with touch-friendly alternatives. Confirm tools, save/export policy and content rights before production. |
| Courses | Confirmed addition: past-paper solving/practice courses and crash courses as initial categories; extensible taxonomy. Public course detail with demo video, description and expandable section/lesson list (titles and lock/preview indicators, not full videos); entitled lesson player, navigation and resume/progress proposed as core learning UX. Exact enrollment, pricing and Pro inclusion TBD. |
| PapaCambridge Pro | Confirmed paid, fixed-duration access (monthly, annual or other configured durations); one-time purchase, no automatic renewal or recurring billing. Display expiry and manual repurchase/extension. Entitlements, board coverage, course inclusion, limits, price, currency, refund/extension rules TBD. Do not copy Papafy pricing, discounts or promotions. |
| Pro chat | Confirmed UI direction: contextual right-side chat panel on desktop, mobile-friendly full-screen or sheet alternative. Validate the Papafy Pro workflow with authorized access; AI vs human support, capabilities, context, privacy, model/provider, limits and costs require approval. Mock UI only before safeguards. |
| Personalized learner area | Board-specific navigation, resource discovery and owned products/courses; proposed home with continue studying, recent resources and clear Pro status. Preserve context on navigation; no clutter or unnecessary setup. |
| Operations | Proposed staff catalog, board taxonomy, resource/course publishing, content rights and order/entitlement management needed for verified scope; role/permission matrix subject to approval. Teacher, guardian and institutional roles only after specific approval. |

## 3. User journeys and recommended initial release

Proposed first UI slice: choose/switch board → select level/subject → filter resource list → open a paper → optionally compare mark scheme and annotate → return to board context. In parallel prototype product detail, course detail/demo/locked lessons → entitled player, and Pro access/expiry/chat panel. No real payment or AI in UI phase.

First production slice proposed: public discovery, board-aware catalog and lawful free paper reading, secure account, authorized owned resources and persistence. Then commerce/Pro entitlements, course playback, advanced PDF features and approved chat, in independently reviewed increments. This sequencing is a recommendation, not final release approval.

Roles: anonymous sees published public material only; learner sees own account, orders, progress and entitled material; separately granted staff manage scoped content/operations with audit. Any teacher/organization/guardian permissions require explicit review. No blanket access to student records.

## 4. Open decisions before production

Confirm inventory and rights for each board, qualification, subject and document (including marking schemes and textbooks); legacy URL/SEO redirects, customer/order/access migration and existing paid purchases; launch boards and MVP/non-goals; product formats and fulfillment; paid/free matrix, course pricing and Pro access rules; chat purpose and provider; age/jurisdictions, privacy, accessibility, data retention and consent; independent logo/accent; budget, hosting and launch schedule. The 1A.7 demo commerce and account screens also await: payment provider and methods, currencies, tax and discount display, refund terms, printed-product fulfilment, course access length, sign-in methods, verification and reset link lifetimes, support channels and hours, legal entity and policy wording. Verify actual private reference screens with authorized credentials only, no scraping around access controls. No invented curriculum coverage, exam board affiliations or claims.

## 5. Learning and safety requirements

- Define content rights, ownership and editorial review before publishing. Version published learning materials; record which version a learner attempted. Never invent curriculum alignment, accreditation, success rates or endorsements.
- Define completion vs mastery separately. Document scoring, partial credit, accommodations, grading ownership, appeals, resubmission and answer visibility. The server is authoritative for assessments; preserve saved responses across refresh, prevent duplicate submissions and never send unreleased answer keys to learner clients.
- Minimize personal data, establish consent/age requirements before collection, and prohibit public learner profiles, unreviewed messaging and targeted advertising to minors by default. Define reporting/escalation, moderation and retention before enabling social features. No real learner data in development.
- If AI is approved, document allowed tutoring vs graded assessment assistance; age-appropriate safety, source fidelity, output reporting, escalation to a human, privacy, cost caps and evaluation. Do not send unnecessary student identifiers or unpublished answers to providers. AI must not autonomously make consequential grading, admission or disciplinary decisions.

## 6. Discovery acceptance gate

Owner confirms launch scope and open decisions as needed for each phase. Reversible synthetic UI work may start after a narrow Phase 0 audit and owner review; production engineering, live data, services and release require their separate gates. Record actual decisions here and progress in STATUS.