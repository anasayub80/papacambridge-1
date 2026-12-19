/*
 * Policy page layouts (Phase 1A.7D). These are DRAFT LAYOUTS, not legal text: no legal entity,
 * jurisdiction, contact address, retention period or right has been decided or reviewed. Each
 * section states only confirmed facts (docs/PRODUCT.md) or what this preview actually does, and
 * otherwise says that the text awaits legal review. Never present these as policies in force.
 */

import { listNames, STUDENT_PLANS } from "./pricing";
import { PLAN_ACCESS_UNTIL, STUDENT_PLAN_TIERS } from "./student-plans";

export type LegalDocId = "terms" | "privacy" | "refunds" | "cookies";

/** Plan names from the plan configuration, so the drafts never name a plan the plans page doesn't. */
const PLAN_NAMES = listNames(STUDENT_PLAN_TIERS.map((tier) => tier.name));

export interface LegalSection {
  readonly heading: string;
  readonly body: readonly string[];
  readonly list?: readonly string[];
  /** The section's wording depends on legal review or an owner decision. */
  readonly pending?: boolean;
}

export interface LegalDoc {
  readonly id: LegalDocId;
  readonly title: string;
  readonly navLabel: string;
  readonly summary: string;
  readonly sections: readonly LegalSection[];
}

const AWAITING = "To be written with legal review. Nothing in this section applies yet.";

/** Everything this preview keeps in the browser. Nothing is sent anywhere; no cookies are set. */
export interface StorageEntry {
  readonly key: string;
  readonly purpose: string;
  readonly where: "Local storage" | "Session storage";
  readonly lasts: string;
}

const UNTIL_CLEARED = "Until you clear site data";
const UNTIL_TAB_CLOSES = "Until the tab closes";

export const PREVIEW_STORAGE: readonly StorageEntry[] = [
  { key: "pc_theme_preference", purpose: "Light, dark or system colour theme", where: "Local storage", lasts: UNTIL_CLEARED },
  { key: "pc_selected_board", purpose: "The exam board you chose", where: "Local storage", lasts: UNTIL_CLEARED },
  { key: "pc_recent_qualifications", purpose: "The qualification you last browsed on each board", where: "Local storage", lasts: UNTIL_CLEARED },
  { key: "pc_reader_pages", purpose: "The reader's page colour", where: "Local storage", lasts: UNTIL_CLEARED },
  { key: "pc_annotations_v1:…", purpose: "Your marks on a paper or a question, and handwritten answers and rough work, one entry per document or question part. Drawings on a past paper you answer online stay on this device with that attempt (local storage) until the attempt is removed", where: "Session storage", lasts: UNTIL_TAB_CLOSES },
  { key: "pc_paper_attempts_v1", purpose: "Past papers you answer online: your answers, the parts you checked and the marks you gave yourself, so you can resume later on this device", where: "Local storage", lasts: UNTIL_CLEARED },
  { key: "pc_course_proto_v1:…", purpose: "Lesson progress and notes in the course player prototype", where: "Session storage", lasts: UNTIL_TAB_CLOSES },
  { key: "pc_player_prefs", purpose: "Video player volume, speed and captions", where: "Session storage", lasts: UNTIL_TAB_CLOSES },
  { key: "pc_cart_v2", purpose: "Sample items in your cart, with the options chosen for each product", where: "Session storage", lasts: UNTIL_TAB_CLOSES },
  { key: "pc_cart_v1", purpose: "A cart saved by an earlier version of the site: moved into the current cart once, then removed", where: "Session storage", lasts: UNTIL_TAB_CLOSES },
  { key: "pc_wishlist_v1", purpose: "Products, courses, questions, revision notes and flashcards you saved", where: "Session storage", lasts: UNTIL_TAB_CLOSES },
  { key: "pc_mcq_attempts_v1", purpose: "Multiple-choice attempts: answers, flags, notes, time and results", where: "Session storage", lasts: UNTIL_TAB_CLOSES },
  { key: "pc_mcq_prefs", purpose: "The multiple-choice workspace's view, zoom and panel choices", where: "Local storage", lasts: UNTIL_CLEARED },
  { key: "pc_note_progress_v1", purpose: "Revision note sections you've read, notes marked complete and where you stopped", where: "Session storage", lasts: UNTIL_TAB_CLOSES },
  { key: "pc_topic_practice_v1", purpose: "Topical question sets: answers, marks you gave yourself, flags, rough notes and position", where: "Session storage", lasts: UNTIL_TAB_CLOSES },
  { key: "pc_exam_attempts_v1", purpose: "Mock exam and custom test attempts: answers, flags, rough notes, the timer, and the key's and your own marks", where: "Session storage", lasts: UNTIL_TAB_CLOSES },
  { key: "pc_custom_tests_v1", purpose: "Custom tests you built and practice retries: the questions chosen and the settings", where: "Session storage", lasts: UNTIL_TAB_CLOSES },
  { key: "pc_study_plan_v1", purpose: "Your study plan: subjects, the exam dates you entered, your free time each week, and planned tasks you added, moved or ticked", where: "Session storage", lasts: UNTIL_TAB_CLOSES },
  { key: "pc_video_progress_v1", purpose: "Where you stopped in each video, the parts you've watched and which videos you finished", where: "Session storage", lasts: UNTIL_TAB_CLOSES },
  { key: "pc_flashcards_v1", purpose: "Flashcard rounds and your Know it / Still learning ratings", where: "Session storage", lasts: UNTIL_TAB_CLOSES },
  { key: "pc_study_prefs", purpose: "Study choices: marking note sections read as you scroll, and the question view", where: "Local storage", lasts: UNTIL_CLEARED },
  { key: "pc_demo_account_v1", purpose: "The demo account's name and example email", where: "Session storage", lasts: UNTIL_TAB_CLOSES },
  { key: "pc_demo_identities_v1", purpose: "The display name and example email each demo account uses after a change in Settings, so its study records stay with it", where: "Session storage", lasts: UNTIL_TAB_CLOSES },
  { key: "pc_demo_owned_v1", purpose: "Review builds with sample data only: the cart's “already owned” test scenario", where: "Session storage", lasts: UNTIL_TAB_CLOSES },
  { key: "pc_free_use_v1", purpose: "Review builds with sample data only: the past papers and topics you opened against the sample free access limits", where: "Session storage", lasts: UNTIL_TAB_CLOSES },
  { key: "pc_ai_marking_fixtures_v1", purpose: "Review builds with sample data only: which sample purchases Answer Online’s AI marking uses", where: "Session storage", lasts: UNTIL_TAB_CLOSES },
  { key: "pc_demo_order_v1", purpose: "The last demo order, for its confirmation page", where: "Session storage", lasts: UNTIL_TAB_CLOSES },
  { key: "pc_learner_profiles_v1", purpose: "Exam board, qualification and subjects chosen in the learner area", where: "Session storage", lasts: UNTIL_TAB_CLOSES },
  { key: "pc_learner_draft_v1", purpose: "Choices made so far in the learner area's welcome steps", where: "Session storage", lasts: UNTIL_TAB_CLOSES },
  { key: "pc_learner_fixtures_v1", purpose: "Review builds with sample data only: which sample state the learner area prototype is showing", where: "Session storage", lasts: UNTIL_TAB_CLOSES },
  { key: "pc_admin_preview_v1", purpose: "Development builds only: the role and sample state the admin prototype is previewing", where: "Session storage", lasts: UNTIL_TAB_CLOSES },
  { key: "pc_admin_sidebar", purpose: "Development builds only: whether the admin prototype's sidebar is collapsed", where: "Local storage", lasts: UNTIL_CLEARED },
  { key: "pc_parent_preview_v1", purpose: "Review builds with sample data only: which sample guardian scenario and section state the Parent / Guardian prototype is showing", where: "Session storage", lasts: UNTIL_TAB_CLOSES },
  {
    key: "pc_guardian_invites_v1",
    // Phase 1B.12B: every build records which demo account ordered; only builds with the student's side
    // (the Parent / Guardian prototype) can cancel an invitation.
    purpose: `Review builds only: the parent or guardian invitation a demo Student Plan order made, which demo account made it${
      process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1" ? " and whether it was cancelled" : ""
    }, so its email preview and invitation page can open (nothing is sent)`,
    where: "Session storage",
    lasts: UNTIL_TAB_CLOSES,
  },
  // Phase 1B.12B: only listed in builds with the Parent / Guardian prototype, the only builds that write it.
  ...(process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"
    ? ([
        {
          key: "pc_guardian_links_v1",
          purpose: "Review builds only: each demo account's parent and guardian requests, link codes and links on the student's side (nothing is sent or linked)",
          where: "Session storage",
          lasts: UNTIL_TAB_CLOSES,
        },
      ] satisfies StorageEntry[])
    : []),
];

export const LEGAL_DOCS: readonly LegalDoc[] = [
  {
    id: "terms",
    title: "Terms of use",
    navLabel: "Terms",
    summary: "The layout for PapaCambridge's terms of use. The wording has not been written or reviewed.",
    sections: [
      { heading: "About these terms", body: [AWAITING], pending: true },
      {
        heading: "Who can use PapaCambridge",
        body: ["Age requirements, parental consent and supported countries are not decided. " + AWAITING],
        pending: true,
      },
      {
        heading: "Accounts",
        body: [
          "Browsing never requires an account. An account is needed only for things that belong to you, such as purchases and saved progress.",
          "Account rules, security responsibilities and closure are not written yet. " + AWAITING,
        ],
        pending: true,
      },
      {
        // Student Plans replaced the PapaCambridge Pro exam-session pass (Batch 4B, owner decision D1c,
        // 15 Dec 2026): only the product name and model changed, from confirmed facts (docs/PRODUCT.md).
        // One subject per plan: owner, 16 Dec 2026.
        heading: `Purchases and ${STUDENT_PLANS}`,
        body: [
          `${STUDENT_PLANS} (${PLAN_NAMES}) are each for one subject at one exam board and level. Each is a one-time payment, with access until ${PLAN_ACCESS_UNTIL}. They do not renew automatically and there is no recurring billing.`,
          "Prices and currencies for products and courses, taxes, board coverage and how long course access lasts are not decided.",
        ],
        pending: true,
      },
      { heading: "Content and acceptable use", body: ["Content rights for each board and document are being confirmed. " + AWAITING], pending: true },
      { heading: "Changes to these terms", body: [AWAITING], pending: true },
      { heading: "Contact", body: ["A support contact has not been decided. Until then, the contact form in this preview sends nothing."], pending: true },
    ],
  },
  {
    id: "privacy",
    title: "Privacy notice",
    navLabel: "Privacy",
    summary: "The layout for PapaCambridge's privacy notice, and what this preview keeps in your browser.",
    sections: [
      { heading: "Who we are", body: ["The legal entity responsible for PapaCambridge has not been confirmed. " + AWAITING], pending: true },
      {
        heading: "What this preview stores",
        body: [
          "This preview has no server, accounts or analytics. It sends nothing you type anywhere. It keeps a few preferences and sample items in your own browser; the cookie notice lists each one.",
        ],
      },
      {
        heading: "What the live service would collect",
        body: [
          "The aim is to collect only what a feature needs. The preview's account screens ask for an email address and password only, and never for a date of birth, school or phone number.",
          "What the live service collects, why, and for how long, is not decided. " + AWAITING,
        ],
        pending: true,
      },
      {
        heading: "Children and young people",
        body: ["Age groups, parental consent and safeguarding obligations are open decisions. " + AWAITING],
        pending: true,
      },
      {
        heading: "Service providers",
        body: ["No payment, email, hosting, analytics or AI providers have been chosen, so none are named here."],
        pending: true,
      },
      { heading: "Your rights", body: [AWAITING], pending: true },
      { heading: "Contact", body: ["A privacy contact has not been decided."], pending: true },
    ],
  },
  {
    id: "refunds",
    title: "Refund policy",
    navLabel: "Refunds",
    summary: "The layout for PapaCambridge's refund policy. No refund terms have been decided.",
    sections: [
      { heading: "Scope", body: [AWAITING], pending: true },
      {
        heading: "Digital products",
        body: ["Product formats and delivery are not decided, so refund rules for digital items are not written. " + AWAITING],
        pending: true,
      },
      {
        heading: "Printed items",
        body: ["Whether printed items are offered, and their delivery and returns, are not decided. " + AWAITING],
        pending: true,
      },
      {
        heading: STUDENT_PLANS,
        body: [
          `${STUDENT_PLANS} never renew automatically, so there is never an unexpected renewal charge to refund.`,
          `Refund rules for ${STUDENT_PLANS}, and what happens if a plan is bought while another is still running, are not decided.`,
        ],
        pending: true,
      },
      { heading: "Courses", body: ["Course pricing and access length are not decided. " + AWAITING], pending: true },
      { heading: "How to ask for a refund", body: ["The support channel has not been decided."], pending: true },
    ],
  },
  {
    id: "cookies",
    title: "Cookie notice",
    navLabel: "Cookies",
    summary: "What this preview keeps in your browser, and why there is no cookie banner.",
    sections: [
      {
        heading: "Cookies in this preview",
        body: [
          "This preview sets no cookies, has no analytics or advertising, and loads no third-party trackers.",
          "So that settings and sample items survive a page change, it uses your browser's local and session storage. Session storage is cleared when you close the tab.",
        ],
      },
      {
        heading: "What is stored",
        body: ["Every item, its purpose and how long it lasts are listed below. You can clear them at any time from your browser's site settings."],
      },
      {
        heading: "Why there is no consent banner",
        body: [
          "Nothing here is used for tracking, so the preview doesn't show a consent banner. Whether the live service needs one depends on the providers it uses and on legal review.",
        ],
        pending: true,
      },
      { heading: "Changes", body: ["This list is updated whenever the preview starts storing something new."] },
    ],
  },
];

export function getLegalDoc(id: string): LegalDoc | undefined {
  return LEGAL_DOCS.find((doc) => doc.id === id);
}
