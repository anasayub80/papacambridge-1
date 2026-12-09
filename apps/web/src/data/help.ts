import type { FaqItem } from "@/components/pro/pro-faq";
import { routes } from "@/lib/routes";

/*
 * Help centre questions (Phase 1A.7D). Answers describe only what this preview actually does or
 * what the owner has confirmed (docs/PRODUCT.md). Anything that depends on an open decision says
 * so and carries `undecided`, which shows a "Not decided" tag. No support hours, response times,
 * contact addresses, prices or policies are stated, because none are decided.
 */

export type HelpCategoryId =
  | "finding-resources"
  | "past-paper-viewer"
  | "study-packs"
  | "courses"
  | "pro"
  | "account"
  | "orders";

export interface HelpCategory {
  readonly id: HelpCategoryId;
  readonly title: string;
  readonly summary: string;
  /** The contact form topic that matches this category. */
  readonly topic: string;
  readonly items: readonly FaqItem[];
}

export const HELP_CATEGORIES: readonly HelpCategory[] = [
  {
    id: "finding-resources",
    title: "Finding resources",
    summary: "Exam boards, subjects, search and the study library.",
    topic: "resources",
    items: [
      {
        id: "choose-board",
        q: "How do I choose my exam board?",
        a: "Use the board button in the header. PapaCambridge remembers the board you pick on this device and shows its subjects, papers and library first. You can switch at any time; switching never signs you in or out.",
        link: { href: routes.boards(), label: "See all exam boards" },
      },
      {
        id: "find-subject",
        q: "How do I find a subject or a syllabus code?",
        a: "Search from the header with a subject name or a code such as 0580. Results can be narrowed to one board or one kind of resource. From a subject page you can open its past papers, topical papers, notes, syllabus and related courses where they exist.",
        link: { href: routes.search(), label: "Open search" },
      },
      {
        id: "need-account",
        q: "Do I need an account to browse?",
        a: "No. Boards, subjects, past papers, the reader and the study library all open without an account. An account will only be needed for things that belong to you, such as purchases and saved progress.",
      },
      {
        id: "missing-subject",
        q: "Why can't I find my subject?",
        a: "This preview shows sample subjects only. Which boards, subjects and documents launch is still being confirmed, so a missing subject here doesn't mean it won't be available.",
        undecided: true,
      },
    ],
  },
  {
    id: "past-paper-viewer",
    title: "Past paper viewer",
    summary: "Reading, comparing and annotating papers.",
    topic: "viewer",
    items: [
      {
        id: "open-paper",
        q: "How do I open a past paper?",
        a: "Open your subject, choose Yearly past papers, then pick a session and a document. The reader opens the paper with page navigation, zoom and search, and lets you switch to the other documents from the same session, such as the mark scheme.",
      },
      {
        id: "annotate",
        q: "Can I write on a paper?",
        a: "Yes. The reader has annotation tools, including a pen and highlighter with colour and stroke width. In this preview your marks are kept in this browser tab only; how annotations are saved to an account and exported is not decided yet.",
        undecided: true,
      },
      {
        id: "download-print",
        q: "Can I download or print papers?",
        a: "Downloading and printing depend on the rights for each document, which are still being confirmed. This preview doesn't offer downloads.",
        undecided: true,
      },
    ],
  },
  {
    id: "study-packs",
    title: "Products and study packs",
    summary: "Predicted, solved, topical and practice packs, notes and books.",
    topic: "products",
    items: [
      {
        id: "pack-contents",
        q: "What is in a study pack?",
        a: "Each pack page lists its papers or parts, its subject and code, and the options you can choose. Packs in this preview are samples: their contents, formats and prices are placeholders.",
        link: { href: routes.products(), label: "Browse study packs" },
      },
      {
        id: "pack-format",
        q: "Are packs digital or printed?",
        a: "Formats and delivery for each product haven't been decided. Some products may be digital and some printed; the cart and checkout show a delivery step only when a printed item is in the cart.",
        undecided: true,
      },
      {
        id: "wishlist",
        q: "Can I save a pack for later?",
        a: "Yes. Use Save on a study pack or course and it appears in your wishlist, grouped by exam board. In this preview the wishlist is kept in this browser tab only.",
        link: { href: routes.wishlist(), label: "Open your wishlist" },
      },
    ],
  },
  {
    id: "courses",
    title: "Courses",
    summary: "Past-paper solving and crash courses.",
    topic: "courses",
    items: [
      {
        id: "course-types",
        q: "What kinds of courses are there?",
        a: "Past-paper solving courses and crash courses. Each course page shows a preview video, a description and the full list of sections and lessons, with free previews marked.",
        link: { href: routes.courses(), label: "Explore courses" },
      },
      {
        id: "course-access",
        q: "How long do I keep access to a course?",
        a: "Course pricing, how long access lasts and whether Pro includes courses are not decided yet.",
        undecided: true,
      },
    ],
  },
  {
    id: "pro",
    title: "PapaCambridge Pro",
    summary: "A one-time pass for your exam session, with no automatic renewal.",
    topic: "pro",
    items: [
      {
        id: "pro-renew",
        q: "Does Pro renew automatically?",
        a: "No. Pro is a one-time purchase of an exam-session pass. It lasts until that session's date and never renews or charges you again on its own. You can choose another session if you want to.",
        link: { href: routes.pro(), label: "About Pro" },
      },
      {
        id: "pro-includes",
        q: "What does Pro include, and what does it cost?",
        a: "Four benefits: past-paper solving videos, notes and crash courses, AI study tools and topical past-paper questions. They are planned for later phases and not available yet. Which sessions are sold, which boards they cover, and their prices and currency are not decided. The Pro page in this preview uses sample sessions.",
        undecided: true,
      },
      {
        id: "pro-extend",
        q: "Can I extend Pro or buy another session?",
        a: "Pro is never extended: each session pass ends on its own date, whenever you bought it. A later session gives access until that session's date. Whether you can buy one while a pass is still running, and how overlaps, upgrades and refunds work, is not decided yet.",
        undecided: true,
      },
    ],
  },
  {
    id: "account",
    title: "Account access",
    summary: "Signing in, passwords and email verification.",
    topic: "account",
    items: [
      {
        id: "sign-in",
        q: "How do I sign in?",
        a: "With your email address and password. Other ways to sign in are not decided. In this preview accounts are demos: only example addresses such as student@example.com work, and nothing is stored on a server.",
        link: { href: routes.signIn(), label: "Go to sign in" },
      },
      {
        id: "forgot",
        q: "I forgot my password. What do I do?",
        a: "Use Forgot password on the sign-in screen and we'll email a reset link. The link works once and for a limited time. In this preview no email is sent; the demo link appears on screen instead.",
        link: { href: routes.forgotPassword(), label: "Reset your password" },
      },
      {
        id: "verify",
        q: "Why do I need to verify my email?",
        a: "Verifying shows the address is yours, so receipts and password resets reach you. If a verification link has expired, ask for a new one from the verification screen.",
      },
      {
        id: "age",
        q: "Is there a minimum age, or parental consent?",
        a: "Age requirements, parental consent and which countries are supported are not decided yet. This preview doesn't ask for a date of birth, school or phone number.",
        undecided: true,
      },
    ],
  },
  {
    id: "orders",
    title: "Orders and fulfilment",
    summary: "Checkout, payment, receipts and refunds.",
    topic: "orders",
    items: [
      {
        id: "checkout-demo",
        q: "Can I buy something in this preview?",
        a: "No. The checkout is a demo: it uses sample amounts in a test currency, takes no payment, creates no order and grants no access. Its confirmation page is labelled as a demo.",
        link: { href: routes.cart(), label: "Open your cart" },
      },
      {
        id: "payment-methods",
        q: "How can I pay?",
        a: "Payment methods and the payment provider are not decided yet.",
        undecided: true,
      },
      {
        id: "refunds",
        q: "Can I get a refund?",
        a: "The refund policy is a draft awaiting legal review, so no refund terms apply yet.",
        undecided: true,
        link: { href: routes.legal("refunds"), label: "Read the draft refund policy" },
      },
      {
        id: "taxes",
        q: "Are taxes included in prices?",
        a: "Prices, currencies, taxes and discounts are not decided. The cart shows them as Not decided rather than guessing.",
        undecided: true,
      },
    ],
  },
];

export function getHelpCategory(id: string): HelpCategory | undefined {
  return HELP_CATEGORIES.find((category) => category.id === id);
}
