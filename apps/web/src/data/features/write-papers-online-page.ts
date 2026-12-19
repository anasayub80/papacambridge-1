import type { FeaturePageContent } from "./page-content";
import { answerOnlineSubjects } from "./paper-answer-demo";

/*
 * The Write Papers Online landing page (owner brief, 19 Dec 2026, Phase 4), after the MCQ Solver
 * reference page. Every sentence describes the answer workspace as built (`components/papers/answer/`,
 * option B, owner decision 12 Dec 2026): answer boxes, working space, typing tools, the parts navigator,
 * saving and resuming, finishing and starting again. Marking is the Mark My Answers page's subject; here
 * it is only the last step. The retyped paper is named as a synthetic sample.
 */

export const WRITE_PAPERS_ONLINE_PAGE: FeaturePageContent = {
  id: "write-papers-online",
  metaTitle: "Write Papers Online: answer past papers in your browser",
  metaDescription:
    "Answer past papers in your browser: working and answers under every part, typing tools for powers and symbols, and answers that save as you type.",
  hero: {
    title: ["Past papers,", "answered online."],
    lede: "Type your working and answers under every part, laid out like the printed paper. Move between parts from the navigator, and pick up where you left off.",
  },
  demo: {
    title: "Try answering",
    lede: "The workspace’s own answer boxes and parts navigator. Type your working and answers, use the typing tools for powers and symbols, and move between parts.",
    note: "Three questions from a synthetic sample paper. Nothing you type here is saved.",
  },
  benefits: {
    title: "Why answer online",
    items: [
      {
        icon: "file-text",
        title: "Laid out like the paper",
        text: "Each part keeps its marks and its answer line as printed, such as “x =” or a unit after the box, with space for working where the paper asks for it.",
      },
      {
        icon: "pencil",
        title: "Maths, typed properly",
        text: "Superscript and subscript typing turns 2 into ² or ₂, and a symbols panel adds °, √, π, Δ and more. Answers stay plain text.",
      },
      {
        icon: "save",
        title: "Pick up where you left off",
        text: "Answers save as you type. Come back later and resume at the part you were on, or start a fresh attempt.",
      },
    ],
  },
  steps: {
    title: "How it works",
    items: [
      { title: "Open a paper", text: "In your subject’s past papers, choose Answer this paper on a paper retyped for answering online." },
      { title: "Write your answers", text: "Type your working and answer under each part. The typing tools handle powers, subscripts and symbols." },
      { title: "Move around the paper", text: "The navigator shows every part as answered or not. Jump to any part, or work through in order." },
      { title: "Check and finish", text: "Check a part against its mark scheme when you’re ready, then finish the attempt to lock your answers." },
    ],
  },
  capabilities: {
    title: "Everything in the answer workspace",
    lede: "Built for whole written papers, from the first part to the last.",
    groups: [
      {
        title: "While you answer",
        items: [
          "An answer box under every part, with the paper’s labels and units",
          "A working space where the paper asks you to show your working",
          "Superscript and subscript typing, and a panel of maths and science symbols",
          "Choice parts answered by picking an option",
          "Draw on a figure as working where a question asks you to read from it",
        ],
      },
      {
        title: "Finding your way",
        items: [
          "Every part as a tile: not answered, answered, checked or marked",
          "Jump to any part from the navigator, a drawer on smaller screens",
          "Your marks so far, always in the header",
          "The original PDF one click away",
        ],
      },
      {
        title: "Saving and finishing",
        items: [
          "Answers save as you type, and the paper offers to resume where you stopped",
          "Untimed: the paper’s time is shown for reference",
          "Finish an attempt to lock your answers, or start again with an empty one",
          "Earlier attempts kept with their answers and marks",
        ],
      },
    ],
  },
  screens: {
    title: "A paper on a phone",
    lede: "Recorded on a phone from the PapaCambridge prototype.",
    showcase: "answer",
  },
  access: {
    title: "Included in every Student Plan",
    text: "Write Papers Online is a Premium feature, part of every Student Plan.",
  },
  faqs: [
    {
      id: "plan",
      q: "Do I need a Student Plan?",
      a: "Yes. Write Papers Online is a Premium feature, and every Student Plan includes it.",
    },
    {
      id: "papers",
      q: "Which papers can I answer online?",
      a: `Papers retyped for answering online: they show Answer this paper in your subject’s past papers and in the paper reader. Other papers open as PDFs. In this preview the retyped paper is a synthetic sample for ${answerOnlineSubjects()}.`,
    },
    {
      id: "saved",
      q: "Is my work saved?",
      a: "Yes. Your answers save as you type, and when you come back the paper offers to resume at the part you were on.",
    },
    {
      id: "typing",
      q: "Can I type powers and symbols?",
      a: "Yes. Every answer box has superscript and subscript typing, so 2 becomes ² or ₂, and a Symbols panel with °, ×, ÷, ±, √, π, Δ, θ, arrows and inequality signs. Answers stay plain text, so they copy and read aloud as they look.",
    },
    {
      id: "timed",
      q: "Is the paper timed?",
      a: "No. The paper’s time is shown for reference, and you work at your own pace. When you’re done, finish the attempt to lock your answers.",
    },
    {
      id: "devices",
      q: "Does it work on a phone, or with just a keyboard?",
      a: "Yes. On a phone the paper is one plain column and the parts open from a button as a drawer. With a keyboard, Tab moves through the answer boxes and buttons, and the navigator jumps to any part.",
    },
  ],
  closing: {
    title: "Answer your next paper online.",
    text: "Open your subject’s past papers and choose Answer this paper on a retyped paper.",
  },
};
