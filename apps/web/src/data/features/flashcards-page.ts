import type { FeaturePageContent } from "./page-content";

/*
 * The Flashcards landing page (owner brief, 19 Dec 2026; the MCQ Solver page is the reference). Every
 * sentence describes flashcards as built (Phase 1B.4 study screen, the 17 Dec 2026 decks pages:
 * `components/learning/flashcards/`): free (owner, 19 Dec 2026), opened in the learner area after
 * sign-in. Nothing here is planned; the decks are named as synthetic samples, with no coverage claim.
 */

export const FLASHCARDS_PAGE: FeaturePageContent = {
  id: "flashcards",
  metaTitle: "Flashcards: revise key concepts topic by topic",
  metaDescription:
    "Free topic flashcards. Flip a card to check your answer, mark it Know it or Still learning, then practise only the cards you’re still learning.",
  hero: {
    title: ["Test yourself,", "one card at a time."],
    lede: "Revise a topic’s key terms, formulas and facts. Flip each card to check your answer, say whether you knew it, then go over what you’re still learning.",
  },
  demo: {
    title: "Try a deck",
    lede: "The study screen’s own card and controls. Show the answer or tap the card to flip it, then mark it Know it or Still learning, or drag it right or left.",
    note: "Six cards from a synthetic sample deck. Nothing you do here is saved.",
  },
  benefits: {
    title: "Why revise with flashcards",
    items: [
      {
        icon: "eye",
        title: "Recall first, then check",
        text: "Each card asks for a definition, a formula or a fact. Answer from memory, or type it, then flip the card to compare.",
      },
      {
        icon: "target",
        title: "Know what to go over",
        text: "Mark each card Know it or Still learning. When a round ends, practise only the cards you’re still learning.",
      },
      {
        icon: "layers",
        title: "Topic by topic",
        text: "Each deck follows a topic of your subject. Study the whole topic or one subtopic, and see how far you are through each deck.",
      },
    ],
  },
  steps: {
    title: "How it works",
    items: [
      { title: "Choose a subject", text: "Open Flashcards, pick your board and level, then a subject. Its decks are listed topic by topic." },
      { title: "Flip each card", text: "Read the front and recall the answer. Tap the card or Show answer to flip it." },
      { title: "Say whether you knew it", text: "Mark it Know it or Still learning, with the buttons or by dragging the card." },
      { title: "Go over what you missed", text: "At the end of a round, see your counts and practise only the cards you’re still learning." },
    ],
  },
  capabilities: {
    title: "Everything in Flashcards",
    lede: "From choosing a topic to going over the cards you missed.",
    groups: [
      {
        title: "Choosing a deck",
        items: [
          "Decks listed by exam board, level and subject",
          "One deck per topic, in the subject’s topic order",
          "Each deck’s progress: not started, in progress, still learning or all known",
          "Pick up a round where you stopped",
          "The whole topic, or one subtopic’s cards",
        ],
      },
      {
        title: "Studying a card",
        items: [
          "Definitions, questions, formulas, key facts and diagrams",
          "Flip with a tap or click, Show answer, or Space or Enter",
          "Type your answer first if you like, with superscript, subscript and symbols",
          "Know it or Still learning: the buttons, K and L, or drag the card",
          "Save a card to My Library",
        ],
      },
      {
        title: "Rounds",
        items: [
          "Shuffle the cards you haven’t reached",
          "Go back a card, undo a rating, or end a round early",
          "A summary of each round: know it, still learning, not reached",
          "A round of only the cards you’re still learning",
        ],
      },
    ],
  },
  access: {
    title: "Free to use",
    text: "Flashcards open in your learner area, so sign in first. No Student Plan is needed.",
  },
  faqs: [
    {
      id: "account",
      q: "Do I need an account or a Student Plan?",
      a: "You need to sign in, because Flashcards open in your learner area. You don’t need a Student Plan: Flashcards are free.",
    },
    {
      id: "ratings",
      q: "What do Know it and Still learning mean?",
      a: "They’re how sure you felt about a card, not a mark or a measure of mastery. Cards you mark Still learning can have a round of their own, and each deck shows how many are left.",
    },
    {
      id: "decks",
      q: "Which subjects have flashcards?",
      a: "Subjects with decks are listed by exam board and level on the Flashcards page, and each topic with cards has its own deck. In this preview the decks are synthetic samples for some topics of a few subjects.",
    },
    {
      id: "progress",
      q: "Is my progress kept?",
      a: "Yes, while you study: each deck keeps your ratings and your place in a round, so you can resume it from the subject’s list of decks.",
    },
    {
      id: "keyboard",
      q: "Can I use the keyboard?",
      a: "Yes. On the study screen, Space or Enter flips the card, K marks it Know it and L Still learning, the left arrow or P goes back a card, the right arrow moves on over cards you’ve rated, and U undoes the last rating. The demo on this page uses Tab, Enter, Space and the arrow keys only.",
    },
    {
      id: "phone",
      q: "Does it work on a phone?",
      a: "Yes. Tap the card to flip it, then drag it right for Know it or left for Still learning, or use the buttons. The study screen fills the window, so the card gets the whole screen.",
    },
  ],
  closing: {
    title: "Start a deck now.",
    text: "Choose a subject and a topic, then flip your first card. It’s free: sign in to start.",
  },
};
