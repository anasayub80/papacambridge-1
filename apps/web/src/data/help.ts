import type { FaqItem } from "@/components/pro/pro-faq";
import { listNames, PLANS_COMPARE_HREF, STUDENT_PLANS } from "@/data/pricing";
import { PLAN_ACCESS_UNTIL, STUDENT_PLAN_TIERS } from "@/data/student-plans";
import { COURSE_CATEGORIES } from "@/data/course-model";
import { routes } from "@/lib/routes";

/** "Go, Plus, Pro and Ultra" and "Plus, Pro and Ultra", from the plan configuration. */
const PLAN_NAMES = listNames(STUDENT_PLAN_TIERS.map((tier) => tier.name));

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
  | "plans"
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
        a: "Which boards, subjects and documents launch is still being confirmed, so a missing subject here doesn't mean it won't be available.",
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
    title: "Products",
    summary: "Predicted, solved, topical and practice products, and revision notes.",
    topic: "products",
    items: [
      {
        id: "pack-contents",
        q: "What is in a product?",
        a: "Each product page lists its papers or parts, its subject and code, and the options you can choose. Products in this preview are samples: their contents, formats and prices are placeholders.",
        link: { href: routes.products(), label: "Browse products" },
      },
      {
        id: "pack-format",
        q: "Are products digital or printed?",
        a: "Formats and delivery for each product haven't been decided. Some products may be digital and some printed; the cart and checkout show a delivery step only when a printed item is in the cart.",
        undecided: true,
      },
      {
        id: "wishlist",
        q: "Can I save a product for later?",
        a: "Yes. Use Save on a product or course and it appears in your wishlist, grouped by exam board. In this preview the wishlist is kept in this browser tab only.",
        link: { href: routes.wishlist(), label: "Open your wishlist" },
      },
    ],
  },
  {
    id: "courses",
    title: "Courses",
    summary: "Video courses in three categories.",
    topic: "courses",
    items: [
      {
        id: "course-types",
        q: "What kinds of courses are there?",
        // The categories' own names, in the owner's order (owner brief, 17 Dec 2026).
        a: `Three kinds: ${listNames(COURSE_CATEGORIES.map((category) => category.title))}. Each course page shows a preview video, a description and the full list of sections and lessons, with free previews marked.`,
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
    // Replaced the PapaCambridge Pro exam-session pass (Batch 4B, owner decision D1, 15 Dec 2026).
    // Confirmed facts only (docs/PRODUCT.md §2); prices are on the plans page, not repeated here.
    id: "plans",
    title: STUDENT_PLANS,
    summary: `${PLAN_NAMES}, each for one subject at one exam board and level.`,
    topic: "plans",
    items: [
      {
        id: "plans-renew",
        q: "Do Student Plans renew automatically?",
        a: `No. ${STUDENT_PLANS} are one-time payments, for one subject at one exam board and level, with access until ${PLAN_ACCESS_UNTIL}. Nothing renews or charges you again on its own.`,
        link: { href: PLANS_COMPARE_HREF, label: `See the ${STUDENT_PLANS}` },
      },
      {
        id: "plans-includes",
        q: "What does each plan include?",
        a: "Each plan includes everything in the plan before it, and the plans page lists every benefit and price for your board and level. Payments aren’t connected yet, so no plan can be bought in this preview.",
        link: { href: PLANS_COMPARE_HREF, label: `Compare the ${STUDENT_PLANS}` },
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
        a: "No. The checkout is a demo: it uses sample prices in US dollars, takes no payment, creates no order and grants no access. Its confirmation page is labelled as a demo.",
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
