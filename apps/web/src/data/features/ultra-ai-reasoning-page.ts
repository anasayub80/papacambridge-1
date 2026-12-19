import { listNames } from "@/data/pricing";
import type { FeaturePageContent } from "./page-content";
import { feature, plansIncluding } from "./registry";

/*
 * The Ultra AI Reasoning landing page (owner brief, 19 Dec 2026, Phases 4 and 5). Nothing is built: it
 * is a Student Plan benefit, and no AI model or provider is chosen. So the page says it is coming soon,
 * describes it only as far as the plans do ("Top-tier AI models work through complex questions step by
 * step", and the PapaCambridge AI footnote: AI-generated help; check answers against your syllabus and
 * mark schemes), and shows a labelled design preview of planned output, written in advance, never a
 * working claim. No model or provider names, subjects, quotas, numbers or dates.
 */

/** "Ultra Student Plan": the Student Plans whose benefits list it, read through the registry. */
const plans = () => plansIncluding(feature("ultra-ai-reasoning").access.benefit);
const listedIn = (): string => `${listNames(plans().map((plan) => plan.name))} Student Plan${plans().length === 1 ? "" : "s"}`;
/** "Student Plan" or "Student Plans", as many as list it. */
const planWord = (): string => `Student Plan${plans().length === 1 ? "" : "s"}`;

export const ULTRA_AI_REASONING_PAGE: FeaturePageContent = {
  id: "ultra-ai-reasoning",
  soon: true,
  metaTitle: "Ultra AI Reasoning: step-by-step help, coming soon",
  metaDescription:
    "Top-tier AI models work through complex questions step by step: a planned Student Plan benefit, coming soon. See a design preview of the working.",
  hero: {
    title: ["Hard questions,", "step by step."],
    lede: "A planned Student Plan benefit: top-tier AI models work through complex questions step by step. It isn’t available yet. Below is a preview of how the working could be set out.",
  },
  demo: {
    title: "Preview the working",
    lede: "A proposed layout for step-by-step reasoning on a two-stage question. Reveal one step at a time, or show them all.",
    note: "A design preview of planned AI output, not real AI output: the question and every step were written in advance for this page. Nothing is sent or saved.",
    preview: true,
  },
  benefits: {
    title: "Why step by step",
    items: [
      {
        icon: "list-todo",
        title: "Every step in order",
        text: "The reasoning is worked through step by step, so you can follow how an answer is reached, not only read the result.",
      },
      {
        icon: "brain-circuit",
        title: "For complex questions",
        text: "Top-tier AI models take on the questions that need more than one step to solve.",
      },
      {
        icon: "circle-check",
        title: "Yours to check",
        text: "It gives AI-generated help. Compare each answer with your syllabus and mark schemes before you rely on it.",
      },
    ],
  },
  steps: {
    title: "How it will work",
    items: [
      { title: "Choose a Student Plan", text: `Ultra AI Reasoning is a benefit of the ${planWord()} named below.` },
      { title: "Start with a hard question", text: "One that takes more than one step. Where you’ll ask it is still being designed." },
      { title: "Follow the reasoning", text: "Top-tier AI models work through it step by step." },
      { title: "Check the answer", text: "Compare it with your syllabus and mark schemes." },
    ],
  },
  capabilities: {
    title: "What the plan describes",
    lede: "Only what the Student Plans state. The rest is still being designed.",
    groups: [
      {
        title: "From the Student Plans",
        items: ["Top-tier AI models", "Complex questions, worked through step by step", "AI-generated help", "Answers to check against your syllabus and mark schemes"],
      },
      {
        title: "In the design preview",
        items: [
          "A two-stage question, written in advance",
          "Reveal the working one step at a time",
          "Each step says what is being done, then shows the working",
          "Show all steps at once, or start again",
          "No AI, network or saving",
        ],
      },
    ],
  },
  access: {
    title: "Part of a Student Plan",
    text: `Listed with the ${planWord()} named here. It isn’t available yet, so it can’t be used today.`,
  },
  faqs: [
    {
      id: "available",
      q: "Is it available now?",
      a: `No, it’s coming soon. It’s listed in the ${listedIn()}. The working on this page is a design preview written in advance, not AI output.`,
    },
    {
      id: "models",
      q: "Which AI models will it use?",
      a: "The plan describes top-tier AI models. Which ones isn’t decided, so this page names none.",
    },
    {
      id: "questions",
      q: "Which questions is it for?",
      a: "Complex questions that take more than one step, the plan says. Which subjects and kinds of question it will cover isn’t decided yet.",
    },
    {
      id: "accuracy",
      q: "Is the reasoning always right?",
      a: "No AI is right every time. Its help is AI-generated: check answers against your syllabus and mark schemes.",
    },
    {
      id: "saved",
      q: "Is anything saved or sent from the preview?",
      a: "No. The preview runs on this page only, with no AI and no network. Start again clears it.",
    },
    {
      id: "keyboard",
      q: "Can I use the preview with a keyboard?",
      a: "Yes. Tab to a button and press Enter or Space. Each step is announced as it appears, and focus moves to the answer at the end.",
    },
  ],
  closing: {
    title: "Worked answers, coming soon.",
    text: "Ultra AI Reasoning isn’t available yet. Explore the Student Plans to see where it’s listed.",
  },
};
