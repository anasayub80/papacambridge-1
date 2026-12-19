import { DEVELOPING_FROM, MIN_QUESTIONS, STRONGER_FROM } from "@/lib/progress/aggregate";
import { MISTAKE_CLEAR_STREAK } from "@/lib/mcq/progress";
import type { FeaturePageContent } from "./page-content";

/*
 * The Track Your Progress landing page (owner brief, 19 Dec 2026; premium, a benefit of every Student
 * Plan, FEATURE_RULES.progress). Every sentence describes My progress as built (Phase 1B.9:
 * components/progress, lib/progress): its Overview, Strengths and weaknesses and Mistakes views,
 * their filters and their counting rules. The thresholds and the mistake rule are read from the
 * code that applies them, so the page can't drift from the dashboard. No grades, predictions,
 * coverage or figures beyond those rules.
 */

const pct = (share: number) => Math.round(share * 100);
const needsBelow = pct(DEVELOPING_FROM);
const strongerFrom = pct(STRONGER_FROM);

export const TRACK_YOUR_PROGRESS_PAGE: FeaturePageContent = {
  id: "track-your-progress",
  metaTitle: "Track Your Progress: your strengths, gaps and mistakes",
  metaDescription:
    "See which topics need practice and which are stronger, the mistakes still to fix and your marks week by week, from the questions you answer and mark.",
  hero: {
    title: ["See your gaps.", "Revise what’s next."],
    lede: "Every question you answer and mark adds to one picture: which topics need practice, which are stronger, the mistakes still to work on and how your marks move week by week.",
  },
  demo: {
    title: "Explore a sample",
    lede: "My progress itself, on an invented student’s results. Switch views, filter by subject, time or marking, open a topic’s subtopics and read the weekly charts.",
    note: "A synthetic sample student with eight weeks of practice in two subjects. Nothing you do here is saved.",
  },
  benefits: {
    title: "Why track your progress",
    items: [
      {
        icon: "target",
        title: "Know what to revise next",
        text: "Topics to focus on puts the topics that need practice first, weakest first, so your next session starts in the right place.",
      },
      {
        icon: "chart-column",
        title: "Every topic in plain words",
        text: "Each topic is Needs practice, Developing or Stronger, from your latest marked answers. Too few answers yet? It says so instead of guessing.",
      },
      {
        icon: "repeat",
        title: "Mistakes, until they’re fixed",
        text: `Every question you got wrong or revealed stays on your list. It moves to Improved after ${MISTAKE_CLEAR_STREAK} full-mark answers in a row.`,
      },
    ],
  },
  steps: {
    title: "How it works",
    items: [
      { title: "Practise as usual", text: "Solve MCQ papers, answer past papers online, sit custom tests and retry questions. There’s nothing to fill in." },
      { title: "Mark your written answers", text: "Multiple choice is marked by the answer key. Written answers count once you mark them against the mark scheme." },
      { title: "Open My progress", text: "See your summary, the topics to focus on, your recent results and your marks by week." },
      { title: "Work on the weak spots", text: "Show the topics that need practice, open their subtopics and clear your mistakes one by one." },
    ],
  },
  capabilities: {
    title: "Everything in My progress",
    lede: "Three views of the same answers, so the numbers always agree.",
    groups: [
      {
        title: "Overview",
        items: [
          "Questions answered and marked, with the answer key’s marks and your own kept apart",
          "Topics to focus on, weakest first",
          "Each subject’s topics, counted by category",
          "Recent results, and your share of marks week by week",
          "Notes, flashcard rounds and videos you’ve finished, counted apart from marks",
        ],
      },
      {
        title: "Strengths and weaknesses",
        items: [
          "Every topic as Needs practice, Developing or Stronger",
          "Improving, when your newer attempts score clearly higher",
          "Sort by lowest or highest marks, most recent or syllabus order",
          "Each topic’s marks, questions, marking and last practised date",
          "Subtopics, each with its own category",
        ],
      },
      {
        title: "Mistakes",
        items: [
          "Every question you got wrong or revealed, wherever you answered it",
          "Needs review, Practising and Improved, so you can see what’s fixed",
          "Unanswered questions listed apart, never counted as mistakes",
          "Show multiple choice or written questions, and one topic at a time",
        ],
      },
      {
        title: "Filters and fair counting",
        items: [
          "Filter by subject, time, type of practice and who marked it",
          "Answers waiting for your marking are never counted as wrong",
          "Flash Reveal answers score 0 and are shown apart",
          "Practice categories, never grades or predictions",
        ],
      },
    ],
  },
  access: {
    title: "In every Student Plan",
    text: "Track Your Progress comes with every Student Plan. Sign in to open your dashboard.",
  },
  faqs: [
    {
      id: "plan",
      q: "Do I need a Student Plan?",
      a: "Yes. Track Your Progress is a premium feature, included in every Student Plan. Your dashboard is in the learner area, after you sign in.",
    },
    {
      id: "sources",
      q: "Where does my progress come from?",
      a: "From the questions you answer and mark: MCQ papers, topical questions, mock exams, custom tests, retries and past papers answered online. Notes, flashcards and videos you finish count separately. Nothing is stored apart from your attempts, so the dashboard always matches them.",
    },
    {
      id: "categories",
      q: "How is a topic’s category worked out?",
      a: `From your latest marked answer to each question in the topic: below ${needsBelow}% of the marks is Needs practice, ${needsBelow}–${strongerFrom - 1}% Developing and ${strongerFrom}% or more Stronger. A topic needs answers to at least ${MIN_QUESTIONS} different questions first. These are practice categories, not grades or predictions.`,
    },
    {
      id: "mistakes",
      q: "When is a mistake fixed?",
      a: `After ${MISTAKE_CLEAR_STREAK} full-mark answers to the question in a row; a wrong answer in between starts the count again. Fixed questions move to Improved and stay on the list.`,
    },
    {
      id: "unmarked",
      q: "What about answers I haven’t marked?",
      a: "They don’t count until you mark them, and never as wrong. Unanswered questions aren’t mistakes either, and Flash Reveal answers keep their score of 0, shown apart from what you recalled.",
    },
    {
      id: "accessible",
      q: "Can I use it with a keyboard or a screen reader?",
      a: "Yes. Categories are always words with an icon, never colour alone, and each weekly chart has a table with the same numbers. The demo on this page works with Tab, Enter and the arrow keys.",
    },
  ],
  closing: {
    title: "Start with your weakest topic.",
    text: "Sign in and open My progress. It comes with every Student Plan.",
  },
};
