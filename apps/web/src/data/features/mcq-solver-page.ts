import { mcqSubjects } from "@/data/mcq/catalog";
import { listNames } from "@/data/pricing";
import type { FeaturePageContent } from "./page-content";

/*
 * The MCQ Solver landing page (owner brief, 19 Dec 2026: the reference page for every feature page).
 * Every sentence describes the solver as built and approved (1B.3, UI_GUIDELINES §9 "MCQ solver"):
 * nothing here is planned, and the prepared papers are named as synthetic samples.
 */

/** "CAIE IGCSE Physics 0625 and CAIE IGCSE Biology 0610": the subjects with prepared papers, from the MCQ registry. */
const sampleSubjects = (): string =>
  listNames(mcqSubjects().map(({ subject, boardCode, qualificationName }) => `${boardCode} ${qualificationName} ${subject.name}${subject.code ? ` ${subject.code}` : ""}`));

export const MCQ_SOLVER_PAGE: FeaturePageContent = {
  id: "mcq-solver",
  metaTitle: "MCQ Solver: solve multiple-choice papers online",
  metaDescription:
    "Solve multiple-choice papers online, free. Practice mode checks each answer and explains it; exam mode times the paper; results show your weakest topics.",
  hero: {
    title: ["Multiple choice,", "marked as you go."],
    lede: "Solve a whole multiple-choice paper online. Check each answer and read why it’s right, or sit the paper against the clock and review every question when you finish.",
  },
  demo: {
    title: "Try a question",
    lede: "The solver’s own question card and navigator. Choose an answer, check it, cross out an option or use Flash Reveal, and jump between questions.",
    note: "Five questions from a synthetic sample paper. Nothing you do here is saved.",
  },
  benefits: {
    title: "Why practise here",
    items: [
      {
        icon: "circle-check",
        title: "Feedback on every answer",
        text: "In practice mode each answer is checked as you go, with a written explanation of the right option. Got it wrong? Try again.",
      },
      {
        icon: "timer",
        title: "The paper, under exam conditions",
        text: "Exam mode counts down the paper’s time, warns you at 10, 5 and 1 minutes, and keeps every answer hidden until you submit.",
      },
      {
        icon: "target",
        title: "Know what to revise next",
        text: "Results show your marks, every question’s outcome and your topics, weakest first. Retry the questions you missed in one click.",
      },
    ],
  },
  steps: {
    title: "How it works",
    items: [
      { title: "Choose a paper", text: "Pick your subject, then a paper prepared for online solving." },
      { title: "Pick practice or exam", text: "Practice checks answers as you go. Exam times the paper and marks it when you submit." },
      { title: "Answer and check", text: "Choose an option, check it, try again or reveal it. The navigator shows where you are." },
      { title: "Review your results", text: "See your marks and topics, review each question, and retry what you missed." },
    ],
  },
  capabilities: {
    title: "Everything in the solver",
    lede: "Built for whole papers, from the first question to the review.",
    groups: [
      {
        title: "While you answer",
        items: [
          "Answer by clicking or with the keyboard: an option’s letter or number",
          "Cross out the options you’ve ruled out",
          "Flag questions to come back to",
          "Typed and handwritten rough work for each question",
          "A calculator where the paper allows one",
          "All questions in one scroll, or one at a time with swipe",
        ],
      },
      {
        title: "Practice mode",
        items: [
          "Check each answer and read the explanation",
          "Try again after a wrong answer",
          "Flash Reveal: see one answer, for no mark",
          "One at a time, a correct answer moves you on after 3 seconds, unless you stay",
        ],
      },
      {
        title: "Exam mode",
        items: [
          "A countdown with warnings at 10, 5 and 1 minutes",
          "No answers or marks until you submit",
          "Before submitting, see what you’ve left unanswered",
        ],
      },
      {
        title: "After you submit",
        items: [
          "Marks and an outcome for every question",
          "Your topics, weakest first",
          "Review by correct, incorrect, unanswered or flagged",
          "Retry the incorrect or unanswered questions",
        ],
      },
    ],
  },
  screens: {
    title: "A paper, start to finish",
    lede: "Recorded on a phone from the PapaCambridge prototype.",
    showcase: "mcq",
  },
  access: {
    title: "Free for everyone",
    text: "No sign-in, plan or usage limit stands between you and a paper.",
  },
  faqs: [
    {
      id: "account",
      q: "Do I need an account or a Student Plan?",
      a: "No. MCQ Solver is free for everyone, guests included, with no sign-in or plan prompts during a paper. Every Student Plan lists it too.",
    },
    {
      id: "modes",
      q: "What’s the difference between practice and exam mode?",
      a: "Practice mode checks each answer when you ask, explains it and lets you try again. Exam mode runs a countdown, shows no answers or marks until you submit, then marks the whole paper.",
    },
    {
      id: "flash-reveal",
      q: "What is Flash Reveal?",
      a: "In practice mode, hold Flash Reveal, or press it twice, to see the answer to one question. That question then earns no mark, but you can still read why the answer is right.",
    },
    {
      id: "papers",
      q: "Which papers can I solve?",
      a: `Papers prepared for online solving, listed under each subject; other papers say why they can’t be solved yet. In this preview the prepared papers are synthetic samples for ${sampleSubjects()}.`,
    },
    {
      id: "keyboard",
      q: "Can I use the keyboard?",
      a: "Yes. In the solver, an option’s letter or number chooses it, Enter checks it in practice mode, N and P move to the next and previous question, M flags it, and ? lists every shortcut. The demo on this page uses Tab and the arrow keys only.",
    },
    {
      id: "phone",
      q: "Does it work on a phone?",
      a: "Yes. On smaller screens the question list and the answer sheet open as drawers, and in one-at-a-time view you swipe between questions.",
    },
  ],
  closing: {
    title: "Start a paper now.",
    text: "Choose a subject and a paper, then pick practice or exam mode. It’s free.",
  },
};
