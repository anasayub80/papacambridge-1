import { listNames } from "@/data/pricing";
import type { FeaturePageContent } from "./page-content";
import { feature, plansIncluding } from "./registry";

/*
 * The AI Instructor 24/7 Calling landing page (owner brief, 19 Dec 2026, Phases 4 and 5). Nothing is
 * built: the feature is a Student Plan benefit with no tool, design or AI service behind it yet. So the
 * page says it is coming soon, describes it only as far as the plans do ("Call an AI instructor at any
 * hour for a guided lesson", and the PapaCambridge AI footnote: AI-generated help; check answers against
 * your syllabus and mark schemes), and shows a labelled design preview of one proposed call window,
 * never a working claim. No voices, languages, hours, quotas, models, providers or dates.
 */

/** "Pro and Ultra": the Student Plans whose benefits list it, read through the registry. */
const listedIn = (): string => {
  const plans = plansIncluding(feature("ai-instructor").access.benefit);
  return `${listNames(plans.map((plan) => plan.name))} Student Plan${plans.length === 1 ? "" : "s"}`;
};

export const AI_INSTRUCTOR_PAGE: FeaturePageContent = {
  id: "ai-instructor",
  soon: true,
  metaTitle: "AI Instructor 24/7 Calling: guided lessons, coming soon",
  metaDescription:
    "Call an AI instructor at any hour for a guided lesson: a planned Student Plan benefit, coming soon. Try a design preview of the proposed call window.",
  hero: {
    title: ["A lesson on call,", "at any hour."],
    lede: "A planned Student Plan benefit: call an AI instructor at any hour for a guided lesson. It isn’t available yet. Below is a preview of one proposed design.",
  },
  demo: {
    title: "Preview a call",
    lede: "A proposed call window with a scripted sample lesson. Start the call, mute, turn captions off and on, then end it.",
    note: "A preview of a planned design, not the working feature. The lesson is written in advance: no sound plays, your microphone is never used, and nothing is recorded or sent.",
    preview: true,
  },
  benefits: {
    title: "Why call an instructor",
    items: [
      {
        icon: "clock",
        title: "Help at any hour",
        text: "Revising late, or early? The instructor is planned for any hour of the day, 24/7, whenever you call.",
      },
      {
        icon: "book-open",
        title: "A lesson, not just a reply",
        text: "Each call is a guided lesson with an AI instructor: something to follow through, rather than written replies.",
      },
      {
        icon: "circle-check",
        title: "Help you can check",
        text: "The instructor’s help is AI-generated, so check its answers against your syllabus and mark schemes.",
      },
    ],
  },
  steps: {
    title: "How it will work",
    items: [
      { title: "Choose a Student Plan", text: "AI Instructor 24/7 Calling is a benefit of the Student Plans named below." },
      { title: "Call at any hour", text: "Start a call with the AI instructor whenever you’re revising." },
      { title: "Follow a guided lesson", text: "The instructor leads the call as a lesson." },
      { title: "Check what you learn", text: "Compare its answers with your syllabus and mark schemes." },
    ],
  },
  capabilities: {
    title: "What’s planned",
    lede: "Only what the Student Plans state. How a call looks and works is still being designed.",
    groups: [
      {
        title: "From the Student Plans",
        items: [
          "Call an AI instructor at any hour, 24/7",
          "A guided lesson on each call",
          "AI-generated help",
          "Answers to check against your syllabus and mark schemes",
        ],
      },
      {
        title: "In the design preview",
        items: [
          "A sample call you start and end",
          "Mute and captions buttons that change only the window",
          "Captions for a short scripted lesson, with its steps",
          "A short summary when the call ends",
          "No sound, microphone, recording or sending",
        ],
      },
    ],
  },
  access: {
    title: "A Student Plan benefit",
    text: "It’s listed with the Student Plans named here. It isn’t available yet, so no plan can use it today.",
  },
  faqs: [
    {
      id: "available",
      q: "Is it available now?",
      a: `No, it’s coming soon. It’s listed in the ${listedIn()}. The call window on this page is a design preview, not the working feature.`,
    },
    {
      id: "call",
      q: "What happens on a call?",
      a: "The Student Plans describe it as calling an AI instructor at any hour for a guided lesson. The details of a call are still being designed; the preview on this page shows one proposed design.",
    },
    {
      id: "accuracy",
      q: "Can I rely on what the instructor says?",
      a: "Its help is AI-generated. Check answers against your syllabus and mark schemes.",
    },
    {
      id: "assistant",
      q: "How is it different from the Study Assistant?",
      a: "The Study Assistant helps in writing, beside the paper or note you’re studying. AI Instructor 24/7 Calling is planned as a call: a guided lesson with an AI instructor.",
    },
    {
      id: "preview",
      q: "Does the preview use my microphone or record anything?",
      a: "No. It plays no sound, never asks for your microphone or camera, and records or sends nothing. Mute and captions change only what the window shows.",
    },
    {
      id: "keyboard",
      q: "Can I use the preview with a keyboard?",
      a: "Yes. Every control is a button: Tab to it, then press Enter or Space. With reduced motion on, the captions wait for Next instead of moving on by themselves.",
    },
  ],
  closing: {
    title: "Coming soon to Student Plans.",
    text: "AI Instructor 24/7 Calling isn’t available yet. See the Student Plans that list it.",
  },
};
