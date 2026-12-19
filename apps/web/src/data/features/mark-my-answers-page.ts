import type { FeaturePageContent } from "./page-content";
import { answerOnlineSubjects } from "./paper-answer-demo";

/*
 * The Mark My Answers landing page (owner brief, 19 Dec 2026, Phase 4), after the MCQ Solver reference
 * page. It describes marking in the answer workspace as built: the typed mark scheme, ticking points and
 * saving your own marks, the running total, and AI Mark Answer's estimate and feedback panel. AI
 * marking is described as the full feature (owner, 19 Dec 2026: the real service is connected later;
 * the plans' benefit reads "marked automatically, with feedback"), only with what its panel shows. No
 * recorded screens: the recording shows AI marking before it was offered.
 */

export const MARK_MY_ANSWERS_PAGE: FeaturePageContent = {
  id: "mark-my-answers",
  metaTitle: "Mark My Answers: mark past paper answers with feedback",
  metaDescription:
    "Check each answer against its mark scheme, tick the points you earned and keep a running total. AI marking adds an estimate and feedback on every point.",
  hero: {
    title: ["Mark your answers,", "point by point."],
    lede: "Check each answer against the paper’s mark scheme, tick the points you earned and keep a running total. AI marking estimates your marks, with feedback on what to fix.",
  },
  demo: {
    title: "Try marking",
    lede: "The workspace’s own mark scheme, tick boxes and AI marking, on a sample student’s answers. Check an answer, tick the points it earns and save your marks, or select AI Mark Answer.",
    note: "Two questions from a synthetic sample paper. The answers and AI feedback were written in advance for this demonstration, and nothing you do here is saved.",
  },
  benefits: {
    title: "Why mark your answers here",
    items: [
      {
        icon: "list-todo",
        title: "The mark scheme under your answer",
        text: "Each part’s mark scheme opens right below what you wrote, split into the points that earn marks, with alternatives to accept and answers that don’t count.",
      },
      {
        icon: "target",
        title: "See where marks went",
        text: "Save each part’s marks and the navigator keeps your total, part by part, so the marks you dropped are easy to find.",
      },
      {
        icon: "lightbulb",
        title: "Feedback on what to fix",
        text: "AI marking estimates each part’s marks and explains every point: what you did well, what was missing and how to improve.",
      },
    ],
  },
  steps: {
    title: "How it works",
    items: [
      { title: "Answer a part", text: "Write your working and answer in the paper’s answer boxes, online." },
      { title: "Check it", text: "Check answer opens the part’s mark scheme and locks your answer, so your marks match what you wrote." },
      { title: "Tick and save", text: "Tick each point your answer earns, then save your marks. Your total updates at once." },
      { title: "Get AI feedback", text: "Select AI Mark Answer for an estimated mark and feedback on every point. It never changes your own marks." },
    ],
  },
  capabilities: {
    title: "Everything in Mark My Answers",
    lede: "Your own marks against the mark scheme, with AI feedback alongside.",
    groups: [
      {
        title: "Marking it yourself",
        items: [
          "Each part’s typed mark scheme, with its expected answer",
          "Tick each point your answer earns, such as method and accuracy marks",
          "Alternatives to accept, and answers that don’t count, under each point",
          "Totals capped at the part’s marks, also for “any n from” schemes",
          "Change your marks after saving them",
        ],
      },
      {
        title: "AI marking",
        items: [
          "An estimated mark for the part, checked against its mark scheme",
          "Every marking point: achieved, partly achieved or not achieved, and why",
          "Words quoted from your answer for each mark it gives",
          "What you did well, what was wrong or missing, and how to improve",
          "Change your answer and mark it again",
        ],
      },
      {
        title: "Your total",
        items: [
          "Each part’s marks on its tile in the navigator",
          "A running total, and how many parts you’ve marked",
          "AI estimates never change your own marks or your total",
          "Earlier attempts kept with their marks",
        ],
      },
    ],
  },
  access: {
    title: "Included in every Student Plan",
    text: "Mark My Answers is a Premium feature, part of every Student Plan.",
  },
  faqs: [
    {
      id: "plan",
      q: "Do I need a Student Plan?",
      a: "Yes. Mark My Answers is a Premium feature, and every Student Plan includes it.",
    },
    {
      id: "own-and-ai",
      q: "What’s the difference between my marks and AI marking?",
      a: "Your marks are the points you tick against the mark scheme and save. AI marking is an estimate, with feedback on every point. It never ticks a point or changes your marks or your total, so the final mark is yours.",
    },
    {
      id: "reliable",
      q: "How reliable is AI marking?",
      a: "It marks only against the part’s mark scheme, and a result is shown only after it passes checks against that scheme: a judgement for every point, and words from your answer behind any mark it gives. When an answer can’t be marked reliably, it says so and gives no mark. Treat it as an estimate, not an official mark.",
    },
    {
      id: "locked",
      q: "Can I change my answer after checking it?",
      a: "No. Checking a part locks its answer, so your marks always describe what you wrote. You can still change your marks, and start a fresh attempt at the paper whenever you like.",
    },
    {
      id: "schemes",
      q: "Which papers have mark schemes to mark against?",
      a: `Papers retyped for answering online, each with its mark scheme typed point by point. In this preview the paper and its mark scheme are synthetic samples written by PapaCambridge for ${answerOnlineSubjects()}, not an examiner’s.`,
    },
    {
      id: "saved",
      q: "Are my marks saved?",
      a: "Yes. Your marks save with your answers as you go, and your total is kept with them.",
    },
  ],
  closing: {
    title: "Mark your next paper.",
    text: "Answer a paper online, then check each part against its mark scheme.",
  },
};
