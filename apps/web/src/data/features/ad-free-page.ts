import type { FeaturePageContent } from "./page-content";

/*
 * The Ad-Free Study Experience landing page (owner brief, 19 Dec 2026, Phase 4; owner answer 5). A
 * Student Plan benefit in every plan ("Study without advertising interruptions"). The site shows no
 * advertising today and no advertising system exists (registry), so the page says so plainly and has
 * no demonstration: there is nothing to show either way. Nothing here says where advertising would
 * appear or whether it will: not decided.
 */
export const AD_FREE_PAGE: FeaturePageContent = {
  id: "ad-free",
  metaTitle: "Ad-Free Study Experience with a Student Plan",
  metaDescription:
    "Study without advertising interruptions. Ad-Free Study Experience comes with every Student Plan, for as long as your plan gives access.",
  hero: {
    title: ["Study without", "interruptions."],
    lede: "Ad-Free Study Experience is part of every Student Plan, so nothing gets between you and the paper you’re working on.",
  },
  benefits: {
    title: "Why it matters",
    items: [
      { icon: "eye", title: "Keep your focus", text: "Nothing competes with the question you’re reading or the answer you’re writing." },
      { icon: "timer", title: "Start straight away", text: "No adverts to wait through or close before a paper opens." },
      { icon: "smartphone", title: "On every screen", text: "The same calm pages on your phone, tablet and computer." },
    ],
  },
  steps: {
    title: "How it works",
    items: [
      { title: "Choose a Student Plan", text: "Every plan includes Ad-Free Study Experience: Go, Plus, Pro and Ultra." },
      { title: "Study as usual", text: "Past papers, notes and practice work just as they always do." },
      { title: "For your whole access period", text: "It lasts as long as your plan gives access, shown on the plan before you pay." },
    ],
  },
  capabilities: {
    title: "What’s included",
    lede: "A benefit of every Student Plan, with nothing to set up.",
    groups: [
      {
        title: "Ad-Free Study Experience",
        items: [
          "Study without advertising interruptions",
          "Nothing to switch on or set up",
          "For as long as your plan gives access",
        ],
      },
    ],
  },
  access: {
    title: "Included in every Student Plan",
    text: "Ad-Free Study Experience comes with every plan, from Go to Ultra, with no separate purchase.",
  },
  faqs: [
    { id: "advertising", q: "Does PapaCambridge show advertising now?", a: "No. The site shows no advertising today." },
    { id: "plans", q: "Which plans include it?", a: "Every Student Plan: Go, Plus, Pro and Ultra." },
    {
      id: "duration", q: "How long does it last?",
      a: "For as long as your plan gives access. Every plan is a one-time payment and shows its access period before you pay.",
    },
    { id: "setup", q: "Do I need to turn anything on?", a: "No. It comes with your plan, with nothing to set up." },
    { id: "separate", q: "Is it sold on its own?", a: "No. It’s a benefit of the Student Plans and comes with each of them." },
  ],
  closing: {
    title: "Study without interruptions",
    text: "Every Student Plan includes Ad-Free Study Experience. Compare the plans to see what else each one includes.",
  },
};
