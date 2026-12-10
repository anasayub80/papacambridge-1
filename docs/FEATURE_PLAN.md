# PapaCambridge feature plan — Save My Exams and QuickMark audit

Status: **plan for owner review, 9 Dec 2026. Nothing here is approved for build.** Development starts only when the owner says so, phase by phase, under the gates in DEVELOPMENT_PLAN. Product decisions that this plan proposes stay "Proposed" until the owner confirms them in PRODUCT.

Purpose: one place that (1) records what the two reference products actually do, from a hands-on walkthrough, and (2) turns that into a PapaCambridge feature list, tiering, specs, data needs and phased roadmap — including the owner's additions: a **free MCQ solver** (QuickMark-style) and **Pro** with **past-paper solving videos**, **notes and crash-course videos**, and **AI**.

Boundaries: Save My Exams (SME) and QuickMark are functional/UX references only. Do not copy their content, copy text, names (e.g. "Smart Mark"), visual design, code, prices or subscription model. PapaCambridge keeps its own brand, the Tickring-based design system (UI_GUIDELINES), and its exam-session, never-renewing Pro (PRODUCT).

---

## 1. Summary

**What SME is.** A course-centred revision platform: level → subject → exam board → specification ("course"). Every course has the same seven resource types (revision notes, exam questions by topic, flashcards, past papers, mock exams, custom "target tests", strengths & weaknesses), a progress layer on top of all of them, a study planner, and an AI layer (answer marking against mark schemes, "explain" chat on notes and questions, hints, guided study, adaptive guided practice). Its moat is original, examiner-written content mapped to each syllabus, not the software.

**What QuickMark is.** A free, guest-friendly MCQ past-paper solver for Cambridge IGCSE/O Level/A Level: pick a real paper, answer in the browser on questions cropped from the original PDF, get marked, review, retry. Sign-in adds topical MCQs, progress, leaderboards, ranked 1-v-1 matches and teacher class codes.

**Key findings that shape our plan**
1. SME's past papers are a weak spot: links open raw PDFs in the browser's own viewer (for Cambridge they are served from `pastpapers.papacambridge.com`). No in-site reader, split view, annotation, timed mode or MCQ solving. **Our 1A.3 reader + an MCQ solver + solution videos directly beat this.**
2. SME's strongest UX ideas are structural: persistent course context, a topic tree with progress on every resource page, every resource linking to the next one (note → questions → flashcards → video), self-marking as a fallback when AI marking is unavailable, and "Study → Practice → Diagnose" framing.
3. Most of the work is content, not code: notes, topic questions with mark-scheme points, flashcards, MCQ answer keys and explanations, videos. The plan includes a content pipeline and admin tools; launch scope must follow what content we can actually produce and have rights to.
4. AI features require safeguards before launch (PRODUCT §5): minimum age/consent, no student identifiers to providers, cost caps, evaluation against human marking, clear "AI estimate" labelling.

**Recommended direction (proposed)**
- **Free:** past papers + mark schemes + reader (split view, annotate), MCQ solver, revision notes (read online), topic questions with self-marking and mark schemes, flashcards, saved items, basic progress.
- **Pro (exam-session pass, one-time purchase; Phase 1B.2):** four core benefits: past-paper solving videos, notes and crash courses, AI study tools (marking, explain, hints, guided practice) and interactive topical past-paper questions; plus proposed extras: mock exams with AI marking, custom tests, strengths & weaknesses analytics, downloads, study planner (tier open).

---

## 2. Save My Exams — audited feature map

Walkthrough 9 Dec 2026 with an owner-provided Premium account (7-day trial), signed in, desktop; logged-out comparison in a separate browser. Sample course: Cambridge (CIE) IGCSE Biology 0610/0970.

### 2.1 Information architecture
- **Levels:** GCSE, IGCSE, AS, A Level, IB, O Level, AP, SQA, IELTS, Other (course picker also lists International A Level/AS, Level 3, National 5).
- **Level page:** searchable subject accordion; each subject → board(s) → six tiles (Revision Notes, Exam Questions, Flashcards, Target Test, Mock Exams, Past Papers), "Course overview", "Add to my subjects". Modular/unit variants are separate subjects.
- **URL shape:** `/{level}/{subject}/{board}/{specId}/` then `revision-notes/{topic}/{subtopic}/{note}/`, `topic-questions/{topic}/{subtopic}/{question-type}/`, `flashcards/{topic}/{subtopic}/`, `target-tests/`, `mock-exams/set-n/{paper}/`, `strengths-and-weaknesses/`. Past papers sit per subject + board (`/{level}/{subject}/{board}/past-papers/`), not per spec.
- **Header:** "Start studying" (levels, learning hub, glossaries, about, help, country), "Study tools" menu (Revision Notes, Exam Questions, AI marking, Strengths & Weaknesses, Flashcards, Mock Exams, Target Test, Past Papers, Study Planner, AI Study Tools; teachers: Test Builder), subject search, Dashboard. Floating light/dark toggle.
- **Signed-in shell:** collapsible left rail — Dashboard, Study plan, Ambassador, Profile, Settings, Log out. Inside a course the rail becomes: course switcher, Course resources, Strengths & weaknesses, Revision (Notes, Flashcards), Exam practice (Exam questions, Target test, Past papers, Mock exams). Resource pages add a second panel: topic tree with progress rings plus All topics / Saved / Search.

### 2.2 Dashboard and course hub
- Dashboard: greeting, "complete your profile" (school search), My courses (add: level chips → subject → board), Jump back in (last activity), referral discount.
- Course hub: breadcrumb, chips (board | level | codes), Add to my subjects, official specification link, current and target grade steppers, tabs Course resources / Strengths & weaknesses; resource cards tagged Study / Practice / Diagnose; "included in this course" list.

### 2.3 Revision notes
- Index: topic cards in a grid, each with a progress ring, subtopic accordions and note list with completion circles; overall course %.
- Note page: title, exam code, Download PDF (paid), author and reviewer (linked profiles), updated date, short intro video, structured content (definitions, diagrams, tables), inline links to other notes, "Examiner tips" callout, common misconceptions, helpful yes/no, "Build on this topic" (exam questions, flashcards), next note. A note is marked complete automatically after reading.
- AI "Help me understand": floating button → side panel with quick actions (Definitions, Summary, Pitfalls, Exam help), free text, history, new chat, expand, "can make mistakes" disclaimer, satisfaction rating pop-up.
- Guided study (beta): choose a concept → confidence check against key points (Low/Medium/High) → chunked plain-language explanation cards with Continue and thumbs up/down → understanding checks.
- Logged-out visitors can read full notes (SEO); PDF download is paid.

### 2.4 Exam questions (by topic)
- Topic index: estimated study hours, question count, subtopic list, PDF downloads.
- Subtopic page split by the board's paper types (CIE Biology: Multiple choice / Theory / Alternative to practical); difficulty tabs Easy / Medium / Hard; numbered navigator showing answered state; per-question card: marks, calculator-allowed icon, full screen, Save (→ "Saved" list).
- **MCQ:** choose A–D → Submit → instant right/wrong with an explanation of why → New answer.
- **Written:** answer editor with italic, sub/superscript, symbols, equation editor, **Write** (handwriting canvas → text) and **Upload** (photo via QR code to phone or drag-and-drop; multi-page). Self-mark "How did you do? —/N" always available. "Mark my answer" → AI score chip, feedback tied to mark-scheme points, "Improve my answer", "Explain my feedback", feedback rating. First use shows an intro modal.
- **Question help:** Related notes (incl. video), Hint, Stepped breakdown. **Ask about question:** AI chat with the question and mark scheme as context.
- **View answer:** full-screen overlay with collapsed question, mark-scheme points with marks, "do not allow" notes, examiner tip, handwritten worked solution.
- **Guided practice** toggle: questions / score / topic progress stats, mixed question types, adaptive difficulty, help when stuck.

### 2.5 Past papers
- Tabs Papers by year / Questions by topic; filters Tier, Paper; years with "n/42 completed"; card: component name, session, tier, code, self-entered "Your score —/40", Question paper, Mark scheme, More downloads; note explaining 0610 vs 0970 grading.
- Clicking opens the raw PDF in a new tab (browser viewer). No reader, split view, annotation, timer or online solving.

### 2.6 Mock exams
- Sets A–H, each mirroring the real components (P1/P2 MCQ, P3/P4 theory, P6 ATP; Core/Extended); status, View paper, Download.
- Exam mode: cover page styled like a real paper (candidate boxes, date, duration, total marks, instructions), countdown (hideable), progress bar, one question per page, the same answer editor (some parts self-mark only), Back / Save and continue, 4-slide "ways to answer" onboarding, submit → review with AI, mark schemes or solutions; predicted grade.
- Submitted MCQ mock (10 Dec 2026, IGCSE Biology Set A Paper 1, 10 of 40 answered): the last question's "Save and finish" opens a "Confirm submission" dialog that does not mention the 30 unanswered questions. Results: a score gauge (3 / 40) with no grade, percentage or time used; "Recommendations" split into Weaker / Strong spec points, each opening the matching note in a dialog (topic video at the top) without leaving the results; a question-by-question marks table where unanswered and wrong both read 0 / 1; "Review paper" steps through one question per page (Back / Continue only, no navigator or "wrong only" filter), showing "You answered B", "Not quite" and the correct answer with a reason. Unanswered questions show only the correct answer and reason, with no "not answered" label. The mock list card then shows "Final result: 3 / 40", Review marks, and a ⋯ menu whose only action is "Resit mock". A predicted grade did not appear for the MCQ paper; theory papers were not submitted.

### 2.7 Target test (custom test builder)
- Step 1 topics (checkboxes), filterable by Weaker / Improving / Stronger / No score. Step 2 question types (MCQ, short, extended, calculation, diagram), difficulty (Easy → Very hard), length slider 5–120 min, timer toggle; Launch as PDF or Launch test (one question per page, "Answer and continue").

### 2.8 Flashcards
- Collections per topic; piles Still learning / Know / Revisit; card front/back, flip (click or Space), Know / Still learning, undo, shuffle, filters, full screen, link to the source note, AI "help with this card", list of all cards with hide-answers toggle.

### 2.9 Strengths & weaknesses
- Score per subtopic, sort weakest first, filters; each topic lists its notes and CTAs (Answer questions, Read the notes); a score unlocks after enough answers. Framed as Answer → Analyse → Improve. Feeds the target-test filters.

### 2.10 Study planner
- Wizard: courses → exam session per course (e.g. May/June 2027) → weekly availability (hours per weekday) → generated plan. Plan: goal card, week strip, daily tasks per course (resource type + minutes: notes 30, flashcards 15, questions 45), checkboxes, add task, edit plan, guided tour. Plan "updates as you progress".

### 2.11 Other surfaces
- Teachers: Test Builder (topic/difficulty filters, teacher-only questions, print-ready PDFs), classroom resources. Parents page. Learning hub articles, glossaries, wellbeing pages, solution banks, IELTS, ambassadors, scholarship, referral.
- Settings: Account (appearance, email notifications, email), Membership, Payment history.
- Plans observed (UK, 9 Dec 2026): free account; "Essential" annual (notes, questions, mocks, chat); "Premium" annual with 7-day trial (adds downloads, strengths & weaknesses, AI marking, custom tests, guided practice); monthly option; auto-renewing. **Reference only.**

### 2.12 UX to adopt vs avoid
- **Adopt:** course context everywhere; three-pane layout (app rail, topic tree, content) that collapses on small screens; progress shown on every list; resources cross-linked; self-mark fallback next to AI marking; one consistent question card across topic questions, tests and mocks; exam-faithful paper structure (components, tiers, codes).
- **Avoid:** stacked interruptions (intro modals on first AI use, rating pop-ups, tours over content); handing past papers off to raw PDFs; paywall surprises mid-task; dense side panels on phones.

---

## 3. QuickMark — audited feature map (MCQ solver reference)

Walkthrough 9 Dec 2026 as a guest, desktop.

- **Access:** guest mode practises everything except leaderboards/achievements; Google or email sign-in saves progress across devices. Disclaimer: not affiliated with the board; papers belong to rights holders; paper source credited on each session.
- **Navigation:** Practice — Past papers, Topicals (sign-in), Ranked (sign-in); Progress — Leaderboard, Statistics; Join with a code (8-char teacher assignment, 6-char ranked lobby). Header: saved questions, feedback, theme, sign-in.
- **Picker:** Board (IGCSE / O Level / AS & A Level) → Subject (with code) → Year → Session → Paper variant (Core/Extended); preview card "40 questions · 45 min"; Open paper; per-subject paper-progress grid (sign-in).
- **Loading:** "Extracting questions" with a % ring — questions are cropped from the original PDF on demand.
- **Session:** sticky header (subject · code, session · paper, source link), timer with pause, answered count, calculator, jump-to-question grid, pen (draw on the question), focus mode, settings (open QP/MS PDF, auto-advance, press-and-hold "flash reveal", per-option notes, column alignment), Submit. Question card: number, bookmark, Skip, "Mark out of syllabus", share, expand image, A–D buttons.
- **Marking:** paper mode marks at the end. Submit dialog shows % answered and unanswered warning (Review / Submit now). Result: per-question correct/incorrect with the key, AI explanations (sign-in), Try again, leaderboard rank for the paper (guests unranked), next-paper suggestion.
- **Other:** topical MCQs sorted by syllabus topic; ranked 1-v-1 on the same paper with trophies; teacher class code with live scores and no student accounts.

---

## 4. PapaCambridge plan

### 4.1 Free vs Pro (owner direction 9 Dec 2026 + proposals)

| Capability | Anonymous | Free account | Pro (exam-session pass) | Basis |
|---|---|---|---|---|
| Past papers, mark schemes, reports, thresholds, syllabuses; reader with split view and annotation | Yes (rights permitting) | + saved annotations, recorded scores | Same | Existing direction (PRODUCT) |
| **MCQ solver** (paper + practice modes, review, retry) | Yes, progress on device | + history, paper progress, topical MCQs, mistakes deck | + AI explanations if not free (open) | **Owner: free** |
| Revision notes (read online) | Yes | + completion tracking | + PDF download (proposed) | Proposed (SEO, mirrors SME) |
| Topical past papers (questions by topic, opened in their source paper) | Yes | Same | Same | **Owner: free** (1B.2) |
| **Interactive topical questions** (one at a time, mark scheme, worked answer) | Preview (open) | Preview (open) | **Yes** + AI marking, hints, stepped breakdown | **Owner: Pro** (1B.2); previews open |
| Flashcards | Preview | Yes + pile states | Same | Proposed; the 1B.4 prototype opens them to everyone |
| **Past-paper solving videos** | 1 sample per subject (proposed) | Same | **All** | **Owner: Pro** |
| **Notes videos and crash courses** | Previews | Previews | **All** (crash-course inclusion open) | **Owner: Pro** |
| **AI** (explain, hints, marking, guided practice) | No | No (maybe a small trial, open) | **Yes**, with caps and safeguards | **Owner: Pro** |
| Mock exams (exam mode + review) | No | Self-mark only (proposed) | + AI marking, predicted grade (only if defensible) | Proposed |
| Custom tests, strengths & weaknesses, study planner | No | Planner basic? | Yes | Open |
| Study packs (topical packs included) | As today (1A.4) | | **Not included**, sold separately | **Owner** (1B.2) |
| Courses sold separately | As today (1A.5) | | Inclusion/discount open | Open (PRODUCT) |

Pro is a one-time exam-session pass that never auto-renews: each configured package (e.g. June 2027 session) ends on its own date, included, whatever the purchase day, with visible package name and expiry (1B.2; replaced the 1A.6 durations). No trials that convert into charges. Overlap, upgrade, early repurchase, stacking and refunds are open.

### 4.2 Feature catalogue and parity mapping

| # | Feature | Reference | PapaCambridge today | Plan |
|---|---|---|---|---|
| 1 | Board → level → subject → syllabus catalogue, subject hub | SME level page, course hub | 1A.2 discovery under `/boards/[board]/[qualification]/[subject]` | Add syllabus/spec code chips, "add to my subjects", resource cards with Study/Practice/Diagnose grouping, progress summary |
| 2 | Learner home, my subjects, jump back in | SME dashboard | Not built (1B) | 1B |
| 3 | Revision notes with topic tree, progress, tips, cross-links | SME notes | 1A.4 synthetic notes pages; 1B.4 shared note renderer (approved, on `main`) | Upgrade page anatomy (§4.4) |
| 4 | Topic questions (MCQ + written), difficulty, navigator, save, mark scheme, worked answer | SME exam questions | Topical *papers* (1A.4); 1B.4 Pro question workspace prototype (approved, on `main`) | New question-level experience |
| 5 | **MCQ solver** | QuickMark | 1B.3 prototype (approved, on `main`) | New, free (§4.3 A) |
| 6 | Past papers + reader + split view + annotate | SME (weak) | **1A.3 built** | Add record score, completion, "Solve online" (MCQ), "Watch solution" (Pro) |
| 7 | **Past-paper solving videos** | — (SME has topic videos only) | Video player (1A.5) | New, Pro (§4.3 B) |
| 8 | **Notes and crash-course videos** | SME note videos | Courses + player (1A.5) | New surfaces, Pro (§4.3 C) |
| 9 | **AI** study assistant, marking, hints | SME AI tools | Assistant panel mock (1A.6); contextual assistant, graded hints and sample answer feedback across notes, questions, MCQs, reader and videos, no AI (1B.7 prototype, approved 10 Dec 2026) | Pro (§4.3 D) |
| 10 | Flashcards | SME flashcards | 1B.4 prototype (approved, on `main`) | New |
| 11 | Mock exams (exam mode) | SME mocks | 1B.8 prototype: synthetic sample mocks for Physics 0625 and Biology 0610 (approved, on `main`) | Real mocks, tiers and grade thresholds open |
| 12 | Custom test builder | SME target test | 1B.8 prototype from existing sample questions (approved, on `main`); 1B.9 adds topics chosen by progress (approved, on `main`) | PDF open |
| 13 | Strengths & weaknesses | SME | 1B.9 prototype from the tab's own marked answers: My Progress, per-subject progress, unified Mistakes Center (approved, on `main`) | Tier, account sync |
| 14 | Study planner | SME | 1B.9 deterministic weekly planner prototype (approved, on `main`) | Tier, account sync, reminders |
| 15 | Saved items, in-subject search | SME, QuickMark | Global search (1A.1) | 1B |
| 16 | Teacher class codes, test builder | QuickMark, SME | — | Later; needs role approval |
| 17 | Leaderboards, ranked matches | QuickMark | — | Not in scope until a minors' safety review |
| 18 | Settings, Pro status/expiry, orders | SME settings | 1A.6/1A.7 screens | 1B |

### 4.3 Owner-named features — specs

#### A. Free MCQ solver
- **Entry points:** `/mcq` landing; subject hub card; "Solve online" on MCQ components in the past-paper list (1A.3); reader toolbar on an MCQ paper; MCQ results → next paper.
- **Picker:** board → level → subject (code) → year → session → variant, remembered per device; deep link per paper (shape to decide, e.g. under the subject: `…/[subject]/mcq/[paper]`). Shows question count, duration, attempts so far.
- **Modes:** *Practice* (instant check per question with explanation; default for learning), *Exam* (timed, marked at the end), *Topical* (questions across years by syllabus topic; needs tagging), *Mistakes* (retry wrong answers), *Saved*.
- **Session:** question rendered as a crop of the original paper (later: typeset text for accessibility), large A–D targets, keys 1–4/A–D, flag/skip, "not in current syllabus" marker, jump grid, timer with pause (practice only), scratch pen over the question, focus mode, auto-advance toggle, open the original QP/MS in our reader (split view), calculator only when the paper allows.
- **Results:** score, time, per-question review (your answer, key, explanation, related note, Pro solution-video timestamp), retry wrong only, next paper. Estimated grade only from published thresholds and labelled as an estimate.
- **Guest vs account:** guests practise fully with progress on the device and a non-blocking prompt to save; accounts get history, per-subject paper grid and topic statistics (feeds item 13).
- **Content pipeline:** QP + MS PDF → automatic question segmentation (crop boxes) + answer-key parse → human verification in admin (crops, keys, topic tags, syllabus flags, alt text) → versioned publish. Attempts record the content version.
- **Integrity (PRODUCT §5):** marking is server-side; exam-mode keys are never sent to the client before submit; practice mode checks one question at a time; duplicate submits are idempotent; responses survive refresh.
- **1B.3 prototype (9 Dec 2026, approved and on `main`; STATUS):** routes `/mcq`, `/mcq/[board]/[qualification]/[subject]` (picker), `…/[paper]` (start), `…/practice` (topic, mistakes and saved sets), `…/solve?attempt=`, `…/results?attempt=`, `/mcq/history`, `/mcq/mistakes`, `/mcq/saved`. Synthetic typeset questions, not crops; keys checked in the browser for practice only (production: server). Not built: "not in current syllabus" marker, per-device picker memory, paper grid statistics, grade estimates, solution videos and AI (Pro, 1B.6 and 1B.7).
- **Explanations:** prefer written, reviewed explanations stored as content (cheap, safe, free); AI explanations only as a Pro add-on under §4.3 D.
- **Out of first scope:** ranked matches, public leaderboards, teacher codes.

#### B. Past-paper solving videos (Pro)
- One video per paper (or per question for long papers) with **chapters per question**, so every surface can deep-link to "Q7 at 12:30".
- Surfaces: badge in past-paper lists; "Watch solution" in the reader (side panel or picture-in-picture next to the paper, phone: sheet); per-question link in MCQ results and topic questions; subject hub "Solved papers" shelf.
- Player: reuse 1A.5 (captions, transcript, speed, resume, keyboard). Signed, entitlement-checked delivery (Phase 6).
- Free preview: one sample paper or first question per subject (proposed).
- Needs: presenters, recording spec, coverage priority (most-attempted papers first), chapter tagging tool, QA.

#### C. Notes and crash-course videos (Pro)
- **Notes videos:** a short topic video at the top of each revision note and in "Question help → related"; locked with a clear Pro label and preview where allowed.
- **Crash courses:** use the existing course system (catalogue, detail, curriculum, player, progress) as a "Crash course" category per subject; lessons link to notes, topic questions and MCQ sets. Whether Pro includes all crash courses or they are also sold separately is open.
- Cross-link graph: note ↔ video ↔ topic questions ↔ flashcards ↔ MCQ topical set.
- **1B.6 prototype (10 Dec 2026, approved and on `main`; STATUS):** B and C as surfaces of the existing reader, MCQ, topic workspace and course player (no separate library or player): listing "Video solution · Pro" links, a reader solution panel with chapters per question, "Watch solution" in MCQ and topical review and the MCQ results list, a topic Video view beside its note, crash-course lessons that reuse the same video records, Home "Continue watching", My Library video history and `/learn/subjects/…/videos`. 8 synthetic videos on 3 local sample clips. Open: presenters, coverage, free previews (none in the prototype), whether Pro includes crash courses (the `pro-included` seam stays unused).

#### D. AI (Pro)
Order of delivery by value and risk:
1. **Explain on a note** — definitions, summary, common mistakes, exam tips; grounded only in our note.
2. **Question help** — hint, stepped breakdown, "ask about this question"; grounded in the question and mark scheme; does not reveal the full answer unless the learner opens it.
3. **Answer marking** — typed answers first, then equations, then handwriting/photo; per mark-point awarded/missed, how to improve; always labelled "AI estimate — check the mark scheme"; self-mark stays available; feedback rating.
4. **Guided study / adaptive practice** — later.
- Guardrails before launch: age and consent policy; no AI for minors without reviewed safeguards; no student identifiers sent to the provider; per-user daily caps and rate limits; retention policy; per-subject evaluation set vs human marks with a published accuracy threshold; report/escalation button; server-side only. Provider and model are a Phase 7 decision.
- UI: the 1A.6 study assistant (dock / overlay / phone full screen) becomes the single AI surface across notes, questions, reader and mocks — no second chat design.

### 4.4 Core learning features (non-AI) — short specs
- **Revision note page:** topic tree with progress, exam code, author/reviewer (real people only), updated date, optional video (Pro), content blocks (definition, diagram, table, worked example, examiner-style tip, common mistakes), related links, helpful yes/no, next note, "practise this topic" (topic questions, MCQ topical, flashcards). Auto-complete on read; manual toggle.
- **Topic questions:** per subtopic, grouped by the board's paper types, difficulty tabs, navigator with state, save, full screen; MCQ instant check; written answer box + self-mark; mark scheme and worked answer; question help (related notes free; hints/AI Pro).
- **Flashcards:** decks per topic, flip, Know / Still learning, undo, shuffle, keyboard, link to source note; simple spaced repetition later.
- **Mock exams:** exam-faithful cover page, timer, paginated questions, save and resume, submit → review (self-mark; AI marking Pro).
- **Custom tests:** topics (filter by weak/strong), question types, difficulty, length, timer; online or PDF (download rules per rights).
- **1B.8 prototype, beyond the reference:** marks reported by source (MCQ key, own marks, labelled estimates that never count) and unmarked answers never counted as wrong; a resit compared only with the same version; untimed retries of lost or unanswered questions; the builder shows live counts per choice and says plainly when fewer questions match, keeps shared-stimulus questions together, and reopens a saved test with the same questions (Take again) or its settings (Build similar). Not built: PDF. Weak/strong topic choice added in 1B.9.
- **Strengths & weaknesses:** per-topic score from attempts (MCQ, topic questions, mocks) with a minimum-answers threshold; drives custom tests and the planner.
- **Study planner:** subjects → exam session → weekly hours → daily tasks across notes, questions, MCQ, flashcards; check off; re-plan when behind.
- **1B.9 prototype, beyond the reference:** categories need marked answers to 3 different questions and are never grades; unanswered and unmarked answers count nowhere; one mistake list across MCQ, topical questions, mocks, custom tests and retries; planner tasks show whether the records or the student's tick marked them done, never exceed the day's free time, say what didn't fit, and replan only after a preview. Not built: drag and drop (a Day field moves tasks), reminders, account sync.

### 4.5 Learner shell and navigation (Phase 1B)
- Left rail (collapsible; bottom bar or drawer on phones). As built in 1B.1: Home, My subjects, Study planner, My progress, My Library (products, courses, saved, recent), PapaCambridge Pro, Settings; study tools live in each subject workspace (UI_GUIDELINES).
- Inside a subject: Overview, Revision notes, Topic questions, MCQ practice, Past papers, Mock exams, Flashcards, Videos (Pro), Progress. Board context kept in the URL as today.
- Resource pages use a three-pane layout (rail, topic tree, content) that collapses to one pane with a topic sheet on phones; the AI assistant docks right on wide screens. Built in 1B.2 as the topic workspace (`/learn/subjects/…/topics/[topic]?view=&sub=`): collapsible topic and subtopic list beside the content, a Topics drawer and Notes / Video / Questions on phones, with the topic, subtopic and view kept in the URL so switching keeps the place. Resources there are sample or planned states only.

### 4.6 Content and data model (Phase 2+, high level)
Board; Qualification; Subject; Syllabus (version, codes, first/last exam); Topic tree (stable topic and subtopic ids shared by every resource, progress and AI context; sample trees and the board-version hook exist since 1B.2, BLUEPRINT); Document (QP, MS, ER, GT, insert); Paper (component, variant, session, tier, duration, max marks); Question (source paper or original, type, marks, difficulty, topic tags, assets, version); Mark-scheme points / MCQ key; Note (version, author, reviewer); Flashcard deck/card; Video (paper/question/topic/lesson, chapters, captions); Course/Section/Lesson; Attempt + Response (content version, timing); Progress (note read, card pile); Study plan + tasks; Entitlement (Pro session package and pass, purchases); AI interaction (minimal, retention-limited).
Admin (Phase 1C): content import, MCQ crop and key verification, topic tagging, note editor with review workflow, video upload and chapter tagging, versioned publish, rights ledger per document.

### 4.7 Phasing (superseded 9 Dec 2026)
The owner's 1B.1 brief replaced this section's proposed steps with the sequence in DEVELOPMENT_PLAN (1B.1–1B.11, then 1C admin including content production and review). Mapping from the old proposal: 1A.8 MCQ solver → 1B.3 (inside the portal, guests and signed-in students); old 1B.1 → 1B.1; old 1B.2 → 1B.2 and 1B.9; old 1B.3 videos → 1B.6; old 1B.4 AI mocks → 1B.7; old 1B.5 flashcards, custom tests, mocks → 1B.4 and 1B.8; old 1B.6 planner → 1B.9. Engineering (2–7) is unchanged, with the MCQ engine (server marking, attempts) in the paper slice.

### 4.8 Decisions needed from the owner
1. Confirm the rest of the Free/Pro table in §4.1 (written notes, flashcards free? previews of interactive topical questions? mocks, custom tests, strengths & weaknesses, planner, downloads Pro?).
2. MCQ solver launch scope: boards/subjects (suggest CAIE IGCSE, O Level, AS/A Level sciences, economics, accounting first), default mode, whether written explanations are free, and whether leaderboards/ranked are ever wanted.
3. Content production: who writes notes, topic questions, mark-scheme points, flashcards and MCQ explanations; review process; "examiner-written" may only be claimed if true.
4. Videos: who records solving videos and crash courses, coverage priority, free previews, whether crash courses are inside Pro.
5. AI: minimum age and consent, provider, daily caps/budget, which capabilities ship first, handwriting/photo upload.
6. Rights: interactive display of board past-paper questions, solution videos of board papers, download rules.
7. ~~Where 1A.8 goes~~: resolved 9 Dec 2026, the MCQ solver is 1B.3 and notes/questions 1B.4 (DEVELOPMENT_PLAN).
8. Teacher features (class codes, test builder): timing and role approval.

### 4.9 Naming
Use our own names: "Study assistant" (existing), "Check my answer" or "Mark my answer" (generic), "MCQ practice", "Solved papers", "Crash courses". No reference product names, badges or game terms (e.g. trophies).

---

## Appendix — audit notes
- **Tested (SME, signed in):** dashboard, header menus, level page, course hub, notes index and page, AI explain panel, guided study (first steps), topic-question MCQ and written answer with AI marking, question help (related, stepped breakdown), view answer, guided-practice entry, past-paper list and paper link, mock exam start and answering screen, target-test builder and launch, flashcards, strengths & weaknesses, study-plan wizard and plan, AI tools page, teacher test-builder page, settings and membership. **Logged out:** pricing page, note and question pages.
- **Not tested:** handwriting and photo upload marking, theory-paper mock submission and predicted grade, completing a guided study, teacher dashboard, real phones, IELTS.
- **Follow-up 10 Dec 2026 (same account, which shows the "For Teachers" header):** submitted one MCQ mock (§2.6). Signed-in narrow layout, checked in a Chrome window at its 500 px minimum width:
  - **Navigation:** a header with logo, search and menu. A bottom tab bar changes by page: Dashboard / Study plan / Profile / Settings on the dashboard, Course / Study tools / All topics on resource pages.
  - **Notes:** single column with the author and reviewer byline. A "Guided study" card sits above the content, and a floating "Help me understand" AI button shrinks to an icon on scroll. The topic video is a click-to-load 16:9 placeholder at the top of the note content.
  - **Topic questions:** Easy / Medium / Hard tabs, a question-number grid with done badges, a Guided practice toggle and Download PDFs. Each question card has Save, a large figure, then A–D answer circles, "New answer" and an explanation.
  - **Flashcards:** Still learning / Know counters. The card is taller than the screen, so you scroll to reach the rating buttons, which are emoji only with no text. Undo, Shuffle, Full screen and "Help with this card".
- **Changes made on the test account:** added IGCSE Biology (CIE) to its courses, created a study plan (May/June 2027, 2 h on weekdays), answered two practice questions, started one mock exam and one target test; on 10 Dec 2026 submitted IGCSE Biology mock Set A Paper 1 (score 3 / 40 recorded on the account). Cookie consent: opted out of sale/sharing.
- **QuickMark (guest):** answered two questions on 0625/11 May/June 2026 and submitted; chose essential cookies only.
