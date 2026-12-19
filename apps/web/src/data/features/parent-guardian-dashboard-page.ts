import type { FeaturePageContent } from "./page-content";

/*
 * The Parent / Guardian Dashboard landing page (owner brief, 19 Dec 2026). The owner decided the same
 * day that the page describes the dashboard as the full feature; the data behind it is replaced later.
 * Every claim is something the Parent / Guardian prototype (`/parent`, Phase 1D, approved 19 Dec 2026)
 * shows or does, within the approved rules (PRODUCT §2 "Parent / Guardian Portal"): linking with the
 * child's part in every link, the visibility matrix and the child's sharing choices, practice never
 * shown as a grade, and plans bought for a linked child. Open questions (G14, G24, G26, G27: code and
 * invitation lifetimes, which plan a guardian needs, notification events, report periods) are not
 * stated. No prices, figures or limits.
 */

export const PARENT_GUARDIAN_DASHBOARD_PAGE: FeaturePageContent = {
  id: "parent-guardian-dashboard",
  metaTitle: "Parent / Guardian Dashboard: follow your child’s study",
  metaDescription:
    "Follow your child’s practice, mock results and study days, and buy their Student Plan. Your child approves every link and chooses what you see.",
  hero: {
    title: ["Your child’s study,", "shared their way."],
    lede: "Follow your child’s practice, results and study days, and buy their Student Plan. Your child approves the link and chooses what you see.",
  },
  demo: {
    title: "See the dashboard",
    lede: "Six screens from the parent portal: your children, one child’s week, progress by topic, a mock result, what they share and their Student Plan.",
    note: "Choose a screen from the tabs, or with the arrow keys. The family, names and figures are made up.",
  },
  benefits: {
    title: "Why it helps",
    items: [
      {
        icon: "calendar",
        title: "Their week at a glance",
        text: "Days with study, questions marked and the latest mock for each child, with the topics that may need more practice picked out for you.",
      },
      {
        icon: "lock",
        title: "Their privacy kept",
        text: "You see summaries, never their answers, notes or study assistant conversations. Your child chooses what you see and can change it at any time.",
      },
      {
        icon: "file-text",
        title: "Their plan in one place",
        text: "See the Student Plans your child holds and when their access ends, and buy one for them at their exam board and level.",
      },
    ],
  },
  steps: {
    title: "How it works",
    items: [
      {
        title: "Link your child",
        text: "Send a request to their email, or enter a one-time code they make in their own account. Nothing is shared until they take part.",
      },
      {
        title: "They choose what you see",
        text: "Practice, results, course progress, study days and what they finished: your child decides, for each parent or guardian.",
      },
      {
        title: "Follow their study",
        text: "Open a child for their overview, progress by topic, results, activity and reports you can print.",
      },
      {
        title: "Manage their plan",
        text: "See the plans they hold and buy one for a subject at their exam board and level.",
      },
    ],
  },
  capabilities: {
    title: "Everything in the dashboard",
    lede: "One portal for every child you link, with a sign-in of its own.",
    groups: [
      {
        title: "Your children",
        items: [
          "Every linked child on one page, at a glance",
          "Switch between children from the top bar",
          "Link a child by email request or a one-time code",
          "Accept an invitation your child sends when they buy a Student Plan",
          "End access to a child at any time",
        ],
      },
      {
        title: "Each child’s study",
        items: [
          "This week: days with study, questions marked and the latest mock",
          "Progress by subject and topic, in the same words your child sees",
          "Mock and practice test results, with answer-key and self-marked marks kept apart",
          "Study days and what they finished, week by week",
          "A printable report for a period you choose",
        ],
      },
      {
        title: "Student Plans",
        items: [
          "The plans your child holds and when their access ends",
          "Buy a Student Plan for them at their exam board and level",
          "Your own purchases, with their details",
        ],
      },
      {
        title: "Privacy and your account",
        items: [
          "Your child chooses what you see, and can change it at any time",
          "Never their answers, working, notes or study assistant conversations",
          "Sign in with a one-time code sent to your email, with no password",
          "Notifications in the portal, and a choice of which updates you get",
        ],
      },
    ],
  },
  access: {
    title: "Included in every Student Plan",
    text: "The Parent / Guardian Dashboard is a benefit of every Student Plan. Paying for a plan never opens your child’s information: they approve each link and choose what you see.",
  },
  faqs: [
    {
      id: "account",
      q: "Do I need an account of my own?",
      a: "Yes. Parents and guardians have their own account, separate from their child’s, and sign in with a one-time code sent to their email, with no password. Being called a parent or a guardian is only a label: it doesn’t change what you can see.",
    },
    {
      id: "linking",
      q: "How do I link my child?",
      a: "Your child takes part in every link. Send a request to their email, which they accept in their own account, or enter a one-time code they make there. If they add your email when they buy a Student Plan, you get an invitation: confirm your email with a one-time code, then accept it.",
    },
    {
      id: "privacy",
      q: "What can I see, and what stays private?",
      a: "You always see who your child is, with their exam board, level and subjects, and their Student Plan. The rest is what they choose to share with you: practice by topic, mock and test results, course progress, study days and what they finished. Their answers, working, notes, study assistant conversations, study plan, mistakes list, own purchases, email, sign-in and devices are never shared, and nor is any other parent or guardian.",
    },
    {
      id: "grades",
      q: "Are these my child’s grades?",
      a: "No. Topic categories and marks describe practice on PapaCambridge, never an official, predicted or exam board grade. Marks from the answer key and marks your child gave themselves are always shown apart, and you see days, never the time of day or how long they studied.",
    },
    {
      id: "children",
      q: "Can I follow more than one child?",
      a: "Yes. Each child is linked separately, with their own choices about what you see, and you switch between them from the top bar. A child can be linked to more than one parent or guardian; none of you sees the others.",
    },
    {
      id: "plans",
      q: "Can I buy my child’s Student Plan?",
      a: "Yes, for a child you’re linked to. From their Student Plan page, choose a plan for a subject at their exam board and level, then check out. Your child holds the plan. You see the purchases you made, never theirs or another guardian’s.",
    },
  ],
  closing: {
    title: "Stay close to their study.",
    text: "The Parent / Guardian Dashboard comes with every Student Plan. Your child approves the link and chooses what you see.",
  },
};
