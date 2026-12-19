import type { FeaturePageContent } from "./page-content";

/*
 * The Basic Annotation landing page (owner brief, 19 Dec 2026, Phase 4). Every sentence describes the
 * reader's annotation tools as built (`components/workspace/annotations`, the past paper reader's
 * Annotate): pen, highlighter, eraser and text notes, five colours, three widths, Add note, undo, redo
 * and clear, per document, kept in the browser tab. Free by the access rules (`reader`, `annotations`).
 * Nothing here is planned: no saving to an account, syncing, export or download is claimed.
 */

export const BASIC_ANNOTATION_PAGE: FeaturePageContent = {
  id: "basic-annotation",
  metaTitle: "Basic Annotation: highlight and draw on past papers",
  metaDescription:
    "Highlight, draw and add typed notes on question papers and mark schemes in the past paper reader. Free for everyone, with undo, redo and clear.",
  hero: {
    title: ["Mark up the paper,", "right on screen."],
    lede: "Highlight, draw and add typed notes on question papers and mark schemes as you read them in the past paper reader. Free for everyone, with no sign-in.",
  },
  demo: {
    title: "Try annotating",
    lede: "The reader’s own annotation tools on a sample question paper and mark scheme. Highlight, draw, add a note, then undo or clear it.",
    note: "A synthetic sample written for this page, not an examination paper. Nothing you draw here is saved.",
  },
  benefits: {
    title: "Why annotate here",
    items: [
      {
        icon: "pencil",
        title: "Work on the paper itself",
        text: "Highlight key words, circle what matters and add notes right on the page, as you would on a printed paper.",
      },
      {
        icon: "file-text",
        title: "The mark scheme beside it",
        text: "Open the mark scheme beside the question paper and mark up both. Each document keeps its own notes.",
      },
      {
        icon: "circle-check",
        title: "Free, nothing to set up",
        text: "No sign-in and no plan. Open a paper, choose Annotate and start.",
      },
    ],
  },
  steps: {
    title: "How it works",
    items: [
      { title: "Open a paper", text: "Choose your subject, then open a question paper or mark scheme in the reader." },
      { title: "Choose Annotate", text: "The tools appear above the page: pen, highlighter, eraser and text note." },
      { title: "Mark it up", text: "Pick a colour and a width, then draw, highlight or add a note. Undo any step." },
      { title: "Read on", text: "Switch to the pointer to scroll and select text again. Your marks stay where you put them." },
    ],
  },
  capabilities: {
    title: "What you can do",
    lede: "The annotation tools in the past paper reader, on each document you open.",
    groups: [
      {
        title: "Draw and write",
        items: [
          "A pen in three widths",
          "A highlighter in three widths",
          "Typed text notes you can edit and move",
          "Five colours: red, blue, green, black and yellow",
        ],
      },
      {
        title: "Change your mind",
        items: [
          "Undo and redo, one step at a time",
          "An eraser for strokes and notes",
          "Clear a document’s marks, once you confirm",
          "A pointer to scroll and select text without drawing",
        ],
      },
      {
        title: "In the reader",
        items: [
          "Annotate the question paper and the mark scheme side by side",
          "Marks stay in place at any zoom or window size",
          "Highlight a Find match from the keyboard",
          "Dark pages in the dark theme, with ink lightened to match",
        ],
      },
    ],
  },
  screens: {
    title: "From reading to notes",
    lede: "Recorded on a phone from the PapaCambridge prototype.",
    showcase: "viewer",
  },
  access: {
    title: "Free for everyone",
    text: "Annotating a paper in the reader needs no sign-in and no Student Plan.",
  },
  faqs: [
    {
      id: "account",
      q: "Do I need an account or a Student Plan?",
      a: "No. Basic Annotation is free for everyone, guests included. Open a question paper or mark scheme in the past paper reader and choose Annotate.",
    },
    {
      id: "tools",
      q: "Which tools can I use?",
      a: "A pen and a highlighter, each in three widths, an eraser and typed text notes, in five colours. Undo and redo go one step at a time, and Clear removes a document’s marks once you confirm.",
    },
    {
      id: "saved",
      q: "Are my annotations saved?",
      a: "Yes, as you work: the question paper and the mark scheme each keep their own marks, and reloading the page keeps them. The paper itself is never changed.",
    },
    {
      id: "mark-scheme",
      q: "Can I annotate the mark scheme too?",
      a: "Yes. Each document has its own marks. In split view the mark scheme sits beside the question paper, and undo, redo and clear act on the one you’re working in.",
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
    title: "Open a paper and mark it up.",
    text: "Choose a subject, open a question paper and select Annotate. It’s free.",
  },
};
