import type { FeaturePageContent } from "./page-content";

/*
 * The Full Featured Annotation landing page (owner brief, 19 Dec 2026, Phase 4; the owner's "Advanced
 * Annotation", one feature). It is a Student Plan benefit in every plan ("Annotate papers as you work
 * through them", data/student-plans.ts). What it adds over Basic Annotation is not defined by the owner
 * yet (PRODUCT, STATUS open question), so this page claims only what is built: the annotation tools of
 * the past paper reader (`components/workspace/annotations`), used on question papers and mark schemes
 * as you work through them. No saving to an account, syncing, export or download is claimed, and no
 * difference from Basic Annotation is stated.
 */

export const FULL_FEATURED_ANNOTATION_PAGE: FeaturePageContent = {
  id: "full-featured-annotation",
  metaTitle: "Full Featured Annotation: annotate papers as you work",
  metaDescription:
    "Highlight, draw and add typed notes on question papers and mark schemes as you work through them. Full Featured Annotation is in every Student Plan.",
  hero: {
    title: ["Annotate papers", "as you work."],
    lede: "Highlight, draw and add typed notes on question papers and mark schemes while you work through them, with the full set of annotation tools. Included in every Student Plan.",
  },
  demo: {
    title: "Try the tools",
    lede: "The reader’s annotation toolbar on a sample question paper and mark scheme: pen, highlighter, eraser and text notes, in five colours and three widths.",
    note: "A synthetic sample written for this page, not an examination paper. Nothing you draw here is saved.",
  },
  benefits: {
    title: "Why annotate as you work",
    items: [
      {
        icon: "highlighter",
        title: "The full set of tools",
        text: "Pen, highlighter, eraser and typed notes, in five colours and three widths, with undo, redo and clear.",
      },
      {
        icon: "file-text",
        title: "Paper and mark scheme together",
        text: "Work through the question paper with the mark scheme beside it, and annotate both. Each keeps its own marks.",
      },
      {
        icon: "circle-check",
        title: "In every Student Plan",
        text: "Full Featured Annotation comes with every plan, alongside Write Papers Online and Mark My Answers.",
      },
    ],
  },
  steps: {
    title: "How it works",
    items: [
      { title: "Choose a Student Plan", text: "Every plan includes Full Featured Annotation. Compare them on the plans page." },
      { title: "Open a paper", text: "Open a question paper in the reader, with its mark scheme beside it in split view." },
      { title: "Annotate as you go", text: "Choose Annotate, then highlight, draw and add notes. Undo, redo or clear at any time." },
    ],
  },
  capabilities: {
    title: "The full set of tools",
    lede: "Everything the annotation toolbar offers, on the question paper and the mark scheme.",
    groups: [
      {
        title: "Mark up the page",
        items: [
          "A pen in three widths",
          "A highlighter in three widths",
          "Typed text notes you can edit and move",
          "Five colours: red, blue, green, black and yellow",
        ],
      },
      {
        title: "Undo and tidy up",
        items: [
          "Undo and redo, one step at a time",
          "An eraser for strokes and notes",
          "Clear a document’s marks, once you confirm",
          "A pointer to scroll and select text without drawing",
        ],
      },
      {
        title: "As you work through a paper",
        items: [
          "The mark scheme beside the question paper, each with its own marks",
          "Marks stay in place at any zoom or window size",
          "Highlight a Find match from the keyboard",
          "Dark pages in the dark theme, with ink lightened to match",
        ],
      },
    ],
  },
  screens: {
    title: "Annotating on a phone",
    lede: "Recorded on a phone from the PapaCambridge prototype.",
    showcase: "viewer",
  },
  access: {
    title: "Included in every Student Plan",
    text: "Full Featured Annotation is one of the benefits every Student Plan lists.",
  },
  faqs: [
    {
      id: "plans",
      q: "Which Student Plans include it?",
      a: "Every Student Plan includes Full Featured Annotation. The plans page shows what else each plan adds.",
    },
    {
      id: "tools",
      q: "Which tools does it include?",
      a: "A pen and a highlighter, each in three widths, an eraser and typed text notes, in five colours. Undo and redo go one step at a time, and Clear removes a document’s marks once you confirm.",
    },
    {
      id: "mark-scheme",
      q: "Can I annotate the mark scheme as well?",
      a: "Yes. Each document has its own marks. In split view the mark scheme sits beside the question paper, and undo, redo and clear act on the one you’re working in.",
    },
    {
      id: "saved",
      q: "Are my annotations saved?",
      a: "Yes, as you work: the question paper and the mark scheme each keep their own marks, and reloading the page keeps them. The paper itself is never changed.",
    },
    {
      id: "keyboard",
      q: "Can I use the keyboard?",
      a: "Yes, for everything but drawing. Tab and the arrow keys choose a tool, colour and width. With the text note tool, Add note places a note to type in; move it with the arrow keys (Shift moves it further) and remove it with Delete. In the reader, Ctrl or Cmd+Z undoes, and Find can highlight the text it matches.",
    },
    {
      id: "phone",
      q: "Does it work on a phone or tablet?",
      a: "Yes. Draw with your finger or a stylus. On narrow screens the tools scroll sideways, and the pointer tool lets the page scroll again.",
    },
  ],
  closing: {
    title: "Annotate your next paper.",
    text: "Open a question paper, choose Annotate and work through it with the mark scheme beside you.",
  },
};
